-- ClassCircle v1.18.0 (Dec 11, 2026): Academic Hub complete.
-- Pillar 1 (docs/VISION.md): assignment/homework/project tracker,
-- weekly timetable, grade/GPA tracker, attendance, syllabus topics.
-- One system, persona-aware labels in the UI (high-school homework
-- and college assignments are the same rows).
--
-- Safety model:
--   * Every table is owner-only: RLS on, no anon grant at all,
--     authenticated gets column grants (profile_id is insert-only,
--     never updatable) and an owner policy in the (select auth.uid())
--     initplan form (docs/SCALE.md rule 2).
--   * Academic records are private by construction: no public
--     policy, no aggregate RPC, nothing another student can read.
--     Grades/attendance never feed ads, ranking or matching
--     (docs/STRATEGY.md ads policy: never in grades surfaces).
--   * Group-project members are plain text names the owner typed —
--     no contact surface, no messaging path is created.
--   * Text is length-capped and subtasks size-capped so a row stays
--     small at 100k users. Lists are bounded client-side (<=200).
--
-- Scale note: ~10-60 assignments, ~5-15 classes, ~20-80 grades,
-- ~100-400 attendance rows, ~20-100 topics per student per term.
-- Every list query filters profile_id first; indexes below cover
-- each screen's ordering. No realtime, no per-row policy functions.

