---
id: research-opportunity-planner
title: Research Opportunity Planner — track labs and programs from my own entered facts
areas: [explore, career]
acceptance:
  - Pure logic adds, edits, and deletes research opportunities (title up to 80 characters and required, lab/department/program up to 80 characters, term up to 40 characters, kind faculty-lab/summer-program/course-based/independent/other, status exploring/reading/reaching-out/application-started/submitted/accepted/not-going, optional student-entered deadline date, optional hours per week from 0 to 40, compensation unknown/paid/stipend/course-credit/unpaid/other as entered by the student, checklist toggles by name only, note up to 280 characters) in a bounded local list of at most 8 opportunities, with plain validation errors
  - "Weekly load is only the sum of entered hours per week for accepted opportunities, with unknown hours counted as unknown and never estimated; no lab, deadline, eligibility rule, pay term, or acceptance outcome is ever invented"
  - "Plain flags cover an entered deadline that has passed before submission, reaching out or applying without reading the posting or page marked, a submitted or accepted opportunity without eligibility checked by the student marked, and an accepted opportunity whose entered hours or compensation are still unknown"
  - Ordered next steps and a copyable summary plus an introduction script built only from the student's own entries, with bracketed placeholders for anything not entered; the page is labelled a thinking aid and no outcome is promised
  - "Secret/PII guard on add and edit, reusing the study-memory guard: title, lab, term, or note text that looks like a password, API key, private key, bearer token, or SSN is refused with a plain reason, the fields are cleared, and it is never stored; the guard also drops risky items when stored state is re-read"
  - "One calm page at #/research-opportunities under the Explore door behind the curated disclosure; Ask routes research opportunity / undergraduate research / research lab / join a lab phrases there without stealing internship, office-hours, study-abroad, or career questions"
  - Honest scope — a thinking aid on this device only (localStorage cc-research-opportunities), every opportunity editable and deletable; no backend, no sync, no contact or sending surface, minors safety untouched, safety and belonging never paywalled
  - Full test suite passes
---

# Research Opportunity Planner

## What the change does

Career help often arrives late and disconnected from coursework
(docs/RESEARCH-GAPS.md, Career gap; docs/JOURNEY.md internships /
career prep). The Career page tracks internships and jobs, and
Office-Hours Prep helps a student talk with a professor — but
nothing holds a small set of possible research opportunities:
which lab or program, what term, what deadline the student was
given, how many hours a week it would take, and which checks are
done. This adds one calm page at `#/research-opportunities`
(Explore door, behind the curated disclosure) where the student
keeps up to 8 opportunities from their own entered facts.

Each opportunity has a title (up to 80 characters, required), an
optional lab, department, or program (80 characters), an optional
term (40 characters), a kind (faculty lab, summer program,
course-based, independent, other), a status (exploring, reading,
reaching out, application started, submitted, accepted, not
going), an optional student-entered deadline, optional hours per
week (0 to 40), compensation as entered by the student (unknown,
paid, stipend, course credit, unpaid, other), checklist toggles
by name only, and a note up to 280 characters. Every opportunity
is editable and deletable, and state stays on the device only.

Pure logic (`researchOpportunityAdd`, `researchOpportunityEdit`,
`researchOpportunityDelete`, `researchOpportunityToggleCheck`,
`researchOpportunityWeeklyLoad`, `researchOpportunityReadiness`,
`researchOpportunityFlags`, `researchOpportunityNextSteps`,
`researchOpportunityScript`, `researchOpportunitySummary` in
`assets/js/logic.js`) owns every transition and calculation; the
page only renders and stores.

## Weekly load, flags, script

- **Weekly load:** only the sum of entered hours per week for
  accepted opportunities. Accepted opportunities with no hours
  entered are counted as unknown, never estimated.
- **Readiness:** only the checklist count (read the posting or
  page, eligibility checked by me, CV or resume ready by name
  only, draft message ready, mentor or advisor asked, schedule
  checked). It does not claim any lab requires every item.
- **Flags:** entered deadline passed before submission; reaching
  out or applying without reading the posting or page marked;
  submitted or accepted without eligibility checked marked;
  accepted with hours or compensation still unknown.
- **Next steps and introduction script:** ordered steps per
  opportunity and a copyable summary plus introduction script
  built only from entered facts, bracketed placeholders for
  anything missing. The student asks through their college's own
  channel; nothing is sent and no one is contacted by
  ClassCircle.

## How we will know it works

- Node tests cover catalogues and bounds, add/edit/delete,
  checklist toggles, validation, weekly-load math (including
  unknown hours), deadline math, flags, next steps, script and
  summary contents, the secret/PII guard on add, edit, and
  re-read, Ask routing without stealing neighbouring questions,
  door/persona placement, and version refs.
- The full suite passes: `python3 -m unittest discover tests`
  and `node --test tests/*.mjs`.
- After push, the live site serves the new version.

## What it must not break

- No invented labs, programs, deadlines, eligibility rules, pay
  terms, or acceptance guarantees; the lab, program, and college
  decide.
- No backend, sync, contact, or sending surface; minors safety
  and existing routes untouched; safety and belonging never
  paywalled.
- Scale note: local-only state, at most 8 opportunities on the
  device, zero queries per screen, zero realtime cost; the 100k
  test is trivially passed because nothing leaves the device.
