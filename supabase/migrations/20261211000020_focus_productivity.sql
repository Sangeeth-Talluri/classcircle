-- ClassCircle v1.20.0 (Dec 11, 2026): Focus & Productivity complete.
-- Pillar 3 (docs/VISION.md): habit tracker, smart in-app reminder
-- center, daily/weekly planner, distraction journal, 7/14/30-day
-- personal + circle challenges, accountability partners, focus
-- analytics, gentle burnout signals, daily question + today's
-- challenge. Reminders are generated in-app from real rows;
-- email preferences are stored for a future sender and nothing
-- is emailed yet (docs/FOCUS.md — no fake notifications).
--
-- Safety model:
--   * Owner-only by default: RLS on, no anon grant, column grants
--     (profile_id insert-only), (select auth.uid()) initplan
--     policies (docs/SCALE.md rule 2). Habits, planner, journal,
--     analytics inputs and daily answers are private forever —
--     they never feed ads, ranking or matching.
--   * Circle challenges are visible only to members of that
--     circle (joining already passed the guardian-consent gate);
--     aggregates are counts only via challenge_aggregate — no
--     leaderboard, no ranking of individuals.
--   * Accountability requires BOTH gates: an accepted buddy
--     request passing private.can_chat_pair (mutual accept, no
--     block, minors: guardian consent + verified counterpart)
--     AND the partner's own accept of the accountability link.
--     Buddy accept alone shares nothing. Shared goals and weekly
--     check-ins are visible only to the accepted pair, pass the
--     healthy-chat moderation flag, and carry no contact details.
--   * Burnout signals are computed client-side from the student's
--     own logs; no health inference is stored server-side.
--
-- Scale note: ~3-15 habits, ~100-700 habit check-ins, ~5-30 plan
-- blocks/week, ~0-100 distraction logs, ~1-10 challenges per
-- student per term. Lists bounded client-side (<=200, check-ins
-- <=400). Indexes cover each screen; no realtime.


-- ------------------------------------------------------ focus_habits
create table if not exists public.focus_habits (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  name text not null
    check (char_length(btrim(name)) between 1 and 120),
  category text not null default 'study'
    check (category in ('study', 'health', 'mind', 'social', 'other')),
  target_days_per_week int not null default 5
    check (target_days_per_week between 1 and 7),
  cue text not null default '' check (char_length(cue) <= 160),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.focus_habits enable row level security;
revoke all on public.focus_habits from anon, authenticated;
grant select on public.focus_habits to authenticated;
grant insert (profile_id, name, category, target_days_per_week, cue, active)
  on public.focus_habits to authenticated;
grant update (name, category, target_days_per_week, cue, active, updated_at)
  on public.focus_habits to authenticated;
grant delete on public.focus_habits to authenticated;

create policy "focus_habits: owner only"
  on public.focus_habits for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create trigger trg_focus_habits_touch
  before update on public.focus_habits
  for each row execute function private.touch_updated_at();

create index if not exists focus_habits_profile_idx
  on public.focus_habits (profile_id, active, created_at);

-- ------------------------------------------------- focus_habit_checkins
create table if not exists public.focus_habit_checkins (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  habit_id uuid not null references public.focus_habits (id)
    on delete cascade,
  day date not null,
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  unique (habit_id, day)
);

alter table public.focus_habit_checkins enable row level security;
revoke all on public.focus_habit_checkins from anon, authenticated;
grant select on public.focus_habit_checkins to authenticated;
grant insert (profile_id, habit_id, day, note)
  on public.focus_habit_checkins to authenticated;
grant update (day, note) on public.focus_habit_checkins to authenticated;
grant delete on public.focus_habit_checkins to authenticated;

create policy "focus_habit_checkins: owner only"
  on public.focus_habit_checkins for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid())
    and exists (select 1 from public.focus_habits h
                where h.id = habit_id
                  and h.profile_id = (select auth.uid())));

create index if not exists focus_habit_checkins_profile_day_idx
  on public.focus_habit_checkins (profile_id, day desc);
create index if not exists focus_habit_checkins_habit_idx
  on public.focus_habit_checkins (habit_id, day desc);


