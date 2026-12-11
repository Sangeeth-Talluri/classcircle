-- ClassCircle v1.28.0 (Dec 11, 2026): Wellbeing & Support
-- (pillar 12 complete, the last missing pillar). Daily mood
-- check-in, private journal, breathing/mindfulness log, sleep
-- log, moderated campus counseling directory, exam-stress
-- plans, pseudonym peer-support circles.
--
-- Safety model (structural, not a UI promise):
--   * mood_checkins / journal_entries / sleep_logs /
--     wellbeing_settings / mindfulness_sessions /
--     exam_stress_plans are OWNER-PRIVATE: every policy is
--     profile_id = auth.uid(), no public read ever, no anon
--     grant anywhere in this migration (anon reads 401), and
--     not even the owner account can read another student's
--     private rows through these policies.
--   * Nothing here diagnoses: there is no diagnosis, condition,
--     risk-score or worth-score column anywhere. Scales are the
--     student's own 1-5 taps; trends are computed client-side
--     from their own rows in plain words.
--   * Campus support resources are moderated: student-added
--     rows land 'pending', only the owner approves; approved
--     rows are readable by signed-in students. Official https
--     links only (check constraint), published phone only.
--   * Peer-support circles are pseudonym-to-peers: author_id
--     has NO select grant, so peers can never read who posted.
--     Report auto-hide at 3 distinct reporters; circle creator
--     and owner can delete posts (moderation). Minors need
--     guardian consent on record to create/join/post, exactly
--     like circles and chat. No contact details storable
--     (email-shaped text rejected by check constraint).
--   * Wellbeing is never paywalled: no plan check anywhere.

-- ------------------------------------------------- mood check-ins
create table if not exists public.mood_checkins (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  checkin_date date not null default current_date,
  mood int not null check (mood between 1 and 5),
  energy int not null check (energy between 1 and 5),
  stress int not null check (stress between 1 and 5),
  tags text[] not null default '{}'
    check (cardinality(tags) <= 8),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, checkin_date),
  check (tags <@ array['sleep','exams','friends','family',
    'classes','money','health','exercise','work','homesick',
    'weather','good-news','other']::text[])
);
alter table public.mood_checkins enable row level security;
revoke all on public.mood_checkins from anon, authenticated;
grant select, insert, update, delete
  on public.mood_checkins to authenticated;
drop policy if exists "mood_checkins: owner only"
  on public.mood_checkins;
create policy "mood_checkins: owner only"
  on public.mood_checkins for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
create index if not exists mood_checkins_owner_idx
  on public.mood_checkins (profile_id, checkin_date desc);

-- -------------------------------------------------------- journal
create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  title text check (char_length(title) <= 160),
  body text not null
    check (char_length(btrim(body)) between 1 and 20000),
  prompt_kind text not null default 'free'
    check (prompt_kind in ('free','gratitude','reflection',
      'exam-stress','letter','wins')),
  prompt_id text check (char_length(prompt_id) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.journal_entries enable row level security;
revoke all on public.journal_entries from anon, authenticated;
grant select, insert, update, delete
  on public.journal_entries to authenticated;
drop policy if exists "journal_entries: owner only"
  on public.journal_entries;
create policy "journal_entries: owner only"
  on public.journal_entries for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
create index if not exists journal_entries_owner_idx
  on public.journal_entries (profile_id, created_at desc);

-- ------------------------------------------------------------ sleep
create table if not exists public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  log_date date not null default current_date,
  bed_time time not null,
  wake_time time not null,
  quality int check (quality between 1 and 5),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, log_date)
);
alter table public.sleep_logs enable row level security;
revoke all on public.sleep_logs from anon, authenticated;
grant select, insert, update, delete
  on public.sleep_logs to authenticated;
drop policy if exists "sleep_logs: owner only"
  on public.sleep_logs;
create policy "sleep_logs: owner only"
  on public.sleep_logs for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
create index if not exists sleep_logs_owner_idx
  on public.sleep_logs (profile_id, log_date desc);

-- --------------------------------------- settings + mindfulness log
create table if not exists public.wellbeing_settings (
  profile_id uuid primary key references public.profiles (id)
    on delete cascade,
  break_every_minutes int not null default 50
    check (break_every_minutes between 0 and 240),
  wind_down_done text[] not null default '{}'
    check (cardinality(wind_down_done) <= 20),
  pseudonym text check (char_length(pseudonym) <= 40),
  updated_at timestamptz not null default now()
);
alter table public.wellbeing_settings enable row level security;
revoke all on public.wellbeing_settings from anon, authenticated;
grant select, insert, update, delete
  on public.wellbeing_settings to authenticated;
