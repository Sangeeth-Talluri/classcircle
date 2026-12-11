# ClassCircle data freshness pipeline

ClassCircle's datasets are guidance, not gospel. This document says where
each dataset comes from, how often it is refreshed, who owns the refresh,
how community corrections are moderated, and the honesty rules every
refresh must obey. If a refresh cannot be done honestly, the correct
output is a visible "not verified / not configured" state — never invented
data.

Related: `data/README.md` (dataset inventory), `docs/APPLICATIONS.md`
(college application guidance), `specs/real-college-dataset.md` (queued
real-data import), `tools/import-college-scorecard.py` (college importer).

## Datasets, sources, cadence, owners

Owners are roles, not named people: **Maintainer** (repo owner, final
merge/apply), **Data owner** (whoever is assigned that dataset for the
cycle), **Moderator** (reviews community submissions), **Community**
(students/tutors proposing corrections). One person may hold several
roles in the pilot; the checks still apply.

| Dataset | File / store | Source of truth | Refresh cadence | Owner | Freshness label shown |
|---|---|---|---|---|---|
| Colleges | `data/colleges.json`; `public.colleges` in Supabase once imported | U.S. Dept. of Education **College Scorecard** (IPEDS) via `tools/import-college-scorecard.py` for US figures; each college's own site for deadlines, test policy, fees, supplements. Non-US entries: the institution's official site only. | Full import **once per admissions cycle** (when Scorecard publishes new `latest.*` data, typically annually); deadline/test-policy spot-check **each August** before application season and again in **December** for regular-decision rounds | Data owner runs importer; Maintainer reviews diff and applies SQL | `source`, `cycle_year`, `updated_at` per record; UI copy says bands are approximate and to verify on the college site |
| Lecturers | `data/lecturers.json` (guidance + fictional examples today); real lecturer reviews in Supabase | Community reviews from enrolled students only; course/section facts from the college's official catalog/schedule | Examples/guidance reviewed **each semester**; real reviews are continuous but only published after moderation (below) | Moderator | Examples stay labelled fictional; real aggregates show review count and last-reviewed term |
| Courses | `data/courses.json` (catalog + typical major maps) | Typical curricula summarized from public college catalogs; the student's own college catalog/advisor is authoritative for their degree | Reviewed **each academic year** (summer, before fall planning); major maps re-checked when a pilot college publishes a new catalog | Data owner | "Typical curriculum only — varies by college/catalog year; not a degree audit" |
| Majors | `data/majors.json` | Editorial guidance (interests → subjects → careers, RIASEC/workload/math/outcomes labels); career outlook cross-checked against BLS Occupational Outlook Handbook | Reviewed **annually** alongside professions/discovery | Data owner | Editorial guidance, not statistics; `honestNote` + typical-pattern labels stay attached |
| Discovery (certifications + open courses) | `data/discovery.json` | Each provider's official site (`officialUrl` per row); typical cost-range labels only | Re-check each officialUrl **every cycle**; bump version/`updatedAt` when labels change | Data owner | "Typical range — verify on the official provider page"; never a precise current price from memory |
| Professions | `data/professions.json` | Salary bands + growth-outlook labels summarized from **BLS Occupational Outlook Handbook** (bls.gov/ooh, per-career `blsUrl`); entry paths/roadmaps editorial | **Annually**, after BLS updates the OOH; sooner if a cited occupation's outlook changes materially | Data owner | "Salary bands approximate US — verify at bls.gov/ooh", with the check date recorded in the refresh commit |
| Past questions | `data/past-questions.json` | Original practice questions written for ClassCircle. **Not** real exam papers, and never scraped copyrighted papers | New sets added **per semester** for pilot courses; existing items reviewed when a course's syllabus/exam type changes | Data owner + Moderator for community-submitted questions | Every item keeps `isSample`/sample labelling until it is a verified, rights-cleared real question with provenance |
| Exams / test dates | No standalone dataset yet: application deadlines live in `data/colleges.json` (`deadlines`), exam types in `data/past-questions.json`. A dedicated test-dates dataset (SAT/ACT/AP etc.) is future work — do not fake one in the UI before it exists | Official test-owner calendars only (College Board, ACT, AP, college registrar for finals); never third-party date aggregators as the sole source | When the dataset exists: verified **monthly**, and **weekly** inside 60 days of a registration deadline; college deadlines per the colleges row above | Data owner | Each date carries its official source and last-verified date; past dates are removed or clearly marked past, never silently rolled forward |

