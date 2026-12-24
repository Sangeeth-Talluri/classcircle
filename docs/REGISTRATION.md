# Registration Planner (v1.45.0)

One calm page at `#/registration` (Learn door, behind
the curated disclosure): will my classes fit, and what
is my backup if a section fills?

## What it does

The student lists planned courses — code or name (up to
80 characters), credits (0–6), priority (must-have,
want, backup), meeting days (any subset of Mon–Sun),
optional start/end time (`HH:MM`), and an optional
section note — in a bounded local list of at most 12
courses. Every course is editable and deletable.

- **Time conflicts:** must-have and want courses that
  share a day with overlapping times are flagged by
  name, day, and overlapping window. Touching times
  (one ends when the next starts) are not conflicts.
  Backup courses never conflict — they are the fallback
  if a section fills — but they are listed alongside.
  Courses without days or times cannot be checked, and
  the page says so.
- **Credits:** the total counts must-have plus want
  courses (backups excluded), with a plain
  light / typical / heavy label. The label is a rough
  guide only — the page tells the student to check
  their school's own credit limit and full-time rules.
  No school rule is invented.
- **Before-you-register checklist:** holds cleared,
  advisor PIN/meeting done, cart built, a backup
  section noted for each must-have, and the
  registration window time noted — toggleable state.
  No deadline or seat count is invented; the window
  time is whatever the school told the student.
- **Summary:** a copyable plain-text summary built only
  from the student's own entries, conflicts, credits,
  and checklist state.

Pure logic (`registrationAdd`, `registrationEdit`,
`registrationDelete`, `registrationConflicts`,
`registrationLoad`, `registrationToggleCheck`,
`registrationSummary` in `assets/js/logic.js`) owns
every transition and calculation; the page only renders
and stores.

## Secret/PII guard

Add and edit refuse a name or section note that looks
like a password assignment, an API key or token shape,
a private key block, a bearer token, or an SSN —
reusing the study-memory guard pattern — with a plain
reason, and the refused text is never stored (the
fields are cleared, not echoed back). An advisor PIN is
exactly what a student might paste into a note, so the
checklist records only that the PIN step is done, never
the PIN itself. Re-reading stored state re-runs the
guard, so a hand-edited local store cannot smuggle a
secret back in. The guard is a safety net, not a
promise.

## Honest scope

A planning aid on this device only: state is bounded to
12 courses in local storage, every course is editable
and deletable, nothing is sent or synced, and no
courses, deadlines, seat counts, or school rules are
invented (an empty plan says so plainly). It does not
register the student for anything and cannot see real
section availability. No new contact surface, minors
safety untouched, safety and belonging never
paywalled. No backend — 100k test trivially passed.

Spec: `specs/registration-planner.md` (osf spec gate
validated via `osf validate` + `osf add`, item
registered; hand-built release, no model run).
