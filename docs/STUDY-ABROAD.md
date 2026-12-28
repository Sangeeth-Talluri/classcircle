# Study Abroad Planner (v1.49.0)

One calm page at `#/study-abroad` (Explore door, behind the
curated disclosure) for comparing study-abroad programs from
the student's own entered facts. Admissions extras cover
applying to colleges, Transfer Credit covers courses taken
elsewhere, and Degree Progress covers the whole degree; this
holds a small set of possible programs in one place.

## What it does

- Up to 6 programs entered by the student: program name
  (80 chars), optional place (80 chars), optional term
  (40 chars), kind (semester / summer / year / short-term /
  other), status (exploring / advisor meeting / application
  started / submitted / accepted / not going), optional
  student-entered deadline, optional estimated total cost
  and aid or scholarship amounts, optional credits hoped
  for (0–30), checklist toggles by name only, and a note
  (280 chars). Every program editable and deletable.
- Remaining cost is estimated total cost minus entered aid
  or scholarship, only when both amounts are entered;
  unknown stays unknown.
- Readiness is only the checklist count: advisor meeting,
  course approval, budget reviewed, aid checked, passport
  validity checked by the student, and housing plan noted.
  It does not claim any program requires every check.
- Plain flags: entered deadline passed before submission;
  submitted or accepted without course approval marked;
  aid above estimated cost; accepted without budget and
  aid checks marked.
- Ordered next steps per program, a copyable summary, and
  a copyable advisor script built only from entered facts
  with bracketed placeholders. Nothing is sent.
- Secret/PII guard (study-memory guard): password / API
  key / private key / bearer token / SSN shapes in program,
  place, term, or note are refused, fields cleared, never
  stored; re-reading stored state drops risky items. A
  safety net, not a promise.

## Honest scope

A thinking aid on this device only (`cc-study-abroad`).
ClassCircle does not know any program, deadline, cost,
credit rule, or eligibility rule and never invents them.
The student's college and program decide, and no outcome
is promised. No backend, sync, contact, or sending surface;
minors safety untouched; safety and belonging never
paywalled. Local-only bounded state — the 100k scale test
is trivially passed (zero queries, zero realtime).

Hand-built release; spec in `specs/study-abroad-planner.md`
(osf spec gate: `osf validate` ok, `osf add` registered;
no model run).
