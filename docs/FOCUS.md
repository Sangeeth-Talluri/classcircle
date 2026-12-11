# Focus & Productivity — pillar 3 (v1.20.0)

One system at `#/focus` (Learn door + sidebar, every persona),
woven into My Day. It answers the vision's sixth promise —
*help me stay focused and motivated* — without surveillance,
ranking, or a worth score.

## What shipped

- **Habit tracker** — habits with a target of 1–7 days/week, a
  cue ("after breakfast"), daily check-ins, a Monday–Sunday week
  view, streaks, archive/delete. The week is the unit: a missed
  day never erases a habit, and targets under 7 leave room for
  real life.
- **Smart reminder center** — generated in-app, at read time,
  from the student's real rows: assignments due/overdue, exams,
  study/tutor sessions, application deadlines (only for personas
  the Apply journey belongs to), today's/tomorrow's planner
  blocks, habit nudges, challenge check-ins, and the daily
  question. Lead days per category, category toggles, dismiss
  and snooze-until-tomorrow. Every reminder names its source
  row; nothing is invented and **nothing is sent anywhere** —
  the list is the delivery.
- **Daily/weekly planner** — plan blocks (date, start/end,
  title, type study/class/personal, notes, done), a week view
  with planned minutes, overlap heads-up, simple form editing
  (no drag required). Today's blocks appear on My Day and in
  reminders. Rest is a personal block — planned like it matters.
- **Distraction journal** — what, when (date + hour), minutes
  lost, trigger (phone, social media, video, games, noise,
  people, tiredness, stress, other), and a next-time guardrail.
  Patterns summary: totals, top triggers, time-of-day, one plain
  observation. Patterns, not blame; private forever.
- **Study challenges, 7/14/30 days** — personal challenges and
  circle challenges (visible only to that circle's members),
  join/leave, daily check-in with minutes, personal progress
  and streak. Circle progress is **aggregate counts only**
  (participants, check-ins, minutes) via the
  `challenge_aggregate` RPC — never names, never a ranking.
  The older 300-minute circle challenge card now links here.
- **Accountability partner** — pair with an accepted study
  buddy. Two gates, both in the database: the buddy accept
  (`private.can_chat_pair` — mutual accept, no block, minors:
  guardian consent + verified-student counterpart) **and** the
  partner's own accept of the accountability link. Buddy accept
  alone shares nothing. Shared goals are visible only to the
  accepted pair; weekly check-in prompts rotate and answers
  pass the healthy-chat moderation flag (study-focused, kind,
  no contact details). Either side can end the link, which
  stops all sharing immediately; a declined/ended link never
  blocks a fresh proposal later.
- **Productivity analytics** — focus minutes and sessions
  (Pomodoro completions log themselves; manual sessions log in
  one tap), daily-goal completion (goals are now synced rows,
  imported once from the old device-local list), habit
  consistency against target, buddy sessions completed,
  distraction patterns. SVG 7-day chart. Several honest
  signals — **never one score for a student's worth**, and
  nothing here feeds ads, ranking or matching.
- **Gentle burnout signals** — computed client-side from the
  student's own logs only: very long focus without breaks,
  repeated heavy days, a late-night pattern, no rest day,
  skipped breaks. Output is a rest nudge with suggestions, a
  wellbeing-support link (help board), and a 988 crisis line.
  **Never a diagnosis**, never medical advice, and no health
  inference is stored server-side.
- **Daily question + today's challenge on My Day** — a curated
  rotating question bank by subject and persona (a high
  schooler never gets a college-only question), answer streak,
  explanations; a rotating small-action challenge; a weekly
  progress summary card; reminder center, today's plan and any
  rest nudge beside them.

## Email-ready reminders — structure, honestly not sending

v1.20 stores reminder preferences, including an explicit email
opt-in (`email_enabled`), digest cadence (daily/weekly/off) and
quiet hours, in `focus_reminder_prefs`. **No email or push is
sent.** The UI says so in the preferences form, and the feature
matrix labels email/push as future Pro depth. When the sender
ships, the planned structure is:

1. **Queue table** `reminder_outbox` (service-role only):
   `id, profile_id, reminder_key, channel (email|push),
   payload jsonb (title, detail, route), scheduled_for,
   sent_at, status (queued|sent|failed|suppressed),
   dedupe_key unique` — the same deterministic `reminder_key`
   the in-app center generates, so a reminder is never emailed
   twice and dismiss/snooze state suppresses the send.
2. **Scheduler**: Supabase `pg_cron` hourly (never cron from a
   laptop, docs/SCALE.md) invoking an Edge Function that
   rebuilds each opted-in student's reminders with the same
   rules as `buildReminders` in `assets/js/logic.js`, applies
   quiet hours and digest cadence, and enqueues due items.
3. **Sender**: a transactional provider (Resend/SES class)
   with custom SMTP, SPF/DKIM, one-click unsubscribe, and
   suppression on bounce/complaint. Push (Web Push) follows
   the same outbox with its own opt-in.
4. **Consent rules**: email only with `email_enabled` opt-in;
   minors only with guardian consent on record; deadline
   reminders stay in-app-free for everyone (email/push depth
   is the Pro row in docs/PRICING.md — safety and belonging
   are never paywalled, and no reminder about safety is ever
   gated).
5. **Honesty gate**: the UI copy changes from "not sending
   yet" to "sending" only after a real send is verified end to
   end, the same rule as every other not-yet-live surface.

## Data and safety (migration 20)

Fifteen `focus_*` tables. Owner-only RLS with column grants and
no anon access for habits, check-ins, daily goals, focus
sessions, plan blocks, distractions, reminder prefs/states and
daily answers. Circle challenges: member read, membership +
guardian gate to create/join, aggregate-counts RPC.
Accountability, shared goals and partner check-ins: accepted
pair only, moderation triggers, transition guard (the proposer
cannot accept their own proposal). Lists bounded (≤200, check-in
histories ≤400); indexes per screen; no realtime. Demo seed:
`tools/seed-focus-demo.sql` (Jordan/Maya, relative dates,
re-runnable).

## Persona notes

Every persona gets Focus; the content adapts. Application
deadline reminders appear only when Apply belongs to the
student (high school, or opted-in transfer/grad/scholarships).
Daily questions filter by persona and prefer the student's
subjects. Tutors/mentors get the same habits/planner/reminders
for their own study and teaching week — no earnings surfaces
are mixed in.
