---
id: roommate-agreement
title: Roommate Agreement Planner — costs, chores, quiet hours, guests, local-only
areas: [circle, roommate-agreement, belonging]
acceptance:
  - Pure logic turns student-typed facts (people sharing including the student, total monthly rent, other shared monthly costs, split method equal or custom percents, chores chosen, quiet-hours choice, guest policy, shared-space concerns, whether a conflict already happened) into an exact per-person cost split with the rounding remainder named, a chore rotation suggestion, agreement clauses generated from the choices, red-flag / talk-first flags, a copyable roommate conversation script, questions to verify, and ordered next steps
  - Cost math is exact to the cent — shares always sum to the entered total, and any rounding remainder cents are named with who carries them, never silently dropped
  - "One calm page at #/roommate-agreement under the Circle door behind the curated disclosure; Ask routes roommate agreement / chores / quiet hours / roommate conflict / split rent with roommates there without stealing housing-safety lease or scam questions, marketplace finding-roommates questions, money-companion budget questions, or wellbeing/crisis questions"
  - Honest scope — a thinking aid, not a legal lease and not legal advice; school housing rules vary and appear only as questions to verify; nothing is sent, no new contact surface, minors safety untouched, safety and belonging never paywalled
  - Saved plans stay on the device only, bounded to 20, deletable; no backend, no payments, no charges
  - Full test suite passes
---

# Roommate Agreement Planner

## What the change does

Belonging help for the home students actually live in:
"how do we split this fairly and not fight about it?"
Roommate friction — money, chores, noise, guests — is a
quiet top reason a term feels miserable, and most students
never write anything down until after the first conflict.
The student types their own facts: how many people share
(including them), total monthly rent, other shared monthly
costs (utilities, internet, supplies), the split method
(equal, or custom percents that must add to 100), which
chores need owners, a quiet-hours choice, a guest policy,
shared-space concerns, and whether a conflict already
happened. Pure logic (`roommateAgreementPlan` in
`assets/js/logic.js`) returns an exact per-person split
(shares sum to the entered total to the cent, rounding
remainder cents named with who carries them), a weekly
chore rotation suggestion, plain-language agreement
clauses generated from the choices, talk-first flags (one
person carrying much more, a zero share, no quiet hours,
unlimited guests, undecided items, no chores chosen, many
concerns, a conflict already happened), questions to
verify about their own housing rules, a copyable
conversation script (repair-first wording when a conflict
already happened), and ordered next steps. Saved plans
stay on the device only, bounded to 20.

## Why

The planner family covers money, housing-lease safety,
group projects, and campus offices, but the living
arrangement itself — the daily belonging surface — had no
page. Housing Safety checks a lease before signing and
the marketplace helps adults find roommates; neither helps
people who already share a home agree on costs, chores,
quiet hours, and guests before resentment builds. One
calm sheet with the student's own numbers turns an
awkward conversation into a copyable, fair starting point.

## How we will know it works

Logic tests cover exact split math (equal split with a
named rounding remainder, custom percents, shares summing
to the total to the cent, zero-share and unequal-burden
flags), chore rotation determinism, clauses generated
from each quiet-hours and guest choice, talk-first flags
for no quiet hours / unlimited guests / undecided items /
conflict already happened, the conversation script
placeholders and repair-first variant, per-field
validation (people bounds, custom percents must match the
people count and add to 100, unknown enum values), honest
note wording (thinking aid not a legal lease, housing
rules vary and are questions to verify, nothing sent),
door/nav/Ask routing without stealing neighbour questions
(lease/scam to housing-safety, finding roommates to the
marketplace, budget to money-companion, anxious/crisis to
wellbeing), and the local-only saved list bounded to 20.
The full suite passes and the live page serves the new
version.

## What it must not break

No new contact surface, no stranger messaging, minors
safety untouched, safety and belonging never paywalled.
This is a thinking aid, not a legal lease and not legal
advice: school housing rules, guest limits, quiet-hours
rules, occupancy, and mediation paths vary, so they appear
only as questions to verify with the housing office or
landlord — never stated as fact. Nothing is sent and no
payment moves: the script and clauses are text the
student copies and shares themselves, or not. The planner
never matches or finds roommates (that stays the adult
marketplace surface) and never rates or judges a named
person. Decluttered design: one calm page behind the
Circle door disclosure.

## Scale note (100k test)

No backend, no queries, no realtime: pure client logic
plus a bounded local list (max 20 plans on the student's
own device). No new table, index, or policy; nothing to
paginate, cache, or leak. Numbers and choices are stored
only on the device, and only if the student saves the
plan. Minors safety is untouched — no contact feature, no
stranger messaging, no data leaves the device. At 100,000
users this feature costs exactly what it costs for one.
