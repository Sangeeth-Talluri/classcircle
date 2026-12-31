# Accessibility Support Planner (v1.52.0)

One calm page at `#/access-plan` (Explore door, behind the
curated disclosure; guest, high-school, and college persona
nav — support is for every student) for planning support
requests from the student's own entered facts. Wellbeing lists
accessibility services as a resource and Campus Offices can
point to the office; this holds the actual steps in one place.

## What it does

- Up to 8 plans entered by the student: support needed
  (80 chars, required), optional course or setting (80 chars),
  optional term (40 chars), kind (exam / classroom / materials
  / technology / housing / transport / other), status
  (exploring / asking / approved and in place / needs renewal
  / not needed), optional student-entered review or expiry
  date, checklist toggles by name only, and a note (280 chars).
  Every plan editable and deletable.
- **No diagnosis or medical detail is ever asked for, stored,
  or needed.** The page says plainly: enter only the support
  you need — never a diagnosis, medical record, or document
  contents. ClassCircle does not need them, and they do not
  belong in a browser note. Checklist items are by name only,
  with no uploads.
- Readiness is only the checklist count: read the accessibility
  office page, checked what the office asks for, documents
  ready by name only, asked the office, told the instructor,
  and checked it works in the room. It does not claim any
  office requires every item.
- Days to review come only from the entered date.
- Plain flags: entered review or expiry date passed while
  support is still marked in place or being asked for; asking
  without reading the office page or checking what it asks
  for marked; in place without telling the instructor or
  checking it works in the room marked.
- Ordered next steps per plan, a copyable summary, and a
  copyable accessibility-office or instructor script built
  only from entered facts with bracketed placeholders. Nothing
  is sent and no one is contacted by ClassCircle.
- Secret/PII guard (study-memory guard): password / API key /
  private key / bearer token / SSN shapes in support, course,
  term, or note are refused, fields cleared, never stored;
  re-reading stored state drops risky items. A safety net, not
  a promise.

## Honest scope

A thinking aid on this device only (`cc-access-plan`).
ClassCircle does not know any office rule, deadline, or
requirement and never invents them. The accessibility office
decides, and no outcome is promised. No backend, sync,
contact, or sending surface; minors safety untouched; safety
and belonging never paywalled. Local-only bounded state — the
100k scale test is trivially passed (zero queries, zero
realtime).

Hand-built release; spec in
`specs/accessibility-support-planner.md` (osf spec gate
validated for this spec; no model run).
