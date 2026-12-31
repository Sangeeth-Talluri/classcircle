---
id: accessibility-support-planner
title: Accessibility Support Planner — plan support requests from my own entered facts
areas: [explore, wellbeing]
acceptance:
  - Pure logic adds, edits, and deletes support plans (support needed up to 80 characters and required, optional course or setting up to 80 characters, optional term up to 40 characters, kind exam/classroom/materials/technology/housing/transport/other, status exploring/asking/approved-in-place/needs-renewal/not-needed, optional student-entered review or expiry date, checklist toggles by name only, note up to 280 characters) in a bounded local list of at most 8 plans, with plain validation errors
  - "No diagnosis or medical detail is ever asked for, stored, or needed: the page says plainly to enter only the support needed, never a diagnosis, medical record, or document contents; checklist items are by name only with no uploads"
  - "Plain flags cover an entered review or expiry date that has passed while support is still marked in place or being asked for, a plan marked asking without reading the accessibility office page or checking what the office asks for marked, and support marked in place without telling the instructor or checking it works in the room marked"
  - Ordered next steps and a copyable summary plus an accessibility-office or instructor script built only from the student's own entries, with bracketed placeholders for anything not entered; the page is labelled a thinking aid, the accessibility office decides, and no outcome is promised
  - "Secret/PII guard on add and edit, reusing the study-memory guard: support, course, term, or note text that looks like a password, API key, private key, bearer token, or SSN is refused with a plain reason, the fields are cleared, and it is never stored; the guard also drops risky items when stored state is re-read"
  - "One calm page at #/access-plan under the Explore door behind the curated disclosure, in guest, high-school, and college persona nav (support is for every student); Ask routes accessibility / disability support / accommodation letter / exam accommodation phrases there without stealing housing-accommodation, campus-offices, wellbeing-crisis, or course-drop questions"
  - Honest scope — a thinking aid on this device only (localStorage cc-access-plan), every plan editable and deletable; no backend, no sync, no contact or sending surface, minors safety untouched, safety and belonging never paywalled
  - Full test suite passes
---

# Accessibility Support Planner

## What the change does

Wellbeing lists accessibility services as a resource, and Campus
Offices can point to the office, but nothing helps a student plan
the actual steps: what support they need, for which course or
setting, what they have checked, and when it must be renewed. This
adds one calm page at `#/access-plan` (Explore door, behind the
curated disclosure; guest, high-school, and college persona nav —
support is for every student) where the student keeps up to 8
support plans from their own entered facts.

Each plan has the support needed (up to 80 characters, required),
an optional course or setting (80 characters), an optional term
(40 characters), a kind (exam, classroom, materials, technology,
housing, transport, other), a status (exploring, asking, approved
and in place, needs renewal, not needed), an optional
student-entered review or expiry date, checklist toggles by name
only, and a note up to 280 characters. Every plan is editable and
deletable, and state stays on the device only.

**No diagnosis or medical detail is ever asked for.** The page
says plainly: enter only the support you need — never a diagnosis,
medical record, or document contents. ClassCircle does not need
them, and they do not belong in a browser note.

Pure logic (`accessPlanAdd`, `accessPlanEdit`,
`accessPlanDelete`, `accessPlanToggleCheck`,
`accessPlanReadiness`, `accessPlanDaysToReview`,
`accessPlanFlags`, `accessPlanNextSteps`, `accessPlanScript`,
`accessPlanSummary` in `assets/js/logic.js`) owns every transition
and calculation; the page only renders and stores.

## Flags, steps, script

- **Readiness:** only the checklist count (read the accessibility
  office page, checked what the office asks for, documents ready
  by name only, asked the office, told the instructor, checked it
  works in the room). It does not claim any office requires every
  item.
- **Days to review:** only from the student's own entered date.
- **Flags:** entered review/expiry date passed while support is
  still marked in place or being asked for; asking without reading
  the office page or checking what it asks for marked; in place
  without telling the instructor or checking it works marked.
- **Next steps and script:** ordered steps per plan and a copyable
  summary plus an office/instructor script built only from entered
  facts, bracketed placeholders for anything missing. The student
  asks through their own channel; nothing is sent and no one is
  contacted by ClassCircle.

## How we will know it works

- Node tests cover catalogues and bounds, add/edit/delete,
  checklist toggles, validation, deadline math, flags, next steps,
  script and summary contents, the secret/PII guard on add, edit,
  and re-read, Ask routing without stealing neighbouring
  questions, door/persona placement, and version refs.
- The full suite passes: `python3 -m unittest discover tests`
  and `node --test tests/*.mjs`.
- After push, the live site serves the new version.

## What it must not break

- No diagnosis/medical-detail fields, no invented office rules,
  deadlines, or approval guarantees; the accessibility office
  decides.
- No backend, sync, contact, or sending surface; minors safety
  and existing routes untouched; safety and belonging never
  paywalled.
- Scale note: local-only state, at most 8 plans on the device,
  zero queries per screen, zero realtime cost; the 100k test is
  trivially passed because nothing leaves the device.
