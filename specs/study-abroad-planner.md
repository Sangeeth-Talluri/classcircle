---
id: study-abroad-planner
title: Study Abroad Planner — compare programs from my own entered facts
areas: [explore, academic]
acceptance:
  - Pure logic adds, edits, and deletes study-abroad programs (program name up to 80 characters and required, place up to 80 characters, term up to 40 characters, kind semester/summer/year/short-term/other, status exploring/advisor-meeting/application-started/submitted/accepted/not-going, optional student-entered deadline date, optional estimated total cost and optional aid or scholarship amount as non-negative amounts, optional credits hoped for from 0 to 30, checklist toggles by name only, note up to 280 characters) in a bounded local list of at most 6 programs, with plain validation errors
  - "Remaining cost is estimated total cost minus entered aid or scholarship only when both amounts are entered; unknown stays unknown, and no program, place, deadline, cost, credit rule, eligibility rule, or acceptance outcome is ever invented"
  - "Plain flags cover an entered deadline that has passed before submission, a submitted or accepted program without course approval marked, aid above estimated cost, and an accepted program without budget and aid checks marked"
  - Ordered next steps and a copyable summary plus an advisor script built only from the student's own entries, with bracketed placeholders for anything not entered; the page is labelled a thinking aid and no outcome is promised
  - "Secret/PII guard on add and edit, reusing the study-memory guard: program, place, term, or note text that looks like a password, API key, private key, bearer token, or SSN is refused with a plain reason, the fields are cleared, and it is never stored; the guard also drops risky items when stored state is re-read"
  - "One calm page at #/study-abroad under the Explore door behind the curated disclosure; Ask routes study abroad / semester abroad / summer abroad / exchange program phrases there without stealing transfer-credit, degree-progress, registration, or aid-appeal questions"
  - Honest scope — a thinking aid on this device only (localStorage cc-study-abroad), every program editable and deletable; no backend, no sync, no contact or sending surface, minors safety untouched, safety and belonging never paywalled
  - Full test suite passes
---

# Study Abroad Planner

## What the change does

A student considering study abroad often holds program names,
terms, deadlines, costs, and credit questions in scattered
notes. Admissions extras cover applying to colleges, Transfer
Credit covers courses already taken elsewhere, and Degree
Progress covers the whole degree — but nothing helps compare
a small set of possible study-abroad programs from the
student's own entered facts. This adds one calm page at
`#/study-abroad` (Explore door, behind the curated
disclosure) where the student keeps up to 6 programs.

Each program has a name (up to 80 characters, required),
an optional place (80 characters), an optional term
(40 characters), a kind (semester, summer, year, short-term,
other), a status (exploring, advisor meeting, application
started, submitted, accepted, not going), an optional
student-entered deadline, optional estimated total cost and
aid or scholarship amounts, optional credits hoped for
(0 to 30), checklist toggles by name only, and a note up to
280 characters. Every program is editable and deletable,
and state stays on the device only.

Pure logic (`studyAbroadAdd`, `studyAbroadEdit`,
`studyAbroadDelete`, `studyAbroadToggleCheck`,
`studyAbroadRemainingCost`, `studyAbroadReadiness`,
`studyAbroadFlags`, `studyAbroadNextSteps`,
`studyAbroadScript`, `studyAbroadSummary` in
`assets/js/logic.js`) owns every transition and calculation;
the page only renders and stores.

## Remaining cost, flags, script

- **Remaining cost:** estimated total cost minus entered aid
  or scholarship, only when both amounts are entered. If
  either is missing, the remaining cost is unknown and stays
  unknown.
- **Readiness:** only the checklist count (advisor meeting,
  course approval, budget reviewed, aid checked, passport
  validity checked by the student, housing plan noted). It
  does not claim any program requires every item.
- **Flags:** entered deadline passed before submission;
  submitted or accepted without course approval marked;
  aid above estimated cost; accepted without budget and aid
  checks marked.
- **Next steps and advisor script:** ordered steps per
  program and a copyable summary plus advisor script built
  only from entered facts, bracketed placeholders for
  anything missing. The student asks through their own
  channel; nothing is sent.

## How we will know it works

- Node tests cover catalogues and bounds, add/edit/delete,
  checklist toggles, validation, remaining-cost math
  (including unknown amounts), deadline math, flags, next
  steps, script and summary contents, the secret/PII guard
  on add, edit, and re-read, Ask routing without stealing
  neighbouring questions, door/persona placement, and
  version refs.
- The full suite passes: `python3 -m unittest discover
  tests` and `node --test tests/*.mjs`.
- After push, the live site serves the new version.

## What it must not break

- No invented programs, places, deadlines, costs, credit
  rules, eligibility rules, travel advice, or acceptance
  guarantees; the student's college and program decide.
- No backend, sync, contact, or sending surface; minors
  safety and existing routes untouched; safety and
  belonging never paywalled.
- Scale note: local-only state, at most 6 programs on the
  device, zero queries per screen, zero realtime cost; the
  100k test is trivially passed because nothing leaves the
  device.
