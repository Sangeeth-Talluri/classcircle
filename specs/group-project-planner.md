---
id: group-project-planner
title: Group-Project Team Planner — roles, milestones, and a fair team contract
areas: [learn, group-project, teamwork]
acceptance:
  - Pure logic returns a role split sized exactly to the entered team (2-6 people; coordinator, researcher, writer/builder, reviewer/presenter scaled honestly, never inventing teammates), strength-to-role guidance, and part-owner suggestions for up to 6 student-typed parts
  - Milestone plan works backwards from the entered due date or days left (kickoff, outline, draft, review, final-ready, due) with computed dates and an honest tight-timeline warning when days are few
  - Team contract checklist covers response time, meeting cadence, shared version, decision rule, and a silent-member path that is private and constructive (talk first, document facts, then instructor) — never public ratings or shaming
  - Check-in script the student can actually say, including a kind private nudge for a quiet teammate
  - "Honest note: this plans your team; it does not match you with strangers — finding people links only to existing buddies/circles/rooms surfaces, no new contact surface, minors safety untouched, no fake matching, no anonymous peer ratings"
  - "One calm page at #/group-project under the Learn door behind the curated disclosure; Ask routes group project / team project / group work questions there"
  - Saved plans stay on the device only, bounded to 20, deletable; no backend, no payments
  - Full test suite passes
---

# Group-Project Team Planner

## What the change does

A student with a group project enters the course/project name, a
due date or days left, team size (2–6), their own strengths from
a small set, a work style, and the project parts (up to 6 short
lines they type). Pure logic (`groupProjectPlan` in
`assets/js/logic.js`) returns a role split sized exactly to the
team — coordinator, researcher, writer/builder, and
reviewer/presenter combined honestly for 2–3 people and split
for 5–6, never inventing teammates — guidance mapping the
student's strengths to a role, a starting owner/reviewer
suggestion per entered part to confirm at kickoff, a milestone
plan backwards from the due date (kickoff, outline, draft,
review, final-ready, due) with computed dates, a team contract
checklist, and a check-in script.

## Why

Group projects usually fail on process, not talent: unclear
roles, no milestones until the last night, and a silent member
nobody knows how to approach. One calm sheet that names who
owns what, sets dates backwards from the deadline, and agrees
the fairness rules before anyone is frustrated protects both
the grade and the friendships.

## How we will know it works

Logic tests cover role scaling at every team size 2–6 (slot
count equals team size, core functions always covered, no
invented names), strength-to-role mapping, milestone dates and
offsets at long, normal, tight, and due-today timelines,
due-date versus days-left input, contract content (response
time, cadence, silent-member path: talk first, document, then
instructor; no public ratings), part bounds (max 6, owner is
never their own reviewer), invalid input per field, link
allowlist (existing buddies/circles/rooms only), honest-note
wording, door/nav/Ask routing, and the local-only saved list
bounded to 20. The full suite passes and the live page serves
the new version.

## What it must not break

No new contact surface and no matching: this plans a team the
student already has; finding people goes through the existing
buddies/circles/rooms surfaces with their mutual-accept and
minors gates unchanged. No anonymous or public peer ratings,
no shaming language for quiet teammates, no fake functionality
— parts and dates are only what the student typed, and role
suggestions are labelled as starting points to confirm with the
team. No backend writes, no payments, safety and belonging
never paywalled, decluttered design (one calm page behind the
Learn door disclosure).

## Scale note (100k test)

No backend, no queries, no realtime: pure client logic plus a
bounded local list (max 20 plans on the student's own device).
No new table, index, or policy; nothing to paginate, cache, or
leak. Minors safety is untouched — no contact feature, no
stranger messaging, no data leaves the device. At 100,000 users
this feature costs exactly what it costs for one.