-- ------------------------------------------------ academic_assignments
-- kind: homework (HS framing) / assignment (college) / project
-- (group work with milestones in subtasks + member names).
create table if not exists public.academic_assignments (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  kind text not null default 'assignment'
    check (kind in ('homework', 'assignment', 'project')),
  subject text not null
    check (char_length(btrim(subject)) between 1 and 80),
  title text not null
    check (char_length(btrim(title)) between 1 and 160),
  due_at timestamptz not null,
  status text not null default 'not_started'
    check (status in ('not_started', 'in_progress', 'submitted',
                      'graded')),
  priority text not null default 'normal'
    check (priority in ('low', 'normal', 'high')),
  notes text check (notes is null or char_length(notes) <= 1000),
  group_members text
    check (group_members is null
           or char_length(group_members) <= 300),
  -- milestones/tasks: [{label, done}] — validated in app logic.
  subtasks jsonb not null default '[]'::jsonb
    check (jsonb_typeof(subtasks) = 'array'
           and octet_length(subtasks::text) <= 8000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.academic_assignments enable row level security;
revoke all on public.academic_assignments from anon, authenticated;
grant select on public.academic_assignments to authenticated;
grant insert (profile_id, kind, subject, title, due_at, status,
              priority, notes, group_members, subtasks)
  on public.academic_assignments to authenticated;
grant update (kind, subject, title, due_at, status, priority, notes,
              group_members, subtasks, updated_at)
  on public.academic_assignments to authenticated;
grant delete on public.academic_assignments to authenticated;

create policy "academic_assignments: owner only"
  on public.academic_assignments for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create trigger trg_academic_assignments_touch
  before update on public.academic_assignments
  for each row execute function private.touch_updated_at();

create index if not exists academic_assignments_profile_due_idx
  on public.academic_assignments (profile_id, due_at);
create index if not exists academic_assignments_profile_status_idx
  on public.academic_assignments (profile_id, status, due_at);

-- ---------------------------------------------------- academic_classes
-- Weekly timetable. day_of_week follows JS Date.getDay():
-- 0 = Sunday .. 6 = Saturday, so My Day needs no conversion.
create table if not exists public.academic_classes (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  course text not null
    check (char_length(btrim(course)) between 1 and 80),
  day_of_week int not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  location text
    check (location is null or char_length(location) <= 120),
  instructor text
    check (instructor is null or char_length(instructor) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.academic_classes enable row level security;
revoke all on public.academic_classes from anon, authenticated;
grant select on public.academic_classes to authenticated;
grant insert (profile_id, course, day_of_week, start_time, end_time,
              location, instructor)
  on public.academic_classes to authenticated;
grant update (course, day_of_week, start_time, end_time, location,
              instructor, updated_at)
  on public.academic_classes to authenticated;
grant delete on public.academic_classes to authenticated;

create policy "academic_classes: owner only"
  on public.academic_classes for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create trigger trg_academic_classes_touch
  before update on public.academic_classes
  for each row execute function private.touch_updated_at();

create index if not exists academic_classes_profile_day_idx
  on public.academic_classes (profile_id, day_of_week, start_time);

-- ----------------------------------------------------- academic_grades
-- One row per graded item. percent, points and/or letter — at
-- least one must be present; logic.js derives the percent
-- (points first, then percent, then letter midpoint).
-- credits weights the course in GPA (max per course wins).
create table if not exists public.academic_grades (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  course text not null
    check (char_length(btrim(course)) between 1 and 80),
  title text not null default 'Grade'
    check (char_length(btrim(title)) between 1 and 120),
  letter text check (letter is null or letter in
    ('A+','A','A-','B+','B','B-','C+','C','C-','D+','D','D-','F')),
  percent numeric(5, 2)
    check (percent is null or (percent >= 0 and percent <= 110)),
  points_earned numeric(8, 2)
    check (points_earned is null or points_earned >= 0),
  points_possible numeric(8, 2)
    check (points_possible is null or points_possible > 0),
  credits numeric(4, 1) not null default 3
    check (credits > 0 and credits <= 12),
  graded_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (percent is not null or letter is not null
         or (points_earned is not null
             and points_possible is not null))
);

alter table public.academic_grades enable row level security;
revoke all on public.academic_grades from anon, authenticated;
grant select on public.academic_grades to authenticated;
grant insert (profile_id, course, title, letter, percent,
              points_earned, points_possible, credits, graded_on)
  on public.academic_grades to authenticated;
grant update (course, title, letter, percent, points_earned,
              points_possible, credits, graded_on, updated_at)
  on public.academic_grades to authenticated;
grant delete on public.academic_grades to authenticated;

create policy "academic_grades: owner only"
  on public.academic_grades for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create trigger trg_academic_grades_touch
  before update on public.academic_grades
  for each row execute function private.touch_updated_at();

create index if not exists academic_grades_profile_course_idx
  on public.academic_grades (profile_id, course, graded_on desc);
create index if not exists academic_grades_profile_date_idx
  on public.academic_grades (profile_id, graded_on desc);

-- ------------------------------------------------- academic_attendance
create table if not exists public.academic_attendance (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  course text not null
    check (char_length(btrim(course)) between 1 and 80),
  day date not null,
  status text not null
    check (status in ('present', 'absent', 'late')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, course, day)
);

alter table public.academic_attendance enable row level security;
revoke all on public.academic_attendance from anon, authenticated;
grant select on public.academic_attendance to authenticated;
grant insert (profile_id, course, day, status)
  on public.academic_attendance to authenticated;
grant update (course, day, status, updated_at)
  on public.academic_attendance to authenticated;
grant delete on public.academic_attendance to authenticated;

create policy "academic_attendance: owner only"
  on public.academic_attendance for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create trigger trg_academic_attendance_touch
  before update on public.academic_attendance
  for each row execute function private.touch_updated_at();

create index if not exists academic_attendance_profile_course_idx
  on public.academic_attendance (profile_id, course, day desc);

-- ----------------------------------------------------- academic_topics
-- Syllabus/topic tracker with honest confidence, not fake mastery.
create table if not exists public.academic_topics (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  subject text not null
    check (char_length(btrim(subject)) between 1 and 80),
  topic text not null
    check (char_length(btrim(topic)) between 1 and 120),
  confidence text not null default 'not_started'
    check (confidence in ('not_started', 'learning', 'confident')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, subject, topic)
);

alter table public.academic_topics enable row level security;
revoke all on public.academic_topics from anon, authenticated;
grant select on public.academic_topics to authenticated;
grant insert (profile_id, subject, topic, confidence)
  on public.academic_topics to authenticated;
grant update (subject, topic, confidence, updated_at)
  on public.academic_topics to authenticated;
grant delete on public.academic_topics to authenticated;

create policy "academic_topics: owner only"
  on public.academic_topics for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create trigger trg_academic_topics_touch
  before update on public.academic_topics
  for each row execute function private.touch_updated_at();

create index if not exists academic_topics_profile_subject_idx
  on public.academic_topics (profile_id, subject, created_at);
