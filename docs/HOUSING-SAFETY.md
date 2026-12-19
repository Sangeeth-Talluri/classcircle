# Housing & Lease Safety Planner (v1.39.0)

Route: `#/housing-safety`, under the Learn door (behind the
curated disclosure). Ask Class Circle routes "lease /
housing / apartment / deposit / landlord" questions here,
without stealing enrollment-deposit (Summer Bridge),
roommate/sublet search (Marketplace extras), or
college-housing (Colleges) questions.

Roadmap #12 (Campus Life Layer), safe slice only. A student
enters the lease basics they were quoted — total monthly rent
for the whole place, deposit, one-time fees, lease months,
people sharing including them, a utilities estimate, and
optionally days until move-in — and checks what is already
true: lease in writing, deposit receipt, condition photos,
guarantor requirement clear, early-termination terms known,
sublet rule known, repair contact known, renters insurance
considered. Pure logic (`housingSafetyPlan` in
`assets/js/logic.js`) returns:

- **True monthly cost** — rent plus the utilities estimate,
  for the place and per person.
- **Move-in cash** — first month's rent plus deposit plus
  one-time fees, total and per person, with that assumption
  stated wherever the number appears.
- **Whole lease** — total cost over the lease months with
  the deposit kept separate (it may come back), plus total
  cash out including the deposit.
- **Red flags** — every unchecked checklist item becomes a
  warning with a concrete next step and a question to ask,
  plus numeric flags: a deposit large next to rent, no
  utilities estimate entered, and sharing (who owes what if
  someone leaves or pays late).
- **Readiness** — basics covered out of 8, with a calm band
  (basics covered / a few gaps / several gaps — slow down
  before signing or paying).
- **Move-in documentation checklist** — dated photos, signed
  condition form, meter readings, keys, lease and receipt
  copies, repair contact, rent payment records.
- **Timing nudge** — from days until move-in, what to
  prioritise.

Honesty and safety: every number is the student's own, typed
by them and computed on their device; figures are estimates.
The checklist is general guidance with questions to ask, not
legal advice — rules vary by place and school, and the lease
itself plus local tenant help or the school housing office
are the source of truth. No listings, no roommate matching,
no new contact surface, no payments or charges, no invented
campus resources, minors safety untouched. Saved plans live
only on the student's device (`cc-housing-safety-plans`,
bounded to 20) and can be deleted on the page.

Hand-built release; spec in `specs/housing-lease-safety.md`
(osf spec gate validated via `osf validate` + `osf add`, item
registered; no model run).

Scale: no backend, no queries — the 100k test is trivially
passed.
