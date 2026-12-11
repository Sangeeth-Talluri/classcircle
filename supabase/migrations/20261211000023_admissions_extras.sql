-- ClassCircle v1.23.0 (Dec 11, 2026): College/Admissions extras
-- (pillar 7 complete). Scholarship deadline tracker (saved from the
-- curated, versioned dataset in data/scholarships.json — the dataset
-- itself ships with the app, amounts/deadlines are typical labels,
-- the student records the date THEY verified), interview practice
-- attempts, student resumes (saved versions), recommendation
-- tracker, and financial-aid offers the student typed from their
-- own offer letters.
--
-- Safety model:
--   * Owner-only everywhere: RLS on, no anon grant, column grants
--     (profile_id insert-only), (select auth.uid()) initplan
--     policies (docs/SCALE.md). Nothing here is public, feeds
--     matching/ranking, or is shared with colleges or recommenders.
--   * Income band / eligibility inputs are NOT stored server-side:
--     they stay in the student's browser (device-only by design).
--   * Aid offers are student-entered numbers for comparison only;
--     ClassCircle never contacts a college about them.
--   * Recommender email is optional, private to the owner, and
--     never used by ClassCircle to send anything.
--
-- Scale note: <= ~50 saved scholarships, ~100 practice attempts,
-- ~10 resume versions, ~10 recommenders, ~15 aid offers per
-- student. Lists bounded client-side (<=200). No realtime.

-- ------------------------------------------------- saved_scholarships
create table if not exists public.saved_scholarships (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  scholarship_id text not null
    check (char_length(btrim(scholarship_id)) between 1 and 120),
  scholarship_name text not null
    check (char_length(btrim(scholarship_name)) between 1 and 200),
  status text not null default 'saved'
    check (status in ('saved', 'applying', 'submitted',
                      'awarded', 'not_awarded')),
  -- The date the student verified on the official site; the
  -- dataset only carries typical windows, never a stored promise.
  deadline date,
  amount_label text check (amount_label is null
    or char_length(amount_label) <= 200),
  official_url text check (official_url is null
    or (official_url like 'https://%'
        and char_length(official_url) <= 500)),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, scholarship_id)
);
alter table public.saved_scholarships enable row level security;
revoke all on public.saved_scholarships from anon, authenticated;
grant select on public.saved_scholarships to authenticated;
grant insert (profile_id, scholarship_id, scholarship_name, status,
              deadline, amount_label, official_url, notes)
  on public.saved_scholarships to authenticated;
grant update (scholarship_name, status, deadline, amount_label,
              official_url, notes, updated_at)
  on public.saved_scholarships to authenticated;
grant delete on public.saved_scholarships to authenticated;
-- Upsert conflict columns must be update-granted for PostgREST
-- ON CONFLICT DO UPDATE; the owner policy still pins the row.
grant update (profile_id, scholarship_id)
  on public.saved_scholarships to authenticated;
drop policy if exists "saved_scholarships: owner only"
  on public.saved_scholarships;
create policy "saved_scholarships: owner only"
  on public.saved_scholarships for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
drop trigger if exists trg_saved_scholarships_touch
  on public.saved_scholarships;
create trigger trg_saved_scholarships_touch
  before update on public.saved_scholarships
  for each row execute function private.touch_updated_at();
create index if not exists saved_scholarships_profile_deadline_idx
  on public.saved_scholarships (profile_id, deadline);

