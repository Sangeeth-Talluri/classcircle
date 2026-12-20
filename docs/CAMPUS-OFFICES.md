# Campus Office Navigator (v1.40.0)

Route: `#/campus-offices`, under the Learn door (behind the
curated disclosure). Ask Class Circle routes "who do I ask /
which office / bursar / registrar / hold on my account /
who handles / campus office / dean of students" questions
here, without stealing professor office-hours, lease and
housing-cost, budget and loan, or wellbeing and crisis
questions.

Hidden-curriculum help, especially for first-generation
students: "who owns my problem?" A student picks a problem
category — bill or hold, financial aid, records/transcript,
advising/degree, housing, health/wellbeing, IT/account,
professor/class, safety/reporting, jobs/internships — plus
optional urgency (routine/soon/urgent), what they already
tried (none/emailed/visited/no reply), and a short detail
line in their own words. Pure logic (`campusOfficePlan` in
`assets/js/logic.js`, catalogue `CAMPUS_OFFICES`) returns:

- **Owner office** — the generic name only ("Bursar /
  student accounts", "Registrar", "Financial aid office",
  "Academic advising", "Housing office", "Student health /
  counseling center", "IT help desk", "Your professor, then
  department chair", "Dean of students office", "Career
  center").
- **Can / cannot decide** — the honest limits of that
  office, including which office owns the neighbouring
  decision.
- **What to bring** — student ID, screenshots, dates,
  names, and the category-specific papers.
- **Exact questions to ask** — 3-5 per category.
- **A polite email script** — copyable text with
  placeholders for name, student ID, and date, and the
  student's own detail line inserted. ClassCircle sends
  nothing; the student copies, edits, and sends it
  themselves, or not. A no-reply answer produces a
  follow-up script instead.
- **Escalation path** — how long to wait, the next office
  if stuck, and keeping records. Urgent means go in person
  or call rather than relying on email.
- **Record-keeping checklist** — date, who, what was
  promised, reference number, copies kept.

Honesty and safety: office names vary by school, so this
is general guidance, not a directory — no campus contacts
are invented and nothing is sent. The safety category
invents no resources: if someone is in immediate danger,
call the local emergency number, and crisis resources
point to the existing Wellbeing page, where they already
live; no directory is duplicated here. The health category
is generic guidance only, never a diagnosis. No new
contact surface, no stranger messaging, no payments or
charges, minors safety untouched, safety and belonging
never paywalled. Saved plans live only on the student's
device (`cc-campus-offices-plans`, bounded to 20) and can
be deleted on the page; the detail line is stored only
there, and only if the plan is saved.

Hand-built release; spec in
`specs/campus-office-navigator.md` (osf spec gate
validated via `osf validate` + `osf add`, item registered;
no model run).

Scale: no backend, no queries — the 100k test is trivially
passed.
