---
id: transfer-credit-planner
title: Transfer Credit Planner — track courses you hope will transfer, with your own facts in order
areas: [explore, admissions, academic]
acceptance:
  - Pure logic adds, edits, and deletes transfer-credit courses (course name/code up to 80 characters and required, where taken up to 80 characters, credits 0 to 6, grade earned A/B/C/D/F/pass-fail/in-progress/not-yet, optional target requirement up to 80 characters, status planned/taken/transcript-sent/under-review/accepted-as-elective/accepted-for-requirement/not-accepted, document checklist toggles by name only with no uploads, note up to 280 characters) in a bounded local list of at most 20 courses, with plain validation errors
  - "Credit totals come only from the student's own entries, grouped by status: accepted total (accepted as elective plus accepted for a requirement), under-review total, and not-accepted total — no transfer policy, deadline, minimum grade, or guarantee is ever invented, and what is not entered stays unknown"
  - "Readiness comes only from the document checklist count (official transcript, course syllabus, course description, catalog page), and plain flags cover an accepted claim with no official transcript marked, an in-progress grade with an accepted status, and a not-accepted course with no note explaining what was decided"
  - Ordered next steps and a copyable summary plus a registrar/advisor script built only from the student's own entries, with bracketed placeholders for anything not entered; the page is labelled a thinking aid, the receiving college decides, and no outcome is promised
  - "Secret/PII guard on add and edit, reusing the study-memory guard: course, where-taken, target-requirement, or note text that looks like a password, API key, private key, bearer token, or SSN is refused with a plain reason, the fields are cleared, and it is never stored; the guard also drops risky items when stored state is re-read"
  - "One calm page at #/transfer-credit under the Explore door behind the curated disclosure; Ask routes transfer credit / will my credits transfer / transfer courses / credit evaluation phrases there without stealing registration, admissions, or aid-appeal questions"
  - Honest scope — a thinking aid on this device only (localStorage cc-transfer-credit), every course editable and deletable; no backend, no sync, no contact or sending surface, minors safety untouched, safety and belonging never paywalled
  - Full test suite passes
---

# Transfer Credit Planner

## What the change does

A student who took courses somewhere else — another
college, a summer term, dual enrollment — often has no
single place to track what might count at the college
they are joining. The facts live in scattered notes:
which course, where it was taken, how many credits,
what grade, what requirement it might fill, and whether
anyone has actually decided yet. This adds one calm
page at `#/transfer-credit` (Explore door, behind the
curated disclosure) where the student keeps up to 20
courses in order.

Each course has a course name/code (up to 80
characters, required), where it was taken (up to 80
characters), credits (0 to 6), a grade earned — A, B,
C, D, F, pass/fail, in progress, or not yet — an
optional target requirement it might fill (up to 80
characters), a status (planned, taken, transcript
sent, under review, accepted as elective, accepted
for a requirement, not accepted), a document checklist
toggled by name only (official transcript, course
syllabus, course description, catalog page — no
uploads, ever), and a note up to 280 characters. Every
course is editable and deletable, and state stays on
the device only.

Pure logic (`transferCreditAdd`, `transferCreditEdit`,
`transferCreditDelete`, `transferCreditToggleDoc`,
`transferCreditTotals`, `transferCreditReadiness`,
`transferCreditFlags`, `transferCreditNextSteps`,
`transferCreditScript`, `transferCreditSummary` in
`assets/js/logic.js`) owns every transition and
calculation; the page only renders and stores.

## Totals, readiness, flags, script

- **Credit totals:** credits grouped by the status the
  student recorded — accepted total (accepted as
  elective plus accepted for a requirement),
  under-review total, and not-accepted total, with the
  full by-status breakdown. These are sums of the
  student's own entries, not a prediction. The
  receiving college decides what counts; ClassCircle
  does not know any college's transfer policy, minimum
  grade, or deadline and never invents one. What is
  not entered stays unknown.
- **Readiness:** how many of the four listed documents
  the student has marked ready. It is a checklist
  count, not a claim that any college requires those
  documents; the page says to check the receiving
  college's own instructions.
- **Flags:** an accepted status with no official
  transcript marked ready; an in-progress grade with
  an accepted status; a not-accepted course with no
  note recording what was decided. Each flag is plain
  and fixable.
- **Next steps:** ordered from the course's own state —
  fix a flag first, then missing documents, then ask
  the registrar or advisor through the college's own
  channel. Nothing is sent by ClassCircle.
- **Summary and script:** copyable text built only
  from the student's own entries, with bracketed
  placeholders (for example `[your full name]`)
  wherever a fact was not entered. No invented policy,
  deadline, minimum grade, or guarantee. The page is
  labelled a thinking aid: the receiving college
  decides, and no outcome is promised.

## Secret/PII guard

Add and edit refuse course, where-taken,
target-requirement, or note text that looks like a
password assignment, an API key or token shape, a
private key block, a bearer token, or an SSN —
reusing the study-memory guard
(`studyMemorySecretRisk`) — with a plain reason ("that
looks like a password — ClassCircle will not store
it"). Refused text is never written to storage and the
fields are cleared, not echoed back. Re-reading stored
state re-runs the guard and drops risky items, so a
hand-edited local store cannot smuggle a secret back
in. The guard is a safety net, not a promise. Document
checklist items are names only: no file is uploaded,
attached, or sent anywhere.

## Why

Admissions compares offers, Registration assembles
next term's classes, and Aid Appeal asks a college to
look again at money, but nothing helps a student track
courses they hope will transfer: what was taken where,
what it might fill, which documents they have, and
what has actually been decided. That gap is where a
student repeats a course they already passed, or
plans a term around credit that was never accepted.

## How we will know it works

Logic tests cover validation (course bounds,
where-taken and target-requirement bounds, credits
0–6, grade and status enums, note bounds, document
subset), the 20-course bound, credit totals by status
including the accepted, under-review, and
not-accepted totals, readiness counts, the three named
flags, ordered next steps, the summary and script
containing only entered facts plus bracketed
placeholders, the secret guard on add and edit
(refused and absent from returned state; ordinary
entries accepted), stored-state sanitising, door/nav/
Ask routing without stealing neighbour questions
(registration to registration, scholarship and aid
comparison to admissions, aid appeal to aid-appeal),
and the local-only page wiring with no-send copy. The
full suite passes.

## What it must not break

No new contact surface, no stranger messaging, minors
safety untouched, safety and belonging never
paywalled. Nothing is sent or synced: courses live in
local storage (`cc-transfer-credit`) on the student's
device, are editable and deletable, and the script is
text the student copies themselves, or not. No
invented transfer policies, deadlines, minimum
grades, or guarantees — an empty list says so plainly,
and the receiving college decides every course. The
guard must never echo the refused secret back into the
page or the script. Decluttered design: one calm page
behind the Explore door disclosure, professional
icons, no emoji as UI.

## Scale note (100k test)

No backend, no queries, no realtime: pure client logic
plus a bounded local state (max 20 courses, each with
4 document flags, on the student's own device). No new
table, index, or policy; nothing to paginate, cache,
or leak. Totals, readiness, and flag checks are
constant-time per course on the device. Minors safety
is untouched — no contact feature, no stranger
messaging, no document upload, no data leaves the
device. At 100,000 users this feature costs exactly
what it costs for one.