Tutors/buddies (`data/tutors.json`, `data/buddies.json`) are sample/fictional
schema demos, not a freshness-managed dataset; real tutor/buddy data lives
in Supabase profiles and is owned by the users themselves.

## College Scorecard importer

`tools/import-college-scorecard.py` (stdlib-only Python) fetches schools
from the College Scorecard API and maps them into the exact band vocabulary
already used by `data/colleges.json` (`acceptanceRateBand`, `tuitionBand`,
`netPriceBand`, `satBand`, `size`, `costBand`, plus `id` slug, `name`,
`city`, `state`, `website`, `source='College Scorecard'`, `cycle_year`,
`updated_at`). Exact API figures are deliberately collapsed into broad
bands; a value the API does not report becomes `not reported (verify)`,
never a guessed number.

Fields fetched: `id`, `school.name`, `school.city`, `school.state`,
`school.school_url`, `latest.admissions.admission_rate.overall`,
`latest.cost.tuition.in_state`, `latest.cost.tuition.out_of_state`,
`latest.cost.avg_net_price.overall`,
`latest.admissions.sat_scores.average.overall`, `latest.student.size`.
Results are paginated (`--per-page`, max 100) until exhausted or `--limit`
is reached; `--state GA` narrows to one state.

### Get an API key (one-time, free)

1. Go to <https://api.data.gov/signup/> and sign up with an email address.
   api.data.gov issues one key that works across its APIs, including
   College Scorecard.
2. Confirm the email; the key is shown on your api.data.gov account page
   (and emailed). Treat it like a password: never commit it, never paste
   it into chat/docs/issues, never put it in client-side code.
3. Provide it to the importer via the environment only:

   ```sh
   export COLLEGE_SCORECARD_API_KEY="..."   # or API_DATA_GOV_KEY
   ```

   The importer reads `COLLEGE_SCORECARD_API_KEY` first, then
   `API_DATA_GOV_KEY`. It never hardcodes, prints, or writes the key
   (error messages deliberately omit the request URL, which contains it).
   With no key set it exits non-zero with a "not configured" message and
   writes nothing — that is the honest state until a key exists.

### Run it

```sh
# Smoke test: fetch/map 25 schools, write nothing
python3 tools/import-college-scorecard.py --limit 25 --dry-run

# Full import to JSON (default output /tmp/colleges-scorecard.json)
python3 tools/import-college-scorecard.py --cycle-year 2025

# One state, plus SQL upserts for Supabase public.colleges
python3 tools/import-college-scorecard.py --state GA \
    --out /tmp/colleges-scorecard.json \
    --sql-out /tmp/colleges-scorecard.sql --cycle-year 2025

# Offline replay of a saved API response (no key needed; for tests/review)
python3 tools/import-college-scorecard.py --input-json saved.json --dry-run
```

Set `--cycle-year` to the Scorecard data year you are importing (it
defaults to the current UTC year). `updated_at` is stamped with the import
date. The JSON output is a staging file, **not** a drop-in replacement for
`data/colleges.json`: imported records carry only Scorecard-derived bands,
while the curated file also has deadlines, application systems, programs,
vibe, etc. Merge deliberately:

1. Run the importer to `/tmp`, review the diff against current data
   (band changes, new/removed schools, `not reported` fields).
2. Merge accepted band updates into `data/colleges.json` by hand/script,
   preserving curated fields; keep `source`/`cycle_year`/`updated_at` so
   provenance survives.
3. Run `python3 tools/sync-data.py` and the test suite before committing.
4. For Supabase, review the generated SQL, then apply it (SQL editor or
   migration). It upserts into `public.colleges`
   `(slug, name, city, state, data jsonb, source, cycle_year, updated_at)`
   with `ON CONFLICT (slug) DO UPDATE`, inside a transaction, so re-running
   the same import is idempotent. The full band record rides in `data`
   jsonb so the row and the static dataset share one shape.

Rate limits are api.data.gov's (per-key hourly quota); the importer retries
429/5xx with backoff and stops with a clear error rather than hammering.
A full national import is ~6–7k schools ≈ 70 pages at `--per-page 100` —
fine for an annual run; use `--limit`/`--state` for smoke tests.