-- ------------------------------------------------------ focus_daily_goals
create table if not exists public.focus_daily_goals (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  day date not null,
  text text not null
    check (char_length(btrim(text)) between 1 and 120),
  done boolean not null default false,
  position int not null default 0 check (position between 0 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.focus_daily_goals enable row level security;
revoke all on public.focus_daily_goals from anon, authenticated;
grant select on public.focus_daily_goals to authenticated;
grant insert (profile_id, day, text, done, position)
  on public.focus_daily_goals to authenticated;
grant update (day, text, done, position, updated_at)
  on public.focus_daily_goals to authenticated;
grant delete on public.focus_daily_goals to authenticated;

create policy "focus_daily_goals: owner only"
  on public.focus_daily_goals for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create trigger trg_focus_daily_goals_touch
  before update on public.focus_daily_goals
  for each row execute function private.touch_updated_at();

create index if not exists focus_daily_goals_profile_day_idx
  on public.focus_daily_goals (profile_id, day desc, position);

-- ------------------------------------------------------ focus_sessions
create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  day date not null default current_date,
  minutes int not null check (minutes between 1 and 720),
  break_minutes int not null default 0
    check (break_minutes between 0 and 240),
  kind text not null default 'pomodoro'
    check (kind in ('pomodoro', 'manual', 'buddy')),
  subject text not null default '' check (char_length(subject) <= 80),
  started_at timestamptz,
  ended_at timestamptz,
  end_hour int check (end_hour is null or end_hour between 0 and 23),
  created_at timestamptz not null default now()
);

alter table public.focus_sessions enable row level security;
revoke all on public.focus_sessions from anon, authenticated;
grant select on public.focus_sessions to authenticated;
grant insert (profile_id, day, minutes, break_minutes, kind, subject, started_at, ended_at, end_hour)
  on public.focus_sessions to authenticated;
grant update (day, minutes, break_minutes, kind, subject, started_at, ended_at, end_hour)
  on public.focus_sessions to authenticated;
grant delete on public.focus_sessions to authenticated;

create policy "focus_sessions: owner only"
  on public.focus_sessions for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create index if not exists focus_sessions_profile_day_idx
  on public.focus_sessions (profile_id, day desc);

-- ------------------------------------------------------ focus_plan_blocks
create table if not exists public.focus_plan_blocks (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  day date not null,
  start_time time,
  end_time time,
  title text not null
    check (char_length(btrim(title)) between 1 and 160),
  block_type text not null default 'study'
    check (block_type in ('study', 'class', 'personal')),
  notes text not null default '' check (char_length(notes) <= 500),
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (start_time is null or end_time is null
         or end_time > start_time)
);

alter table public.focus_plan_blocks enable row level security;
revoke all on public.focus_plan_blocks from anon, authenticated;
grant select on public.focus_plan_blocks to authenticated;
grant insert (profile_id, day, start_time, end_time, title, block_type, notes, done)
  on public.focus_plan_blocks to authenticated;
grant update (day, start_time, end_time, title, block_type, notes, done, updated_at)
  on public.focus_plan_blocks to authenticated;
grant delete on public.focus_plan_blocks to authenticated;

create policy "focus_plan_blocks: owner only"
  on public.focus_plan_blocks for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create trigger trg_focus_plan_blocks_touch
  before update on public.focus_plan_blocks
  for each row execute function private.touch_updated_at();

create index if not exists focus_plan_blocks_profile_day_idx
  on public.focus_plan_blocks (profile_id, day, start_time);

-- ------------------------------------------------------ focus_distractions
create table if not exists public.focus_distractions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  day date not null default current_date,
  hour int check (hour is null or hour between 0 and 23),
  what text not null
    check (char_length(btrim(what)) between 1 and 160),
  trigger text not null default 'other'
    check (trigger in ('phone', 'social_media', 'video', 'games',
                       'noise', 'people', 'tiredness', 'stress',
                       'other')),
  minutes_lost int not null check (minutes_lost between 1 and 720),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);

alter table public.focus_distractions enable row level security;
revoke all on public.focus_distractions from anon, authenticated;
grant select on public.focus_distractions to authenticated;
grant insert (profile_id, day, hour, what, trigger, minutes_lost, note)
  on public.focus_distractions to authenticated;
grant update (day, hour, what, trigger, minutes_lost, note)
  on public.focus_distractions to authenticated;
grant delete on public.focus_distractions to authenticated;

create policy "focus_distractions: owner only"
  on public.focus_distractions for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create index if not exists focus_distractions_profile_day_idx
  on public.focus_distractions (profile_id, day desc);

