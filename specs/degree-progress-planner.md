---
id: degree-progress-planner
title: Degree Progress Planner — am I on track, from my own degree-audit numbers
areas: [learn, academic]
acceptance:
  - Pure logic adds, edits, and deletes requirement categories (name up to 80 characters and required, kind general-education/major/minor/elective/other, credits required 0 to 200, credits done 0 to 200, credits in progress 0 to 200, note up to 280 characters) in a bounded local list of at most 16 categories, with plain validation errors
  - "Remaining credits and percent done come only from the student's own entered numbers, per category and in total; no degree requirement, catalog rule, graduation date, or guarantee is ever invented, and the college degree audit and advisor stay the source of truth"
  - "Plain flags cover credits done above credits required, done plus in-progress above required, and a category still remaining with no note"
  - Ordered next steps and a copyable summary plus an advisor script built only from the student's own entries, with bracketed placeholders for anything not entered; the page is labelled a thinking aid and no outcome is promised
  - "Secret/PII guard on add and edit, reusing the study-memory guard: name or note text that looks like a password, API key, private key, bearer token, or SSN is refused with a plain reason, the fields are cleared, and it is never stored; the guard also drops risky items when stored state is re-read"
  - "One calm page at #/degree-progress under the Learn door behind the curated disclosure; Ask routes degree progress / am I on track to graduate / credits remaining / graduation requirements phrases there without stealing major-fit, registration, semester, or transfer-credit questions"
  - Honest scope — a thinking aid on this device only (localStorage cc-degree-progress), every category editable and deletable; no backend, no sync, no contact or sending surface, minors safety untouched, safety and belonging never paywalled
  - Full test suite passes
---

# Degree Progress Planner

## What the change does

Degree-audit tools are registrar-facing; a student often
cannot answer "am I on track?" in one calm place. The
Semester planner covers this term's courses and GPA, Major
Fit covers switching, and Transfer Credit covers courses
taken elsewhere — but nothing holds the whole-degree picture:
each requirement category, how many credits it needs, how
many are done, and how many are in progress. This adds one
calm page at `#/degree-progress` (Learn door, behind the
curated disclosure) where the student copies up to 16
requirement categories from their own degree audit or
catalog.

Each category has a name (up to 80 characters, required), a
kind (general education, major, minor, elective, other),
credits required, credits done, and credits in progress
(each 0 to 200, entered by the student), and a note up to
280 characters. Every category is editable and deletable,
and state stays on the device only.

Pure logic (`degreeProgressAdd`, `degreeProgressEdit`,
`degreeProgressDelete`, `degreeProgressCategory`,
`degreeProgressTotals`, `degreeProgressFlags`,
`degreeProgressNextSteps`, `degreeProgressScript`,
`degreeProgressSummary` in `assets/js/logic.js`) owns every
transition and calculation; the page only renders and stores.

## Remaining, flags, script

- **Remaining credits:** per category, required minus done
  (and required minus done minus in-progress), never below
  zero, plus percent done. Totals sum the entered numbers.
  These are arithmetic on the student's own entries, not an
  official audit and not a graduation prediction.
- **Flags:** credits done above credits required; done plus
  in-progress above required; a category still remaining
  after in-progress credits with no note saying what is
  planned.
- **Next steps and advisor script:** ordered steps per
  category and a copyable summary plus advisor script built
  only from entered facts, bracketed placeholders for
  anything missing. The student asks through their own
  channel; nothing is sent.

## How we will know it works

- Node tests cover catalogues and bounds, add/edit/delete,
  validation, remaining/percent math (including zero
  required and over-complete), flags, next steps, script and
  summary contents, the secret/PII guard on add, edit, and
  re-read, Ask routing without stealing neighbouring
  questions, door/persona placement, and version refs.
- The full suite passes: `python3 -m unittest discover
  tests` and `node --test tests/*.mjs`.
- After push, the live site serves the new version.

## What it must not break

- No invented requirements, catalog rules, deadlines, or
  graduation guarantees; the degree audit and advisor are
  named as the source of truth on the page.
- No backend, sync, contact, or sending surface; minors
  safety and existing routes untouched; safety and
  belonging never paywalled.
- Scale note: local-only state, at most 16 categories on the
  device, zero queries per screen, zero realtime cost; the
  100k test is trivially passed because nothing leaves the
  device.
