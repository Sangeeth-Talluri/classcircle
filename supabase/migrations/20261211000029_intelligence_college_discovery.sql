-- ClassCircle v1.29.0 (Dec 11, 2026): Intelligence layer +
-- College Discovery completion (pillar 6, the last partial).
-- Journey profile with explicit per-type consent, recommendation
-- feedback, eligibility inputs, verified-enrolled college
-- reviews, moderated campus-life/accommodation info and
-- moderated official/virtual-tour links.
--
-- Privacy model (structural, not a UI promise):
--   * journey_profiles / recommendation_feedback are
--     OWNER-PRIVATE: profile_id = auth.uid() on every policy,
--     no public read ever, no anon grant (anon reads 401).
--     Consent toggles are explicit boolean columns defaulting
--     FALSE: nothing personal shapes recommendations or AI
--     context until the student turns it on. No column exists
--     for ad profiling or data sale, by design.
--   * College reviews: INSERT requires verified_student AND
--     the profile school matching the college name (enrolled
--     students only, enforced in RLS, not the UI). Ratings are
--     teaching/campus/support — the college experience, never
--     a named person; no person-rating column exists. Reviews
--     land 'pending'; only the owner approves. Report auto-hide
--     at 3 distinct reporters. Author can edit/delete own.
--   * Campus info + college links are community-contributed
--     and moderated the same way (pending -> owner approves).
--     Links must be https. No contact details storable
--     (email-shaped text rejected). Minors may read approved
--     rows; contributing needs guardian consent like circles.

-- ------------------------------------------------ journey profile
create table if not exists public.journey_profiles (
  profile_id uuid primary key references public.profiles (id)
    on delete cascade,
  goals text[] not null default '{}' check (cardinality(goals) <= 12),
  struggles text[] not null default '{}'
    check (cardinality(struggles) <= 12),
  interests text[] not null default '{}'
    check (cardinality(interests) <= 12),
  learning_preferences text[] not null default '{}'
    check (cardinality(learning_preferences) <= 11),
  target_colleges text[] not null default '{}'
    check (cardinality(target_colleges) <= 12),
  target_careers text[] not null default '{}'
    check (cardinality(target_careers) <= 12),
  gpa numeric check (gpa is null or (gpa >= 0 and gpa <= 4)),
  sat int check (sat is null or (sat >= 400 and sat <= 1600)),
  act int check (act is null or (act >= 1 and act <= 36)),
  annual_budget int
    check (annual_budget is null
           or (annual_budget >= 0 and annual_budget <= 200000)),
  preferred_regions text[] not null default '{}'
    check (cardinality(preferred_regions) <= 8),
  preferred_size text
    check (preferred_size is null
           or preferred_size in ('small','medium','large')),
  preferred_type text check (char_length(preferred_type) <= 60),
  consent_recommendations boolean not null default false,
  consent_ai_context boolean not null default false,
  consent_academic boolean not null default false,
  consent_focus boolean not null default false,
  consent_community boolean not null default false,
  consent_career boolean not null default false,
  consent_college boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (learning_preferences <@ array['short-sessions',
    'deep-blocks','flashcards','practice-questions','videos',
    'reading','study-group','tutor-help','examples-first',
    'morning','evening']::text[])
);
alter table public.journey_profiles enable row level security;
revoke all on public.journey_profiles from anon, authenticated;
grant select, insert, update, delete
  on public.journey_profiles to authenticated;
drop policy if exists "journey_profiles: owner only"
  on public.journey_profiles;
create policy "journey_profiles: owner only"
  on public.journey_profiles for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

-- ------------------------------------------ recommendation feedback
create table if not exists public.recommendation_feedback (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  rec_key text not null
    check (char_length(btrim(rec_key)) between 1 and 200),
  action text not null
    check (action in ('dismissed','helpful','not_helpful')),
  created_at timestamptz not null default now(),
  unique (profile_id, rec_key, action)
);
alter table public.recommendation_feedback enable row level security;
revoke all on public.recommendation_feedback from anon, authenticated;
grant select, insert, update, delete
  on public.recommendation_feedback to authenticated;
drop policy if exists "recommendation_feedback: owner only"
  on public.recommendation_feedback;
create policy "recommendation_feedback: owner only"
  on public.recommendation_feedback for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
create index if not exists recommendation_feedback_owner_idx
  on public.recommendation_feedback (profile_id, created_at desc);

