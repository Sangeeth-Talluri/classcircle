---
id: housing-lease-safety
title: Housing & Lease Safety Planner — true cost and red-flag checklist, local-only
areas: [learn, housing-safety, housing]
acceptance:
  - Pure logic turns student-typed lease basics (total monthly rent, deposit, one-time fees, lease months, people sharing including the student, utilities estimate, optional days until move-in) into true monthly cost per person, total move-in cash needed (first month rent plus deposit plus one-time fees, stated as an assumption), and total lease cost, with the deposit shown separately because it may be returnable
  - Checklist answers (lease in writing, deposit receipt, condition photos, guarantor requirement understood, early-termination clause, sublet rule, repair contact, renters insurance) become red-flag warnings for unchecked items, each with a concrete next step and a question to ask — never a legal conclusion
  - A move-in documentation checklist (dated photos, meter readings, keys, signed condition form, lease and receipt copies, repair contact, payment records) is always returned
  - Estimates are labelled estimates and guidance is generic only — not legal advice, no statement of what the law requires in any place, no invented campus resources, no listings, no roommate matching, no contact surface
  - "One calm page at #/housing-safety under the Learn door behind the curated disclosure; Ask routes lease / housing / apartment / deposit / landlord questions there without stealing enrollment-deposit, roommate-search, or college-housing questions"
  - Saved plans stay on the device only, bounded to 20, deletable; no backend, no payments, no charges, minors safety untouched
  - Full test suite passes
---

# Housing & Lease Safety Planner

## What the change does

Roadmap #12 (Campus Life Layer), safe slice only. A student
enters the lease basics they were quoted — total monthly rent
for the whole place, deposit, one-time fees, lease length in
months, how many people share including them, a utilities
estimate, and optionally days until move-in — and answers a
short checklist: lease in writing, deposit receipt, condition
photos, guarantor requirement understood, early-termination
clause, sublet rule, repair contact, renters insurance. Pure
logic (`housingSafetyPlan` in `assets/js/logic.js`) returns
the true monthly cost per person (rent plus utilities, split),
total move-in cash needed and per person (first month's rent
plus deposit plus one-time fees — the assumption is stated on
the page), total lease cost with the deposit kept separate,
a readiness count, red-flag warnings for every unchecked item
with a concrete next step and question to ask, and a move-in
documentation checklist.

## Why

The advertised rent is rarely the real cost: deposit, fees,
and utilities decide whether a place is affordable, and the
expensive mistakes — no written lease, no receipt, no move-in
photos — happen before signing, when they are still cheap to
fix. One calm sheet that shows the true numbers and names the
missing protections, in plain language with questions to ask,
protects students without pretending to be a lawyer, a
listing site, or a roommate matcher.

## How we will know it works

Logic tests cover per-person monthly math with and without
sharing, move-in cash and total lease cost (deposit separate),
deposit-as-months-of-rent flagging, every checklist item
unchecked producing its warning and question, all-checked
producing no checklist warnings, move-in timing nudges,
per-field validation and bounds, honest-note wording
(estimate, not legal advice, generic guidance, no listings or
matching), door/nav/Ask routing without stealing neighbour
questions (enrollment deposit and Summer Bridge, roommate and
sublet search, college housing, budgeting), and the
local-only saved list bounded to 20. The full suite passes
and the live page serves the new version.

## What it must not break

No roommate matching, no listings, no new contact surface,
no payments or charges, minors safety untouched, safety and
belonging never paywalled. No legal advice and no claim about
what any law requires — rules vary by place and school, and
the lease plus local tenant help or the school housing office
are named generically as the source of truth; no campus
resources are invented. Every number is the student's own,
typed by them; estimates are labelled estimates. Decluttered
design: one calm page behind the Learn door disclosure.

## Scale note (100k test)

No backend, no queries, no realtime: pure client logic plus a
bounded local list (max 20 plans on the student's own device).
No new table, index, or policy; nothing to paginate, cache, or
leak. Minors safety is untouched — no contact feature, no
stranger messaging, no data leaves the device. At 100,000
users this feature costs exactly what it costs for one.
