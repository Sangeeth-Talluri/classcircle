---
id: study-memory-inbox
title: Study Memory Inbox — capture quick notes, weekly review, local-only
areas: [learn, study-memory, focus]
acceptance:
  - Pure logic captures a quick student note (category class/deadline/idea/question, text up to 280 characters, optional course) into an inbox, and a weekly review promotes durable items to an active list, archives done or superseded ones, restores or deletes items, and keeps a simple bounded log of those moves
  - "Secret/PII guard on capture and edit: text that looks like a password, API key, private key, bearer token, or SSN is refused with a plain reason and is never stored; the guard also drops risky items when stored state is re-read"
  - "One calm page at #/study-memory under the Learn door behind the curated disclosure; Ask routes study memory / memory inbox / capture a note / weekly review / organize my notes there without stealing wellbeing journal, focus weekly planner, books shared notes, marketplace notes buying, or journey weekly summary questions"
  - Counts for inbox/active/archived and a copyable weekly summary built only from the student's own items and log; no invented notes, dates, or advice
  - Honest scope — a private thinking aid on this device only, bounded to 50 items, every item editable and deletable, archived items clearable in one tap; no backend, no sync, no contact surface, minors safety untouched, safety and belonging never paywalled
  - Full test suite passes
---

# Study Memory Inbox

## What the change does

Students collect loose ends all week — a thing the
professor said, a deadline mentioned in passing, an idea,
a question to ask — and lose them across notebooks and
chat threads. This adds one calm page at `#/study-memory`
(Learn door, behind the curated disclosure) with a simple
two-tier habit: capture first, decide later.

The student captures a quick note: a category (class,
deadline, idea, question), short text, and an optional
course. It lands in the inbox. Once a week, the review
flow walks the inbox: promote what still matters to the
active list, archive what is done or superseded, restore
or delete anything, and edit any item in place. Counts
show inbox / active / archived at a glance, a simple log
records each move (action, category, time — never the
note text), and a copyable weekly summary is built only
from the student's own items.

Pure logic (`studyMemoryCapture`, `studyMemoryReview`,
`studyMemoryEdit`, `studyMemoryCounts`,
`studyMemoryWeeklySummary` in `assets/js/logic.js`)
owns every transition; the page only renders and stores.
State stays on the device only, bounded to 50 items and
50 log entries.

## Secret/PII guard

Capture and edit refuse text that looks like a password
assignment, an API key or token shape, a private key
block, a bearer token, or an SSN, with a plain reason
("that looks like a password — ClassCircle will not
store it"). The refused text is never written to storage,
and re-reading stored state drops anything risky, so a
hand-edited local store cannot smuggle a secret back in.
The guard is a safety net, not a promise: the page says
plainly never to put passwords or ID numbers in notes.

## Why

Academic Hub tracks assignments and Focus plans the week,
but neither is a low-friction capture inbox with a weekly
consolidation step. The gap is the raw note taken in ten
seconds between classes, and the five-minute review that
turns a pile of raw notes into a short active list.
Without the review, capture tools become another pile;
without capture, the review has nothing to work on.

## How we will know it works

Logic tests cover capture validation (category enum,
text bounds, course bounds), the secret guard (password,
API key shapes, private key, bearer token, SSN refused
and absent from returned state; ordinary study notes
with numbers and dates accepted), promote/archive/
restore/delete/edit transitions with log entries, the
50-item bound refusing further capture, counts, the
weekly summary containing only entered items, stored-
state sanitising, door/nav/Ask routing without stealing
neighbour questions (journal to wellbeing, weekly
planner to focus, shared notes to books, weekly summary
to journey), and the local-only page wiring. The full
suite passes and the live page serves the new version.

## What it must not break

No new contact surface, no stranger messaging, minors
safety untouched, safety and belonging never paywalled.
Nothing is sent or synced: notes live in local storage
on the student's device, are editable and deletable, and
the summary is text the student copies themselves, or
not. No invented notes or sample data — an empty inbox
says so plainly. The guard must never echo the refused
secret back into the page, the log, or the summary.
Decluttered design: one calm page behind the Learn door
disclosure, professional icons, no emoji as UI.

## Scale note (100k test)

No backend, no queries, no realtime: pure client logic
plus a bounded local state (max 50 items, max 50 log
entries on the student's own device). No new table,
index, or policy; nothing to paginate, cache, or leak.
Minors safety is untouched — no contact feature, no
stranger messaging, no data leaves the device. At
100,000 users this feature costs exactly what it costs
for one.
