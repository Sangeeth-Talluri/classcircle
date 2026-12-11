---
id: study-rooms-course-exam
title: Study Rooms by course and exam date
areas: [circles, study-rooms, exams, belonging]
acceptance:
  - a dedicated Study Rooms page lists rooms for one course facing one exam date, soonest exam first, past exams last
  - creating a room reuses the existing member-only circles table (kind course, structured topic) so join/post minors gates and report auto-hide apply unchanged; no new table, no open DMs
  - duplicate rooms for the same course, exam date and college are detected and the student is pointed to join the existing room instead
  - each room shows days left and a plain session plan for the time remaining (focus topics, practice, teach-back, rest before the exam)
  - search filters rooms by course, college or name; sample/demo content stays labeled; no fake rooms are invented
  - "persona-aware: college, tutor and mentor personas get Study Rooms in nav; high schoolers reach it from Circles for class exams without any college-only framing"
  - full test suite passes; version, cache-busting and meta version move together
---

# Study Rooms by course and exam date

Roadmap feature #2 (v1.7 theme): students in the same course facing
the same exam should not have to luck into a group chat. A study
room is a small, member-only circle anchored to a course code and
an exam date, with a countdown and a simple plan for the days left.

## What the change does

`#/rooms` lists study rooms (soonest exam first), lets a
signed-in student create one for their course + exam date, join or
leave, and open the room's member-only feed (the existing circle
page) to post questions, wins and resources. Pure helpers in
`assets/js/logic.js` own the structured topic encoding, validation,
duplicate detection, sorting/filtering and the session plan, so UI
and tests agree.

Belonging and course-level study partners from week one are
the year-1 gap in the roadmap; circles already provide the safe
social core (member-only feed, guardian-consent gate for minors in
the database, report + auto-hide), so rooms add the exam anchor
without a new contact surface.

## How we will know it works

Node tests cover topic round-trip, validation (bad
course/date, past exam, contact details), duplicate detection,
sort/filter and plan phases; UI tests assert the route, nav,
create/join wiring and safety copy; full suite green; live deploy
serves the new version.

## What it must not break

Minors safety (member-only feed, guardian-consent gate, no open DMs), sample/demo labeling, persona relevance, and the 100k rules below. No payments, no fake rooms.

Scale note (100k, docs/SCALE.md): zero new tables or queries per
screen beyond the existing bounded circles list (limit 100, kind
index `circles_kind_idx`) and own-memberships read; rooms are rows
in `circles` (about 1 row per course-exam-college, not per user),
membership rows already exist; no realtime subscription is added
(the room feed reuses the per-circle filtered subscription); at
100k users the list stays one bounded, index-backed query and
search filters client-side over that bounded page. Minors gates
are inherited from circles RLS and never traded for performance.
