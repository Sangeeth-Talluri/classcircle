-- ClassCircle scale readiness (v1.0.1, Dec 10, 2026).
--
-- Owner directive: design for 100,000 users. This migration changes
-- performance characteristics only; every safety semantic is identical:
--   * Minors' tutor listings are still never public. The public-read
--     policy stops calling private.profile_flags() per row and instead
--     reads a trigger-maintained boolean that clients cannot write.
--     Default is fail-safe (not visible) and the trigger derives it
--     from the owner's profile, so a profile that becomes minor-flagged
--     hides its listings in the same transaction.
--   * RLS policies wrap auth.uid() in (select ...) so Postgres
--     evaluates it once per query (initplan) instead of once per row -
--     the documented Supabase RLS performance pattern. Semantics
--     unchanged.
--   * Indexes for every foreign key, policy column, and list query.
--   * Feedback spam guard: per-identity hourly cap enforced by
--     trigger (clients cannot bypass it).

-- ------------------------------------------------- tutor_listings flag
alter table public.tutor_listings
  add column owner_adult boolean not null default false;

-- Backfill: samples are public by label; real listings mirror the
-- owner's current minor flag. Unknown owner stays hidden (fail-safe).
update public.tutor_listings l
set owner_adult = case
  when l.is_sample then true
  else coalesce(
    (select not p.is_minor from public.profiles p
     where p.id = l.profile_id), false)
end;

-- Clients may never write the flag (or is_sample / id / created_at).
revoke insert, update on public.tutor_listings from authenticated;
grant insert (profile_id, display_name, subject, level, rate_band,
              active, rate_cents, headline, about, languages)
  on public.tutor_listings to authenticated;
grant update (display_name, subject, level, rate_band, active,
              rate_cents, headline, about, languages)
  on public.tutor_listings to authenticated;

-- Derive owner_adult on listing insert / owner change.
create or replace function private.sync_listing_owner_adult()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.is_sample then
    new.owner_adult := true;
  else
    select coalesce(not p.is_minor, false) into new.owner_adult
    from public.profiles p where p.id = new.profile_id;
    new.owner_adult := coalesce(new.owner_adult, false);
  end if;
  return new;
end;
$$;
revoke all on function private.sync_listing_owner_adult() from public;
grant execute on function private.sync_listing_owner_adult()
  to authenticated;

drop trigger if exists trg_listings_owner_adult
  on public.tutor_listings;
create trigger trg_listings_owner_adult
  before insert or update of profile_id, is_sample
  on public.tutor_listings
  for each row execute function private.sync_listing_owner_adult();

-- Propagate profile minor-flag changes to that owner's listings in
-- the same transaction, so visibility can never lag the gate.
create or replace function private.propagate_minor_flag()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.is_minor is distinct from old.is_minor then
    update public.tutor_listings
    set owner_adult = not new.is_minor
    where profile_id = new.id and not is_sample;
  end if;
  return new;
end;
$$;
revoke all on function private.propagate_minor_flag() from public;
grant execute on function private.propagate_minor_flag()
  to authenticated;

drop trigger if exists trg_profiles_propagate_minor
  on public.profiles;
create trigger trg_profiles_propagate_minor
  after update of is_minor on public.profiles
  for each row execute function private.propagate_minor_flag();

-- Public read: same rows as before, now indexable, no per-row
-- function call. (owner_adult is only ever true on rows this policy
-- already exposes, so selecting it reveals nothing new; the frontend
-- does not request the column.)
drop policy "tutor_listings: public read sample or adult"
  on public.tutor_listings;
create policy "tutor_listings: public read sample or adult"
  on public.tutor_listings for select to anon, authenticated
  using (active and owner_adult);

-- --------------------------------------- auth.uid() initplan rewrites
-- Identical semantics; (select auth.uid()) is evaluated once.
drop policy "profiles: read own full row" on public.profiles;
create policy "profiles: read own full row"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

drop policy "profiles: create own" on public.profiles;
create policy "profiles: create own"
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));

drop policy "profiles: update own" on public.profiles;
create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy "buddy_requests: parties can read"
  on public.buddy_requests;
create policy "buddy_requests: parties can read"
  on public.buddy_requests for select to authenticated
  using (from_profile = (select auth.uid())
         or to_profile = (select auth.uid()));

drop policy "buddy_requests: recipient responds"
  on public.buddy_requests;
create policy "buddy_requests: recipient responds"
  on public.buddy_requests for update to authenticated
  using (to_profile = (select auth.uid()))
  with check (to_profile = (select auth.uid())
              and status in ('accepted', 'declined', 'blocked'));

drop policy "buddy_requests: sender withdraws"
  on public.buddy_requests;
create policy "buddy_requests: sender withdraws"
  on public.buddy_requests for delete to authenticated
  using (from_profile = (select auth.uid()));

drop policy "tutor_listings: owner reads own"
  on public.tutor_listings;
