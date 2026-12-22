# Roommate Agreement Planner (v1.42.0)

Route: `#/roommate-agreement`, under the Circle door
(behind the curated disclosure). Ask Class Circle routes
"roommate agreement / chores / quiet hours / roommate
conflict / split rent with roommates" questions here,
without stealing housing-safety lease or scam questions,
marketplace finding-roommates questions, money-companion
budget questions, or wellbeing/crisis questions.

Belonging help for the home students actually live in:
"how do we split this fairly and not fight about it?"
The student types their own facts — people sharing
(including them), total monthly rent, other shared
monthly costs (utilities, internet, supplies), the split
method (equal, or custom percents that must add to 100),
which chores need owners, a quiet-hours choice, a guest
policy, shared-space concerns, and whether a conflict
already happened. Pure logic (`roommateAgreementPlan` in
`assets/js/logic.js`) returns:

- **Exact cost split** — per-person shares in integer
  cents that always sum to the entered total; any
  rounding remainder cents are named with who carries
  them, never silently dropped.
- **Chore rotation suggestion** — each chosen chore
  starts with a different person and rotates weekly
  through everyone.
- **Agreement clauses** — plain-language clauses
  generated from the choices (costs and due day,
  chores, quiet hours, guests, shared-space concerns,
  raise-it-early and review date), with bracketed
  placeholders the students fill together.
- **Talk-first flags** — a conflict already happened,
  one person carrying much more, a zero share, no quiet
  hours, unlimited guests, undecided items, no chores
  chosen, many concerns, and always: verify your
  housing rules.
- **One readiness band** — ready to discuss / fill the
  gaps / talk first — labelled a thinking aid.
- **Questions to verify** — guest and overnight limits,
  quiet-hours rules, lease responsibility, occupancy,
  and mediation help, worded as questions for the
  housing office or landlord.
- **A copyable conversation script** — repair-first
  wording when a conflict already happened; ClassCircle
  sends nothing and moves no money.
- **Ordered next steps** — repair first when needed,
  then the undecided items, sharing the sheet
  themselves, verifying housing rules, and setting a
  review date.

Honesty and safety: this is a thinking aid, not a legal
lease and not legal advice. School housing rules, guest
limits, quiet-hours rules, and occupancy limits vary by
school and landlord, so they appear only as questions to
verify — never stated as fact. The planner never finds
or matches roommates (that stays the adult marketplace
surface) and never rates a named person. No new contact
surface, no stranger messaging, no payments or charges,
minors safety untouched, safety and belonging never
paywalled. Saved plans live only on the student's device
(`cc-roommate-agreement-plans`, bounded to 20) and can be
deleted on the page.

Hand-built release; spec in
`specs/roommate-agreement.md` (osf spec gate validated
via `osf validate` + `osf add`, item registered; no model
run).

Scale: no backend, no queries — the 100k test is
trivially passed.
