# Transfer Credit Planner (v1.47.0)

One calm page at `#/transfer-credit` (Explore door,
behind the curated disclosure): track courses you hope
will transfer, with your own facts in order.

## What it does

The student keeps up to 20 courses. Each course has a
course name/code (up to 80 characters, required),
where it was taken (up to 80 characters), credits
(0 to 6), a grade earned (A, B, C, D, F, pass/fail,
in progress, not yet taken), an optional target
requirement it might fill (up to 80 characters), a
status (planned, taken, transcript sent, under
review, accepted as elective, accepted for a
requirement, not accepted), a document checklist
toggled by name only, and a note up to 280 characters.
Every course is editable and deletable.

- **Credit totals:** credits grouped by the status the
  student recorded — accepted total (accepted as
  elective plus accepted for a requirement),
  under-review total, and not-accepted total, with the
  full by-status breakdown. These are sums of the
  student's own entries, not a prediction.
- **Readiness:** how many of the four listed documents
  (official transcript, course syllabus, course
  description, catalog page) the student has marked
  ready. It is a checklist count, not a claim that any
  college requires those documents. Documents are
  names only — no uploads, ever.
- **Flags:** an accepted status with no official
  transcript marked ready; an in-progress grade with
  an accepted status; a not-accepted course with no
  note recording what was decided.
- **Next steps:** ordered from the course's own state —
  fix a flag first, then missing documents, then ask
  the registrar or advisor through the receiving
  college's own channel.
- **Summary and registrar/advisor script:** copyable
  text built only from the student's own entries, with
  bracketed placeholders for anything not entered. No
  invented policy, deadline, minimum grade, or
  guarantee.

Pure logic (`transferCreditAdd`, `transferCreditEdit`,
`transferCreditDelete`, `transferCreditToggleDoc`,
`transferCreditTotals`, `transferCreditReadiness`,
`transferCreditFlags`, `transferCreditNextSteps`,
`transferCreditScript`, `transferCreditSummary` in
`assets/js/logic.js`) owns every transition and
calculation; the page only renders and stores.

## Secret/PII guard

Add and edit refuse course, where-taken,
target-requirement, or note text that looks like a
password assignment, an API key or token shape, a
private key block, a bearer token, or an SSN —
reusing the study-memory guard
(`studyMemorySecretRisk`) — with a plain reason, and
the refused text is never stored (the fields are
cleared, not echoed back). Re-reading stored state
re-runs the guard and drops risky items, so a
hand-edited local store cannot smuggle a secret back
in. The guard is a safety net, not a promise.

## Honest scope

A thinking aid on this device only: state is bounded
to 20 courses in local storage (`cc-transfer-credit`),
every course is editable and deletable, nothing is
sent or synced, and no transfer policies, deadlines,
minimum grades, or guarantees are invented (an empty
list says so plainly, and what is not entered stays
unknown). The receiving college decides what counts
and no outcome is promised. No new contact surface,
minors safety untouched, safety and belonging never
paywalled. No backend — 100k test trivially passed.

Spec: `specs/transfer-credit-planner.md` (osf spec
gate validated via `osf validate` + `osf add`, item
registered; hand-built release, no model run).
