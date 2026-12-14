---
id: grade-rescue-plan
title: Grade Rescue Plan — honest math and a calm way back
areas: [learn, grade-rescue]
acceptance:
  - Pure logic returns one rescue sheet: needed average on remaining work in secured / reachable / out-of-reach / missed states, never promising a grade
  - Out of reach reframes plainly: best reachable finish, protect other courses, talk to instructor/advisor before option deadlines
  - Week-by-week plan weakest topic first, interleaved, weakest revisited weekly, light final days; this-week checklist; links only to existing help surfaces
  - One calm page at #/grade-rescue under the Learn door behind the curated disclosure; link from Academic Hub grades; Ask routes failing/raise-my-grade questions there
  - Saved sheets stay on the device only, bounded to 20, deletable; no backend, no payments, no new contact surface
  - Full test suite passes
---

# Grade Rescue Plan

## What
A student who is behind enters the course, points earned/possible,
points still to come, a target percent, days left, and up to five
weak topics (prefilled from their own practice weak topics when
signed in). Pure logic (`gradeRescuePlan`, reusing `gradeForecast`)
returns one rescue sheet: the honest math, a week-by-week plan, a
this-week checklist, and links to help that already exists
(rooms, tutors, office-hours prep, practice questions, focus).

## Why
"Am I going to fail?" is the question students ask alone at 2am.
The forecast already existed inside Academic Hub, but a number is
not a plan, and nobody shows the out-of-reach case kindly: the
best finish still open, protecting other courses, and talking to
an instructor/advisor while options (incomplete, retake,
withdrawal) are still open. Honest math plus next steps, in plain
words, with no promised grade.

## How we know
Logic tests cover secured / reachable / out-of-reach / missed
(zero remaining), invalid input per field, plan ordering and
bounds, topic cap/dedupe, no-promise wording in every state,
link allowlist, door/nav/Ask routing and the declutter budget;
the full suite passes and the live page serves the new version.

## Scale note (100k test)
No backend, no queries, no realtime: pure client logic plus a
bounded local list (max 20 sheets on the student's own device).
The only read is the signed-in student's own attempts/topics for
weak-topic prefill — existing owner-only rows, no new table,
index, or policy. Nothing to paginate or leak; minors safety is
untouched — no contact feature, no stranger messaging, no data
leaves the device.
