---
id: campus-office-navigator
title: Campus Office Navigator — who owns my problem, local-only
areas: [learn, campus-offices, hidden-curriculum]
acceptance:
  - Pure logic turns a problem category (bill-or-hold, financial-aid, records-transcript, advising-degree, housing, health-wellbeing, it-account, professor-class, safety-reporting, jobs-internships) plus optional urgency, already-tried state, and a short student-typed detail line into the generic owner office, what that office can and cannot decide, what to bring, 3-5 exact questions to ask, a copyable polite email script with name/ID/date placeholders and the detail line inserted, an escalation path, and a record-keeping checklist
  - Urgency and already-tried change the advice honestly — urgent means go in person or call rather than relying on email, and no-reply produces a follow-up script plus escalation guidance
  - Safety guidance invents no resources — immediate danger means call the local emergency number, and crisis resources point to the existing Wellbeing page; health guidance is generic only, never a diagnosis
  - "One calm page at #/campus-offices under the Learn door behind the curated disclosure; Ask routes who-do-I-ask / which-office / bursar / registrar / account-hold questions there without stealing office-hours, lease, budget/loan, or wellbeing/crisis questions"
  - Office names are generic and labelled as varying by school — general guidance, not a directory, no campus contacts invented, nothing is sent, saved plans stay on the device only, bounded to 20, deletable; no backend, no payments, no charges, minors safety untouched
  - Full test suite passes
---

# Campus Office Navigator

## What the change does

Hidden-curriculum help, especially for first-generation
students: "who owns my problem?" A student picks a problem
category — bill or hold, financial aid, records/transcript,
advising/degree, housing, health/wellbeing, IT/account,
professor/class, safety/reporting, jobs/internships — plus
optional urgency (routine/soon/urgent), what they already
tried (none/emailed/visited/no reply), and a short detail
line in their own words. Pure logic (`campusOfficePlan` in
`assets/js/logic.js`, catalogue `CAMPUS_OFFICES`) returns the
generic owner office (for example "Bursar / student
accounts", "Registrar", "Dean of students office"), what
that office can and cannot decide, what to bring or have
ready, exact questions to ask, a polite email script the
student can copy (placeholders for name, student ID, and
date; their detail line inserted; ClassCircle sends
nothing), an escalation path if stuck or ignored, and a
record-keeping checklist. Saved plans stay on the device
only, bounded to 20.

## Why

The expensive hidden-curriculum mistake is asking the wrong
office, waiting, and losing weeks — or never asking at all
because nobody taught the script. Naming the owner, the
limits of that office, what to bring, and the exact words
to use turns a maze into one calm page, without pretending
to be a campus directory or inventing contacts.

## How we will know it works

Logic tests cover every category (owner, bring list,
questions, script placeholders plus the student's detail
line, escalation), per-field validation, urgency and
no-reply variants, safety wording (local emergency number
plus the Wellbeing pointer, no invented contacts), health
generic-only wording, honest-note wording (office names
vary, general guidance not a directory, nothing sent),
door/nav/Ask routing without stealing neighbour questions
(professor office hours, lease/housing cost, budget/loan,
wellbeing/crisis), and the local-only saved list bounded
to 20. The full suite passes and the live page serves the
new version.

## What it must not break

No new contact surface, no stranger messaging, minors
safety untouched, safety and belonging never paywalled.
No invented campus resources, contacts, or prices; office
names are generic because they vary by school. Nothing is
sent — the email script is text the student copies and
sends themselves, or not. Safety category invents no
resources and points to the existing Wellbeing page for
crisis resources; health category gives generic guidance
only, no diagnosis. Decluttered design: one calm page
behind the Learn door disclosure.

## Scale note (100k test)

No backend, no queries, no realtime: pure client logic plus
a bounded local list (max 20 plans on the student's own
device). No new table, index, or policy; nothing to
paginate, cache, or leak. The detail line is stored only on
the device, and only if the student saves the plan. Minors
safety is untouched — no contact feature, no stranger
messaging, no data leaves the device. At 100,000 users this
feature costs exactly what it costs for one.
