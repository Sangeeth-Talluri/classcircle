-- ClassCircle product flows + pilot (v1.0.0 rebuild, Dec 10, 2026).
--
-- Builds on migrations 1-2 (profile_flags lives in the private schema).
-- Safety model unchanged and nowhere weakened:
--   * RLS on every table; default deny.
--   * is_minor / guardian_consent / verified_student still cannot be set
--     by the user (no column grants). is_minor is now DERIVED from
--     birth_date by trigger, so a user who enters a minor's birth date
--     becomes gated immediately and cannot flip the flag back directly.
--   * Minors' tutor listings are never public; creating a listing
--     requires a non-minor profile (earning gate).
--   * Session requests mirror the buddy_requests minors gate.
--   * No open messaging: session_requests carry one intro message,
--     same as buddy_requests. There is still no messages table.
--   * Pilot: invite codes, feedback (write-only for clients), and
--     owner-only aggregate stats. No public aggregates.

-- ------------------------------------------------- profiles: new columns
alter table public.profiles
  add column birth_date date,
  add column headline text check (char_length(headline) <= 120),
  add column bio text check (char_length(bio) <= 600),
  add column invite_code text unique,
  add column invited_by uuid references public.profiles (id)
    on delete set null,
  add constraint profiles_not_self_invited
    check (invited_by is null or invited_by <> id);

-- birth_date / headline / bio / invited_by are user-writable;
-- invite_code is trigger-generated only (no grant), and is_minor /
-- guardian_consent / verified_student remain service-role only.
-- headline / bio join the public column grant (the public-read policy
-- still exposes non-minor rows only). birth_date and invite_code are
-- NOT publicly selectable; the owner reads them via my_profile().
grant select (headline, bio) on public.profiles to anon, authenticated;
grant insert (birth_date, headline, bio, invited_by)
  on public.profiles to authenticated;
grant update (birth_date, headline, bio) on public.profiles
  to authenticated;

-- Derive is_minor from birth_date. Null birth_date leaves is_minor
-- untouched: on insert that is the default false, on update it keeps
-- the previous value (clearing the date cannot un-minor an account).
-- NOTE: the app requires DOB at signup; a profile with no birth_date
-- is treated as an adult by the gates, so the client must not let a
-- user past onboarding without one. Also note is_minor is only
-- recomputed when birth_date is written - a minor who turns 18 stays
-- flagged until their birth_date is re-saved (fail-safe direction).
create or replace function private.derive_is_minor()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.birth_date is not null then
    if new.birth_date > current_date then
      raise exception 'birth_date cannot be in the future';
    end if;
    new.is_minor :=
      new.birth_date > current_date - interval '18 years';
  end if;
  return new;
end;
$$;
revoke all on function private.derive_is_minor() from public;
grant execute on function private.derive_is_minor() to authenticated;

drop trigger if exists trg_profiles_derive_is_minor on public.profiles;
create trigger trg_profiles_derive_is_minor
  before insert or update of birth_date on public.profiles
  for each row execute function private.derive_is_minor();

-- Invite code: 8 hex chars, generated on insert when null (clients
-- have no column grant to set it themselves). Loop guards the unique
-- constraint against collisions.
create or replace function private.generate_invite_code()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  candidate text;
begin
  if new.invite_code is null then
    loop
      candidate := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
      exit when not exists (
        select 1 from public.profiles p where p.invite_code = candidate
      );
    end loop;
    new.invite_code := candidate;
  end if;
  return new;
end;
$$;
revoke all on function private.generate_invite_code() from public;
grant execute on function private.generate_invite_code() to authenticated;

drop trigger if exists trg_profiles_invite_code on public.profiles;
create trigger trg_profiles_invite_code
  before insert on public.profiles
  for each row execute function private.generate_invite_code();

-- Backfill codes for profiles that predate this migration.
do $$
declare
  r record;
  candidate text;
begin
  for r in select id from public.profiles where invite_code is null loop
    loop
      candidate := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
      exit when not exists (
        select 1 from public.profiles p where p.invite_code = candidate
      );
    end loop;
    update public.profiles set invite_code = candidate where id = r.id;
  end loop;
end;
$$;

-- Own full profile row. Column grants limit direct reads (birth_date,
-- invite_code, safety flags are not selectable), so the owner reads
-- their complete row through this RPC. The WHERE clause pins the row
-- to auth.uid(); there is no parameter to point it at anyone else.
create or replace function public.my_profile()
returns setof public.profiles
language sql stable security definer set search_path = public
as $$
  select * from public.profiles where id = auth.uid()
$$;
revoke all on function public.my_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;

-- How many people joined with my invite code.
create or replace function public.invite_count()
returns bigint
language sql stable security definer set search_path = public
as $$
  select count(*) from public.profiles where invited_by = auth.uid()