-- ------------------------------------------------ focus_reminder_prefs
-- One row per student. email_enabled records intent for the
-- future sender only — no email is sent in v1.20 (docs/FOCUS.md).
create table if not exists public.focus_reminder_prefs (
  profile_id uuid primary key references public.profiles (id)
    on delete cascade,
  assignments boolean not null default true,
  exams boolean not null default true,
  sessions boolean not null default true,
  deadlines boolean not null default true,
  habits boolean not null default true,
  challenges boolean not null default true,
  planner boolean not null default true,
  daily boolean not null default true,
  assignment_lead_days int not null default 3
    check (assignment_lead_days between 0 and 30),
  exam_lead_days int not null default 7
    check (exam_lead_days between 0 and 60),
  deadline_lead_days int not null default 14
    check (deadline_lead_days between 0 and 90),
  session_lead_days int not null default 2
    check (session_lead_days between 0 and 14),
  email_enabled boolean not null default false,
  email_digest text not null default 'daily'
    check (email_digest in ('daily', 'weekly', 'off')),
  quiet_hours_start time not null default '22:00',
  quiet_hours_end time not null default '07:00',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.focus_reminder_prefs enable row level security;
revoke all on public.focus_reminder_prefs from anon, authenticated;
grant select on public.focus_reminder_prefs to authenticated;
grant insert (profile_id, assignments, exams, sessions, deadlines,
              habits, challenges, planner, daily,
              assignment_lead_days, exam_lead_days,
              deadline_lead_days, session_lead_days, email_enabled,
              email_digest, quiet_hours_start, quiet_hours_end)
  on public.focus_reminder_prefs to authenticated;
grant update (assignments, exams, sessions, deadlines, habits,
              challenges, planner, daily, assignment_lead_days,
              exam_lead_days, deadline_lead_days, session_lead_days,
              email_enabled, email_digest, quiet_hours_start,
              quiet_hours_end, updated_at)
  on public.focus_reminder_prefs to authenticated;
grant delete on public.focus_reminder_prefs to authenticated;

create policy "focus_reminder_prefs: owner only"
  on public.focus_reminder_prefs for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create trigger trg_focus_reminder_prefs_touch
  before update on public.focus_reminder_prefs
  for each row execute function private.touch_updated_at();


-- ------------------------------------------------------ focus_reminder_states
create table if not exists public.focus_reminder_states (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  reminder_key text not null
    check (char_length(reminder_key) between 1 and 200),
  state text not null check (state in ('dismissed', 'snoozed')),
  snooze_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, reminder_key)
);

alter table public.focus_reminder_states enable row level security;
revoke all on public.focus_reminder_states from anon, authenticated;
grant select on public.focus_reminder_states to authenticated;
grant insert (profile_id, reminder_key, state, snooze_until)
  on public.focus_reminder_states to authenticated;
grant update (state, snooze_until, updated_at)
  on public.focus_reminder_states to authenticated;
grant delete on public.focus_reminder_states to authenticated;

create policy "focus_reminder_states: owner only"
  on public.focus_reminder_states for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create trigger trg_focus_reminder_states_touch
  before update on public.focus_reminder_states
  for each row execute function private.touch_updated_at();

create index if not exists focus_reminder_states_profile_idx
  on public.focus_reminder_states (profile_id, updated_at desc);

-- ------------------------------------------------------ focus_daily_answers
create table if not exists public.focus_daily_answers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  day date not null,
  question_id text not null
    check (char_length(question_id) between 1 and 80),
  subject text not null default '' check (char_length(subject) <= 80),
  correct boolean not null default false,
  created_at timestamptz not null default now(),
  unique (profile_id, day)
);

alter table public.focus_daily_answers enable row level security;
revoke all on public.focus_daily_answers from anon, authenticated;
grant select on public.focus_daily_answers to authenticated;
grant insert (profile_id, day, question_id, subject, correct)
  on public.focus_daily_answers to authenticated;
grant delete on public.focus_daily_answers to authenticated;

create policy "focus_daily_answers: owner only"
  on public.focus_daily_answers for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create index if not exists focus_daily_answers_profile_day_idx
  on public.focus_daily_answers (profile_id, day desc);

