-- ClassCircle v1.26.0 (Dec 11, 2026): Career & Future
-- (pillar 10 complete). Portfolio builder, internship tracker,
-- mock interview practice, LinkedIn guidance progress, alumni
-- mentor directory, certification tracking. Curated internship
-- program types ship as versioned JSON (data/career.json)
-- linking to official pages; there is deliberately NO table
-- that can hold a job/internship listing, a referral promise,
-- or a scraped posting -- tracked opportunities are rows the
-- student found and added themselves.
--
-- Safety model (structural, not a UI promise):
--   * Public portfolio items and the alumni directory are
--     visible to signed-in members only (no anon grant anywhere;
--     anon reads 401). Public portfolio from a minor needs
--     guardian consent on record. Report auto-hide at 3 distinct
--     reporters mirrors books/community; owner can still read.
--   * Alumni directory is opt-in (directory_opt_in), adult-only,
--     self-reported role/employer labeled as such in the UI.
--     Mentoring requests reuse mentorship_requests and its gates
--     (active offer, blocks, guardian consent for minors);
--     alumni may create a mentorship offer without the
--     verified-student flag, adult gate unchanged. Nothing here
--     can promise a referral: referral_guidance only means the
--     alum will explain how referrals work.
--   * Internship tracker, mock practice, LinkedIn progress and
--     certification tracking are owner-only private records.
--   * Links are https-only by check constraint; contact details
--     (email pattern) are rejected in shared text.
--   * RLS on, column grants (report_count never client
--     readable/writable), (select auth.uid()) initplan policies
--     (docs/SCALE.md). Bounded lists client-side (<=100).
--     Indexes ship with the tables. No realtime.

-- --------------------------------------------- alumni role flag
-- Graduates keep their account: role 'alumni' joins
-- student/tutor/mentor. Level stays 'college'.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
     where conrelid = 'public.profiles'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) like '%mentor%'
       and pg_get_constraintdef(oid) not like '%alumni%'
  loop
    execute format('alter table public.profiles drop constraint %I',
                   c.conname);
  end loop;
end $$;
alter table public.profiles
  drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('student', 'tutor', 'mentor', 'alumni'));

-- Alumni may offer mentorship (adult gate + blocks + guardian
-- consent for minor mentees all unchanged in
-- mentorship_requests). Verified-student flag is a student
-- concept; graduates are gated by adult + alumni role instead.
drop policy if exists "mentorship_offers: verified adult offers"
  on public.mentorship_offers;
create policy "mentorship_offers: verified adult offers"
  on public.mentorship_offers for insert to authenticated
  with check (profile_id = (select auth.uid()) and not is_sample
    and not private.moderation_flag(headline)
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                 where not f.is_minor
                   and (f.verified_student
                        or exists (select 1 from public.profiles p
                                    where p.id = (select auth.uid())
                                      and p.role = 'alumni'))));

