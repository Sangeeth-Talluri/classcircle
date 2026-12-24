---
id: registration-planner
title: Registration Planner — will my classes fit, and what is my backup if a section fills
areas: [learn, registration, academic]
acceptance:
  - Pure logic adds, edits, and deletes planned courses (code/name up to 80 characters, credits 0-6, priority must/want/backup, meeting days a subset of Mon-Sun, optional start/end time HH:MM, optional section note) in a bounded local list of at most 12 courses, with plain validation errors
  - "Time-conflict detection between must/want courses that share a meeting day with overlapping times; touching times (one ends when the next starts) are not conflicts, different days are not conflicts, and backup courses are excluded from conflicts but still shown"
  - Total credits for must plus want courses with a plain light/typical/heavy load label and an honest note to check the school's own credit limit — no invented school rule, deadline, or seat count
  - "A before-you-register checklist (holds cleared, advisor PIN/meeting, cart built, backup section for each must-have, registration window time noted) as toggleable state, plus a copyable plain-text summary built only from the student's own entries"
  - "Secret/PII guard on add and edit, reusing the study-memory guard pattern: text that looks like a password, API key, private key, bearer token, or SSN is refused with a plain reason and is never stored; the guard also drops risky items when stored state is re-read"
  - "One calm page at #/registration under the Learn door behind the curated disclosure; Ask routes registration / register for classes / add drop / waitlist / class schedule conflict there without stealing course-drop, academic, or focus questions"
  - Honest scope — a planning aid on this device only, every course editable and deletable; no backend, no sync, no contact surface, minors safety untouched, safety and belonging never paywalled
  - Full test suite passes
---

# Registration Planner

## What the change does

Registration week asks two questions at once: will my
classes fit together, and what is my backup if a section
fills? Students answer them in scattered notes and
discover a time clash only when the cart rejects it. This
adds one calm page at `#/registration` (Learn door, behind
the curated disclosure) where the student lists the
courses they plan to take.

Each planned course has a code or name (up to 80
characters), credits (0–6), a priority — must-have, want,
or backup — meeting days (any subset of Mon–Sun), an
optional start and end time (`HH:MM`), and an optional
section note. The list is bounded to 12 courses, every
course is editable and deletable, and state stays on the
device only.

Pure logic (`registrationAdd`, `registrationEdit`,
`registrationDelete`, `registrationConflicts`,
`registrationLoad`, `registrationToggleCheck`,
`registrationSummary` in `assets/js/logic.js`) owns every
transition and calculation; the page only renders and
stores.

## Conflicts, credits, checklist

- **Conflicts:** two must-have or want courses that share
  a meeting day and whose times overlap are flagged by
  name, day, and overlapping window. Touching times (one
  ends exactly when the next starts) are not conflicts.
  Backup courses never create conflicts — they are the
  fallback if a section fills — but they are listed
  alongside. Courses without days or times cannot be
  checked, and the page says so plainly.
- **Credits:** total credits count must-have plus want
  courses (backups excluded), with a plain
  light / typical / heavy label. The label is a rough
  guide only; the page tells the student to check their
  school's own credit limit and full-time rules, because
  ClassCircle does not know them. No school rule is
  invented.
- **Checklist:** holds cleared, advisor PIN/meeting done,
  cart built, a backup section noted for each must-have,
  and the registration window time noted — toggleable
  state the student controls. No deadline or seat count
  is invented; the window time is whatever the student
  was told by their school.
- **Summary:** a copyable plain-text summary built only
  from the student's own entries, conflicts, credits,
  and checklist state.

## Secret/PII guard

Add and edit refuse a name or section note that looks
like a password assignment, an API key or token shape, a
private key block, a bearer token, or an SSN — reusing
the study-memory guard pattern — with a plain reason
("that looks like a password — ClassCircle will not
store it"). An advisor PIN is exactly the kind of thing
a student might paste into a note, so the checklist
records only that the PIN step is done, never the PIN
itself, and the page says so. Refused text is never
written to storage, and re-reading stored state drops
anything risky, so a hand-edited local store cannot
smuggle a secret back in. The guard is a safety net, not
a promise.

## Why

Academic Hub tracks assignments once classes exist, and
Course Drop helps decide whether to leave a class, but
nothing helps assemble next term's set before
registration opens: fit, total load, and a named backup
for each must-have. That is the moment a small clash or
a full section costs a student a required course.

## How we will know it works

Logic tests cover validation (name bounds, credits 0–6,
priority enum, day subset, time format and ordering,
section-note bounds), conflicts (overlap flagged,
touching times clean, backup excluded, different days
clean, missing times unchecked), credits and load
labels at the boundaries, checklist toggling, the
summary containing only entered courses, the secret
guard (password, API key shapes, SSN refused and absent
from returned state; ordinary course entries accepted),
stored-state sanitising, the 12-course bound,
door/nav/Ask routing without stealing neighbour
questions (drop a class to course-drop, timetable to
academic, weekly planner to focus), and the local-only
page wiring. The full suite passes.

## What it must not break

No new contact surface, no stranger messaging, minors
safety untouched, safety and belonging never paywalled.
Nothing is sent or synced: the plan lives in local
storage on the student's device, is editable and
deletable, and the summary is text the student copies
themselves, or not. No invented courses, deadlines,
seat counts, or school rules — an empty plan says so
plainly. The guard must never echo the refused secret
back into the page or the summary. Decluttered design:
one calm page behind the Learn door disclosure,
professional icons, no emoji as UI.

## Scale note (100k test)

No backend, no queries, no realtime: pure client logic
plus a bounded local state (max 12 courses and 5
checklist flags on the student's own device). No new
table, index, or policy; nothing to paginate, cache, or
leak. Conflict checking is at most 66 course pairs on
the device. Minors safety is untouched — no contact
feature, no stranger messaging, no data leaves the
device. At 100,000 users this feature costs exactly
what it costs for one.
