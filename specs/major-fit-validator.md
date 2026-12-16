---
id: major-fit-validator
title: Major Fit Validator — should I switch majors, honestly
areas: [explore, major-fit, majors]
acceptance:
  - Pure logic returns switch-cost math (credits lost, extra semesters at the entered pace, honest pace range), fit signals (interest/energy gap, course taste), and a verdict band (stay and deepen / test before switching / switch looks worth it / not enough signal) that is a thinking aid, never a promise
  - Salary figures are only ever student-entered, labelled as entered by the student with a source to verify — never invented, and never enough on their own to drive the verdict
  - "Honest note: no guarantee, the college degree audit and advisor are the source of truth, nothing sent anywhere"
  - Test-before-you-switch checklist and advisor questions; links only to existing majors/professions/career/office-hours/academic routes — no new contact surface, minors safety untouched
  - "One calm page at #/major-fit under the Explore door behind the curated disclosure; Ask routes major fit / switch majors / wrong major / major regret questions there"
  - Saved plans stay on the device only, bounded to 20, deletable; no backend, no payments
  - Full test suite passes
---

# Major Fit Validator

## What the change does

A student wondering about their major enters the current major, an
optional alternative, credits completed, credits that would count
toward the alternative, credits per semester, semesters left,
interest and energy ratings (1–5) for both sides, course-taste
checks (liked the core courses? would take more?), optional
student-entered salary figures for both sides, and their reason
for considering a switch. Pure logic (`majorFitPlan` in
`assets/js/logic.js`) returns the switch-cost math (credits lost,
extra semesters at the entered pace, an honest range for a slower
or faster pace), the fit signals behind it, one verdict band —
stay and deepen, test before switching, switch looks worth it,
or not enough signal — a test-before-you-switch checklist, and
questions to take to an advisor.

## Why

Major regret is common and usually an information failure, not a
character failure: students switch late, lose credits they did not
know they would lose, or stay miserable because nobody showed
them the cost of either path. One calm sheet that puts the credit
math next to the interest signal — and refuses to decide for
them — makes the advisor conversation concrete instead of
anxious.

## How we will know it works

Logic tests cover the switch-cost math at the boundaries (no
credits lost, all credits lost, unknown counting credits), extra
semesters and the pace range, every verdict band and what moves
a student between bands, salary never driving the verdict alone,
invalid input per field (negative credits, counting more than
completed, pace of zero, ratings out of range, same major both
sides), link allowlist (existing routes only), no-guarantee
wording, door/nav/Ask routing, and the local-only saved list
bounded to 20. The full suite passes and the live page serves
the new version.

## What it must not break

No new contact surface: talking to students in the alternative
major goes through the existing circles/buddies surfaces with
their mutual-accept and minors gates unchanged. No fake
functionality and no invented facts — salary numbers are only
what the student typed, labelled as such with a source to
verify, and the college degree audit and advisor are named as
the source of truth for what actually counts. No backend
writes, no payments, safety and belonging never paywalled,
decluttered design (one calm page behind the Explore door
disclosure).

## Scale note (100k test)

No backend, no queries, no realtime: pure client logic plus a
bounded local list (max 20 plans on the student's own device).
No new table, index, or policy; nothing to paginate, cache, or
leak. Minors safety is untouched — no contact feature, no
stranger messaging, no data leaves the device. At 100,000 users
this feature costs exactly what it costs for one.
