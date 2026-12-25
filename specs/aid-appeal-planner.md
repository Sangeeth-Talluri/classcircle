---
id: aid-appeal-planner
title: Financial Aid Appeal Planner — ask a college to look again, with your own facts in order
areas: [explore, admissions, money]
acceptance:
  - Pure logic adds, edits, and deletes college aid appeals (college name up to 80 characters and required, appeal type changed-circumstances/competing-offer/error-correction/special-circumstance, optional current net cost per year and additional aid requested per year as non-negative dollar amounts, optional student-entered deadline date, status drafting/gathering-documents/submitted/waiting/decision-received, document checklist toggles by name only with no uploads, circumstance note up to 280 characters) in a bounded local list of at most 6 appeals, with plain validation errors
  - "Remaining-gap math is current net cost minus additional aid requested; when either amount is not entered the gap stays unknown and is labelled unknown — no amount, deadline, policy, or success rate is ever invented"
  - "Readiness comes only from the document checklist (tax return, recent pay stubs, medical bills, job-loss proof, other college's offer letter, household change proof), days-to-deadline only from the student's own entered date, and plain flags cover a competing-offer appeal without the other-offer document marked, a passed entered deadline, and a submitted appeal with no documents marked"
  - Ordered next steps and a copyable appeal-letter script built only from the student's own entries, with bracketed placeholders for anything not entered; the page is labelled a thinking aid, the college decides, and no outcome is promised
  - "Secret/PII guard on add and edit, reusing the study-memory guard: college name or circumstance note that looks like a password, API key, private key, bearer token, or SSN is refused with a plain reason, the fields are cleared, and it is never stored; the guard also drops risky items when stored state is re-read"
  - "One calm page at #/aid-appeal under the Explore door behind the curated disclosure; Ask routes aid appeal / appeal my financial aid / reconsider my aid / competing offer phrases there without stealing scholarship, money-companion, or admissions questions"
  - Honest scope — a thinking aid on this device only (localStorage cc-aid-appeal), every appeal editable and deletable; no backend, no sync, no contact or sending surface, minors safety untouched, safety and belonging never paywalled
  - Full test suite passes
---

# Financial Aid Appeal Planner

## What the change does

An aid offer can be wrong for a student's real life: a
parent lost a job, a medical bill landed, another college
offered more, or the form simply has an error. Students
often do not know an appeal is even a thing they can ask
for, and the facts they need live in scattered notes.
This adds one calm page at `#/aid-appeal` (Explore door,
behind the curated disclosure) where the student keeps
up to 6 college appeals in order.

Each appeal has a college name (up to 80 characters,
required), an appeal type — changed circumstances,
competing offer, error correction, or special
circumstance — optional current net cost per year and
additional aid requested per year (non-negative dollar
amounts), an optional deadline date the student enters
themselves, a status (drafting, gathering documents,
submitted, waiting, decision received), a document
checklist toggled by name only (tax return, recent pay
stubs, medical bills, job-loss proof, other college's
offer letter, household change proof — no uploads, ever),
and a circumstance note up to 280 characters. Every
appeal is editable and deletable, and state stays on the
device only.

Pure logic (`aidAppealAdd`, `aidAppealEdit`,
`aidAppealDelete`, `aidAppealToggleDoc`, `aidAppealGap`,
`aidAppealReadiness`, `aidAppealDaysToDeadline`,
`aidAppealFlags`, `aidAppealNextSteps`,
`aidAppealScript` in `assets/js/logic.js`) owns every
transition and calculation; the page only renders and
stores.

## Gap, readiness, flags, script

- **Remaining gap:** current net cost minus additional
  aid requested. If either amount is not entered, the
  gap is unknown and says so — unknown stays unknown.
  No amount is invented.
- **Readiness:** how many of the six listed documents
  the student has marked ready. It is a checklist count,
  not a claim that any college requires those documents;
  the page says to check the college's own instructions.
- **Deadline:** days remaining only from the date the
  student entered. ClassCircle does not know any
  college's appeal deadline or policy and never invents
  one.
- **Flags:** a competing-offer appeal without the other
  college's offer letter marked; an entered deadline that
  has passed; a submitted appeal with no documents
  marked; a requested amount larger than the entered net
  cost. Each flag is plain and fixable.
- **Next steps:** ordered from the appeal's own state —
  deadline first, then missing documents, then review
  and submit through the college's own channel. Nothing
  is sent by ClassCircle.
- **Appeal-letter script:** copyable text built only
  from the student's own entries, with bracketed
  placeholders (for example `[your full name]`) wherever
  a fact was not entered. No invented circumstance,
  amount, deadline, policy, or success rate. The page is
  labelled a thinking aid: the college decides, and no
  outcome is promised.

## Secret/PII guard

Add and edit refuse a college name or circumstance note
that looks like a password assignment, an API key or
token shape, a private key block, a bearer token, or an
SSN — reusing the study-memory guard
(`studyMemorySecretRisk`) — with a plain reason ("that
looks like a password — ClassCircle will not store it").
Refused text is never written to storage and the fields
are cleared, not echoed back. Re-reading stored state
re-runs the guard and drops risky items, so a
hand-edited local store cannot smuggle a secret back in.
The guard is a safety net, not a promise. Document
checklist items are names only: no file is uploaded,
attached, or sent anywhere.

## Why

Admissions compares aid offers and Money Companion plans
weekly spending, but nothing helps a student ask one
college to look again with their facts in order: what
changed, what it costs now, what they are asking for,
which documents they have, and what to say. That is the
moment a family quietly gives up on a college they could
have afforded.

## How we will know it works

Logic tests cover validation (college bounds, type and
status enums, non-negative optional amounts, deadline
date format, note bounds, document subset), the
6-appeal bound, gap math including unknown-stays-unknown
and requested-above-net-cost, readiness counts,
days-to-deadline (future, today, passed, none entered),
the three named flags, ordered next steps, the script
containing only entered facts plus bracketed
placeholders, the secret guard on add and edit (refused
and absent from returned state; ordinary entries
accepted), stored-state sanitising, door/nav/Ask routing
without stealing neighbour questions (scholarship to
admissions, budget to money-companion, aid comparison to
admissions), and the local-only page wiring with no-send
copy. The full suite passes.

## What it must not break

No new contact surface, no stranger messaging, minors
safety untouched, safety and belonging never paywalled.
Nothing is sent or synced: appeals live in local storage
(`cc-aid-appeal`) on the student's device, are editable
and deletable, and the script is text the student copies
themselves, or not. No invented deadlines, policies,
amounts, or success rates — an empty list says so
plainly, and the college decides every appeal. The guard
must never echo the refused secret back into the page or
the script. Decluttered design: one calm page behind the
Explore door disclosure, professional icons, no emoji
as UI.

## Scale note (100k test)

No backend, no queries, no realtime: pure client logic
plus a bounded local state (max 6 appeals, each with 6
document flags, on the student's own device). No new
table, index, or policy; nothing to paginate, cache, or
leak. Gap, readiness, and flag checks are constant-time
per appeal on the device. Minors safety is untouched —
no contact feature, no stranger messaging, no document
upload, no data leaves the device. At 100,000 users this
feature costs exactly what it costs for one.
