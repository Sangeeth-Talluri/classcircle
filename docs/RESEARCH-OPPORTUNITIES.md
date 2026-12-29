# Research Opportunity Planner (v1.50.0)

One calm page at `#/research-opportunities` (Explore door,
behind the curated disclosure) for tracking labs and programs
from the student's own entered facts. The Career page tracks
internships and jobs, and Office-Hours Prep helps a student
talk with a professor; this holds a small set of possible
research opportunities in one place.

## What it does

- Up to 8 opportunities entered by the student: title
  (80 chars), optional lab/department/program (80 chars),
  optional term (40 chars), kind (faculty lab / summer program
  / course-based / independent / other), status (exploring /
  reading / reaching out / application started / submitted /
  accepted / not going), optional student-entered deadline,
  optional hours per week (0–40), compensation as entered
  (unknown / paid / stipend / course credit / unpaid / other),
  checklist toggles by name only, and a note (280 chars).
  Every opportunity editable and deletable.
- Weekly load is only the sum of entered hours per week for
  accepted opportunities; accepted opportunities with no hours
  entered are counted as unknown, never estimated.
- Readiness is only the checklist count: read the posting or
  lab page, eligibility checked by the student, CV or resume
  ready by name only, draft message ready, mentor or advisor
  asked, and schedule checked. It does not claim any lab
  requires every check.
- Plain flags: entered deadline passed before submission;
  reaching out or applying without reading the posting or page
  marked; submitted or accepted without eligibility checked
  marked; accepted with hours or compensation still unknown.
- Ordered next steps per opportunity, a copyable summary, and
  a copyable introduction script built only from entered
  facts with bracketed placeholders. Nothing is sent and no
  one is contacted by ClassCircle.
- Secret/PII guard (study-memory guard): password / API key /
  private key / bearer token / SSN shapes in title, lab, term,
  or note are refused, fields cleared, never stored;
  re-reading stored state drops risky items. A safety net, not
  a promise.

## Honest scope

A thinking aid on this device only
(`cc-research-opportunities`). ClassCircle does not know any
lab, deadline, eligibility rule, or pay term and never
invents them. The lab, program, and college decide, and no
outcome is promised. No backend, sync, contact, or sending
surface; minors safety untouched; safety and belonging never
paywalled. Local-only bounded state — the 100k scale test is
trivially passed (zero queries, zero realtime).

Hand-built release; spec in
`specs/research-opportunity-planner.md` (osf spec gate:
`osf validate` ok for this spec, `osf add` registered; no
model run).
