# Graduate School Application Planner (v1.51.0)

One calm page at `#/grad-school` (Explore door, behind the
curated disclosure; guest and college persona nav only, not
high school) for tracking possible graduate programs from the
student's own entered facts. Admissions extras cover applying
to college, the Research Opportunity Planner covers labs, and
the Career page covers jobs; this holds the second admissions
journey in one place.

## What it does

- Up to 8 programs entered by the student: name (80 chars,
  required), optional school or department (80 chars),
  optional term (40 chars), kind (master's / PhD / professional
  / certificate / other), status (exploring / application
  started / submitted / interview / accepted / waitlisted /
  declined / not going), optional student-entered deadline,
  optional estimated yearly cost and funding amount, funding
  type as entered (unknown / fellowship / assistantship /
  employer / self-funded / other), checklist toggles by name
  only, and a note (280 chars). Every program editable and
  deletable.
- Remaining yearly cost is only the entered estimated yearly
  cost minus the entered funding amount, and only when both
  were entered. If either is missing it stays unknown, never
  estimated.
- Readiness is only the checklist count: read the program
  page, eligibility checked by the student, transcripts ready
  by name only, letters requested, statement draft ready, and
  funding checked. It does not claim any program requires
  every check.
- Days to deadline come only from the entered date.
- Plain flags: entered deadline passed before submission;
  submitted without reading the program page or eligibility
  checked marked; accepted with funding still unknown;
  entered funding above entered cost.
- Ordered next steps per program, a copyable summary, and a
  copyable advisor or recommender script built only from
  entered facts with bracketed placeholders. Nothing is sent
  and no one is contacted by ClassCircle.
- Secret/PII guard (study-memory guard): password / API key /
  private key / bearer token / SSN shapes in name, school,
  term, or note are refused, fields cleared, never stored;
  re-reading stored state drops risky items. A safety net, not
  a promise.

## Honest scope

A thinking aid on this device only (`cc-grad-school`).
ClassCircle does not know any program, deadline, requirement,
or funding term and never invents them. The program decides,
and no outcome is promised. No backend, sync, contact, or
sending surface; minors safety untouched; safety and
belonging never paywalled. Local-only bounded state — the
100k scale test is trivially passed (zero queries, zero
realtime).

Hand-built release; spec in `specs/grad-school-planner.md`
(osf spec gate validated for this spec; no model run).