-- --------------------------------- verified enrolled college reviews
create table if not exists public.college_reviews (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles (id) on delete cascade,
  college_slug text not null
    check (char_length(btrim(college_slug)) between 1 and 120),
  college_name text not null
    check (char_length(btrim(college_name)) between 1 and 160),
  teaching int not null check (teaching between 1 and 5),
  campus int not null check (campus between 1 and 5),
  support int not null check (support between 1 and 5),
  title text check (char_length(title) <= 160),
  body text not null
    check (char_length(btrim(body)) between 20 and 2000),
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  is_sample boolean not null default false,
  report_count int not null default 0 check (report_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_sample and author_id is null)
         or (not is_sample and author_id is not null)),
  check (body !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (title is null
    or title !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.college_reviews enable row level security;
revoke all on public.college_reviews from anon, authenticated;
grant select (id, author_id, college_slug, college_name, teaching,
              campus, support, title, body, status, is_sample,
              report_count, created_at, updated_at)
  on public.college_reviews to authenticated;
grant insert (author_id, college_slug, college_name, teaching,
              campus, support, title, body, status)
  on public.college_reviews to authenticated;
grant update (teaching, campus, support, title, body, status,
              updated_at)
  on public.college_reviews to authenticated;
grant delete on public.college_reviews to authenticated;
drop policy if exists "college_reviews: approved or own or owner"
  on public.college_reviews;
create policy "college_reviews: approved or own or owner"
  on public.college_reviews for select to authenticated
  using ((status = 'approved' and report_count < 3)
         or author_id = (select auth.uid())
         or private.is_owner());
drop policy if exists "college_reviews: verified enrolled only"
  on public.college_reviews;
create policy "college_reviews: verified enrolled only"
  on public.college_reviews for insert to authenticated
  with check (author_id = (select auth.uid())
    and (status = 'pending' or private.is_owner())
    and exists (select 1 from public.profiles p
                join private.profile_flags((select auth.uid())) f
                  on true
                where p.id = (select auth.uid())
                  and f.verified_student
                  and lower(btrim(p.school)) =
                      lower(btrim(college_name))));
drop policy if exists "college_reviews: author edits pending, owner moderates"
  on public.college_reviews;
create policy "college_reviews: author edits pending, owner moderates"
  on public.college_reviews for update to authenticated
  using (private.is_owner()
         or (author_id = (select auth.uid())
             and status = 'pending' and not is_sample))
  with check (private.is_owner()
         or (author_id = (select auth.uid()) and status = 'pending'));
drop policy if exists "college_reviews: author or owner deletes"
  on public.college_reviews;
create policy "college_reviews: author or owner deletes"
  on public.college_reviews for delete to authenticated
  using ((author_id = (select auth.uid()) and not is_sample)
         or private.is_owner());
create index if not exists college_reviews_college_idx
  on public.college_reviews (college_slug, status, created_at desc);

create table if not exists public.college_review_reports (
  review_id uuid not null references public.college_reviews (id)
    on delete cascade,
  reporter_id uuid not null references public.profiles (id)
    on delete cascade,
  reason text check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (review_id, reporter_id)
);
alter table public.college_review_reports enable row level security;
revoke all on public.college_review_reports from anon, authenticated;
grant insert on public.college_review_reports to authenticated;
drop policy if exists "college_review_reports: report others"
  on public.college_review_reports;
create policy "college_review_reports: report others"
  on public.college_review_reports for insert to authenticated
  with check (reporter_id = (select auth.uid())
    and not exists (select 1 from public.college_reviews r
                    where r.id = review_id
                      and r.author_id = (select auth.uid())));
create or replace function private.sync_college_review_reports()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.college_reviews r
     set report_count = (select count(*)
                         from public.college_review_reports x
                         where x.review_id = new.review_id)
   where r.id = new.review_id;
  return new;
end $$;
revoke all on function private.sync_college_review_reports()
  from public;
drop trigger if exists trg_college_review_reports
  on public.college_review_reports;
create trigger trg_college_review_reports
  after insert on public.college_review_reports
  for each row execute function private.sync_college_review_reports();

-- --------------------------- campus life / accommodation info (moderated)
create table if not exists public.college_campus_info (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid references public.profiles (id)
    on delete set null,
  college_slug text not null
    check (char_length(btrim(college_slug)) between 1 and 120),
  college_name text not null
    check (char_length(btrim(college_name)) between 1 and 160),
  kind text not null default 'campus-life'
    check (kind in ('accommodation','campus-life','dining',
      'transport','support','other')),
  title text not null
    check (char_length(btrim(title)) between 3 and 160),
  body text not null
    check (char_length(btrim(body)) between 20 and 2000),
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (body !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (title !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.college_campus_info enable row level security;
revoke all on public.college_campus_info from anon, authenticated;
grant select (id, submitted_by, college_slug, college_name, kind,
              title, body, status, is_sample, created_at, updated_at)
  on public.college_campus_info to authenticated;
grant insert (submitted_by, college_slug, college_name, kind,
              title, body, status)
  on public.college_campus_info to authenticated;
grant update (kind, title, body, status, updated_at)
  on public.college_campus_info to authenticated;
grant delete on public.college_campus_info to authenticated;
drop policy if exists "college_campus_info: approved or own or owner"
  on public.college_campus_info;
create policy "college_campus_info: approved or own or owner"
  on public.college_campus_info for select to authenticated
  using (status = 'approved'
         or submitted_by = (select auth.uid())
         or private.is_owner());
drop policy if exists "college_campus_info: students contribute pending"
  on public.college_campus_info;
create policy "college_campus_info: students contribute pending"
  on public.college_campus_info for insert to authenticated
  with check (submitted_by = (select auth.uid())
    and (status = 'pending' or private.is_owner())
    and exists (select 1
                from private.profile_flags((select auth.uid())) f
                where (not f.is_minor or f.guardian_consent)));
drop policy if exists "college_campus_info: author edits pending, owner moderates"
  on public.college_campus_info;
create policy "college_campus_info: author edits pending, owner moderates"
  on public.college_campus_info for update to authenticated
  using (private.is_owner()
         or (submitted_by = (select auth.uid())
             and status = 'pending' and not is_sample))
  with check (private.is_owner()
         or (submitted_by = (select auth.uid())
             and status = 'pending'));
drop policy if exists "college_campus_info: author or owner deletes"
  on public.college_campus_info;
create policy "college_campus_info: author or owner deletes"
  on public.college_campus_info for delete to authenticated
  using ((submitted_by = (select auth.uid()) and not is_sample)
         or private.is_owner());
create index if not exists college_campus_info_college_idx
  on public.college_campus_info (college_slug, status, kind);

-- --------------------- official / virtual-tour links (moderated)
create table if not exists public.college_links (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid references public.profiles (id)
    on delete set null,
  college_slug text not null
    check (char_length(btrim(college_slug)) between 1 and 120),
  college_name text not null
    check (char_length(btrim(college_name)) between 1 and 160),
  kind text not null default 'official'
    check (kind in ('official','tour','admissions')),
  label text check (char_length(label) <= 120),
  url text not null
    check (char_length(url) <= 500 and url like 'https://%'),
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (college_slug, kind, url)
);
alter table public.college_links enable row level security;
revoke all on public.college_links from anon, authenticated;
grant select (id, submitted_by, college_slug, college_name, kind,
              label, url, status, is_sample, created_at, updated_at)
  on public.college_links to authenticated;
grant insert (submitted_by, college_slug, college_name, kind,
              label, url, status)
  on public.college_links to authenticated;
grant update (kind, label, url, status, updated_at)
  on public.college_links to authenticated;
grant delete on public.college_links to authenticated;
drop policy if exists "college_links: approved or own or owner"
  on public.college_links;
create policy "college_links: approved or own or owner"
  on public.college_links for select to authenticated
  using (status = 'approved'
         or submitted_by = (select auth.uid())
         or private.is_owner());
drop policy if exists "college_links: students contribute pending"
  on public.college_links;
create policy "college_links: students contribute pending"
  on public.college_links for insert to authenticated
  with check (submitted_by = (select auth.uid())
    and (status = 'pending' or private.is_owner())
    and exists (select 1
                from private.profile_flags((select auth.uid())) f
                where (not f.is_minor or f.guardian_consent)));
drop policy if exists "college_links: author edits pending, owner moderates"
  on public.college_links;
create policy "college_links: author edits pending, owner moderates"
  on public.college_links for update to authenticated
  using (private.is_owner()
         or (submitted_by = (select auth.uid())
             and status = 'pending' and not is_sample))
  with check (private.is_owner()
         or (submitted_by = (select auth.uid())
             and status = 'pending'));
drop policy if exists "college_links: author or owner deletes"
  on public.college_links;
create policy "college_links: author or owner deletes"
  on public.college_links for delete to authenticated
  using ((submitted_by = (select auth.uid()) and not is_sample)
         or private.is_owner());
create index if not exists college_links_college_idx
  on public.college_links (college_slug, status, kind);
