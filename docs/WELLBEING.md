# Wellbeing & Support — pillar 12 (v1.28.0)

One page, `#/wellbeing` (Circle door + sidebar, every persona),
seven tabs. It answers the vision's promise to help a student
stay well enough to learn — without surveillance, diagnosis, or
a worth score. **Wellbeing is never paywalled**, and crisis
resources render at the top of every tab.

## Crisis resources — always visible

Curated national constants in `assets/js/logic.js`
(`CRISIS_RESOURCES`), shown on every wellbeing tab and on the
signed-out gate: **988 Suicide and Crisis Lifeline** (call/text
988), **Crisis Text Line** (text HOME to 741741), **SAMHSA
National Helpline** (1-800-662-4357), and **911** for immediate
danger. Free, confidential, 24/7 where stated. They are never
personalized away and never behind a plan.

## What shipped

- **Daily mood check-in** — mood / energy / stress on the
  student's own 1–5 scales, optional tags (sleep, exams,
  friends, family, classes, money, health, exercise, work,
  homesick, weather, good news, other), a one-line note, one
  row per day (upsert). Private history with gentle trends:
  7-day plain averages, most-tagged themes, one kind
  observation. **Never a diagnosis, never a worth score, never
  compared with other students.**
- **Journaling** — private entries, owner-only in RLS, prompts
  (gratitude, reflection, exam stress, letter, wins, free),
  search over your own entries, plain-text export, delete
  forever. Not even moderators can read journal rows through
  the policies.
- **Mindfulness / breathing** — guided breathing timer with a
  visual circle (box 4-4-4-4, 4-7-8, calm 4-6), stop anytime,
  reduced-motion respected; a text-guided exercises library
  (5-4-3-2-1 senses, body scan, one-minute reset, kind words,
  notice walk, exam doorway pause); private session log; break
  reminders integrated with the Focus timer (student-set
  interval, "I took a break" reset — a nudge clock, not
  surveillance).
- **Sleep tracker** — bed/wake times, plain duration arithmetic
  across midnight, felt quality, consistency chart (last 14
  nights), average hours and wake-time spread in plain words,
  and a wind-down checklist saved per student. No sleep-stage
  claims, no diagnosis.
- **Campus counseling directory** — per-college support
  resources (counseling, crisis, health, accessibility, basic
  needs, peer support) that students or the owner can add.
  Student-added rows land **pending**; only the owner approves
  before students see them. Official https links only
  (database check), published phone only, no personal contact
  details storable. National resources above stay prominent
  regardless of directory contents.
- **Exam stress toolkit** — kind plan templates by days left,
  private exam plans with checkable steps, grounding exercises
  (cold water reset, name-it, worry window), and a study-break
  planner that links into the Focus timer. Rest is scheduled,
  not earned.
- **Peer support circles** — a wellbeing circle type with extra
  moderation rules (kind first, no diagnosis or medical advice,
  no contact details, what is shared stays here, point to 988
  and report when someone may be harmed). Posting is
  **pseudonym-to-peers**: `author_id` has no client select
  grant, so peers can never read who posted; authors find and
  delete their own posts via `my_wellbeing_post_ids()`. Report
  auto-hide at three distinct reporters; circle creator and
  owner can delete posts. **Minors rules are strict**: guardian
  consent on record is required in the database to create,
  join or post — the same gate as circles and chat — while
  check-in, journal, breathing, sleep and support resources
  stay open to minors.

## Privacy model (structural)

Migration 28. `mood_checkins`, `journal_entries`, `sleep_logs`,
`wellbeing_settings`, `mindfulness_sessions` and
`exam_stress_plans` are **owner-private**: every policy is
`profile_id = auth.uid()`, no public read ever, no anon grant
anywhere (anon reads 401), and the owner account cannot read
another student's private rows through these policies. There is
no diagnosis, condition, risk-score or worth-score column
anywhere; trends are computed client-side from the student's
own rows. Demo seed (`tools/seed-wellbeing-demo.sql`) is one
labeled sample peer circle + post — **no fake mental-health
data and no fake counseling listing is ever seeded**.

## Honest gaps

Campus listings are student-added and owner-moderated today,
not institution-verified; hours must be verified on the
official page (the UI says so). No wearable sleep import.
Peer support is not counseling and says so; distress routes to
qualified professionals and the crisis lines above.
