---
id: commuter-planner
title: Commuter Student Planner — plan my commute from my own entered facts
areas: [explore, wellbeing]
acceptance:
  - Pure logic adds, edits, and deletes commute plans (route name up to 80 characters and required, mode drive/bus/train/walk/bike/mixed/other, optional one-way minutes, optional days per week, optional monthly cost the student enters, status planning/testing/settled/needs-change, optional student-entered review date, checklist toggles by name only, note up to 280 characters) in a bounded local list of at most 8 plans, with plain validation errors
  - "Computed only from entered facts: weekly commute minutes (one-way minutes times two times days per week, only when both are entered), monthly cost total across plans (only costs the student entered), readiness as the checklist count, and days to the entered review date; unknown stays unknown and no live transit data, schedule, price, or pass rule is ever invented or fetched"
  - "Plain flags cover no backup route checked while a plan is being tested or settled, a long one-way commute over the stated 60-minute threshold, an entered review date that has passed, and a settled plan without a leave-by time marked"
  - Ordered next steps and a copyable summary plus a transit or parking office script built only from the student's own entries, with bracketed placeholders for anything not entered; the page is labelled a thinking aid, nothing is sent, and no outcome is promised
  - "Secret/PII guard on add and edit, reusing the study-memory guard: route name or note text that looks like a password, API key, private key, bearer token, or SSN is refused with a plain reason, the fields are cleared, and it is never stored; the guard also drops risky items when stored state is re-read"
  - "One calm page at #/commute-plan under the Explore door behind the curated disclosure, in guest, high-school, and college persona nav (commuting is for every student); Ask routes commute / bus pass / parking pass / getting to campus phrases there without stealing housing or campus-offices questions"
  - Honest scope — a thinking aid on this device only (localStorage cc-commute-plan), every plan editable and deletable; no backend, no sync, no live transit data, no contact or sending surface, minors safety untouched, safety and belonging never paywalled
  - Full test suite passes
---

# Commuter Student Planner

## What the change does

Campus Offices can point to the transit or parking office, and
Money Companion can budget around travel, but nothing holds the
actual commute plan: which route, how long it takes, what it
costs the student each month, what is checked, and when to
review it. This adds one calm page at `#/commute-plan` (Explore
door, behind the curated disclosure; guest, high-school, and
college persona nav — commuting is for every student) where the
student keeps up to 8 commute plans from their own entered
facts.

Each plan has a route name (up to 80 characters, required), a
mode (drive, bus, train, walk, bike, mixed, other), optional
one-way minutes, optional days per week, an optional monthly
cost the student enters themselves, a status (planning,
testing, settled, needs change), an optional student-entered
review date, checklist toggles by name only, and a note up to
280 characters. Every plan is editable and deletable, and state
stays on the device only.

**No live transit data, schedules, prices, or pass rules are
ever fetched or invented.** Minutes, days, and costs are only
what the student typed; anything not entered stays unknown.

Pure logic (`commutePlanAdd`, `commutePlanEdit`,
`commutePlanDelete`, `commutePlanToggleCheck`,
`commutePlanWeeklyMinutes`, `commutePlanTotals`,
`commutePlanReadiness`, `commutePlanDaysToReview`,
`commutePlanFlags`, `commutePlanNextSteps`,
`commutePlanScript`, `commutePlanSummary` in
`assets/js/logic.js`) owns every transition and calculation;
the page only renders and stores.

## Math, flags, steps, script

- **Weekly commute minutes:** one-way minutes × 2 × days per
  week, only when the student entered both; otherwise unknown.
  The round-trip assumption is stated wherever the number
  shows.
- **Monthly cost total:** the sum of monthly costs the student
  entered across plans, labelled with how many plans carry a
  cost. A plan with no cost entered is never treated as free.
- **Readiness:** only the checklist count (checked the transit
  or parking schedule myself, backup route, parking or transit
  pass sorted by name only, leave-by time set, weather plan,
  tried the route once). It does not claim any office requires
  every item.
- **Days to review:** only from the student's own entered date.
- **Flags:** no backup route checked while testing or settled;
  one-way commute over the stated 60-minute threshold; entered
  review date passed; settled without a leave-by time marked.
- **Next steps and script:** ordered steps per plan and a
  copyable summary plus a transit/parking office script built
  only from entered facts, bracketed placeholders for anything
  missing. The student asks through their own channel; nothing
  is sent and no one is contacted by ClassCircle.

## How we will know it works

- Node tests cover catalogues and bounds, add/edit/delete,
  checklist toggles, validation, weekly-minutes and
  monthly-cost math from entered facts only, readiness,
  review-date math, flags, next steps, script and summary
  contents, the secret/PII guard on add, edit, and re-read,
  Ask routing without stealing neighbouring questions,
  door/persona placement, and version refs. Python tests cover
  the shipped files, wiring, and honest labels.
- The full suite passes: `python3 -m unittest discover tests`
  and `node --test tests/*.mjs`.
- After push, the live site serves the new version.

## What it must not break

- No invented schedules, prices, pass rules, or deadlines; no
  live transit data; unknown stays unknown.
- No backend, sync, contact, or sending surface; minors safety
  and existing routes untouched; safety and belonging never
  paywalled.
- Scale note: local-only state, at most 8 plans on the device,
  zero queries per screen, zero realtime cost; the 100k test is
  trivially passed because nothing leaves the device.
