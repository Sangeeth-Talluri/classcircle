# Group-Project Team Planner (v1.37.0)

Route: `#/group-project`, under the Learn door (behind the
curated disclosure). Ask Class Circle routes "group project /
team project / group work" questions here.

A student enters the course/project name, a due date or days
left, team size (2–6), their own strengths from a small set, a
work style, and the project parts (up to 6 short lines they
type). Pure logic (`groupProjectPlan` in `assets/js/logic.js`)
returns:

- **Role split sized to the real team** — coordinator,
  researcher, writer/builder, and reviewer/presenter combined
  honestly for 2–3 people and split for 5–6. One slot per
  person, never invented teammates, each with what they own, a
  first task, and a check-in question.
- **Strength guidance** — each picked strength points at a
  starting role to offer at kickoff, with a backup agreed;
  a strength is never doing that whole job alone.
- **Part owners** — each entered part gets a suggested owner
  and a different reviewer, labelled as starting suggestions
  to confirm together, not assignments of real people.
- **Milestones backwards from the due date** — kickoff,
  outline, draft, review, final-ready (a buffer day when
  there is time), and due, with computed dates and an honest
  tight-timeline warning when days are few.
- **Team contract** — response time, meeting cadence scaled
  to the days left, one shared version, a decision rule,
  credit, and a silent-member path: talk first privately and
  kindly, document the facts, redistribute, then tell the
  instructor early. Never public ratings or shaming.
- **Check-in script** — opening, status, blockers, a kind
  private nudge for a quiet teammate, and a closing that
  confirms owners and dates out loud.

Honesty and safety: this plans your team — it does not match
you with strangers and adds no new way to contact anyone.
Finding people stays on the existing buddies/circles/rooms
surfaces, with their mutual-accept and minors gates unchanged;
those are the only links on the page. No anonymous or public
peer ratings. Parts and dates are only what the student typed.
Nothing is sent anywhere. Saved plans live only on the
student's device (`cc-group-project-plans`, bounded to 20)
and can be deleted on the page.

Scale: no backend, no queries — the 100k test is trivially
passed.