-- ------------------------------------------------------ focus_challenges
-- Personal challenges are private. Circle challenges are readable
-- by members of that circle only; joining/checking in is opt-in
-- and progress is aggregate counts, never a ranking.
create table if not exists public.focus_challenges (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles (id)
    on delete cascade,
  title text not null
    check (char_length(btrim(title)) between 1 and 120),
  description text not null default ''
    check (char_length(description) <= 600),
  kind text not null default 'personal'
    check (kind in ('personal', 'circle')),
  circle_id uuid references public.circles (id) on delete cascade,
  duration_days int not null check (duration_days in (7, 14, 30)),
  starts_on date not null,
  daily_minutes int not null default 0
    check (daily_minutes between 0 and 600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'personal' and circle_id is null)
         or (kind = 'circle' and circle_id is not null))
);

alter table public.focus_challenges enable row level security;
revoke all on public.focus_challenges from anon, authenticated;
grant select on public.focus_challenges to authenticated;
grant insert (creator_id, title, description, kind, circle_id,
              duration_days, starts_on, daily_minutes)
  on public.focus_challenges to authenticated;
grant update (title, description, duration_days, starts_on,
              daily_minutes, updated_at)
  on public.focus_challenges to authenticated;
grant delete on public.focus_challenges to authenticated;

create trigger trg_focus_challenges_touch
  before update on public.focus_challenges
  for each row execute function private.touch_updated_at();

create or replace function private.guard_focus_challenge()
returns trigger
language plpgsql
as $$
begin
  if private.moderation_flag(new.title)
     or private.moderation_flag(new.description) then
    raise exception 'Keep the challenge study-focused and kind — no contact details.';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_focus_challenge() from public;
drop trigger if exists trg_focus_challenge_clean
  on public.focus_challenges;
create trigger trg_focus_challenge_clean
  before insert or update on public.focus_challenges
  for each row execute function private.guard_focus_challenge();

create index if not exists focus_challenges_creator_idx
  on public.focus_challenges (creator_id, starts_on desc);
create index if not exists focus_challenges_circle_idx
  on public.focus_challenges (circle_id, starts_on desc)
  where circle_id is not null;

-- ------------------------------------------- focus_challenge_participants
create table if not exists public.focus_challenge_participants (
  challenge_id uuid not null references public.focus_challenges (id)
    on delete cascade,
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  status text not null default 'active'
    check (status in ('active', 'left', 'completed')),
  joined_at timestamptz not null default now(),
  primary key (challenge_id, profile_id)
);

alter table public.focus_challenge_participants enable row level security;
revoke all on public.focus_challenge_participants from anon, authenticated;
grant select on public.focus_challenge_participants to authenticated;
grant insert (challenge_id, profile_id)
  on public.focus_challenge_participants to authenticated;
grant update (status) on public.focus_challenge_participants
  to authenticated;
grant delete on public.focus_challenge_participants to authenticated;

-- Challenge policies live here: they reference the
-- participants table, which must exist first.
create policy "focus_challenges: creator, participant or circle member reads"
  on public.focus_challenges for select to authenticated
  using (creator_id = (select auth.uid())
    or exists (select 1 from public.focus_challenge_participants p
               where p.challenge_id = focus_challenges.id
                 and p.profile_id = (select auth.uid()))
    or (kind = 'circle' and exists (
          select 1 from public.circle_members m
          where m.circle_id = focus_challenges.circle_id
            and m.profile_id = (select auth.uid()))));
create policy "focus_challenges: create own, circle needs membership"
  on public.focus_challenges for insert to authenticated
  with check (creator_id = (select auth.uid())
    and (kind = 'personal'
      or (exists (select 1 from public.circle_members m
                  where m.circle_id = circle_id
                    and m.profile_id = (select auth.uid()))
          and exists (select 1
                      from private.profile_flags((select auth.uid())) f
                      where (not f.is_minor or f.guardian_consent)))));
create policy "focus_challenges: creator edits"
  on public.focus_challenges for update to authenticated
  using (creator_id = (select auth.uid()))
  with check (creator_id = (select auth.uid()));
create policy "focus_challenges: creator deletes"
  on public.focus_challenges for delete to authenticated
  using (creator_id = (select auth.uid()));

create policy "focus_challenge_participants: read own"
  on public.focus_challenge_participants for select to authenticated
  using (profile_id = (select auth.uid()));
