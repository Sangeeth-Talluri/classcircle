# Degree Progress Planner (v1.48.0)

One calm page at `#/degree-progress` (Learn door, behind the
curated disclosure) answering "am I on track?" from the
student's own degree-audit numbers. Semester planner covers
this term, Major Fit covers switching, Transfer Credit covers
courses taken elsewhere; this holds the whole-degree picture.

## What it does

- Up to 16 requirement categories copied by the student from
  their own degree audit or catalog: name (80 chars), kind
  (general education / major / minor / elective / other),
  credits required, done, and in progress (each 0–200), and a
  note (280 chars). Every category editable and deletable.
- Remaining credits (required − done, and after in-progress
  credits, never below zero) and percent done per category
  and in total — arithmetic on entered numbers only.
- Plain flags: done above required; done + in-progress above
  required; still remaining with no note.
- Ordered next steps per category, a copyable summary, and a
  copyable advisor script built only from entered facts with
  bracketed placeholders. Nothing is sent.
- Secret/PII guard (study-memory guard): password / API key /
  private key / bearer token / SSN shapes in name or note are
  refused, fields cleared, never stored; re-reading stored
  state drops risky items. A safety net, not a promise.

## Honest scope

A thinking aid on this device only (`cc-degree-progress`).
ClassCircle does not know any college's requirements and
never invents them; the degree audit and advisor are the
source of truth. No graduation outcome is promised. No
backend, sync, contact, or sending surface; minors safety
untouched; safety and belonging never paywalled. Local-only
bounded state — the 100k scale test is trivially passed
(zero queries, zero realtime).

Hand-built release; spec in `specs/degree-progress-planner.md`
(osf spec gate: `osf validate` ok for this spec, `osf add`
registered; no model run).