create policy "tutor_listings: owner reads own"
  on public.tutor_listings for select to authenticated
  using (profile_id = (select auth.uid()));

drop policy "tutor_listings: owner updates own"
  on public.tutor_listings;
create policy "tutor_listings: owner updates own"
  on public.tutor_listings for update to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()) and not is_sample);

drop policy "tutor_listings: owner deletes own"
  on public.tutor_listings;
create policy "tutor_listings: owner deletes own"
  on public.tutor_listings for delete to authenticated
  using (profile_id = (select auth.uid()));

drop policy "applications: owner only" on public.applications;
create policy "applications: owner only"
  on public.applications for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

drop policy "exam_plans: owner only" on public.exam_plans;
create policy "exam_plans: owner only"
  on public.exam_plans for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

drop policy "session_requests: parties can read"
  on public.session_requests;
create policy "session_requests: parties can read"
  on public.session_requests for select to authenticated
  using (student_id = (select auth.uid())
         or tutor_id = (select auth.uid()));

drop policy "session_requests: tutor responds"
  on public.session_requests;
create policy "session_requests: tutor responds"
  on public.session_requests for update to authenticated
  using (tutor_id = (select auth.uid()))
  with check (tutor_id = (select auth.uid())
              and status in ('accepted', 'declined', 'completed'));

drop policy "session_requests: student cancels"
  on public.session_requests;
create policy "session_requests: student cancels"
  on public.session_requests for update to authenticated
  using (student_id = (select auth.uid()))
  with check (student_id = (select auth.uid())
              and status = 'cancelled');

drop policy "session_requests: student withdraws while requested"
  on public.session_requests;
create policy "session_requests: student withdraws while requested"
  on public.session_requests for delete to authenticated
  using (student_id = (select auth.uid()) and status = 'requested');

-- ------------------------------------------------------- feedback cap
-- Max 10 feedback rows per identity per hour. Identity is the
-- profile when signed in, else the supplied email; fully anonymous
-- rows with neither are capped globally at a generous ceiling so a
-- bot cannot fill the table (500MB free tier) unnoticed.
create or replace function private.feedback_rate_guard()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  recent int;
begin
  if new.profile_id is not null then
    select count(*) into recent from public.feedback
    where profile_id = new.profile_id
      and created_at > now() - interval '1 hour';
    if recent >= 10 then
      raise exception 'feedback rate limit: try again later';
    end if;
  elsif new.email is not null then
    select count(*) into recent from public.feedback
    where lower(email) = lower(new.email)
      and created_at > now() - interval '1 hour';
    if recent >= 10 then
      raise exception 'feedback rate limit: try again later';
    end if;
  else
    select count(*) into recent from public.feedback
    where profile_id is null and email is null
      and created_at > now() - interval '1 hour';
    if recent >= 200 then
      raise exception 'feedback rate limit: try again later';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.feedback_rate_guard() from public;
grant execute on function private.feedback_rate_guard()
  to anon, authenticated;

drop trigger if exists trg_feedback_rate_guard on public.feedback;
create trigger trg_feedback_rate_guard
  before insert on public.feedback
  for each row execute function private.feedback_rate_guard();

-- ------------------------------------------------------------- indexes
-- Buddy inbox/outbox (unique(from,to) already covers sender lookups).
create index if not exists buddy_requests_to_status_idx
  on public.buddy_requests (to_profile, status, created_at desc);
create index if not exists buddy_requests_from_status_idx
  on public.buddy_requests (from_profile, status, created_at desc);

-- Owner dashboards, ordered as the UI reads them.
create index if not exists applications_profile_deadline_idx
  on public.applications (profile_id, deadline);
create index if not exists exam_plans_profile_date_idx
  on public.exam_plans (profile_id, exam_date);
create index if not exists session_requests_student_status_idx
  on public.session_requests (student_id, status, created_at desc);
create index if not exists session_requests_tutor_status_idx
  on public.session_requests (tutor_id, status, created_at desc);
create index if not exists session_ratings_student_idx
  on public.session_ratings (student_id);
create index if not exists session_ratings_tutor_created_idx
  on public.session_ratings (tutor_id, created_at desc);

-- Public tutor directory: only visible rows, filterable by subject.
create index if not exists tutor_listings_public_idx
  on public.tutor_listings (subject, level, created_at desc)
  where active and owner_adult;

-- Buddy discovery: public (non-minor) profiles by role/recency,
-- subject overlap via GIN, same-school matching.
create index if not exists profiles_public_role_idx
  on public.profiles (role, created_at desc)
  where is_minor = false;
create index if not exists profiles_subjects_gin_idx
  on public.profiles using gin (subjects);
create index if not exists profiles_school_lower_idx
  on public.profiles (lower(school))
  where is_minor = false;

-- Feedback guard lookups.
create index if not exists feedback_email_created_idx
  on public.feedback (lower(email), created_at desc);
