-- Focus & Productivity demo seed (v1.20): realistic habits,
-- planner blocks, distraction logs, focus sessions, challenges
-- and daily answers for labeled demo members Jordan Ellis
-- (college) and Maya Chen (high school), so Focus can be seen
-- working end to end. Demo members are badged in the UI
-- (profiles.is_demo); rows are owner-only like every student's.
-- Idempotent: clears prior focus rows for these two profiles,
-- then re-inserts with dates relative to today.
-- Apply: supabase.py query --ref <ref> --file tools/seed-focus-demo.sql
-- Purge: delete from focus_* where profile_id in
--   (select id from profiles where is_demo);

begin;

delete from public.focus_partner_checkins where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.focus_shared_goals where owner_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.focus_accountability where proposer_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.focus_challenge_checkins where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.focus_challenge_participants where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.focus_challenges where creator_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.focus_daily_answers where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.focus_reminder_states where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.focus_reminder_prefs where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.focus_distractions where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.focus_plan_blocks where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.focus_sessions where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.focus_daily_goals where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.focus_habit_checkins where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.focus_habits where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));

-- Jordan Ellis (college): habits + a week of check-ins.
insert into public.focus_habits
  (profile_id, name, category, target_days_per_week, cue)
select p.id, v.name, v.category, v.target, v.cue
from public.profiles p
cross join (values
  ('Review MATH 1113 flashcards', 'study', 5, 'After breakfast, at my desk'),
  ('One Pomodoro before phone', 'study', 6, 'Phone charges in the kitchen'),
  ('Walk after dinner', 'health', 4, 'Shoes by the door')
) as v(name, category, target, cue)
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.focus_habit_checkins (profile_id, habit_id, day)
select p.id, h.id, current_date - v.days_ago
from public.profiles p
join public.focus_habits h on h.profile_id = p.id
cross join (values (0), (1), (2), (4), (5)) as v(days_ago)
where p.is_demo and p.display_name = 'Jordan Ellis'
  and h.name = 'Review MATH 1113 flashcards'
on conflict (habit_id, day) do nothing;

insert into public.focus_habit_checkins (profile_id, habit_id, day)
select p.id, h.id, current_date - v.days_ago
from public.profiles p
join public.focus_habits h on h.profile_id = p.id
cross join (values (1), (2), (3), (5), (6)) as v(days_ago)
where p.is_demo and p.display_name = 'Jordan Ellis'
  and h.name = 'One Pomodoro before phone'
on conflict (habit_id, day) do nothing;

-- Jordan: planner blocks today/tomorrow, focus sessions, goals.
insert into public.focus_plan_blocks
  (profile_id, day, start_time, end_time, title, block_type, done)
select p.id, current_date + v.day_off, v.start_t, v.end_t,
  v.title, v.block_type, v.done
from public.profiles p
cross join (values
  (0, '09:00'::time, '09:50'::time, 'CS 1301 lecture', 'class', true),
  (0, '16:00'::time, '16:50'::time, 'MATH 1113 problem set', 'study', false),
  (0, '19:00'::time, '19:30'::time, 'Walk + call home', 'personal', false),
  (1, '10:00'::time, '10:50'::time, 'Trig flashcards + quiz', 'study', false)
) as v(day_off, start_t, end_t, title, block_type, done)
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.focus_sessions
  (profile_id, day, minutes, break_minutes, kind, subject, end_hour)
select p.id, current_date - v.days_ago, v.minutes, v.break_m,
  'pomodoro', v.subject, v.end_hour
from public.profiles p
cross join (values
  (0, 25, 5, 'MATH 1113', 16),
  (1, 50, 10, 'CS 1301', 20),
  (2, 25, 5, 'MATH 1113', 15),
  (3, 50, 10, 'CS 1301', 21),
  (5, 25, 5, 'English', 14)
) as v(days_ago, minutes, break_m, subject, end_hour)
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.focus_daily_goals
  (profile_id, day, text, done, position)
select p.id, current_date + v.day_off, v.text, v.done, v.pos
from public.profiles p
cross join (values
  (0, 'Finish MATH 1113 problem set', false, 0),
  (0, 'Review 10 trig flashcards', true, 1),
  (-1, 'CS 1301 lab prep', true, 0),
  (-1, 'Email professor about office hours', true, 1)
) as v(day_off, text, done, pos)
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.focus_distractions
  (profile_id, day, hour, what, trigger, minutes_lost, note)
select p.id, current_date - v.days_ago, v.hour, v.what,
  v.trigger, v.minutes, v.note