create policy "focus_challenge_participants: join visible challenge"
  on public.focus_challenge_participants for insert to authenticated
  with check (profile_id = (select auth.uid())
    and exists (select 1 from public.focus_challenges c
                where c.id = challenge_id
                  and (c.creator_id = (select auth.uid())
                    or (c.kind = 'circle'
                        and exists (select 1
                                    from public.circle_members m
                                    where m.circle_id = c.circle_id
                                      and m.profile_id =
                                          (select auth.uid()))
                        and exists (select 1 from private.profile_flags(
                                      (select auth.uid())) f
                                    where (not f.is_minor
                                           or f.guardian_consent))))));
create policy "focus_challenge_participants: update own"
  on public.focus_challenge_participants for update to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
create policy "focus_challenge_participants: leave own"
  on public.focus_challenge_participants for delete to authenticated
  using (profile_id = (select auth.uid()));

create index if not exists focus_challenge_participants_profile_idx
  on public.focus_challenge_participants (profile_id, joined_at desc);

-- ---------------------------------------------- focus_challenge_checkins
create table if not exists public.focus_challenge_checkins (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.focus_challenges (id)
    on delete cascade,
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  day date not null,
  minutes int not null default 0 check (minutes between 0 and 1440),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  unique (challenge_id, profile_id, day)
);

alter table public.focus_challenge_checkins enable row level security;
revoke all on public.focus_challenge_checkins from anon, authenticated;
grant select on public.focus_challenge_checkins to authenticated;
grant insert (challenge_id, profile_id, day, minutes, note)
  on public.focus_challenge_checkins to authenticated;
grant update (day, minutes, note)
  on public.focus_challenge_checkins to authenticated;
grant delete on public.focus_challenge_checkins to authenticated;

create policy "focus_challenge_checkins: owner only"
  on public.focus_challenge_checkins for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid())
    and exists (select 1
                from public.focus_challenge_participants p
                where p.challenge_id =
                        focus_challenge_checkins.challenge_id
                  and p.profile_id = (select auth.uid())
                  and p.status = 'active'));

create index if not exists focus_challenge_checkins_profile_day_idx
  on public.focus_challenge_checkins (profile_id, day desc);
create index if not exists focus_challenge_checkins_challenge_idx
  on public.focus_challenge_checkins (challenge_id, day desc);

