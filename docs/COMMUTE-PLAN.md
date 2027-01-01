# Commuter Student Planner (v1.53.0)

One calm page at `#/commute-plan` (Explore door, behind the
curated disclosure; guest, high-school, and college persona
nav — commuting is for every student) for planning a commute
from the student's own entered facts. Campus Offices can point
to the transit or parking office, and Money Companion can
budget around travel; this holds the actual route plan in one
place.

## What it does

- Up to 8 plans entered by the student: route name (80 chars,
  required), mode (drive / bus / train / walk / bike / mixed /
  other), optional one-way minutes, optional days per week,
  optional monthly cost the student enters, status (planning /
  testing it / settled / needs change), optional
  student-entered review date, checklist toggles by name only,
  and a note (280 chars). Every plan editable and deletable.
- **No live transit data, schedules, prices, or pass rules are
  ever fetched or invented.** Minutes, days, and costs are
  only what the student typed; anything not entered stays
  unknown.
- Weekly commute minutes are one-way minutes × 2 × days per
  week, only when both are entered, with the round-trip
  assumption stated. The monthly cost total sums only costs
  the student entered, labelled with how many plans carry a
  cost; a plan with no cost entered is unknown, not free.
- Readiness is only the checklist count: checked the transit
  or parking schedule myself, backup route worked out, parking
  or transit pass sorted (name only), leave-by time set,
  weather plan, and tried the route once. It does not claim
  any office requires every item.
- Days to review come only from the entered date.
- Plain flags: no backup route checked while testing or
  settled; one-way commute over the stated 60-minute
  threshold; entered review date passed; settled without a
  leave-by time marked.
- Ordered next steps per plan, a copyable summary, and a
  copyable transit or parking office script built only from
  entered facts with bracketed placeholders. Nothing is sent
  and no one is contacted by ClassCircle.
- Secret/PII guard (study-memory guard): password / API key /
  private key / bearer token / SSN shapes in route name or
  note are refused, fields cleared, never stored; re-reading
  stored state drops risky items. A safety net, not a promise.

## Honest scope

A thinking aid on this device only (`cc-commute-plan`).
ClassCircle does not know any schedule, price, pass rule, or
deadline and never invents them; nothing is sent or synced.
No backend, sync, contact, or sending surface; minors safety
untouched; safety and belonging never paywalled. Local-only
bounded state — the 100k scale test is trivially passed (zero
queries, zero realtime).

Hand-built release; spec in `specs/commuter-planner.md` (osf
spec gate validated for this spec; no model run).