from public.profiles p
cross join (values
  (1, 21, 'Scrolling short videos', 'video', 35,
   'Phone in kitchen during Pomodoros'),
  (2, 15, 'Group chat notifications', 'phone', 15,
   'Do-not-disturb while studying'),
  (4, 22, 'Gaming with roommates', 'games', 50,
   'Games after 9 PM only')
) as v(days_ago, hour, what, trigger, minutes, note)
where p.is_demo and p.display_name = 'Jordan Ellis';

-- Jordan: personal 14-day challenge, joined + checked in.
insert into public.focus_challenges
  (creator_id, title, description, kind, duration_days,
   starts_on, daily_minutes)
select p.id, '14 days of trig revision',
  'One Pomodoro of MATH 1113 every day counts.',
  'personal', 14, current_date - 4, 25
from public.profiles p
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.focus_challenge_participants
  (challenge_id, profile_id)
select c.id, p.id
from public.profiles p
join public.focus_challenges c on c.creator_id = p.id
where p.is_demo and p.display_name = 'Jordan Ellis'
on conflict (challenge_id, profile_id) do nothing;

insert into public.focus_challenge_checkins
  (challenge_id, profile_id, day, minutes)
select c.id, p.id, current_date - v.days_ago, 25
from public.profiles p
join public.focus_challenges c on c.creator_id = p.id
cross join (values (0), (1), (2), (4)) as v(days_ago)
where p.is_demo and p.display_name = 'Jordan Ellis'
on conflict (challenge_id, profile_id, day) do nothing;

-- Jordan: circle challenge in a circle he already belongs to
-- (skipped silently if the demo membership is absent).
insert into public.focus_challenges
  (creator_id, title, description, kind, circle_id,
   duration_days, starts_on, daily_minutes)
select p.id, '7-day circle study sprint',
  '25 focused minutes a day, together. Counts only, no ranking.',
  'circle', m.circle_id, 7, current_date - 1, 25
from public.profiles p
join public.circle_members m on m.profile_id = p.id
where p.is_demo and p.display_name = 'Jordan Ellis'
order by m.joined_at
limit 1;

insert into public.focus_challenge_participants
  (challenge_id, profile_id)
select c.id, p.id
from public.profiles p
join public.focus_challenges c
  on c.creator_id = p.id and c.kind = 'circle'
where p.is_demo and p.display_name = 'Jordan Ellis'
on conflict (challenge_id, profile_id) do nothing;

insert into public.focus_challenge_checkins
  (challenge_id, profile_id, day, minutes)
select c.id, p.id, current_date - v.days_ago, 30
from public.profiles p
join public.focus_challenges c
  on c.creator_id = p.id and c.kind = 'circle'
cross join (values (0), (1)) as v(days_ago)
where p.is_demo and p.display_name = 'Jordan Ellis'
on conflict (challenge_id, profile_id, day) do nothing;

-- Jordan: reminder prefs (email intent recorded, not sending).
insert into public.focus_reminder_prefs
  (profile_id, email_enabled, email_digest)
select p.id, true, 'daily'
from public.profiles p
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.focus_daily_answers
  (profile_id, day, question_id, subject, correct)
select p.id, current_date - v.days_ago, v.qid, v.subject, v.correct
from public.profiles p
cross join (values
  (1, 'dq-math-3', 'Calculus', true),
  (2, 'dq-cs-2', 'Computer Science', true),
  (3, 'dq-stat-1', 'Statistics', false)
) as v(days_ago, qid, subject, correct)
where p.is_demo and p.display_name = 'Jordan Ellis'
on conflict (profile_id, day) do nothing;

-- Maya Chen (high school): habits, planner, journal, challenge.
insert into public.focus_habits
  (profile_id, name, category, target_days_per_week, cue)
select p.id, v.name, v.category, v.target, v.cue
from public.profiles p
cross join (values
  ('Biology flashcards', 'study', 5, 'On the bus ride home'),
  ('Read 15 minutes', 'mind', 4, 'Before bed, phone away'),
  ('Essay paragraph draft', 'study', 3, 'Saturday morning, library')
) as v(name, category, target, cue)
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.focus_habit_checkins (profile_id, habit_id, day)
select p.id, h.id, current_date - v.days_ago
from public.profiles p
join public.focus_habits h on h.profile_id = p.id
cross join (values (0), (1), (3), (4)) as v(days_ago)
where p.is_demo and p.display_name = 'Maya Chen'
  and h.name = 'Biology flashcards'
on conflict (habit_id, day) do nothing;

insert into public.focus_plan_blocks
  (profile_id, day, start_time, end_time, title, block_type, done)
select p.id, current_date + v.day_off, v.start_t, v.end_t,
  v.title, v.block_type, v.done
