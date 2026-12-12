# Logged-in command center + Books & Materials (v1.31.0)

Owner critique (Dec 11, 2026): a signed-in student saw the same
feature list as the landing page — pointless. Fixed by making
logged-in home **personal only** and moving discovery under
Explore. Guest landing is unchanged.

## Before / after

- **Before:** My Day slot on top of the full marketing page —
  hero, persona doors, bento feature catalog, how-it-works,
  earn visual, voices, FAQ, final CTA.
- **After (signed in):** My Day only. Journey stage in the
  header (Grade 11 · High school / Sophomore · Semester 1),
  progression proposal when due, Ask bar, **one prioritized
  list**, today's timetable + exam countdowns + study plan,
  goals, focus timer, progress timeline with rings, help
  nearby, continue-where-you-left-off, recommendations,
  reminders. No hero, catalog, pillar showcase or pricing.
  Signed-in without a profile: finish-profile card only.

## Prioritization engine (`prioritizedDay`, logic.js)

One ranked list from assignments, exams, application deadlines
(HS only), sessions and weak topics. Score = deadline urgency +
impact (priority, project) + struggle (weak topic / low exam
confidence). Every item shows its reasons, launches a focus
session for that item/subject, and carries a Get-help CTA when
the subject is a struggle. Pure logic, tested.

## Progress (`progressTimeline`)

Progress rings (semester, syllabus confidence, assignment
completion, today's goals), GPA + monthly grade trend, study
minutes (7/28 days), weekly summary with week-over-week delta,
persona milestones. Real rows only — empty states say so,
nothing is invented.

## Automatic progression (`progressionProposal`)

Term-date based, stored in `student_progression` (migration 30,
owner-only RLS, no anon grant). Setup asks grade/year/semester
+ term end once. Within 14 days of term end (or after) the
system **proposes**: HS 9→10→11→12, senior admitted→college
freshman (asks which college if unknown), college semester
1→2, year rollover, senior→alumni. Confirm applies stage +
profile patch (level/school/role only on true transitions),
carries subjects forward, suggests the new-year circle, and
prompts pass-it-on. Dismiss snoozes 30 days. **Never silently
changes persona/grade/year** — proposal computation is pure
and mutation-free, tested at date boundaries.

## Books & Materials marketplace front

`#/marketplace?tab=materials` (also an Explore door item):
textbooks by course/ISBN (checksum-validated), notes, lab kits,
calculators, drafting/art/music instruments. Senior→junior
framing (seller year), same-college pickup first, condition +
edition + pickup area, used-vs-new guidance from the seller's
own new price (condition bands, labeled guidance — no invented
market data). Wanted posts carry ISBN/material kind; a DB
trigger creates in-app `marketplace_wanted_alerts` on matching
new listings (ISBN exact, course+college, or kind+subject+
college, within budget), also computed client-side for existing
listings. Seller chat (`marketplace_messages`) opens only
after a mutual request accept, with healthy-chat moderation
hold, blocks, rate limit and minors rules (guardian consent +
verified counterpart) enforced in the database and mirrored in
`sellerChatGate`. Minors still cannot sell.

## Honest limits

- Progression needs the one-time setup; term dates are
  student-entered (US-typical suggestion, editable).
- Wanted alerts are in-app only (no email/push yet).
- Payments still not live — requests/chat agree details,
  no money moves.
- Sample material listings are labeled and non-requestable;
  demo people stay demo-badged.
