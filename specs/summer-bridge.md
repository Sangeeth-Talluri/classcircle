---
id: summer-bridge
title: Summer Bridge — deposit to move-in, one calm checklist
areas: [explore, summer-bridge, apply]
acceptance:
  - Pure logic returns a phased deposit-to-move-in checklist (Now / Next / Before move-in / First week), each item with why it matters and what done looks like, from college name, start date or weeks left, first-generation / international / living-at-home flags, and aid status
  - Aid verification, housing (or commute when living at home), orientation, holds, health/immunization, billing, placement, and move-in all appear; nudges change with weeks-to-start
  - Honest note: no guarantee, college deadlines are the source of truth, nothing invented about the named college
  - Pre-arrival belonging links only to existing buddies/circles surfaces — no new contact surface, minors safety untouched
  - One calm page at #/summer-bridge under the Explore door behind the curated disclosure; Ask routes summer bridge / deposited / move-in / melt questions there
  - Saved plans stay on the device only, bounded to 20, deletable; no backend, no payments
  - Full test suite passes
---

# Summer Bridge

## What the change does

A student who has deposited (paid the enrollment deposit) enters
the college name, the start date or weeks left, three simple flags
(first in family to go to college, international student, living
at home), and where their financial aid stands. Pure logic
(`summerBridgePlan` in `assets/js/logic.js`) returns one phased
checklist: Now, Next, Before move-in, First week. Each item says
what to do, why it matters, and what done looks like — aid
verification, housing or commute, orientation, holds, health and
immunization records, billing, placement, and move-in itself.
The nudge at the top changes with weeks-to-start: early means one
task a week, close means holds, aid, and billing first.

## Why

The summer between deposit and move-in is where admitted students
quietly melt away: a verification form never sent, a hold nobody
explained, a housing deadline missed, a first bill that surprises.
First-generation and international students get the least informal
warning. One calm list, in plain words, with the reason for each
step, keeps the place they already earned — without promising
anything the college itself decides.

## How we will know it works

Logic tests cover phase order and contents, each flag changing
the list (living at home swaps housing/move-in for commute;
international adds visa/arrival steps; first-generation adds a
support-office step), every aid status, weeks-to-start nudges at
the boundaries, start-date math with a fixed today, invalid input
per field, link allowlist (existing routes only), no-guarantee
wording, door/nav/Ask routing, and the local-only saved list
bounded to 20. The full suite passes and the live page serves
the new version.

## What it must not break

No new contact surface: belonging steps point only at the
existing buddies and circles surfaces with their mutual-accept
and minors gates unchanged; roommate steps go through the
college's own housing portal, never open messaging here. No fake
functionality and no invented facts about the named college —
deadlines, amounts, and requirements are the college's to state,
and the sheet says so. No backend writes, no payments, safety
and belonging never paywalled, decluttered design (one calm page
behind the Explore door disclosure).

## Scale note (100k test)

No backend, no queries, no realtime: pure client logic plus a
bounded local list (max 20 plans on the student's own device).
No new table, index, or policy; nothing to paginate, cache, or
leak. Minors safety is untouched — no contact feature, no
stranger messaging, no data leaves the device. At 100,000 users
this feature costs exactly what it costs for one.