from public.profiles p
cross join (values
  (0, '15:30'::time, '16:15'::time, 'Biology unit 3 revision', 'study', false),
  (0, '17:00'::time, '17:30'::time, 'Application essay outline', 'study', false),
  (1, '08:00'::time, '08:45'::time, 'Algebra homework', 'study', false),
  (1, '18:00'::time, '19:00'::time, 'Family dinner', 'personal', false)
) as v(day_off, start_t, end_t, title, block_type, done)
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.focus_sessions
  (profile_id, day, minutes, break_minutes, kind, subject, end_hour)
select p.id, current_date - v.days_ago, v.minutes, v.break_m,
  'pomodoro', v.subject, v.end_hour
from public.profiles p
cross join (values
  (0, 25, 5, 'Biology', 16),
  (1, 25, 5, 'Algebra', 17),
  (2, 50, 10, 'Biology', 19),
  (4, 25, 5, 'English essay', 18)
) as v(days_ago, minutes, break_m, subject, end_hour)
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.focus_daily_goals
  (profile_id, day, text, done, position)
select p.id, current_date + v.day_off, v.text, v.done, v.pos
from public.profiles p
cross join (values
  (0, 'Biology flashcards — unit 3', true, 0),
  (0, 'Draft essay introduction', false, 1),
  (-1, 'Algebra problem set', true, 0)
) as v(day_off, text, done, pos)
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.focus_distractions
  (profile_id, day, hour, what, trigger, minutes_lost, note)
select p.id, current_date - v.days_ago, v.hour, v.what,
  v.trigger, v.minutes, v.note
from public.profiles p
cross join (values
  (1, 20, 'Social media scroll', 'social_media', 40,
   'App timer after dinner'),
  (3, 16, 'TV in the background', 'noise', 20,
   'Study in my room with the door closed')
) as v(days_ago, hour, what, trigger, minutes, note)
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.focus_challenges
  (creator_id, title, description, kind, duration_days,
   starts_on, daily_minutes)
select p.id, '30 days of daily questions',
  'Answer the daily question every day for a month.',
  'personal', 30, current_date - 6, 5
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.focus_challenge_participants
  (challenge_id, profile_id)
select c.id, p.id
from public.profiles p
join public.focus_challenges c on c.creator_id = p.id
where p.is_demo and p.display_name = 'Maya Chen'
on conflict (challenge_id, profile_id) do nothing;

insert into public.focus_challenge_checkins
  (challenge_id, profile_id, day, minutes)
select c.id, p.id, current_date - v.days_ago, 5
from public.profiles p
join public.focus_challenges c on c.creator_id = p.id
cross join (values (0), (1), (2), (3), (5)) as v(days_ago)
where p.is_demo and p.display_name = 'Maya Chen'
on conflict (challenge_id, profile_id, day) do nothing;

insert into public.focus_daily_answers
  (profile_id, day, question_id, subject, correct)
select p.id, current_date - v.days_ago, v.qid, v.subject, v.correct
from public.profiles p
cross join (values
  (1, 'dq-bio-2', 'Biology', true),
  (2, 'dq-math-2', 'Mathematics', true),
  (3, 'dq-eng-2', 'English', true),
  (4, 'dq-hist-2', 'History', false)
) as v(days_ago, qid, subject, correct)
where p.is_demo and p.display_name = 'Maya Chen'
on conflict (profile_id, day) do nothing;

-- Accountability: only where an accepted buddy request already
-- exists for a demo member (the real gate). Inserted accepted
-- here because this is seed data for badged demo accounts; the
-- live flow requires the partner's own accept in the app.
insert into public.focus_accountability
  (request_id, proposer_id, partner_id, status, shared_goal)
select r.id, r.from_profile, r.to_profile, 'accepted',
  'Check in every week — small wins count'
from public.buddy_requests r
join public.profiles p on p.id = r.from_profile
where r.status = 'accepted' and p.is_demo
  and p.display_name = 'Jordan Ellis'
order by r.created_at
limit 1;

insert into public.focus_shared_goals
  (accountability_id, owner_id, title, target_date, status)
select a.id, a.proposer_id,
  'Finish 3 MATH 1113 past papers', current_date + 10, 'active'
from public.focus_accountability a
join public.profiles p on p.id = a.proposer_id
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.focus_partner_checkins
  (accountability_id, profile_id, week_start, wins, focus_next,
   support_ask)
select a.id, a.proposer_id,
  date_trunc('week', current_date)::date,
  'Kept the flashcard habit five days this week',
  'Trig identities before the quiz',
  'Quiz me on Friday if you have ten minutes'
from public.focus_accountability a
join public.profiles p on p.id = a.proposer_id
where p.is_demo and p.display_name = 'Jordan Ellis'
on conflict (accountability_id, profile_id, week_start) do nothing;

commit;
