# Course Drop Decision Planner (v1.41.0)

Route: `#/course-drop`, under the Learn door (behind the
curated disclosure). Ask Class Circle routes "drop a
class / withdraw from a course / should I drop / W on my
transcript / add-drop deadline" questions here, without
stealing drop-my-major, failing/grade-rescue,
office-hours, registrar-transcript, budget/loan, or
wellbeing/crisis questions.

Hidden-curriculum help for one of the highest-stakes quiet
decisions in a term: "should I drop this course?" The
student types their own facts — course name (optional),
course credits, total credits this term, the minimum
credits they must keep if they know it (optional; blank
stays unknown), days until the drop/withdrawal deadline
if they know it (optional), reason (grade risk, overload,
wrong fit, schedule conflict, health/life, other), grade
outlook, whether the course is required, retake timing,
and which checks they already did (talked to instructor,
talked to advisor, checked aid impact, checked
prerequisites). Pure logic (`courseDropPlan` in
`assets/js/logic.js`) returns:

- **Credit math** — credits remaining after a drop and
  the load change, from the student's own numbers only.
- **One verdict band** — check first / deadline first /
  dropping may protect the rest of your term / staying
  and rescuing looks worth trying / talk before deciding
  — labelled a thinking aid, never a decision.
- **Consequence flags** — minimum unknown or below the
  entered minimum, aid unchecked, prerequisite chain
  unchecked, required-course and retake timing,
  instructor/advisor not asked, transcript mark and
  refund window, status/eligibility (housing, visa,
  athletics, job, insurance), deadline unknown, urgent,
  or passed.
- **Alternatives to try first** — office hours, Grade
  Rescue math, tutor/study room, asking about options
  the school may offer, lightening elsewhere.
- **Exact questions to ask** — deadline and transcript
  mark, aid effects at the new credit count, degree and
  prerequisite effects, and the realistic stay path.
- **A polite advisor email script** — copyable text with
  placeholders; ClassCircle sends nothing and changes no
  enrollment.
- **Ordered next steps** — deadline first when urgent or
  passed, then the unchecked items, then deciding and
  confirming in the portal.

Honesty and safety: drop and withdrawal rules, deadlines,
transcript marks, refund windows, and aid minimums vary
by school and program, so they appear only as questions
to verify with the offices that own them — no threshold
the student did not type is ever filled in, and no rule
is stated as fact. Health/life reasons get kind, generic
wording and a pointer to the existing Wellbeing page; no
diagnosis, no invented resources. No new contact surface,
no stranger messaging, no payments or charges, minors
safety untouched, safety and belonging never paywalled.
Saved plans live only on the student's device
(`cc-course-drop-plans`, bounded to 20) and can be
deleted on the page.

Hand-built release; spec in
`specs/course-drop-decision.md` (osf spec gate validated
via `osf validate` + `osf add`, item registered; no model
run).

Scale: no backend, no queries — the 100k test is
trivially passed.
