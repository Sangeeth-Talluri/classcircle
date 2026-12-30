---
id: grad-school-planner
title: Graduate School Application Planner — track programs from my own entered facts
areas: [explore, admissions]
acceptance:
  - Pure logic adds, edits, and deletes graduate programs (name up to 80 characters and required, school or department up to 80 characters, term up to 40 characters, kind masters/phd/professional/certificate/other, status exploring/application-started/submitted/interview/accepted/waitlisted/declined/not-going, optional student-entered deadline date, optional estimated yearly cost and funding amount, funding type unknown/fellowship/assistantship/employer/self-funded/other as entered by the student, checklist toggles by name only, note up to 280 characters) in a bounded local list of at most 8 programs, with plain validation errors
  - "Remaining yearly cost is only the entered estimated yearly cost minus the entered funding amount when both are entered; if either is missing it stays unknown and is never estimated; no program, deadline, requirement, funding term, or admission outcome is ever invented"
  - "Plain flags cover an entered deadline that has passed before submission, a submitted program without reading the program page or eligibility checked by the student marked, an accepted program whose funding is still unknown, and entered funding above entered cost"
  - Ordered next steps and a copyable summary plus an advisor or recommender script built only from the student's own entries, with bracketed placeholders for anything not entered; the page is labelled a thinking aid and no outcome is promised
  - "Secret/PII guard on add and edit, reusing the study-memory guard: name, school, term, or note text that looks like a password, API key, private key, bearer token, or SSN is refused with a plain reason, the fields are cleared, and it is never stored; the guard also drops risky items when stored state is re-read"
  - "One calm page at #/grad-school under the Explore door behind the curated disclosure, in guest and college persona nav only (not high_school); Ask routes grad school / graduate school / graduate program / phd program / masters program phrases there without stealing high-school admissions, scholarship, career, or research questions"
  - Honest scope — a thinking aid on this device only (localStorage cc-grad-school), every program editable and deletable; no backend, no sync, no contact or sending surface, minors safety untouched, safety and belonging never paywalled
  - Full test suite passes
---

# Graduate School Application Planner

## What the change does

Applying to graduate school is a second admissions journey, but
nothing in ClassCircle holds it: Admissions extras cover applying
to college, the Research Opportunity Planner covers labs, and the
Career page covers jobs. This adds one calm page at
`#/grad-school` (Explore door, behind the curated disclosure;
guest and college persona nav only, not high school) where the
student keeps up to 8 possible graduate programs from their own
entered facts.

Each program has a name (up to 80 characters, required), an
optional school or department (80 characters), an optional term
(40 characters), a kind (master's, PhD, professional, certificate,
other), a status (exploring, application started, submitted,
interview, accepted, waitlisted, declined, not going), an
optional student-entered deadline, an optional estimated yearly
cost and funding amount, a funding type as entered by the student
(unknown, fellowship, assistantship, employer, self-funded,
other), checklist toggles by name only, and a note up to 280
characters. Every program is editable and deletable, and state
stays on the device only.

Pure logic (`gradSchoolAdd`, `gradSchoolEdit`,
`gradSchoolDelete`, `gradSchoolToggleCheck`,
`gradSchoolRemainingCost`, `gradSchoolReadiness`,
`gradSchoolDaysToDeadline`, `gradSchoolFlags`,
`gradSchoolNextSteps`, `gradSchoolScript`, `gradSchoolSummary`
in `assets/js/logic.js`) owns every transition and calculation;
the page only renders and stores.

## Remaining cost, flags, script

- **Remaining yearly cost:** only the entered estimated yearly
  cost minus the entered funding amount, and only when both were
  entered. If either is missing it stays unknown, never
  estimated.
- **Readiness:** only the checklist count (read the program page,
  eligibility checked by me, transcripts ready by name only,
  letters requested, statement draft ready, funding checked). It
  does not claim any program requires every item.
- **Days to deadline:** only from the student's own entered date.
- **Flags:** entered deadline passed before submission; submitted
  without reading the program page or eligibility checked marked;
  accepted with funding still unknown; entered funding above
  entered cost.
- **Next steps and script:** ordered steps per program and a
  copyable summary plus an advisor or recommender script built
  only from entered facts, bracketed placeholders for anything
  missing. The student asks through their own channel; nothing is
  sent and no one is contacted by ClassCircle.

## How we will know it works

- Node tests cover catalogues and bounds, add/edit/delete,
  checklist toggles, validation, remaining-cost math (including
  unknowns), deadline math, flags, next steps, script and summary
  contents, the secret/PII guard on add, edit, and re-read, Ask
  routing without stealing neighbouring questions, door/persona
  placement, and version refs.
- The full suite passes: `python3 -m unittest discover tests`
  and `node --test tests/*.mjs`.
- After push, the live site serves the new version.

## What it must not break

- No invented programs, deadlines, requirements, funding terms,
  or admission guarantees; the program decides.
- No backend, sync, contact, or sending surface; minors safety
  and existing routes untouched; safety and belonging never
  paywalled. High-school persona nav does not gain this route.
- Scale note: local-only state, at most 8 programs on the
  device, zero queries per screen, zero realtime cost; the 100k
  test is trivially passed because nothing leaves the device.