-- ------------------------------------------------- interview_practice
create table if not exists public.interview_practice (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  question_id text check (question_id is null
    or char_length(question_id) <= 120),
  question text not null
    check (char_length(btrim(question)) between 1 and 500),
  college_name text check (college_name is null
    or char_length(college_name) <= 200),
  answer text not null
    check (char_length(btrim(answer)) between 1 and 6000),
  seconds_used int check (seconds_used is null
    or seconds_used between 0 and 3600),
  self_review jsonb not null default '{}'::jsonb
    check (jsonb_typeof(self_review) = 'object'),
  ai_feedback text check (ai_feedback is null
    or char_length(ai_feedback) <= 8000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.interview_practice enable row level security;
revoke all on public.interview_practice from anon, authenticated;
grant select on public.interview_practice to authenticated;
grant insert (profile_id, question_id, question, college_name,
              answer, seconds_used, self_review, ai_feedback)
  on public.interview_practice to authenticated;
grant update (college_name, answer, seconds_used, self_review,
              ai_feedback, updated_at)
  on public.interview_practice to authenticated;
grant delete on public.interview_practice to authenticated;
drop policy if exists "interview_practice: owner only"
  on public.interview_practice;
create policy "interview_practice: owner only"
  on public.interview_practice for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
drop trigger if exists trg_interview_practice_touch
  on public.interview_practice;
create trigger trg_interview_practice_touch
  before update on public.interview_practice
  for each row execute function private.touch_updated_at();
create index if not exists interview_practice_profile_created_idx
  on public.interview_practice (profile_id, created_at desc);

-- ------------------------------------------------------ student_resumes
create table if not exists public.student_resumes (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  title text not null
    check (char_length(btrim(title)) between 1 and 120),
  template text not null default 'classic'
    check (template in ('classic', 'modern', 'compact')),
  -- Structured sections (education/activities/awards/experience/
  -- skills) cleaned client-side by logic.cleanResume; size-capped
  -- here so a resume row can never become a file store.
  content jsonb not null default '{}'::jsonb
    check (jsonb_typeof(content) = 'object'
           and pg_column_size(content) <= 65536),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.student_resumes enable row level security;
revoke all on public.student_resumes from anon, authenticated;
grant select on public.student_resumes to authenticated;
grant insert (profile_id, title, template, content, is_primary)
  on public.student_resumes to authenticated;
grant update (title, template, content, is_primary, updated_at)
  on public.student_resumes to authenticated;
grant delete on public.student_resumes to authenticated;
drop policy if exists "student_resumes: owner only"
  on public.student_resumes;
create policy "student_resumes: owner only"
  on public.student_resumes for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
drop trigger if exists trg_student_resumes_touch
  on public.student_resumes;
create trigger trg_student_resumes_touch
  before update on public.student_resumes
  for each row execute function private.touch_updated_at();
create index if not exists student_resumes_profile_updated_idx
  on public.student_resumes (profile_id, updated_at desc);
create unique index if not exists student_resumes_one_primary_idx
  on public.student_resumes (profile_id) where is_primary;

-- --------------------------------------------------------- recommenders
create table if not exists public.recommenders (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  name text not null
    check (char_length(btrim(name)) between 1 and 160),
  role text check (role is null or char_length(role) <= 160),
  -- Optional, private, never used by ClassCircle to send anything.
  email text check (email is null
    or (char_length(email) <= 200 and email like '%@%.%')),
  status text not null default 'to_ask'
    check (status in ('to_ask', 'asked', 'agreed', 'reminded',
                      'received', 'thanked')),
  asked_on date,
  remind_on date,
  deadline date,
  colleges text[] not null default '{}'
    check (cardinality(colleges) <= 30),
  thank_you_sent boolean not null default false,
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.recommenders enable row level security;
revoke all on public.recommenders from anon, authenticated;
grant select on public.recommenders to authenticated;
grant insert (profile_id, name, role, email, status, asked_on,
              remind_on, deadline, colleges, thank_you_sent, notes)
  on public.recommenders to authenticated;
grant update (name, role, email, status, asked_on, remind_on,
              deadline, colleges, thank_you_sent, notes, updated_at)
  on public.recommenders to authenticated;
grant delete on public.recommenders to authenticated;
drop policy if exists "recommenders: owner only"
  on public.recommenders;
create policy "recommenders: owner only"
  on public.recommenders for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
drop trigger if exists trg_recommenders_touch on public.recommenders;
create trigger trg_recommenders_touch
  before update on public.recommenders
  for each row execute function private.touch_updated_at();
create index if not exists recommenders_profile_deadline_idx
  on public.recommenders (profile_id, deadline);

-- ------------------------------------------------------------ aid_offers
create table if not exists public.aid_offers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  college_id text check (college_id is null
    or char_length(college_id) <= 120),
  college_name text not null
    check (char_length(btrim(college_name)) between 1 and 200),
  -- Yearly figures exactly as typed from the student's offer
  -- letter. Gift aid (grants/scholarships/other) reduces cost;
  -- loans and work-study never do (logic.aidOfferSummary).
  cost_of_attendance_cents bigint not null
    check (cost_of_attendance_cents between 1 and 100000000),
  grants_cents bigint not null default 0
    check (grants_cents between 0 and 100000000),
  scholarships_cents bigint not null default 0
    check (scholarships_cents between 0 and 100000000),
  loans_cents bigint not null default 0
    check (loans_cents between 0 and 100000000),
  work_study_cents bigint not null default 0
    check (work_study_cents between 0 and 100000000),
  other_cents bigint not null default 0
    check (other_cents between 0 and 100000000),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, college_name)
);
alter table public.aid_offers enable row level security;
revoke all on public.aid_offers from anon, authenticated;
grant select on public.aid_offers to authenticated;
grant insert (profile_id, college_id, college_name,
              cost_of_attendance_cents, grants_cents,
              scholarships_cents, loans_cents, work_study_cents,
              other_cents, notes)
  on public.aid_offers to authenticated;
grant update (college_id, college_name, cost_of_attendance_cents,
              grants_cents, scholarships_cents, loans_cents,
              work_study_cents, other_cents, notes, updated_at)
  on public.aid_offers to authenticated;
grant delete on public.aid_offers to authenticated;
grant update (profile_id) on public.aid_offers to authenticated;
drop policy if exists "aid_offers: owner only" on public.aid_offers;
create policy "aid_offers: owner only"
  on public.aid_offers for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
drop trigger if exists trg_aid_offers_touch on public.aid_offers;
create trigger trg_aid_offers_touch
  before update on public.aid_offers
  for each row execute function private.touch_updated_at();
create index if not exists aid_offers_profile_created_idx
  on public.aid_offers (profile_id, created_at desc);