drop policy if exists "wellbeing_settings: owner only"
  on public.wellbeing_settings;
create policy "wellbeing_settings: owner only"
  on public.wellbeing_settings for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create table if not exists public.mindfulness_sessions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  exercise_id text not null check (char_length(exercise_id) <= 60),
  kind text not null default 'breathing'
    check (kind in ('breathing','mindfulness','grounding')),
  minutes int not null check (minutes between 1 and 120),
  created_at timestamptz not null default now()
);
alter table public.mindfulness_sessions enable row level security;
revoke all on public.mindfulness_sessions from anon, authenticated;
grant select, insert, delete
  on public.mindfulness_sessions to authenticated;
drop policy if exists "mindfulness_sessions: owner only"
  on public.mindfulness_sessions;
create policy "mindfulness_sessions: owner only"
  on public.mindfulness_sessions for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
create index if not exists mindfulness_sessions_owner_idx
  on public.mindfulness_sessions (profile_id, created_at desc);

-- ------------------------------------------------ exam stress plans
create table if not exists public.exam_stress_plans (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  title text not null
    check (char_length(btrim(title)) between 1 and 160),
  exam_date date,
  steps jsonb not null default '[]'::jsonb
    check (jsonb_typeof(steps) = 'array'
           and jsonb_array_length(steps) <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.exam_stress_plans enable row level security;
revoke all on public.exam_stress_plans from anon, authenticated;
grant select, insert, update, delete
  on public.exam_stress_plans to authenticated;
drop policy if exists "exam_stress_plans: owner only"
  on public.exam_stress_plans;
create policy "exam_stress_plans: owner only"
  on public.exam_stress_plans for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
create index if not exists exam_stress_plans_owner_idx
  on public.exam_stress_plans (profile_id, exam_date);

-- ------------------------------------- campus counseling directory
create table if not exists public.campus_support_resources (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid references public.profiles (id)
    on delete set null,
  college text not null
    check (char_length(btrim(college)) between 1 and 160),
  name text not null
    check (char_length(btrim(name)) between 3 and 160),
  kind text not null default 'counseling'
    check (kind in ('counseling','crisis','health',
      'accessibility','basic-needs','peer-support','other')),
  description text check (char_length(description) <= 1000),
  url text check (char_length(url) <= 500
                  and url like 'https://%'),
  phone text check (char_length(phone) <= 25),
  location_label text check (char_length(location_label) <= 160),
  hours_label text check (char_length(hours_label) <= 160),
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (name !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (description is null
    or description !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.campus_support_resources
  enable row level security;
revoke all on public.campus_support_resources
  from anon, authenticated;
grant select (id, submitted_by, college, name, kind, description,
              url, phone, location_label, hours_label, status,
              is_sample, created_at, updated_at)
  on public.campus_support_resources to authenticated;
grant insert (submitted_by, college, name, kind, description,
              url, phone, location_label, hours_label, status)
  on public.campus_support_resources to authenticated;
grant update (college, name, kind, description, url, phone,
              location_label, hours_label, status, updated_at)
  on public.campus_support_resources to authenticated;
grant delete on public.campus_support_resources to authenticated;
drop policy if exists "campus_support: approved or own or owner"
  on public.campus_support_resources;
create policy "campus_support: approved or own or owner"
  on public.campus_support_resources for select to authenticated
  using (status = 'approved'
         or submitted_by = (select auth.uid())
         or private.is_owner());
drop policy if exists "campus_support: students suggest pending"
  on public.campus_support_resources;
create policy "campus_support: students suggest pending"
  on public.campus_support_resources for insert to authenticated
  with check (submitted_by = (select auth.uid())
    and (status = 'pending' or private.is_owner()));
drop policy if exists "campus_support: owner moderates"
  on public.campus_support_resources;
create policy "campus_support: owner moderates"
  on public.campus_support_resources for update to authenticated
  using (private.is_owner()
         or (submitted_by = (select auth.uid())
             and status = 'pending' and not is_sample))
  with check (private.is_owner()
         or (submitted_by = (select auth.uid())
             and status = 'pending'));
drop policy if exists "campus_support: creator or owner deletes"
  on public.campus_support_resources;
create policy "campus_support: creator or owner deletes"
  on public.campus_support_resources for delete to authenticated
  using ((submitted_by = (select auth.uid()) and not is_sample)
         or private.is_owner());
create index if not exists campus_support_college_idx
  on public.campus_support_resources (lower(college), status);
create index if not exists campus_support_status_idx
  on public.campus_support_resources (status, created_at desc);

-- --------------------------------------- peer support circles
create table if not exists public.wellbeing_circles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (char_length(slug) between 1 and 120),
  name text not null
    check (char_length(btrim(name)) between 3 and 120),
  college text check (char_length(college) <= 160),
  description text check (char_length(description) <= 600),
  is_sample boolean not null default false,
  created_by uuid references public.profiles (id)
    on delete set null,
  member_count int not null default 0 check (member_count >= 0),
  report_count int not null default 0 check (report_count >= 0),
  created_at timestamptz not null default now(),
  check (name !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (description is null
    or description !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.wellbeing_circles enable row level security;
revoke all on public.wellbeing_circles from anon, authenticated;
grant select (id, slug, name, college, description, is_sample,
              created_by, member_count, created_at)
  on public.wellbeing_circles to authenticated;
grant insert (slug, name, college, description, created_by)
  on public.wellbeing_circles to authenticated;
grant update (name, description) on public.wellbeing_circles
  to authenticated;
grant delete on public.wellbeing_circles to authenticated;
drop policy if exists "wellbeing_circles: browse"
  on public.wellbeing_circles;
create policy "wellbeing_circles: browse"
  on public.wellbeing_circles for select to authenticated
  using (report_count < 3 or created_by = (select auth.uid())
         or private.is_owner());
drop policy if exists "wellbeing_circles: create own"
  on public.wellbeing_circles;
create policy "wellbeing_circles: create own"
  on public.wellbeing_circles for insert to authenticated
  with check (created_by = (select auth.uid())
    and exists (select 1
                from private.profile_flags((select auth.uid())) f
                where (not f.is_minor or f.guardian_consent)));
drop policy if exists "wellbeing_circles: creator edits"
  on public.wellbeing_circles;
create policy "wellbeing_circles: creator edits"
  on public.wellbeing_circles for update to authenticated
  using (created_by = (select auth.uid()) and not is_sample)
  with check (created_by = (select auth.uid()));
drop policy if exists "wellbeing_circles: creator or owner deletes"
  on public.wellbeing_circles;
create policy "wellbeing_circles: creator or owner deletes"
  on public.wellbeing_circles for delete to authenticated
  using ((created_by = (select auth.uid()) and not is_sample)
         or private.is_owner());
create index if not exists wellbeing_circles_college_idx
  on public.wellbeing_circles (lower(college))
  where college is not null;

create table if not exists public.wellbeing_circle_members (
  circle_id uuid not null references public.wellbeing_circles (id)
    on delete cascade,
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (circle_id, profile_id)
);
alter table public.wellbeing_circle_members
  enable row level security;
revoke all on public.wellbeing_circle_members
  from anon, authenticated;
grant select, insert, delete
  on public.wellbeing_circle_members to authenticated;
drop policy if exists "wellbeing_members: read own"
  on public.wellbeing_circle_members;
create policy "wellbeing_members: read own"
  on public.wellbeing_circle_members for select to authenticated
  using (profile_id = (select auth.uid()));
drop policy if exists "wellbeing_members: join as self"
  on public.wellbeing_circle_members;
create policy "wellbeing_members: join as self"
  on public.wellbeing_circle_members for insert to authenticated
  with check (profile_id = (select auth.uid())
    and exists (select 1
                from private.profile_flags((select auth.uid())) f
                where (not f.is_minor or f.guardian_consent)));
drop policy if exists "wellbeing_members: leave"
  on public.wellbeing_circle_members;
create policy "wellbeing_members: leave"
  on public.wellbeing_circle_members for delete to authenticated
  using (profile_id = (select auth.uid()));
create index if not exists wellbeing_members_profile_idx
  on public.wellbeing_circle_members (profile_id);

create or replace function private.sync_wellbeing_member_count()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.wellbeing_circles c
     set member_count = (select count(*)
                         from public.wellbeing_circle_members m
                         where m.circle_id =
                           coalesce(new.circle_id, old.circle_id))
   where c.id = coalesce(new.circle_id, old.circle_id);
  return coalesce(new, old);
end $$;
revoke all on function private.sync_wellbeing_member_count()
  from public;
drop trigger if exists trg_wellbeing_member_count
  on public.wellbeing_circle_members;
create trigger trg_wellbeing_member_count
  after insert or delete on public.wellbeing_circle_members
  for each row execute function private.sync_wellbeing_member_count();

-- Pseudonym posts: author_id exists for moderation/report
-- integrity but has NO select grant — peers see pseudonym only.
create table if not exists public.wellbeing_posts (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.wellbeing_circles (id)
    on delete cascade,
  author_id uuid references public.profiles (id) on delete cascade,
  pseudonym text not null default 'Quiet student'
    check (char_length(btrim(pseudonym)) between 1 and 40),
  body text not null
    check (char_length(btrim(body)) between 1 and 2000),
  is_sample boolean not null default false,
  report_count int not null default 0 check (report_count >= 0),
  created_at timestamptz not null default now(),
  check ((is_sample and author_id is null)
         or (not is_sample and author_id is not null)),
  check (body !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (pseudonym !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.wellbeing_posts enable row level security;
revoke all on public.wellbeing_posts from anon, authenticated;
grant select (id, circle_id, pseudonym, body, is_sample, created_at)
  on public.wellbeing_posts to authenticated;
grant insert (circle_id, author_id, pseudonym, body)
  on public.wellbeing_posts to authenticated;
grant delete on public.wellbeing_posts to authenticated;
drop policy if exists "wellbeing_posts: member feed"
  on public.wellbeing_posts;
create policy "wellbeing_posts: member feed"
  on public.wellbeing_posts for select to authenticated
  using (report_count < 3 and (is_sample
    or exists (select 1 from public.wellbeing_circle_members m
               where m.circle_id = wellbeing_posts.circle_id
                 and m.profile_id = (select auth.uid()))
    or author_id = (select auth.uid()) or private.is_owner()));
drop policy if exists "wellbeing_posts: members post"
  on public.wellbeing_posts;
create policy "wellbeing_posts: members post"
  on public.wellbeing_posts for insert to authenticated
  with check (author_id = (select auth.uid())
    and exists (select 1 from public.wellbeing_circle_members m
                where m.circle_id = wellbeing_posts.circle_id
                  and m.profile_id = (select auth.uid()))
    and exists (select 1
                from private.profile_flags((select auth.uid())) f
                where (not f.is_minor or f.guardian_consent)));
drop policy if exists "wellbeing_posts: author mod or owner deletes"
  on public.wellbeing_posts;
create policy "wellbeing_posts: author mod or owner deletes"
  on public.wellbeing_posts for delete to authenticated
  using (author_id = (select auth.uid()) or private.is_owner()
    or exists (select 1 from public.wellbeing_circles c
               where c.id = wellbeing_posts.circle_id
                 and c.created_by = (select auth.uid())));
create index if not exists wellbeing_posts_feed_idx
  on public.wellbeing_posts (circle_id, created_at desc);

create table if not exists public.wellbeing_post_reports (
  post_id uuid not null references public.wellbeing_posts (id)
    on delete cascade,
  reporter_id uuid not null references public.profiles (id)
    on delete cascade,
  reason text check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (post_id, reporter_id)
);
alter table public.wellbeing_post_reports enable row level security;
revoke all on public.wellbeing_post_reports from anon, authenticated;
grant insert on public.wellbeing_post_reports to authenticated;
drop policy if exists "wellbeing_reports: report others"
  on public.wellbeing_post_reports;
create policy "wellbeing_reports: report others"
  on public.wellbeing_post_reports for insert to authenticated
  with check (reporter_id = (select auth.uid())
    and not exists (select 1 from public.wellbeing_posts p
                    where p.id = post_id
                      and p.author_id = (select auth.uid())));

create or replace function private.sync_wellbeing_report_count()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.wellbeing_posts p
     set report_count = (select count(*)
                         from public.wellbeing_post_reports r
                         where r.post_id = new.post_id)
   where p.id = new.post_id;
  return new;
end $$;
revoke all on function private.sync_wellbeing_report_count()
  from public;
drop trigger if exists trg_wellbeing_report_count
  on public.wellbeing_post_reports;
create trigger trg_wellbeing_report_count
  after insert on public.wellbeing_post_reports
  for each row execute function private.sync_wellbeing_report_count();

-- Authors can find (and therefore delete) their own pseudonym
-- posts without author_id ever being selectable by peers.
create or replace function public.my_wellbeing_post_ids()
returns setof uuid
language sql security definer set search_path = public
as $$
  select id from public.wellbeing_posts
   where author_id = (select auth.uid())
$$;
revoke all on function public.my_wellbeing_post_ids() from public;
grant execute on function public.my_wellbeing_post_ids()
  to authenticated;