-- Aggregate counts only — participants/check-ins/minutes, never
-- names, never a ranking. Caller must be creator, participant,
-- or a member of the challenge's circle.
create or replace function public.challenge_aggregate(
  p_challenge uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_allowed boolean;
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  select exists (
    select 1 from public.focus_challenges c
    where c.id = p_challenge
      and (c.creator_id = v_uid
        or exists (select 1
                   from public.focus_challenge_participants p
                   where p.challenge_id = c.id
                     and p.profile_id = v_uid)
        or (c.kind = 'circle' and exists (
              select 1 from public.circle_members m
              where m.circle_id = c.circle_id
                and m.profile_id = v_uid)))
  ) into v_allowed;
  if not v_allowed then
    raise exception 'not a participant in this challenge'
      using errcode = '42501';
  end if;
  select jsonb_build_object(
    'participants', (select count(*)
                     from public.focus_challenge_participants p
                     where p.challenge_id = p_challenge
                       and p.status = 'active'),
    'checkins', (select count(*)
                 from public.focus_challenge_checkins k
                 where k.challenge_id = p_challenge),
    'today_checkins', (select count(*)
                       from public.focus_challenge_checkins k
                       where k.challenge_id = p_challenge
                         and k.day = current_date),
    'total_minutes', (select coalesce(sum(k.minutes), 0)
                      from public.focus_challenge_checkins k
                      where k.challenge_id = p_challenge)
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.challenge_aggregate(uuid)
  from public, anon;
grant execute on function public.challenge_aggregate(uuid)
  to authenticated;


-- -------------------------------------------------- focus_accountability
-- Second mutual accept on top of the buddy accept. Insert passes
-- private.can_chat_pair (accepted buddy request, no block, minors
-- gates); the partner must still accept this link before any
-- goal or check-in is shared.
create table if not exists public.focus_accountability (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null
    references public.buddy_requests (id) on delete cascade,
  proposer_id uuid not null references public.profiles (id)
    on delete cascade,
  partner_id uuid not null references public.profiles (id)
    on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'ended')),
  shared_goal text not null default ''
    check (char_length(shared_goal) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (proposer_id <> partner_id)
);

alter table public.focus_accountability enable row level security;
revoke all on public.focus_accountability from anon, authenticated;
grant select on public.focus_accountability to authenticated;
grant insert (request_id, proposer_id, partner_id, shared_goal)
  on public.focus_accountability to authenticated;
grant update (status, shared_goal, updated_at)
  on public.focus_accountability to authenticated;
grant delete on public.focus_accountability to authenticated;

create policy "focus_accountability: pair reads"
  on public.focus_accountability for select to authenticated
  using (proposer_id = (select auth.uid())
         or partner_id = (select auth.uid()));
create policy "focus_accountability: accepted buddies propose"
  on public.focus_accountability for insert to authenticated
  with check (proposer_id = (select auth.uid())
    and private.can_chat_pair(proposer_id, partner_id, request_id));
create policy "focus_accountability: pair updates"
  on public.focus_accountability for update to authenticated
  using (proposer_id = (select auth.uid())
         or partner_id = (select auth.uid()))
  with check (proposer_id = (select auth.uid())
              or partner_id = (select auth.uid()));
create policy "focus_accountability: proposer withdraws pending"
  on public.focus_accountability for delete to authenticated
  using (proposer_id = (select auth.uid()) and status = 'pending');

create or replace function private.guard_focus_accountability()
returns trigger
language plpgsql
as $$
begin
  if private.moderation_flag(new.shared_goal) then
    raise exception 'Keep the shared goal study-focused and kind — no contact details.';
  end if;
  -- Service-role/management writes (auth.uid() is null) seed demo
  -- data and already bypass RLS; the guard binds signed-in users.
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    return new;
  end if;
  if new.status = old.status then return new; end if;
  -- Partner accepts/declines a pending proposal; the proposer cannot accept their own proposal. Either side may end an
  -- accepted link, which immediately stops all sharing.
  if old.status = 'pending' and new.status in ('accepted', 'declined')
     and auth.uid() = old.partner_id then
    return new;
  end if;
  if old.status = 'pending' and new.status = 'ended'
     and auth.uid() = old.proposer_id then
    return new;
  end if;
  if old.status = 'accepted' and new.status = 'ended'
     and auth.uid() in (old.proposer_id, old.partner_id) then
    return new;
  end if;
  raise exception 'That accountability change is not allowed.';
end;
$$;
revoke all on function private.guard_focus_accountability() from public;
drop trigger if exists trg_focus_accountability_guard
  on public.focus_accountability;
create trigger trg_focus_accountability_guard
  before insert or update on public.focus_accountability
  for each row execute function private.guard_focus_accountability();

create trigger trg_focus_accountability_touch
  before update on public.focus_accountability
  for each row execute function private.touch_updated_at();

-- One live link per buddy pair; a declined/ended link never
-- blocks a fresh proposal later.
create unique index if not exists focus_accountability_live_idx
  on public.focus_accountability (request_id)
  where status in ('pending', 'accepted');
create index if not exists focus_accountability_proposer_idx
  on public.focus_accountability (proposer_id, status);
create index if not exists focus_accountability_partner_idx
  on public.focus_accountability (partner_id, status);

-- ---------------------------------------------------- focus_shared_goals
-- Visible to the owner and, only while the link is accepted, to
-- the accountability partner. Ending the link ends visibility.
create table if not exists public.focus_shared_goals (
  id uuid primary key default gen_random_uuid(),
  accountability_id uuid not null
    references public.focus_accountability (id) on delete cascade,
  owner_id uuid not null references public.profiles (id)
    on delete cascade,
  title text not null
    check (char_length(btrim(title)) between 1 and 160),
  target_date date,
  status text not null default 'active'
    check (status in ('active', 'done', 'paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.focus_shared_goals enable row level security;
revoke all on public.focus_shared_goals from anon, authenticated;
grant select on public.focus_shared_goals to authenticated;
grant insert (accountability_id, owner_id, title, target_date, status)
  on public.focus_shared_goals to authenticated;
grant update (title, target_date, status, updated_at)
  on public.focus_shared_goals to authenticated;
grant delete on public.focus_shared_goals to authenticated;

create policy "focus_shared_goals: owner or accepted partner reads"
  on public.focus_shared_goals for select to authenticated
  using (owner_id = (select auth.uid())
    or exists (select 1 from public.focus_accountability a
               where a.id = accountability_id
                 and a.status = 'accepted'
                 and (a.proposer_id = (select auth.uid())
                      or a.partner_id = (select auth.uid()))));
create policy "focus_shared_goals: owner writes on accepted link"
  on public.focus_shared_goals for insert to authenticated
  with check (owner_id = (select auth.uid())
    and exists (select 1 from public.focus_accountability a
                where a.id = accountability_id
                  and a.status = 'accepted'
                  and (a.proposer_id = (select auth.uid())
                       or a.partner_id = (select auth.uid()))));
create policy "focus_shared_goals: owner edits"
  on public.focus_shared_goals for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "focus_shared_goals: owner deletes"
  on public.focus_shared_goals for delete to authenticated
  using (owner_id = (select auth.uid()));

create or replace function private.guard_focus_shared_text()
returns trigger
language plpgsql
as $$
begin
  if private.moderation_flag(coalesce(new.title, '')) then
    raise exception 'Keep it study-focused and kind — no contact details.';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_focus_shared_text() from public;
drop trigger if exists trg_focus_shared_goals_clean
  on public.focus_shared_goals;
create trigger trg_focus_shared_goals_clean
  before insert or update on public.focus_shared_goals
  for each row execute function private.guard_focus_shared_text();

create trigger trg_focus_shared_goals_touch
  before update on public.focus_shared_goals
  for each row execute function private.touch_updated_at();

create index if not exists focus_shared_goals_accountability_idx
  on public.focus_shared_goals (accountability_id, created_at desc);
create index if not exists focus_shared_goals_owner_idx
  on public.focus_shared_goals (owner_id, status);

-- ------------------------------------------------- focus_partner_checkins
-- Weekly check-in prompts, answered in-app. Same moderation and
-- no-contact rules as healthy buddy chat.
create table if not exists public.focus_partner_checkins (
  id uuid primary key default gen_random_uuid(),
  accountability_id uuid not null
    references public.focus_accountability (id) on delete cascade,
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  week_start date not null,
  wins text not null default '' check (char_length(wins) <= 600),
  focus_next text not null default ''
    check (char_length(focus_next) <= 600),
  support_ask text not null default ''
    check (char_length(support_ask) <= 600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (accountability_id, profile_id, week_start)
);

alter table public.focus_partner_checkins enable row level security;
revoke all on public.focus_partner_checkins from anon, authenticated;
grant select on public.focus_partner_checkins to authenticated;
grant insert (accountability_id, profile_id, week_start, wins,
              focus_next, support_ask)
  on public.focus_partner_checkins to authenticated;
grant update (wins, focus_next, support_ask, updated_at)
  on public.focus_partner_checkins to authenticated;
grant delete on public.focus_partner_checkins to authenticated;

create policy "focus_partner_checkins: accepted pair reads"
  on public.focus_partner_checkins for select to authenticated
  using (exists (select 1 from public.focus_accountability a
                 where a.id = accountability_id
                   and a.status = 'accepted'
                   and (a.proposer_id = (select auth.uid())
                        or a.partner_id = (select auth.uid()))));
create policy "focus_partner_checkins: accepted pair writes own"
  on public.focus_partner_checkins for insert to authenticated
  with check (profile_id = (select auth.uid())
    and exists (select 1 from public.focus_accountability a
                where a.id = accountability_id
                  and a.status = 'accepted'
                  and (a.proposer_id = (select auth.uid())
                       or a.partner_id = (select auth.uid()))));
create policy "focus_partner_checkins: owner edits"
  on public.focus_partner_checkins for update to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
create policy "focus_partner_checkins: owner deletes"
  on public.focus_partner_checkins for delete to authenticated
  using (profile_id = (select auth.uid()));

create or replace function private.guard_focus_partner_checkin()
returns trigger
language plpgsql
as $$
begin
  if private.moderation_flag(new.wins)
     or private.moderation_flag(new.focus_next)
     or private.moderation_flag(new.support_ask) then
    raise exception 'Keep it study-focused and kind — no contact details.';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_focus_partner_checkin() from public;
drop trigger if exists trg_focus_partner_checkins_clean
  on public.focus_partner_checkins;
create trigger trg_focus_partner_checkins_clean
  before insert or update on public.focus_partner_checkins
  for each row execute function private.guard_focus_partner_checkin();

create trigger trg_focus_partner_checkins_touch
  before update on public.focus_partner_checkins
  for each row execute function private.touch_updated_at();

create index if not exists focus_partner_checkins_accountability_idx
  on public.focus_partner_checkins (accountability_id, week_start desc);
create index if not exists focus_partner_checkins_profile_idx
  on public.focus_partner_checkins (profile_id, week_start desc);

