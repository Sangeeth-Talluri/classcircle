# Major Fit Validator (v1.36.0)

Route: `#/major-fit`, under the Explore door (behind the
curated disclosure). Ask Class Circle routes "major fit /
switch majors / wrong major / major regret" questions here.

A student weighing a switch enters the current major, an
optional alternative, credits completed, credits that would
count toward the alternative, credits per semester, semesters
left, interest and energy ratings (1–5) for both sides,
course-taste checks (liked the core courses? would take more?
do the alternative courses pull you?), optional salary figures
for both sides, and their reason. Pure logic (`majorFitPlan`
in `assets/js/logic.js`) returns:

- **Switch-cost math** — credits lost, extra semesters at the
  entered pace, and an honest range for a faster or slower
  pace. Unknown counting credits stay unknown: the sheet shows
  the 0-to-all range instead of guessing.
- **Fit signals** — interest gap, energy gap, and course
  taste, each with the numbers behind it.
- **One verdict band** — stay and deepen, test before
  switching, switch looks worth it, or not enough signal yet.
  A thinking aid from the student's own numbers, never a
  decision and never a promise.
- **Test-before-you-switch checklist** — degree audit both
  ways, one real course in the alternative, advisors in both
  majors, students already in the alternative (existing
  circles/buddies surfaces only), the minor/certificate path,
  and aid/timeline effects — plus questions for the advisor.

Honesty and safety: no model, no guarantee (the sheet says
so — the college degree audit and advisor are the source of
truth for what counts), salary figures are only ever what the
student typed, labelled as entered by the student with a
source to verify, and salary alone never drives the verdict.
Nothing is sent anywhere, and the page adds no new way to
contact anyone — talking to students in the alternative major
goes through the existing circles/buddies surfaces with their
mutual-accept and minors gates unchanged. Links go only to
existing majors/professions/career/office-hours/academic
routes. Saved plans live only on the student's device
(`cc-major-fit-plans`, bounded to 20) and can be deleted on
the page.

Scale: no backend, no queries — the 100k test is trivially
passed.
