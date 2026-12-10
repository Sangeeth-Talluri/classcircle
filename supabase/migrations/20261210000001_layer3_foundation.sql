-- ClassCircle Layer 3 foundation (designed Dec 10, 2026; applied when the
-- Supabase project is created - see DEPLOY.md).
--
-- Safety model (docs/PRODUCT.md gates, encoded as far as SQL can encode):
--   * Row Level Security is ON for every table; default is deny.
--   * Students read/write only their own rows.
--   * Public read is column-limited and never includes minors' profiles.
--   * Contact happens only through buddy_requests - there is deliberately
--     NO messages table (no open messaging with strangers, ever).
--   * A minor cannot receive a buddy request from an unverified adult,
--     and a minor cannot send one without guardian consent on record.
--   * verified_student / guardian_consent / is_minor cannot be set by the
--     user themselves (column privileges) - verification is a service-role
--     action after the Layer 3 verification flow exists.
-- App-layer gates that SQL cannot encode (moderation queues, reporting/
-- blocking UI, identity verification) stay launch blockers in
-- docs/PRODUCT.md; this schema does not pretend they exist.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  role text not null default 'student'
    check (role in ('student', 'tutor', 'mentor')),
  level text check (level in ('high_school', 'college')),
  school text,
  subjects text[] not null default '{}',
  goals text,
  study_style text,
  timezone text,
  languages text[] not null default '{}',
  is_minor boolean not null default false,
  guardian_consent boolean not null default false,
  verified_student boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Column privileges: the public may read only these fields, and only on
-- rows the policies below expose. Sensitive columns (school, goals,
-- is_minor, guardian_consent) are never granted to anon/authenticated
-- for other people's rows.
revoke all on public.profiles from anon, authenticated;
grant select (id, display_name, role, level, subjects, languages,
              verified_student, created_at)
  on public.profiles to anon, authenticated;
grant insert (id, display_name, role, level, school, subjects, goals,
              study_style, timezone, languages)
  on public.profiles to authenticated;
-- Users may edit their own descriptive fields, never their safety flags.
grant update (display_name, role, level, school, subjects, goals,
              study_style, timezone, languages, updated_at)
  on public.profiles to authenticated;

create policy "profiles: read own full row"
  on public.profiles for select to authenticated
  using (id = auth.uid());

create policy "profiles: public read of non-minor limited fields"
  on public.profiles for select to anon, authenticated
  using (is_minor = false);

create policy "profiles: create own"
  on public.profiles for insert to authenticated
  with check (id = auth.uid());

create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Helper used by other tables' policies. Security definer so policy
-- checks do not recurse into profiles RLS; returns only booleans.
create or replace function public.profile_flags(uid uuid)
returns table (is_minor boolean, guardian_consent boolean,
               verified_student boolean)
language sql stable security definer set search_path = public
as $$
  select p.is_minor, p.guardian_consent, p.verified_student
  from public.profiles p where p.id = uid
$$;
revoke all on function public.profile_flags(uuid) from public;
grant execute on function public.profile_flags(uuid) to authenticated;

-- ----------------------------------------------------------- buddy_requests
create table public.buddy_requests (
  id uuid primary key default gen_random_uuid(),
  from_profile uuid not null references public.profiles (id) on delete cascade,
  to_profile uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'blocked')),
  intro_message text check (char_length(intro_message) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_profile <> to_profile),
  unique (from_profile, to_profile)
);

alter table public.buddy_requests enable row level security;
revoke all on public.buddy_requests from anon, authenticated;
grant select, insert, update, delete on public.buddy_requests to authenticated;

create policy "buddy_requests: parties can read"
  on public.buddy_requests for select to authenticated
  using (from_profile = auth.uid() or to_profile = auth.uid());

-- The minors gate, encoded:
--   * sender must have a profile;
--   * a minor sender needs guardian consent on record;
--   * a minor recipient may only be contacted by a verified student
--     (never by an unverified adult).
create policy "buddy_requests: send with minors gate"
  on public.buddy_requests for insert to authenticated
  with check (
    from_profile = auth.uid()
    and exists (select 1 from public.profile_flags(auth.uid()) s
                where (not s.is_minor or s.guardian_consent))
    and exists (select 1 from public.profile_flags(to_profile) r
                join public.profile_flags(auth.uid()) s on true
                where (not r.is_minor or s.verified_student))
  );

create policy "buddy_requests: recipient responds"
  on public.buddy_requests for update to authenticated
  using (to_profile = auth.uid())
  with check (to_profile = auth.uid()
              and status in ('accepted', 'declined', 'blocked'));

create policy "buddy_requests: sender withdraws"
  on public.buddy_requests for delete to authenticated
  using (from_profile = auth.uid());

-- Realtime: status changes only (accepted/declined notifications).
-- Free tier allows 200 concurrent connections / 2M messages a month;
-- request notifications are far below that. This is not a chat channel.
alter publication supabase_realtime add table public.buddy_requests;

-- ------------------------------------------------------------ tutor_listings
create table public.tutor_listings (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id) on delete cascade,
  display_name text,
  subject text not null,
  level text check (level in ('high_school', 'college', 'both')),
  rate_band text check (rate_band in ('free', '$', '$$', '$$$')),
  active boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  -- Real listings belong to a profile; sample listings are labeled and
  -- carry no account.
  check (profile_id is not null or is_sample)
);

alter table public.tutor_listings enable row level security;
revoke all on public.tutor_listings from anon, authenticated;
grant select on public.tutor_listings to anon, authenticated;
grant insert, update, delete on public.tutor_listings to authenticated;

-- Public read: labeled samples, or active listings of verified students.
-- Unverified tutors are invisible until Layer 4 verification exists.
create policy "tutor_listings: public read verified or sample"
  on public.tutor_listings for select to anon, authenticated
  using (
    active and (
      is_sample
      or exists (select 1 from public.profile_flags(profile_id) f
                 where f.verified_student)
    )
  );

create policy "tutor_listings: owner writes own"
  on public.tutor_listings for insert to authenticated
  with check (profile_id = auth.uid() and not is_sample);

create policy "tutor_listings: owner updates own"
  on public.tutor_listings for update to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid() and not is_sample);

create policy "tutor_listings: owner deletes own"
  on public.tutor_listings for delete to authenticated
  using (profile_id = auth.uid());

-- -------------------------------------------------------------- applications
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  college_name text not null,
  deadline date,
  round text check (round in ('early', 'regular', 'rolling')),
  checklist jsonb not null default '{}'::jsonb,
  status text not null default 'planning'
    check (status in ('planning', 'in_progress', 'submitted', 'decision')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.applications enable row level security;
revoke all on public.applications from anon, authenticated;
grant select, insert, update, delete on public.applications to authenticated;

create policy "applications: owner only"
  on public.applications for all to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

-- ---------------------------------------------------------------- exam_plans
create table public.exam_plans (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  subject text not null,
  exam_date date not null,
  confidence int check (confidence between 1 and 5),
  plan jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.exam_plans enable row level security;
revoke all on public.exam_plans from anon, authenticated;
grant select, insert, update, delete on public.exam_plans to authenticated;

create policy "exam_plans: owner only"
  on public.exam_plans for all to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());