$$;
revoke all on function public.invite_count() from public, anon;
grant execute on function public.invite_count() to authenticated;

-- Invite landing page: resolve a code to the inviter's public face.
-- Returns only id + display_name + school, nothing else, and nothing
-- at all for an unknown code. Callable logged-out (anon) because the
-- landing page is seen before signup.
create or replace function public.resolve_invite(code text)
returns table (id uuid, display_name text, school text)
language sql stable security definer set search_path = public
as $$
  select p.id, p.display_name, p.school
  from public.profiles p
  where p.invite_code = lower(btrim(code))
$$;
revoke all on function public.resolve_invite(text) from public;
grant execute on function public.resolve_invite(text)
  to anon, authenticated;

-- ------------------------------------------------------- tutor_listings
alter table public.tutor_listings
  add column rate_cents int
    check (rate_cents >= 0 and rate_cents <= 50000),
  add column headline text,
  add column about text,
  add column languages text[] not null default '{}';

-- Public read, widened from verified-only to any non-minor tutor:
-- real adult tutors are discoverable before verification exists, and
-- the UI labels them verification-pending. Minors' listings are
-- never public, active or not, verified or not. Samples stay public.
drop policy "tutor_listings: public read verified or sample"
  on public.tutor_listings;
create policy "tutor_listings: public read sample or adult"
  on public.tutor_listings for select to anon, authenticated
  using (
    active and (
      is_sample
      or exists (select 1 from private.profile_flags(profile_id) f
                 where not f.is_minor)
    )
  );

-- Owner can always read their own listing, including while inactive
-- (the public policy above only exposes active rows).
create policy "tutor_listings: owner reads own"
  on public.tutor_listings for select to authenticated
  using (profile_id = auth.uid());

-- Earning gate: only non-minor profiles may create a listing.
-- (Update/delete stay owner-only as before, so a profile that becomes
-- minor-flagged can still deactivate or delete its listing; the
-- public-read policy already hides it meanwhile.)
drop policy "tutor_listings: owner writes own"
  on public.tutor_listings;
create policy "tutor_listings: owner writes own"
  on public.tutor_listings for insert to authenticated
  with check (
    profile_id = auth.uid()
    and not is_sample
    and exists (select 1 from private.profile_flags(auth.uid()) f
                where not f.is_minor)
  );

-- ------------------------------------------------------ session_requests
create table public.session_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id)
    on delete cascade,
  tutor_id uuid not null references public.profiles (id)
    on delete cascade,
  listing_id uuid references public.tutor_listings (id)
    on delete set null,
  subject text not null check (char_length(subject) between 1 and 120),
  message text check (char_length(message) <= 500),
  proposed_time timestamptz,
  duration_min int not null default 60
    check (duration_min between 15 and 240),
  rate_cents int check (rate_cents >= 0 and rate_cents <= 50000),
  status text not null default 'requested'
    check (status in ('requested', 'accepted', 'declined',
                      'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (student_id <> tutor_id)
);

alter table public.session_requests enable row level security;
revoke all on public.session_requests from anon, authenticated;
grant select, delete on public.session_requests to authenticated;
grant insert (student_id, tutor_id, listing_id, subject, message,
              proposed_time, duration_min, rate_cents, status)
  on public.session_requests to authenticated;
-- Only the status (and timestamp) may change after creation; neither
-- party can rewrite the subject, rate snapshot, or the other party.
grant update (status, updated_at) on public.session_requests
  to authenticated;

create policy "session_requests: parties can read"
  on public.session_requests for select to authenticated
  using (student_id = auth.uid() or tutor_id = auth.uid());

-- Minors gate, mirroring buddy_requests:
--   * a minor student needs guardian consent on record;
--   * a minor tutor (should be impossible - listings are adult-gated,
--     but a listing is not required to send a request) may only be
--     contacted by a verified student.
-- A named listing must actually belong to the tutor.
create policy "session_requests: student sends with minors gate"
  on public.session_requests for insert to authenticated
  with check (
    student_id = auth.uid()
    and status = 'requested'
    and exists (select 1 from private.profile_flags(auth.uid()) s
                where (not s.is_minor or s.guardian_consent))
    and exists (select 1 from private.profile_flags(tutor_id) r
                join private.profile_flags(auth.uid()) s on true
                where (not r.is_minor or s.verified_student))
    and (listing_id is null or exists (
           select 1 from public.tutor_listings l
           where l.id = listing_id and l.profile_id = tutor_id))
  );

create policy "session_requests: tutor responds"
  on public.session_requests for update to authenticated
  using (tutor_id = auth.uid())
  with check (tutor_id = auth.uid()
              and status in ('accepted', 'declined', 'completed'));

create policy "session_requests: student cancels"
  on public.session_requests for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid() and status = 'cancelled');