## Community corrections (moderated)

Students will spot stale data before we do. Corrections flow through
moderation; nothing community-submitted publishes itself.

1. **Submit.** A signed-in user proposes a correction (dataset, record,
   field, proposed value, and a source link — official college/test-owner
   page preferred). Anonymous submissions are not accepted for data
   changes.
2. **Triage.** Moderator checks: is the source official and current? Does
   the change stay inside band honesty (a band move needs evidence; an
   exact figure is converted to its band, not published as precision)?
   Is it about a real person (lecturer/tutor)? Then consent/verification
   rules apply and unverifiable claims are rejected.
3. **Decide.** Accept, accept-with-edit, or reject with a reason the
   submitter can see. Lecturer-review aggregates only move on verified
   enrollment + moderated reviews; a single report never rewrites a
   lecturer card.
4. **Publish with provenance.** Accepted corrections update the record's
   `updated_at` (and `source` where the source changed) in the same commit
   or SQL apply; the change is visible in git history / moderation log.
5. **Appeal/rollback.** A wrong correction is reverted the same way, with
   the revert noted — history is corrected, not erased.

Target turnaround in the pilot: triage within a week; deadline/test-date
corrections inside an active application window are same-day priority.

## Daily release train: data-freshness check

Every daily release (the ship step that lands verified updates) includes
this check item before anything ships. It is a check, not a daily
re-import — most days the honest answer is "no dataset due, nothing
changed."

- [ ] **Due?** Is any dataset past its cadence above (cycle import,
      August/December deadline check, semester lecturer/course review,
      annual BLS check, monthly/weekly test-date verification)?
- [ ] **Stale labels?** Does any visible record show a `cycle_year` /
      last-verified date older than its cadence allows? If yes, either
      refresh it today or ship a visible "verify current cycle" label —
      never ship silently stale data as if fresh.
- [ ] **Corrections queue?** Any moderated correction waiting past the
      turnaround target, especially deadline/test-date items?
- [ ] **Importer health?** If a college import is due: is the api.data.gov
      key configured in the environment (not in the repo)? If not, report
      the import as blocked/not-configured in the release note instead of
      substituting scraped or remembered figures.
- [ ] **Provenance intact?** Any data change in today's diff carries
      `source`, `cycle_year` (where applicable), and `updated_at`; sample/
      fictional records are still labelled sample/fictional.
- [ ] **Sync + tests?** `python3 tools/sync-data.py` run after any JSON
      edit, test suite green.

Record the outcome in the day's release note in one line, e.g.
"Data freshness: nothing due; colleges cycle 2025 verified 2026-08-14;
0 corrections waiting." A no-change day is a valid, reportable result.

## Honesty rules (apply to every refresh)

1. **Never fabricate.** No invented colleges, lecturers, dates, salaries,
   questions, or figures. If the source has no value, the record says so
   (`not reported (verify)`, `unknown`, sample/fictional labels) — missing
   is a state, not a gap to fill from memory.
2. **Bands over fake precision.** Approximate figures are published as the
   broad bands in `data/colleges.json` / `salaryBand` etc., even when a
   source gives an exact number. Exact deadlines/dates are the exception,
   and only from the official source for the current cycle.
3. **Last-verified labels.** Every refreshed record carries its source and
   when it was verified (`source`, `cycle_year`, `updated_at` or the
   dataset's equivalent). UI copy points users to the official source for
   decisions (apply, pay, register).
4. **No silent roll-forward.** Last cycle's deadline is not this cycle's
   deadline. Unverified dates are labelled "typical … (verify)" or
   removed, never presented as confirmed.
5. **Real people need consent + verification.** No real lecturer/tutor/
   student data without their consent and a verified basis; fictional
   examples stay labelled fictional forever, including after a refresh.
6. **Rights-cleared questions only.** Past questions are originals or
   verifiably rights-cleared; never copied exam papers.
7. **Keys and secrets stay out.** API keys live in the environment/secret
   store only — never in the repo, docs, logs, or generated files. A
   missing key means "not configured", reported plainly.
8. **Corrections keep history.** Moderated changes and reverts are logged
   with provenance; data is corrected in place, not quietly rewritten.
