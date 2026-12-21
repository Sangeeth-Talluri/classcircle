---
id: course-drop-decision
title: Course Drop Decision Planner — before you drop or withdraw, local-only
areas: [learn, course-drop, hidden-curriculum]
acceptance:
  - Pure logic turns student-typed facts (course name, course credits, total credits this term, optional minimum credits they must keep, optional days until the drop/withdrawal deadline, reason, grade outlook, whether the course is required, retake timing, and which checks they already did) into credits remaining after a drop, an honest verdict band that is a thinking aid and never a decision, consequence flags, alternatives to try first, exact questions to ask, a copyable advisor email script, and ordered next steps
  - Unknowns stay unknown — a blank minimum-credits value is never replaced with an invented full-time or aid threshold, and aid, transcript, refund, prerequisite, housing, visa, and eligibility effects are worded as school-specific questions to verify, never as rules
  - Deadline urgency changes the advice honestly — a deadline within two days (or already passed) puts confirming the real deadline and talking to an advisor first, before any decision
  - "One calm page at #/course-drop under the Learn door behind the curated disclosure; Ask routes drop-a-class / withdraw-from-course / should-I-drop questions there without stealing drop-my-major, failing/grade-rescue, office-hours, registrar-transcript, budget/loan, or wellbeing/crisis questions"
  - Nothing is sent and no enrollment is changed — saved plans stay on the device only, bounded to 20, deletable; no backend, no payments, no charges, minors safety untouched, safety and belonging never paywalled
  - Full test suite passes
---

# Course Drop Decision Planner

## What the change does

Hidden-curriculum help for one of the highest-stakes quiet
decisions in a term: "should I drop this course?" Students
often decide on panic alone and learn afterwards about aid
minimums, prerequisite chains, transcript marks, refund
windows, or a deadline that closed yesterday — or they stay
in a course that is sinking every other course because
nobody showed them the trade. The student types their own
facts: course name (optional), course credits, total
credits this term, the minimum credits they must keep if
they know it (optional — blank stays unknown), days until
the drop/withdrawal deadline if they know it (optional),
their reason (grade risk, overload, wrong fit, schedule
conflict, health/life, other), grade outlook, whether the
course is required for their degree, retake timing, and
which checks they already did (talked to instructor,
talked to advisor, checked aid impact, checked
prerequisites). Pure logic (`courseDropPlan` in
`assets/js/logic.js`) returns credits remaining after a
drop and the load change, one verdict band (check first /
deadline first / dropping may protect the rest of your
term / staying and rescuing looks worth trying / talk
before deciding) labelled a thinking aid, never a
decision, consequence flags for every unchecked or unknown
area, alternatives to try first (office hours, grade
rescue, tutoring, asking about incomplete or other options
the school may offer), exact questions for advisor,
instructor, registrar, and aid office, a copyable polite
advisor email script with placeholders, and ordered next
steps. Saved plans stay on the device only, bounded to 20.

## Why

The roadmap's hidden-curriculum thread (first-generation
navigation: add/drop, holds, verification, office-hours
etiquette) has covered office hours, grade rescue, major
switching, money, housing, and which office owns a
problem. The drop/withdraw decision itself — named in
Grade Rescue only as an option deadline to beat — had no
page. It is exactly the moment where one calm sheet with
the student's own numbers and the right questions prevents
an expensive, hard-to-reverse mistake in either direction.

## How we will know it works

Logic tests cover the credit math (remaining credits, load
change, below-minimum detection only against a
student-entered minimum), every verdict band and what
triggers it, unknown-minimum and unknown-deadline honesty
(no invented thresholds, dates, or rules), deadline
urgency and passed-deadline wording, consequence flags
for unchecked aid/prerequisite/instructor/advisor checks,
alternatives and questions, the advisor script
placeholders plus the student's course name, per-field
validation, honest-note wording (thinking aid not a
decision, school rules vary, nothing sent, no enrollment
changed), door/nav/Ask routing without stealing neighbour
questions (drop my major, failing, office hours, registrar
transcript, budget/loan, wellbeing/crisis), and the
local-only saved list bounded to 20. The full suite passes
and the live page serves the new version.

## What it must not break

No new contact surface, no stranger messaging, minors
safety untouched, safety and belonging never paywalled.
No invented school rules: full-time and aid minimums,
transcript marks, refund windows, and eligibility effects
vary by school and program, so they appear only as
questions to verify with the offices that own them — the
planner never states them as fact and never fills in a
threshold the student did not type. The verdict is a
thinking aid; the student, their advisor, and their
school's deadlines decide. Nothing is sent and no
enrollment is changed — the email script is text the
student copies and sends themselves, or not. Health/life
reasons get generic, kind wording and a pointer to the
existing Wellbeing page; no diagnosis, no invented
resources. Decluttered design: one calm page behind the
Learn door disclosure.

## Scale note (100k test)

No backend, no queries, no realtime: pure client logic
plus a bounded local list (max 20 plans on the student's
own device). No new table, index, or policy; nothing to
paginate, cache, or leak. Course name and numbers are
stored only on the device, and only if the student saves
the plan. Minors safety is untouched — no contact feature,
no stranger messaging, no data leaves the device. At
100,000 users this feature costs exactly what it costs
for one.