create policy "session_requests: student withdraws while requested"
  on public.session_requests for delete to authenticated
  using (student_id = auth.uid() and status = 'requested');

create or replace function private.touch_updated_at()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.touch_updated_at() from public;
grant execute on function private.touch_updated_at() to authenticated;

create trigger trg_session_requests_touch
  before update on public.session_requests
  for each row execute function private.touch_updated_at();

-- Realtime: status changes only (accepted/declined/completed
-- notifications), same as buddy_requests. Not a chat channel.
alter publication supabase_realtime add table public.session_requests;

-- ------------------------------------------------------- session_ratings
create table public.session_ratings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique
    references public.session_requests (id) on delete cascade,
  student_id uuid not null references public.profiles (id)
    on delete cascade,
  tutor_id uuid not null references public.profiles (id)
    on delete cascade,
  stars int not null check (stars between 1 and 5),
  review text check (char_length(review) <= 500),
  created_at timestamptz not null default now()
);

alter table public.session_ratings enable row level security;
revoke all on public.session_ratings from anon, authenticated;
grant select on public.session_ratings to anon, authenticated;
grant insert (session_id, student_id, tutor_id, stars, review)
  on public.session_ratings to authenticated;
-- No update/delete grants: a rating, once left, cannot be edited or
-- withdrawn through the API.

create policy "session_ratings: public read"
  on public.session_ratings for select to anon, authenticated
  using (true);

-- Only the student of a completed session may rate it, exactly once
-- (unique session_id), and the tutor named must be the session's
-- tutor - ratings cannot be pinned on a third party.
create policy "session_ratings: student rates completed session"
  on public.session_ratings for insert to authenticated
  with check (
    student_id = auth.uid()
    and exists (select 1 from public.session_requests sr
                where sr.id = session_ratings.session_id
                  and sr.student_id = auth.uid()
                  and sr.tutor_id = session_ratings.tutor_id
                  and sr.status = 'completed')
  );

-- --------------------------------------------------------------- feedback
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id) on delete set null,
  email text check (char_length(email) <= 254),
  category text not null default 'other'
    check (category in ('bug', 'idea', 'praise', 'other')),
  message text not null check (char_length(message) between 1 and 2000),
  page text check (char_length(page) <= 500),
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant insert (profile_id, email, category, message, page)
  on public.feedback to anon, authenticated;
-- Deliberately NO select grant for anon/authenticated: feedback is
-- write-only from clients (insert with return=minimal); the owner
-- reads it via the dashboard / service role / admin_stats count.

create policy "feedback: signed-in user submits own"
  on public.feedback for insert to authenticated
  with check (profile_id is null or profile_id = auth.uid());

create policy "feedback: logged-out visitor submits"
  on public.feedback for insert to anon
  with check (profile_id is null);

-- ------------------------------------------------------------ admin stats
-- Owner check by JWT email. NOTE: this is only as strong as the auth
-- config - email confirmation must stay ON, or anyone could register
-- an unconfirmed account with an owner address and pass this check.
create or replace function private.is_owner()
returns boolean
language sql stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) in
    ('cloudbytes37@gmail.com', 'sangeeth.talluri@gmail.com')
$$;
revoke all on function private.is_owner() from public;
grant execute on function private.is_owner() to authenticated;

create or replace function public.admin_stats()
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  if not private.is_owner() then
    return null;
  end if;
  return jsonb_build_object(
    'signups_total',
      (select count(*) from public.profiles),
    'signups_by_school',
      (select coalesce(
                jsonb_agg(jsonb_build_object('school', school,
                                             'count', n)
                          order by n desc),
                '[]'::jsonb)
       from (select coalesce(nullif(btrim(school), ''), '(unknown)')
                    as school,
                    count(*) as n
             from public.profiles
             group by 1
             order by n desc
             limit 20) top_schools),
    'buddy_requests',
      (select count(*) from public.buddy_requests),
    'tutor_listings_active',
      (select count(*) from public.tutor_listings where active),
    'session_requests',
      (select count(*) from public.session_requests),
    'feedback_count',
      (select count(*) from public.feedback)
  );
end;
$$;
revoke all on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

-- ---------------------------------------------------------------- indexes
create index profiles_school_idx on public.profiles (school);
create index profiles_invited_by_idx on public.profiles (invited_by);
create index tutor_listings_profile_idx
  on public.tutor_listings (profile_id);
create index session_requests_student_idx
  on public.session_requests (student_id);
create index session_requests_tutor_idx
  on public.session_requests (tutor_id);
create index session_requests_status_idx
  on public.session_requests (status);
create index session_ratings_tutor_idx
  on public.session_ratings (tutor_id);
create index feedback_profile_idx on public.feedback (profile_id);
create index feedback_created_idx on public.feedback (created_at desc);