-- ------------------------------------------------- portfolio_items
create table if not exists public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  title text not null
    check (char_length(btrim(title)) between 3 and 160),
  kind text not null default 'project'
    check (kind in ('project', 'experience', 'research',
                    'volunteer', 'award', 'other')),
  role_title text not null default ''
    check (char_length(role_title) <= 160),
  org text not null default '' check (char_length(org) <= 160),
  summary text not null default ''
    check (char_length(summary) <= 2000),
  outcomes text not null default ''
    check (char_length(outcomes) <= 1000),
  skills text[] not null default '{}'
    check (cardinality(skills) <= 12),
  link_url text not null default ''
    check (link_url = '' or link_url like 'https://%'),
  dates_label text not null default ''
    check (char_length(dates_label) <= 80),
  visibility text not null default 'private'
    check (visibility in ('private', 'public')),
  sort_order int not null default 0,
  is_sample boolean not null default false,
  report_count int not null default 0 check (report_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_sample and owner_id is null)
         or (not is_sample and owner_id is not null)),
  check (title !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (summary !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (outcomes !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.portfolio_items enable row level security;
revoke all on public.portfolio_items from anon, authenticated;
grant select (id, owner_id, display_name, title, kind, role_title,
              org, summary, outcomes, skills, link_url, dates_label,
              visibility, sort_order, is_sample, created_at,
              updated_at)
  on public.portfolio_items to authenticated;
grant insert (owner_id, display_name, title, kind, role_title, org,
              summary, outcomes, skills, link_url, dates_label,
              visibility, sort_order)
  on public.portfolio_items to authenticated;
grant update (display_name, title, kind, role_title, org, summary,
              outcomes, skills, link_url, dates_label, visibility,
              sort_order, updated_at)
  on public.portfolio_items to authenticated;
grant delete on public.portfolio_items to authenticated;
-- Public means signed-in members via the share link; private is
-- owner-only; sample rows are labeled demo content.
drop policy if exists "portfolio_items: public or own read"
  on public.portfolio_items;
create policy "portfolio_items: public or own read"
  on public.portfolio_items for select to authenticated
  using ((visibility = 'public' and report_count < 3)
         or is_sample
         or owner_id = (select auth.uid())
         or private.is_owner());
drop policy if exists "portfolio_items: create own, public gated"
  on public.portfolio_items;
create policy "portfolio_items: create own, public gated"
  on public.portfolio_items for insert to authenticated
  with check (owner_id = (select auth.uid()) and not is_sample
    and report_count = 0
    and not private.moderation_flag(title)
    and not private.moderation_flag(summary)
    and (visibility = 'private'
         or exists (select 1
                      from private.profile_flags((select auth.uid())) f
                     where (not f.is_minor or f.guardian_consent))));
drop policy if exists "portfolio_items: own updates"
  on public.portfolio_items;
create policy "portfolio_items: own updates"
  on public.portfolio_items for update to authenticated
  using (owner_id = (select auth.uid()) and not is_sample)
  with check (owner_id = (select auth.uid())
    and not private.moderation_flag(title)
    and not private.moderation_flag(summary)
    and (visibility = 'private'
         or exists (select 1
                      from private.profile_flags((select auth.uid())) f
                     where (not f.is_minor or f.guardian_consent))));
drop policy if exists "portfolio_items: own deletes"
  on public.portfolio_items;
create policy "portfolio_items: own deletes"
  on public.portfolio_items for delete to authenticated
  using (owner_id = (select auth.uid()) and not is_sample);
drop trigger if exists trg_portfolio_items_touch
  on public.portfolio_items;
create trigger trg_portfolio_items_touch
  before update on public.portfolio_items
  for each row execute function private.touch_updated_at();
create index if not exists portfolio_items_owner_idx
  on public.portfolio_items (owner_id, sort_order, created_at desc);
create index if not exists portfolio_items_public_idx
  on public.portfolio_items (visibility, created_at desc)
  where visibility = 'public';

-- --------------------------------------- internship_applications
-- Student-added opportunities only. No listing feed exists.
create table if not exists public.internship_applications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  company text not null
    check (char_length(btrim(company)) between 2 and 160),
  role_title text not null
    check (char_length(btrim(role_title)) between 2 and 160),
  program_type text not null default ''
    check (char_length(program_type) <= 80),
  url text not null default ''
    check (url = '' or url like 'https://%'),
  deadline date,
  applied_on date,
  status text not null default 'saved'
    check (status in ('saved', 'applied', 'interview', 'offer',
                      'rejected', 'withdrawn')),
  next_step text not null default ''
    check (char_length(next_step) <= 500),
  notes text not null default '' check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.internship_applications enable row level security;
revoke all on public.internship_applications from anon, authenticated;
grant select, insert, update, delete
  on public.internship_applications to authenticated;
drop policy if exists "internship_applications: owner only"
  on public.internship_applications;
create policy "internship_applications: owner only"
  on public.internship_applications for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
drop trigger if exists trg_internship_applications_touch
  on public.internship_applications;
create trigger trg_internship_applications_touch
  before update on public.internship_applications
  for each row execute function private.touch_updated_at();
create index if not exists internship_applications_owner_idx
  on public.internship_applications (profile_id, deadline, status);

-- --------------------------------------- mock_interview_practice
create table if not exists public.mock_interview_practice (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  field text not null default 'general'
    check (field in ('general', 'technology', 'data', 'health',
                     'business', 'engineering', 'education',
                     'public_service')),
  kind text not null default 'behavioral'
    check (kind in ('behavioral', 'technical')),
  question text not null
    check (char_length(btrim(question)) between 5 and 400),
  answer text not null
    check (char_length(btrim(answer)) between 20 and 6000),
  seconds_used int check (seconds_used is null
    or seconds_used between 0 and 3600),
  confidence int check (confidence is null
    or confidence between 1 and 5),
  self_review jsonb,
  ai_feedback text check (char_length(ai_feedback) <= 8000),
  created_at timestamptz not null default now()
);
alter table public.mock_interview_practice enable row level security;
revoke all on public.mock_interview_practice from anon, authenticated;
grant select, insert, delete
  on public.mock_interview_practice to authenticated;
drop policy if exists "mock_interview_practice: owner only"
  on public.mock_interview_practice;
create policy "mock_interview_practice: owner only"
  on public.mock_interview_practice for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
create index if not exists mock_interview_practice_owner_idx
  on public.mock_interview_practice (profile_id, created_at desc);

-- ------------------------------------------------ linkedin_progress
create table if not exists public.linkedin_progress (
  profile_id uuid primary key references public.profiles (id)
    on delete cascade,
  checklist jsonb not null default '{}'::jsonb,
  headline_draft text not null default ''
    check (char_length(headline_draft) <= 220),
  summary_draft text not null default ''
    check (char_length(summary_draft) <= 2600),
  profile_url text not null default ''
    check (profile_url = ''
      or profile_url ~ '^https://(www\.)?linkedin\.com/'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (summary_draft !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.linkedin_progress enable row level security;
revoke all on public.linkedin_progress from anon, authenticated;
grant select, insert, update, delete
  on public.linkedin_progress to authenticated;
drop policy if exists "linkedin_progress: owner only"
  on public.linkedin_progress;
create policy "linkedin_progress: owner only"
  on public.linkedin_progress for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
drop trigger if exists trg_linkedin_progress_touch
  on public.linkedin_progress;
create trigger trg_linkedin_progress_touch
  before update on public.linkedin_progress
  for each row execute function private.touch_updated_at();

-- ------------------------------------------------- alumni_profiles
create table if not exists public.alumni_profiles (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id)
    on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  college text not null
    check (char_length(btrim(college)) between 2 and 160),
  graduation_year int check (graduation_year is null
    or graduation_year between 1950 and 2100),
  major text not null default '' check (char_length(major) <= 120),
  job_title text not null
    check (char_length(btrim(job_title)) between 2 and 160),
  employer text not null default ''
    check (char_length(employer) <= 160),
  field text not null default '' check (char_length(field) <= 80),
  headline text not null default ''
    check (char_length(headline) <= 200),
  bio text not null default '' check (char_length(bio) <= 2000),
  topics text[] not null default '{}'
    check (cardinality(topics) <= 8),
  office_hours text not null default ''
    check (char_length(office_hours) <= 300),
  referral_guidance boolean not null default false,
  directory_opt_in boolean not null default false,
  mentor_opt_in boolean not null default false,
  capacity int not null default 3 check (capacity between 1 and 10),
  is_sample boolean not null default false,
  report_count int not null default 0 check (report_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_sample and profile_id is null)
         or (not is_sample and profile_id is not null)),
  check (headline !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (bio !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (office_hours !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.alumni_profiles enable row level security;
revoke all on public.alumni_profiles from anon, authenticated;
grant select (id, profile_id, display_name, college,
              graduation_year, major, job_title, employer, field,
              headline, bio, topics, office_hours,
              referral_guidance, directory_opt_in, mentor_opt_in,
              capacity, is_sample, created_at, updated_at)
  on public.alumni_profiles to authenticated;
grant insert (profile_id, display_name, college, graduation_year,
              major, job_title, employer, field, headline, bio,
              topics, office_hours, referral_guidance,
              directory_opt_in, mentor_opt_in, capacity)
  on public.alumni_profiles to authenticated;
grant update (profile_id, display_name, college, graduation_year,
              major, job_title, employer, field, headline, bio,
              topics, office_hours, referral_guidance,
              directory_opt_in, mentor_opt_in, capacity, updated_at)
  on public.alumni_profiles to authenticated;
grant delete on public.alumni_profiles to authenticated;
-- Directory is opt-in; own row always readable so the alum can
-- edit or withdraw. Sample rows are labeled demo content.
drop policy if exists "alumni_profiles: opt-in directory read"
  on public.alumni_profiles;
create policy "alumni_profiles: opt-in directory read"
  on public.alumni_profiles for select to authenticated
  using ((directory_opt_in and report_count < 3)
         or is_sample
         or profile_id = (select auth.uid())
         or private.is_owner());
-- Adult graduates only: role alumni (or mentor/tutor who also
-- graduated) and never a minor account.
drop policy if exists "alumni_profiles: adult alumni create"
  on public.alumni_profiles;
create policy "alumni_profiles: adult alumni create"
  on public.alumni_profiles for insert to authenticated
  with check (profile_id = (select auth.uid()) and not is_sample
    and report_count = 0
    and not private.moderation_flag(headline)
    and not private.moderation_flag(bio)
    and exists (select 1
                  from private.profile_flags((select auth.uid())) f
                 where not f.is_minor)
    and exists (select 1 from public.profiles p
                 where p.id = (select auth.uid())
                   and p.role in ('alumni', 'mentor', 'tutor')));
drop policy if exists "alumni_profiles: own updates"
  on public.alumni_profiles;
create policy "alumni_profiles: own updates"
  on public.alumni_profiles for update to authenticated
  using (profile_id = (select auth.uid()) and not is_sample)
  with check (profile_id = (select auth.uid())
    and not private.moderation_flag(headline)
    and not private.moderation_flag(bio));
drop policy if exists "alumni_profiles: own deletes"
  on public.alumni_profiles;
create policy "alumni_profiles: own deletes"
  on public.alumni_profiles for delete to authenticated
  using (profile_id = (select auth.uid()) and not is_sample);
drop trigger if exists trg_alumni_profiles_touch
  on public.alumni_profiles;
create trigger trg_alumni_profiles_touch
  before update on public.alumni_profiles
  for each row execute function private.touch_updated_at();
create index if not exists alumni_profiles_directory_idx
  on public.alumni_profiles (lower(college), lower(major))
  where directory_opt_in;
create index if not exists alumni_profiles_field_idx
  on public.alumni_profiles (lower(field), created_at desc)
  where directory_opt_in;

-- -------------------------------------- certification_progress
create table if not exists public.certification_progress (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  cert_id text not null default '' check (char_length(cert_id) <= 80),
  name text not null
    check (char_length(btrim(name)) between 2 and 160),
  provider text not null default ''
    check (char_length(provider) <= 160),
  status text not null default 'planned'
    check (status in ('planned', 'studying', 'earned', 'expired')),
  target_date date,
  earned_on date,
  credential_url text not null default ''
    check (credential_url = '' or credential_url like 'https://%'),
  notes text not null default '' check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'earned' or earned_on is not null)
);
alter table public.certification_progress enable row level security;
revoke all on public.certification_progress from anon, authenticated;
grant select, insert, update, delete
  on public.certification_progress to authenticated;
drop policy if exists "certification_progress: owner only"
  on public.certification_progress;
create policy "certification_progress: owner only"
  on public.certification_progress for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
drop trigger if exists trg_certification_progress_touch
  on public.certification_progress;
create trigger trg_certification_progress_touch
  before update on public.certification_progress
  for each row execute function private.touch_updated_at();
create index if not exists certification_progress_owner_idx
  on public.certification_progress (profile_id, status, target_date);

-- -------------------------------------------------- career_reports
create table if not exists public.career_reports (
  target_type text not null
    check (target_type in ('portfolio', 'alumni')),
  target_id uuid not null,
  reporter_id uuid not null references public.profiles (id)
    on delete cascade,
  reason text not null default 'other'
    check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (target_type, target_id, reporter_id)
);
alter table public.career_reports enable row level security;
revoke all on public.career_reports from anon, authenticated;
grant insert on public.career_reports to authenticated;
drop policy if exists "career_reports: report others"
  on public.career_reports;
create policy "career_reports: report others"
  on public.career_reports for insert to authenticated
  with check (reporter_id = (select auth.uid())
    and ((target_type = 'portfolio' and not exists (
            select 1 from public.portfolio_items i
             where i.id = target_id
               and i.owner_id = (select auth.uid())))
      or (target_type = 'alumni' and not exists (
            select 1 from public.alumni_profiles a
             where a.id = target_id
               and a.profile_id = (select auth.uid())))));
create or replace function private.sync_career_report_count()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if new.target_type = 'portfolio' then
    update public.portfolio_items i
       set report_count = (select count(*) from public.career_reports r
                            where r.target_type = 'portfolio'
                              and r.target_id = new.target_id)
     where i.id = new.target_id;
  else
    update public.alumni_profiles a
       set report_count = (select count(*) from public.career_reports r
                            where r.target_type = 'alumni'
                              and r.target_id = new.target_id)
     where a.id = new.target_id;
  end if;
  return new;
end $$;
revoke all on function private.sync_career_report_count() from public;
drop trigger if exists trg_career_report_count on public.career_reports;
create trigger trg_career_report_count
  after insert on public.career_reports
  for each row execute function private.sync_career_report_count();
create index if not exists career_reports_target_idx
  on public.career_reports (target_type, target_id);
