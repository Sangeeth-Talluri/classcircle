# Study Memory Inbox (v1.44.0)

One calm page at `#/study-memory` (Learn door, behind
the curated disclosure): capture quick notes in
seconds, decide later.

## What it does

The student captures a loose end — a category (class,
deadline, idea, question), short text (up to 280
characters), and an optional course. It lands in the
inbox. Once a week, the review flow walks the inbox:

- **promote** what still matters to the active list;
- **archive** what is done or superseded;
- **restore** or **delete** anything, **edit** any
  note in place, and clear all archived notes in one
  tap;
- counts show inbox / active / archived at a glance;
- a simple log records each move (action, category,
  date — never the note text), bounded to 50 entries;
- a copyable weekly summary is built only from the
  student's own notes and moves.

Pure logic (`studyMemoryCapture`,
`studyMemoryReview`, `studyMemoryEdit`,
`studyMemoryCounts`, `studyMemoryWeeklySummary` in
`assets/js/logic.js`) owns every transition; the page
only renders and stores.

## Secret/PII guard

Capture and edit refuse text that looks like a
password assignment, an API key or token shape, a
private key block, a bearer token, or an SSN, with a
plain reason, and the refused text is never stored
(the field is cleared, not echoed back). Re-reading
stored state re-runs the guard, so a hand-edited
local store cannot smuggle a secret back in. The
guard is a safety net, not a promise — the page says
plainly never to put passwords or ID numbers in
notes; those belong in a password manager.

## Honest scope

A private thinking aid on this device only: state is
bounded to 50 notes in local storage, every note is
editable and deletable, nothing is sent or synced,
no invented or sample notes (an empty inbox says so
plainly), no new contact surface, minors safety
untouched, safety and belonging never paywalled.
No backend — 100k test trivially passed.

Spec: `specs/study-memory-inbox.md` (osf spec gate
validated via `osf validate` + `osf add`; hand-built
release, no model run).
