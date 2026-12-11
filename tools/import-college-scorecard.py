#!/usr/bin/env python3
"""Import US colleges from the College Scorecard API into ClassCircle bands.

Source: U.S. Department of Education College Scorecard, served through
api.data.gov. A free API key is required; it is read from the environment
(COLLEGE_SCORECARD_API_KEY, falling back to API_DATA_GOV_KEY) and is never
hardcoded, printed, or written to any output file. Without a key this tool
exits with an honest "not configured" error and writes nothing — it never
fabricates college data. See docs/DATA-FRESHNESS.md for key signup steps.

Output records use the same band vocabulary as data/colleges.json
(acceptanceRateBand, tuitionBand, netPriceBand, satBand, size, ...), so an
import can be reviewed and merged without inventing precision: exact API
figures are deliberately collapsed into the existing broad bands, and a
missing API value becomes an explicit "not reported (verify)" band, never a
guessed number.

Examples:
    COLLEGE_SCORECARD_API_KEY=... python3 tools/import-college-scorecard.py \
        --limit 25 --dry-run
    COLLEGE_SCORECARD_API_KEY=... python3 tools/import-college-scorecard.py \
        --state GA --out /tmp/colleges-scorecard.json \
        --sql-out /tmp/colleges-scorecard.sql --cycle-year 2025

    # Replay a previously saved API response offline (no key needed):
    python3 tools/import-college-scorecard.py --input-json saved.json --dry-run

Stdlib only. The mapping functions (slugify, *_band, map_school,
map_schools, sql_upserts) are pure and unit-testable without network or key.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

API_URL = "https://api.data.gov/ed/collegescorecard/v1/schools.json"
SOURCE = "College Scorecard"
KEY_ENV_VARS = ("COLLEGE_SCORECARD_API_KEY", "API_DATA_GOV_KEY")
DEFAULT_OUT = "/tmp/colleges-scorecard.json"
UNKNOWN_BAND = "not reported (verify)"

FIELDS = [
    "id",
    "school.name",
    "school.city",
    "school.state",
    "school.school_url",
    "latest.admissions.admission_rate.overall",
    "latest.cost.tuition.in_state",
    "latest.cost.tuition.out_of_state",
    "latest.cost.avg_net_price.overall",
    "latest.admissions.sat_scores.average.overall",
    "latest.student.size",
]


# ---------------------------------------------------------------------------
# Pure mapping functions (no I/O; unit-testable)
# ---------------------------------------------------------------------------

def slugify(name: str) -> str:
    """'Georgia Institute of Technology' -> 'georgia-institute-of-technology'."""
    text = unicodedata.normalize("NFKD", name or "")
    text = text.encode("ascii", "ignore").decode("ascii").lower()
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text or "unknown-college"


def _number(value):
    """Return float(value) for real numbers, else None (bools excluded)."""
    if isinstance(value, bool) or value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def acceptance_rate_band(rate) -> str:
    """Admission rate (0-1 fraction from Scorecard) -> colleges.json band."""
    rate = _number(rate)
    if rate is None or rate < 0 or rate > 1:
        return UNKNOWN_BAND
    if rate < 0.10:
        return "under 10%"
    if rate < 0.20:
        return "10-20%"
    if rate < 0.40:
        return "20-40%"
    if rate < 0.60:
        return "40-60%"
    if rate < 0.80:
        return "60-80%"
    return "80%+"


def acceptance_band(rate) -> str:
    """Admission rate -> qualitative acceptanceBand used in colleges.json."""
    rate = _number(rate)
    if rate is None or rate < 0 or rate > 1:
        return "unknown"
    if rate < 0.10:
        return "highly-selective"
    if rate < 0.20:
        return "reach"
    if rate < 0.60:
        return "match"
    if rate < 0.95:
        return "likely"
    return "open"


def tuition_band(in_state, out_of_state) -> str:
    """Annual tuition -> colleges.json tuitionBand.

    Prefers the in-state (resident) figure, matching the existing dataset's
    'resident typical' wording, and only claims a nonresident premium when
    the API actually reports a higher out-of-state figure.
    """
    resident = _number(in_state)
    nonresident = _number(out_of_state)
    amount = resident if resident is not None else nonresident
    if amount is None or amount < 0:
        return UNKNOWN_BAND
    premium = (
        resident is not None
        and nonresident is not None
        and nonresident > resident
    )
    if amount < 10_000:
        return "$0-10k/yr"
    if amount < 20_000:
        return (
            "$10-20k/yr resident typical (nonresident higher)"
            if premium
            else "$10-20k/yr"
        )
    if amount < 35_000:
        return (
            "$20-35k/yr (nonresident often higher)" if premium else "$20-35k/yr"
        )
    if amount < 50_000:
        return "$35-50k/yr"
    return "$50k+/yr"


def net_price_band(avg_net_price) -> str:
    """Average net price -> colleges.json netPriceBand (varies by income)."""
    amount = _number(avg_net_price)
    if amount is None or amount < 0:
        return UNKNOWN_BAND
    if amount < 10_000:
        return "$0-10k/yr"
    if amount < 25_000:
        return "$10-25k/yr, varies by income/aid"
    if amount < 40_000:
        return "$20-40k/yr, varies by income/aid"
    return "$40k+/yr, varies by income/aid"


def sat_band(average_sat) -> str:
    """Average admitted SAT -> nearest colleges.json satBand.

    Scorecard reports an average, not a middle-50% range, so the band is
    the existing typical band containing/nearest that average; it is a
    guide, not a cutoff. Missing average (test-free / not reported) stays
    explicitly unknown rather than implying a test policy.
    """
    score = _number(average_sat)
    if score is None or score <= 0:
        return UNKNOWN_BAND
    if score < 1025:
        return "950-1100 typical"
    if score < 1125:
        return "1050-1200 typical"
    if score < 1225:
        return "1150-1300 typical"
    if score < 1325:
        return "1250-1400 typical"
    if score < 1500:
        return "1400-1500 typical"
    return "1500+ typical"


def size_band(student_size) -> str:
    """Undergraduate enrollment -> small / medium / large (colleges.json)."""
    size = _number(student_size)
    if size is None or size <= 0:
        return "unknown"
    if size < 3_000:
        return "small"
    if size < 10_000:
        return "medium"
    return "large"


def cost_band(in_state_tuition, out_of_state_tuition) -> str:
    """Tuition -> $..$$$$ costBand used in colleges.json."""
    amount = _number(in_state_tuition)
    if amount is None:
        amount = _number(out_of_state_tuition)
    if amount is None or amount < 0:
        return "unknown"
    if amount < 10_000:
        return "$"
    if amount < 25_000:
        return "$$"
    if amount < 40_000:
        return "$$$"
    return "$$$$"


def _clean_url(url):
    if not isinstance(url, str) or not url.strip():
        return None
    url = url.strip()
    if not re.match(r"^https?://", url, re.IGNORECASE):
        url = "https://" + url
    return url


def map_school(raw: dict, cycle_year: int, updated_at: str) -> dict | None:
    """Map one raw Scorecard school object to a ClassCircle college record.

    Returns None when the school has no usable name (nothing honest to
    publish). `updated_at` is an ISO date string supplied by the caller so
    this stays pure/deterministic in tests.
    """
    if not isinstance(raw, dict):
        return None
    name = (raw.get("school.name") or "").strip()
    if not name:
        return None
    rate = raw.get("latest.admissions.admission_rate.overall")
    in_state = raw.get("latest.cost.tuition.in_state")
    out_of_state = raw.get("latest.cost.tuition.out_of_state")
    record = {
        "id": slugify(name),
        "name": name,
        "city": (raw.get("school.city") or "").strip() or None,
        "state": (raw.get("school.state") or "").strip() or None,
        "country": "USA",
        "website": _clean_url(raw.get("school.school_url")),
        "acceptanceBand": acceptance_band(rate),
        "acceptanceRateBand": acceptance_rate_band(rate),
        "tuitionBand": tuition_band(in_state, out_of_state),
        "netPriceBand": net_price_band(
            raw.get("latest.cost.avg_net_price.overall")
        ),
        "satBand": sat_band(
            raw.get("latest.admissions.sat_scores.average.overall")
        ),
        "size": size_band(raw.get("latest.student.size")),
        "costBand": cost_band(in_state, out_of_state),
        "scorecardId": raw.get("id"),
        "source": SOURCE,
        "cycle_year": cycle_year,
        "updated_at": updated_at,
    }
    return record


def map_schools(raw_schools, cycle_year: int, updated_at: str) -> list[dict]:
    """Map many schools; disambiguate slug collisions with the Scorecard id."""
    records: list[dict] = []
    seen: set[str] = set()
    for raw in raw_schools or []:
        record = map_school(raw, cycle_year, updated_at)
        if record is None:
            continue
        if record["id"] in seen:
            suffix = record.get("scorecardId")
            record["id"] = (
                f"{record['id']}-{suffix}" if suffix else f"{record['id']}-2"
            )
            # Still colliding (duplicate id): keep first, skip the dupe.
            if record["id"] in seen:
                continue
        seen.add(record["id"])
        records.append(record)
    return records


def _sql_string(value) -> str:
    if value is None:
        return "NULL"
    return "'" + str(value).replace("'", "''") + "'"


def sql_upserts(records: list[dict], chunk_size: int = 500) -> str:
    """Render records as idempotent upserts into public.colleges.

    Target columns: (slug, name, city, state, data jsonb, source,
    cycle_year, updated_at). The full band record rides in `data` so the
    static dataset and the database row can never disagree on shape.
    """
    lines = [
        "-- ClassCircle colleges upsert, generated by",
        "-- tools/import-college-scorecard.py from College Scorecard data.",
        "-- Review before applying. Safe to re-run (ON CONFLICT DO UPDATE).",
        "BEGIN;",
    ]
    for start in range(0, len(records), chunk_size):
        chunk = records[start : start + chunk_size]
        lines.append(
            "INSERT INTO public.colleges "
            "(slug, name, city, state, data, source, cycle_year, updated_at) "
            "VALUES"
        )
        rows = []
        for record in chunk:
            data_json = json.dumps(record, ensure_ascii=False, sort_keys=True)
            rows.append(
                "  ({slug}, {name}, {city}, {state}, {data}::jsonb, "
                "{source}, {cycle}, {updated})".format(
                    slug=_sql_string(record["id"]),
                    name=_sql_string(record["name"]),
                    city=_sql_string(record.get("city")),
                    state=_sql_string(record.get("state")),
                    data=_sql_string(data_json),
                    source=_sql_string(record.get("source", SOURCE)),
                    cycle=int(record["cycle_year"]),
                    updated=_sql_string(record["updated_at"]),
                )
            )
        lines.append(",\n".join(rows))
        lines.append(
            "ON CONFLICT (slug) DO UPDATE SET "
            "name = EXCLUDED.name, city = EXCLUDED.city, "
            "state = EXCLUDED.state, data = EXCLUDED.data, "
            "source = EXCLUDED.source, cycle_year = EXCLUDED.cycle_year, "
            "updated_at = EXCLUDED.updated_at;"
        )
    lines.append("COMMIT;")
    return "\n".join(lines) + "\n"


# ---------------------------------------------------------------------------
# Fetching (the only network code; key never logged)
# ---------------------------------------------------------------------------

class NotConfiguredError(RuntimeError):
    """Raised when no API key is available: an honest not-configured state."""


def get_api_key(env=None) -> str:
    env = os.environ if env is None else env
    for name in KEY_ENV_VARS:
        value = (env.get(name) or "").strip()
        if value:
            return value
    raise NotConfiguredError(
        "College Scorecard import is not configured: no API key found.\n"
        "Set COLLEGE_SCORECARD_API_KEY (or API_DATA_GOV_KEY) in the "
        "environment.\n"
        "Get a free key at https://api.data.gov/signup/ "
        "(see docs/DATA-FRESHNESS.md).\n"
        "Nothing was fetched or written; existing college data is unchanged."
    )


def fetch_page(api_key: str, page: int, per_page: int, state=None,
               timeout: float = 30.0, retries: int = 3) -> dict:
    params = {
        "api_key": api_key,
        "fields": ",".join(FIELDS),
        "per_page": per_page,
        "page": page,
    }
    if state:
        params["school.state"] = state.upper()
    url = API_URL + "?" + urllib.parse.urlencode(params)
    request = urllib.request.Request(
        url, headers={"User-Agent": "ClassCircle college importer"}
    )
    last_error = None
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            # Never echo the request URL: it contains the API key.
            if exc.code in (401, 403):
                raise RuntimeError(
                    f"College Scorecard API rejected the key (HTTP {exc.code}). "
                    "Check the key in your environment; it was not printed."
                ) from None
            last_error = RuntimeError(
                f"College Scorecard API error (HTTP {exc.code}) on page {page}."
            )
            if exc.code != 429 and exc.code < 500:
                raise last_error from None
            delay = min(2 ** attempt, 8)
            retry_after = exc.headers.get("Retry-After") if exc.headers else None
            if retry_after and retry_after.isdigit():
                delay = min(int(retry_after), 30)
            time.sleep(delay)
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            last_error = RuntimeError(
                f"Could not reach College Scorecard API on page {page}: "
                f"{type(exc).__name__}."
            )
            time.sleep(min(2 ** attempt, 8))
    raise last_error or RuntimeError("College Scorecard fetch failed.")


def fetch_schools(api_key: str, limit=None, per_page: int = 100,
                  state=None) -> list[dict]:
    """Paginate the schools endpoint until exhausted or `limit` reached."""
    schools: list[dict] = []
    page = 0
    while True:
        want = per_page
        if limit is not None:
            want = min(per_page, limit - len(schools))
            if want <= 0:
                break
        payload = fetch_page(api_key, page, want, state=state)
        results = payload.get("results") or []
        schools.extend(results)
        metadata = payload.get("metadata") or {}
        total = metadata.get("total")
        if not results:
            break
        if limit is not None and len(schools) >= limit:
            break
        if total is not None and len(schools) >= int(total):
            break
        if len(results) < want:
            break
        page += 1
    return schools[:limit] if limit is not None else schools


def load_input_json(path: str) -> list[dict]:
    """Load a saved API response ({results: [...]}) or a bare list, offline."""
    payload = json.loads(Path(path).read_text(encoding="utf-8"))
    if isinstance(payload, dict):
        results = payload.get("results")
        if isinstance(results, list):
            return results
        raise ValueError(f"{path}: expected an object with a 'results' list.")
    if isinstance(payload, list):
        return payload
    raise ValueError(f"{path}: expected a JSON object or list.")


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Import colleges from the U.S. Dept. of Education College "
            "Scorecard API into ClassCircle band format. Requires "
            "COLLEGE_SCORECARD_API_KEY or API_DATA_GOV_KEY in the "
            "environment (free key: https://api.data.gov/signup/)."
        )
    )
    parser.add_argument(
        "--out", default=DEFAULT_OUT,
        help=f"JSON output path (default: {DEFAULT_OUT})",
    )
    parser.add_argument(
        "--sql-out", default=None,
        help="also write SQL upserts for public.colleges to this path",
    )
    parser.add_argument(
        "--limit", type=int, default=None,
        help="maximum number of schools to fetch/map (default: all)",
    )
    parser.add_argument(
        "--per-page", type=int, default=100,
        help="API page size, 1-100 (default: 100)",
    )
    parser.add_argument(
        "--state", default=None,
        help="only fetch schools in this US state code, e.g. GA",
    )
    parser.add_argument(
        "--cycle-year", type=int, default=None,
        help="data cycle year stamped on records "
             "(default: current UTC year; set to the Scorecard data year)",
    )
    parser.add_argument(
        "--input-json", default=None,
        help="map a saved API response file instead of fetching (no key "
             "needed); useful for offline tests and replays",
    )
    parser.add_argument(
        "--dry-run", action="store_true",
        help="fetch/map and print a summary, but write no files",
    )
    return parser


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    if args.limit is not None and args.limit < 1:
        print("error: --limit must be at least 1", file=sys.stderr)
        return 2
    per_page = max(1, min(args.per_page, 100))
    now = datetime.now(timezone.utc)
    cycle_year = args.cycle_year or now.year
    updated_at = now.date().isoformat()

    try:
        if args.input_json:
            raw_schools = load_input_json(args.input_json)
            if args.limit is not None:
                raw_schools = raw_schools[: args.limit]
            origin = f"saved response {args.input_json}"
        else:
            api_key = get_api_key()
            raw_schools = fetch_schools(
                api_key, limit=args.limit, per_page=per_page, state=args.state
            )
            origin = "College Scorecard API"
    except NotConfiguredError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    except (RuntimeError, ValueError, OSError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1

    records = map_schools(raw_schools, cycle_year, updated_at)
    skipped = len(raw_schools) - len(records)
    print(
        f"Mapped {len(records)} colleges from {origin} "
        f"(cycle_year={cycle_year}, updated_at={updated_at}"
        + (f", skipped {skipped} unusable/dupe rows" if skipped else "")
        + ")."
    )
    if records:
        print("Sample record:")
        print(json.dumps(records[0], indent=1, ensure_ascii=False))

    if args.dry_run:
        print("Dry run: no files written.")
        return 0

    payload = {
        "dataset": "colleges-scorecard",
        "source": SOURCE,
        "cycle_year": cycle_year,
        "updated_at": updated_at,
        "note": (
            "Bands mapped from College Scorecard figures by "
            "tools/import-college-scorecard.py; review before merging into "
            "data/colleges.json. 'not reported (verify)' means the API had "
            "no value - never treat it as zero."
        ),
        "colleges": records,
    }
    Path(args.out).write_text(
        json.dumps(payload, indent=1, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(f"Wrote {len(records)} colleges to {args.out}")
    if args.sql_out:
        Path(args.sql_out).write_text(sql_upserts(records), encoding="utf-8")
        print(f"Wrote SQL upserts to {args.sql_out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
