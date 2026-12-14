# Grade Rescue Plan (v1.34.0)

Route: `#/grade-rescue`, under the Learn door (behind the curated
disclosure), linked from the Academic Hub grades section. Ask
Class Circle routes "failing / raise my grade / what do I need to
pass" questions here.

A student enters the course, points earned and possible so far,
points still to come, a target percent, days left, and up to five
weak topics — prefilled from their own practice weak topics
(`weakTopics`) when signed in, editable, never invented. Pure
logic (`gradeRescuePlan` in `assets/js/logic.js`, reusing
`gradeForecast`) returns one rescue sheet:

- **The honest math** — current percent, the average the remaining
  work needs, and the state in plain words: already secured,
  reachable, out of reach, or missed (nothing left to grade).
- **Out of reach is said plainly**, with the best finish still
  open, a strong-finish reference (85% on what remains), protect
  your other courses, and talk to your instructor or advisor
  before option deadlines (incomplete, retake, withdrawal) close.
- **Week by week** — weakest topic first, interleaved so no week
  is one topic only, the weakest revisited briefly every week,
  and the final stretch kept light: review only, no new topics,
  sleep. Bounded to 12 weeks; no topics named means the plan
  works from marked work instead of inventing topics.
- **This week** — a short checklist, and links only to help that
  already exists: study rooms, practice questions, tutors,
  Office-Hours Prep, focus timer/planner.

Honesty and safety: no model, no promised grade (the sheet says
so), nothing sent anywhere, no new contact surface. Saved sheets
live only on the student's device (`cc-grade-rescue-plans`,
bounded to 20) and can be deleted on the page.

Scale: no backend, no queries — the 100k test is trivially
passed. The only read is the student's own attempts/topics for
the weak-topic prefill.
