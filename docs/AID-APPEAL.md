# Financial Aid Appeal Planner (v1.46.0)

One calm page at `#/aid-appeal` (Explore door, behind
the curated disclosure): ask a college to look again,
with your own facts in order.

## What it does

The student keeps up to 6 college appeals. Each appeal
has a college name (up to 80 characters, required), an
appeal type (changed circumstances, competing offer,
error correction, special circumstance), optional
current net cost per year and additional aid requested
per year (non-negative dollar amounts), an optional
deadline date the student enters themselves, a status
(drafting, gathering documents, submitted, waiting,
decision received), a document checklist toggled by
name only, and a circumstance note up to 280
characters. Every appeal is editable and deletable.

- **Remaining gap:** current net cost minus additional
  aid requested. If either amount is not entered, the
  gap is unknown and says so — unknown stays unknown,
  nothing is estimated.
- **Readiness:** how many of the six listed documents
  (tax return, recent pay stubs, medical bills,
  job-loss proof, other college's offer letter,
  household change proof) the student has marked ready.
  It is a checklist count, not a claim that any college
  requires those documents. Documents are names only —
  no uploads, ever.
- **Deadline:** days remaining only from the date the
  student entered. ClassCircle does not know any
  college's appeal deadline or policy and never
  invents one.
- **Flags:** a competing-offer appeal without the other
  college's offer letter marked; an entered deadline
  that has passed; a submitted appeal with no documents
  marked; a requested amount larger than the entered
  net cost.
- **Next steps:** ordered from the appeal's own state —
  deadline first, then missing documents, then review
  and submit through the college's own channel.
- **Appeal-letter script:** copyable text built only
  from the student's own entries, with bracketed
  placeholders for anything not entered. No invented
  circumstance, amount, deadline, policy, or success
  rate.

Pure logic (`aidAppealAdd`, `aidAppealEdit`,
`aidAppealDelete`, `aidAppealToggleDoc`, `aidAppealGap`,
`aidAppealReadiness`, `aidAppealDaysToDeadline`,
`aidAppealFlags`, `aidAppealNextSteps`,
`aidAppealScript` in `assets/js/logic.js`) owns every
transition and calculation; the page only renders and
stores.

## Secret/PII guard

Add and edit refuse a college name or circumstance note
that looks like a password assignment, an API key or
token shape, a private key block, a bearer token, or an
SSN — reusing the study-memory guard
(`studyMemorySecretRisk`) — with a plain reason, and the
refused text is never stored (the fields are cleared,
not echoed back). Re-reading stored state re-runs the
guard and drops risky items, so a hand-edited local
store cannot smuggle a secret back in. The guard is a
safety net, not a promise.

## Honest scope

A thinking aid on this device only: state is bounded to
6 appeals in local storage (`cc-aid-appeal`), every
appeal is editable and deletable, nothing is sent or
synced, and no deadlines, policies, amounts, or success
rates are invented (an empty list says so plainly). The
college decides every appeal and no outcome is
promised. No new contact surface, minors safety
untouched, safety and belonging never paywalled. No
backend — 100k test trivially passed.

Spec: `specs/aid-appeal-planner.md` (osf spec gate
validated via `osf validate` + `osf add`, item
registered; hand-built release, no model run).
