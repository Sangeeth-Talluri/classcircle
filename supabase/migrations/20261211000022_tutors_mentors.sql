-- ClassCircle v1.22.0 (Dec 11, 2026): Tutors & Mentors complete
-- (pillar 5). Weekly availability + exceptions, slot booking with
-- tutor confirm/decline, meeting link (tutor-pasted https URL — no
-- fake built-in video) or campus public-place label, cancel /
-- reschedule rules, group tutoring with DB-enforced capacity,
-- session history notes, tutor credential verification with a
-- private document bucket and owner review queue, bundle packages
-- and honest commission ledger (10% Free / 5% Pro; no money moves
-- until payments launch).
--
-- Safety model (nowhere weakened):
--   * Minors cannot tutor: availability, packages, group sessions,
--     verification submission and being booked all require a
--     non-minor profile in RLS/triggers. A minor student booking
--     (1:1 or group seat) needs guardian consent on record.
--   * No anon access to any new table; the only public fact added
--     is tutor_listings.credential_verified (a boolean badge).
--     Credential documents live in a private bucket, owner-folder
--     paths only; the owner reviewer reads via signed URLs.
--   * Verified badge is trigger-maintained from an APPROVED
--     verification row — clients cannot write it, and approval is
--     owner-only (private.is_owner()).
--   * Meeting links are https only; campus labels are public-place
--     labels, moderation-checked, no contact details.
--   * Booking transitions, field ownership, double-booking,
--     late-cancel flagging and reschedule limits are enforced by a
--     guard trigger, not just the UI. Group capacity is enforced
--     under a row lock; seats_taken is trigger-maintained.
--
-- Scale note (docs/SCALE.md): availability <= ~30 rows/tutor,
-- exceptions bounded by date range queries, group sessions
-- <= ~20/tutor/term with capacity <= 30, packages <= ~10/tutor,
-- one verification row per tutor. Indexes cover tutor + time.

-- ------------------------------------------- verified badge columns
alter table public.profiles
  add column if not exists tutor_verified boolean not null default false;
grant select (tutor_verified) on public.profiles to anon, authenticated;

alter table public.tutor_listings
  add column if not exists credential_verified boolean not null
    default false;
-- tutor_listings already grants table-level select; the badge is a
-- public fact. It is never in insert/update column grants.

-- ------------------------------------------------- tutor_availability
create table if not exists public.tutor_availability (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references public.profiles (id)
    on delete cascade,
  weekday int not null check (weekday between 0 and 6), -- JS getDay()
  start_time time not null,
  end_time time not null,
  timezone text not null default 'America/New_York'
    check (char_length(timezone) between 1 and 64),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (end_time > start_time),
  unique (tutor_id, weekday, start_time)
);
alter table public.tutor_availability enable row level security;
revoke all on public.tutor_availability from anon, authenticated;
grant select on public.tutor_availability to authenticated;
grant insert (tutor_id, weekday, start_time, end_time, timezone, active)
  on public.tutor_availability to authenticated;
grant update (weekday, start_time, end_time, timezone, active)
  on public.tutor_availability to authenticated;
grant delete on public.tutor_availability to authenticated;

-- Signed-in students see open windows of adult tutors; the tutor
-- always sees their own (including paused rows).
drop policy if exists "tutor_availability: scoped read"
  on public.tutor_availability;
create policy "tutor_availability: scoped read"
  on public.tutor_availability for select to authenticated
  using (tutor_id = (select auth.uid())
    or (active and exists (
      select 1 from private.profile_flags(tutor_id) f
       where not f.is_minor)));

drop policy if exists "tutor_availability: adult tutor writes own"
  on public.tutor_availability;
create policy "tutor_availability: adult tutor writes own"
  on public.tutor_availability for insert to authenticated
  with check (tutor_id = (select auth.uid())
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                 where not f.is_minor));

drop policy if exists "tutor_availability: owner updates own"
  on public.tutor_availability;
create policy "tutor_availability: owner updates own"
  on public.tutor_availability for update to authenticated
  using (tutor_id = (select auth.uid()))
  with check (tutor_id = (select auth.uid()));

drop policy if exists "tutor_availability: owner deletes own"
  on public.tutor_availability;
create policy "tutor_availability: owner deletes own"
  on public.tutor_availability for delete to authenticated
  using (tutor_id = (select auth.uid()));

-- No overlapping active windows for one tutor on one weekday.
create or replace function private.guard_availability_overlap()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.active and exists (
    select 1 from public.tutor_availability a
     where a.tutor_id = new.tutor_id and a.weekday = new.weekday
       and a.active and a.id <> new.id
       and a.start_time < new.end_time
       and new.start_time < a.end_time) then
    raise exception 'availability windows overlap on that weekday';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_availability_overlap() from public;
grant execute on function private.guard_availability_overlap()
  to authenticated;
drop trigger if exists trg_availability_overlap
  on public.tutor_availability;
create trigger trg_availability_overlap
  before insert or update on public.tutor_availability
  for each row execute function private.guard_availability_overlap();

-- ---------------------------------------- tutor_availability_exceptions
create table if not exists public.tutor_availability_exceptions (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references public.profiles (id)
    on delete cascade,
  exception_date date not null,
  kind text not null check (kind in ('unavailable', 'extra')),
  start_time time,
  end_time time,
  note text not null default '' check (char_length(note) <= 160),
  created_at timestamptz not null default now(),
  check ((kind = 'extra' and start_time is not null
          and end_time is not null and end_time > start_time)
         or (kind = 'unavailable'
             and (start_time is null
                  or (end_time is not null and end_time > start_time)))),
  unique (tutor_id, exception_date, kind, start_time)
);
alter table public.tutor_availability_exceptions
  enable row level security;
revoke all on public.tutor_availability_exceptions
  from anon, authenticated;
grant select on public.tutor_availability_exceptions to authenticated;
grant insert (tutor_id, exception_date, kind, start_time, end_time, note)
  on public.tutor_availability_exceptions to authenticated;
grant update (exception_date, kind, start_time, end_time, note)
  on public.tutor_availability_exceptions to authenticated;
grant delete on public.tutor_availability_exceptions to authenticated;

drop policy if exists "tutor_exceptions: scoped read"
  on public.tutor_availability_exceptions;
create policy "tutor_exceptions: scoped read"
  on public.tutor_availability_exceptions for select to authenticated
  using (tutor_id = (select auth.uid())
    or exists (select 1 from private.profile_flags(tutor_id) f
                where not f.is_minor));

drop policy if exists "tutor_exceptions: adult tutor writes own"
  on public.tutor_availability_exceptions;
create policy "tutor_exceptions: adult tutor writes own"
  on public.tutor_availability_exceptions for insert to authenticated
  with check (tutor_id = (select auth.uid())
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                 where not f.is_minor));

drop policy if exists "tutor_exceptions: owner updates own"
  on public.tutor_availability_exceptions;
create policy "tutor_exceptions: owner updates own"
  on public.tutor_availability_exceptions for update to authenticated
  using (tutor_id = (select auth.uid()))
  with check (tutor_id = (select auth.uid()));

drop policy if exists "tutor_exceptions: owner deletes own"
  on public.tutor_availability_exceptions;
create policy "tutor_exceptions: owner deletes own"
  on public.tutor_availability_exceptions for delete to authenticated
  using (tutor_id = (select auth.uid()));

-- ------------------------------------------------------- tutor_packages
create table if not exists public.tutor_packages (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references public.profiles (id)
    on delete cascade,
  listing_id uuid references public.tutor_listings (id)
    on delete set null,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  sessions_count int not null check (sessions_count between 2 and 20),
  price_cents int not null check (price_cents between 0 and 500000),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.tutor_packages enable row level security;
revoke all on public.tutor_packages from anon, authenticated;
grant select on public.tutor_packages to authenticated;
grant insert (tutor_id, listing_id, title, sessions_count, price_cents,
              active)
  on public.tutor_packages to authenticated;
grant update (title, sessions_count, price_cents, active)
  on public.tutor_packages to authenticated;
grant delete on public.tutor_packages to authenticated;

drop policy if exists "tutor_packages: scoped read" on public.tutor_packages;
create policy "tutor_packages: scoped read"
  on public.tutor_packages for select to authenticated
  using (tutor_id = (select auth.uid())
    or (active and exists (
      select 1 from private.profile_flags(tutor_id) f
       where not f.is_minor)));

drop policy if exists "tutor_packages: adult tutor writes own"
  on public.tutor_packages;
create policy "tutor_packages: adult tutor writes own"
  on public.tutor_packages for insert to authenticated
  with check (tutor_id = (select auth.uid())
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                 where not f.is_minor)
    and (listing_id is null or exists (
      select 1 from public.tutor_listings l
       where l.id = listing_id and l.profile_id = tutor_id)));

drop policy if exists "tutor_packages: owner updates own"
  on public.tutor_packages;
create policy "tutor_packages: owner updates own"
  on public.tutor_packages for update to authenticated
  using (tutor_id = (select auth.uid()))
  with check (tutor_id = (select auth.uid()));

drop policy if exists "tutor_packages: owner deletes own"
  on public.tutor_packages;
create policy "tutor_packages: owner deletes own"
  on public.tutor_packages for delete to authenticated
  using (tutor_id = (select auth.uid()));

-- ------------------------------------------------ booking columns
alter table public.session_requests
  add column if not exists availability_id uuid
    references public.tutor_availability (id) on delete set null,
  add column if not exists package_id uuid
    references public.tutor_packages (id) on delete set null,
  add column if not exists location_kind text not null default 'online'
    check (location_kind in ('online', 'campus')),
  add column if not exists meeting_url text
    check (meeting_url is null
      or (char_length(meeting_url) <= 300
          and meeting_url ~ '^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}')),
  add column if not exists location_label text
    check (location_label is null or char_length(location_label) <= 160),
  add column if not exists tutor_notes text
    check (tutor_notes is null or char_length(tutor_notes) <= 2000),
  add column if not exists student_notes text
    check (student_notes is null or char_length(student_notes) <= 2000),
  add column if not exists reschedule_count int not null default 0
    check (reschedule_count >= 0),
  add column if not exists late_cancel boolean not null default false,
  add column if not exists cancelled_by uuid
    references public.profiles (id) on delete set null;

grant insert (availability_id, package_id, location_kind)
  on public.session_requests to authenticated;
grant update (proposed_time, location_kind, meeting_url, location_label,
              tutor_notes, student_notes)
  on public.session_requests to authenticated;

-- Booking insert: minors cannot be booked as tutors at all now;
-- a minor student still needs guardian consent. Named availability
-- / package must belong to the tutor; slot bookings are future.
drop policy if exists "session_requests: student sends with minors gate"
  on public.session_requests;
create policy "session_requests: student sends with minors gate"
  on public.session_requests for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and status = 'requested'
    and exists (select 1 from private.profile_flags((select auth.uid())) s
                where (not s.is_minor or s.guardian_consent))
    and exists (select 1 from private.profile_flags(tutor_id) r
                where not r.is_minor)
    and (listing_id is null or exists (
           select 1 from public.tutor_listings l
           where l.id = listing_id and l.profile_id = tutor_id))
    and (availability_id is null or exists (
           select 1 from public.tutor_availability a
           where a.id = availability_id and a.tutor_id = tutor_id
             and a.active))
    and (package_id is null or exists (
           select 1 from public.tutor_packages p
           where p.id = package_id and p.tutor_id = tutor_id
             and p.active))
    and (availability_id is null
         or (proposed_time is not null and proposed_time > now()))
  );

-- Either party may update; the guard trigger decides which fields
-- and transitions each party actually gets.
drop policy if exists "session_requests: tutor responds"
  on public.session_requests;
drop policy if exists "session_requests: student cancels"
  on public.session_requests;
drop policy if exists "session_requests: parties update"
  on public.session_requests;
create policy "session_requests: parties update"
  on public.session_requests for update to authenticated
  using (student_id = (select auth.uid())
         or tutor_id = (select auth.uid()))
  with check (student_id = (select auth.uid())
              or tutor_id = (select auth.uid()));

create or replace function private.guard_session_booking()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  actor uuid := auth.uid();
  is_tutor boolean;
  is_student boolean;
  new_end timestamptz;
begin
  -- Service-role / seed writes (no JWT) are trusted maintenance.
  if actor is null then
    return new;
  end if;
  is_tutor := actor = old.tutor_id;
  is_student := actor = old.student_id;
  if not (is_tutor or is_student) then
    raise exception 'only the student or tutor can change a booking';
  end if;

  -- Immutable facts of the booking.
  if new.student_id <> old.student_id or new.tutor_id <> old.tutor_id
     or new.listing_id is distinct from old.listing_id
     or new.availability_id is distinct from old.availability_id
     or new.package_id is distinct from old.package_id
     or new.subject <> old.subject
     or new.rate_cents is distinct from old.rate_cents
     or new.duration_min <> old.duration_min
     or new.message is distinct from old.message then
    raise exception 'booking facts cannot be rewritten';
  end if;
  -- Trigger-maintained counters: keep whatever the client sent out.
  new.reschedule_count := old.reschedule_count;
  new.late_cancel := old.late_cancel;
  new.cancelled_by := old.cancelled_by;

  -- Field ownership: meeting/location/tutor notes are the tutor's;
  -- student notes are the student's.
  if not is_tutor and (new.meeting_url is distinct from old.meeting_url
      or new.location_label is distinct from old.location_label
      or new.location_kind <> old.location_kind
      or new.tutor_notes is distinct from old.tutor_notes) then
    raise exception 'only the tutor sets meeting details and tutor notes';
  end if;
  if not is_student
     and new.student_notes is distinct from old.student_notes then
    raise exception 'only the student writes student notes';
  end if;
  if new.location_label is not null
     and private.moderation_flag(new.location_label) then
    raise exception 'location label must be a public place, no contact details';
  end if;

  -- Reschedule: proposed_time moves while requested/accepted, at
  -- most twice, to a future time, at least 12h before the old start
  -- (when one was set). A student rescheduling an accepted session
  -- sends it back to requested for the tutor to reconfirm.
  if new.proposed_time is distinct from old.proposed_time then
    if old.status not in ('requested', 'accepted') then
      raise exception 'only a requested or accepted session can move';
    end if;
    if new.proposed_time is null or new.proposed_time <= now() then
      raise exception 'new time must be in the future';
    end if;
    if old.proposed_time is not null
       and old.proposed_time < now() + interval '12 hours' then
      raise exception 'reschedule at least 12 hours before the session';
    end if;
    if old.reschedule_count >= 2 then
      raise exception 'a booking can be rescheduled at most twice';
    end if;
    new.reschedule_count := old.reschedule_count + 1;
    if is_student and old.status = 'accepted'
       and new.status = 'accepted' then
      new.status := 'requested';
    end if;
  end if;

  -- Status transitions.
  if new.status <> old.status then
    if old.status = 'requested' and new.status = 'accepted' then
      if not is_tutor then
        raise exception 'only the tutor confirms a booking';
      end if;
      -- A slot booking needs a real place to meet: tutor-pasted
      -- https link or a campus public-place label. No fake video.
      if new.availability_id is not null
         and new.meeting_url is null
         and coalesce(btrim(new.location_label), '') = '' then
        raise exception 'add an https meeting link or a campus location to confirm';
      end if;
    elsif old.status = 'requested' and new.status = 'declined' then
      if not is_tutor then
        raise exception 'only the tutor declines a booking';
      end if;
    elsif new.status = 'cancelled'
          and old.status in ('requested', 'accepted') then
      new.cancelled_by := actor;
      new.late_cancel := old.proposed_time is not null
        and old.proposed_time < now() + interval '2 hours'
        and old.status = 'accepted';
    elsif old.status = 'accepted' and new.status = 'completed' then
      if not is_tutor then
        raise exception 'only the tutor marks a session completed';
      end if;
      if old.proposed_time is not null and old.proposed_time > now() then
        raise exception 'a session cannot be completed before it starts';
      end if;
    elsif not (old.status = 'accepted' and new.status = 'requested'
               and is_student) then
      raise exception 'that booking change is not allowed';
    end if;
  end if;

  -- No double-booking: an accepted session may not overlap another
  -- accepted session for the same tutor.
  if new.status = 'accepted' and new.proposed_time is not null then
    new_end := new.proposed_time
      + make_interval(mins => new.duration_min);
    if exists (
      select 1 from public.session_requests s
       where s.tutor_id = new.tutor_id and s.id <> new.id
         and s.status = 'accepted' and s.proposed_time is not null
         and s.proposed_time < new_end
         and new.proposed_time < s.proposed_time
             + make_interval(mins => s.duration_min)) then
      raise exception 'that time overlaps another confirmed session';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_session_booking() from public;
grant execute on function private.guard_session_booking()
  to authenticated;
drop trigger if exists trg_session_booking_guard
  on public.session_requests;
create trigger trg_session_booking_guard
  before update on public.session_requests
  for each row execute function private.guard_session_booking();

-- Confirming one request declines other pending requests for an
-- overlapping time with the same tutor (the slot is taken).
create or replace function private.decline_overlapping_requests()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.status = 'accepted' and old.status <> 'accepted'
     and new.proposed_time is not null then
    update public.session_requests s
       set status = 'declined'
     where s.tutor_id = new.tutor_id and s.id <> new.id
       and s.status = 'requested' and s.proposed_time is not null
       and s.proposed_time < new.proposed_time
             + make_interval(mins => new.duration_min)
       and new.proposed_time < s.proposed_time
             + make_interval(mins => s.duration_min);
  end if;
  return new;
end;
$$;
revoke all on function private.decline_overlapping_requests() from public;
grant execute on function private.decline_overlapping_requests()
  to authenticated;
drop trigger if exists trg_session_decline_overlaps
  on public.session_requests;
create trigger trg_session_decline_overlaps
  after update of status on public.session_requests
  for each row execute function private.decline_overlapping_requests();

-- ------------------------------------------------ group tutoring
create table if not exists public.group_tutoring_sessions (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references public.profiles (id)
    on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  subject text not null check (char_length(btrim(subject)) between 1 and 120),
  topic text not null check (char_length(btrim(topic)) between 3 and 160),
  description text not null default ''
    check (char_length(description) <= 1000),
  starts_at timestamptz not null,
  duration_min int not null default 60
    check (duration_min between 15 and 240),
  capacity int not null default 6 check (capacity between 2 and 30),
  price_per_seat_cents int not null default 0
    check (price_per_seat_cents between 0 and 50000),
  location_kind text not null default 'online'
    check (location_kind in ('online', 'campus')),
  meeting_url text check (meeting_url is null
    or (char_length(meeting_url) <= 300
        and meeting_url ~ '^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}')),
  location_label text not null default ''
    check (char_length(location_label) <= 160),
  status text not null default 'published'
    check (status in ('published', 'cancelled', 'completed')),
  seats_taken int not null default 0 check (seats_taken >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (location_kind <> 'online' or meeting_url is not null
         or status <> 'published'),
  check (topic !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (description !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.group_tutoring_sessions enable row level security;
revoke all on public.group_tutoring_sessions from anon, authenticated;
grant select (id, tutor_id, display_name, subject, topic, description,
              starts_at, duration_min, capacity, price_per_seat_cents,
              location_kind, meeting_url, location_label, status,
              seats_taken, created_at)
  on public.group_tutoring_sessions to authenticated;
grant insert (tutor_id, display_name, subject, topic, description,
              starts_at, duration_min, capacity, price_per_seat_cents,
              location_kind, meeting_url, location_label)
  on public.group_tutoring_sessions to authenticated;
grant update (topic, description, starts_at, duration_min, capacity,
              price_per_seat_cents, location_kind, meeting_url,
              location_label, status, updated_at)
  on public.group_tutoring_sessions to authenticated;
grant delete on public.group_tutoring_sessions to authenticated;

-- Published sessions of adult tutors are discoverable signed-in;
-- the tutor sees their own in every state. Meeting link is in the
-- select grant so joined students can actually attend.
drop policy if exists "group_sessions: scoped read"
  on public.group_tutoring_sessions;
create policy "group_sessions: scoped read"
  on public.group_tutoring_sessions for select to authenticated
  using (tutor_id = (select auth.uid())
    or (status in ('published', 'completed') and exists (
      select 1 from private.profile_flags(tutor_id) f
       where not f.is_minor)));

drop policy if exists "group_sessions: adult tutor creates own"
  on public.group_tutoring_sessions;
create policy "group_sessions: adult tutor creates own"
  on public.group_tutoring_sessions for insert to authenticated
  with check (tutor_id = (select auth.uid())
    and status = 'published'
    and starts_at > now()
    and not private.moderation_flag(topic)
    and not private.moderation_flag(description)
    and not private.moderation_flag(location_label)
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                 where not f.is_minor));

drop policy if exists "group_sessions: tutor updates own"
  on public.group_tutoring_sessions;
create policy "group_sessions: tutor updates own"
  on public.group_tutoring_sessions for update to authenticated
  using (tutor_id = (select auth.uid()))
  with check (tutor_id = (select auth.uid()));

drop policy if exists "group_sessions: tutor deletes own"
  on public.group_tutoring_sessions;
create policy "group_sessions: tutor deletes own"
  on public.group_tutoring_sessions for delete to authenticated
  using (tutor_id = (select auth.uid()));

drop trigger if exists trg_group_sessions_touch
  on public.group_tutoring_sessions;
create trigger trg_group_sessions_touch
  before update on public.group_tutoring_sessions
  for each row execute function private.touch_updated_at();

create table if not exists public.group_tutoring_joins (
  id uuid primary key default gen_random_uuid(),
  group_session_id uuid not null
    references public.group_tutoring_sessions (id) on delete cascade,
  student_id uuid not null references public.profiles (id)
    on delete cascade,
  status text not null default 'joined'
    check (status in ('joined', 'cancelled')),
  price_cents int not null default 0 check (price_cents >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_session_id, student_id)
);
alter table public.group_tutoring_joins enable row level security;
revoke all on public.group_tutoring_joins from anon, authenticated;
grant select on public.group_tutoring_joins to authenticated;
grant insert (group_session_id, student_id, status)
  on public.group_tutoring_joins to authenticated;
grant update (status, updated_at) on public.group_tutoring_joins
  to authenticated;
grant delete on public.group_tutoring_joins to authenticated;

-- A student sees their own seats; the tutor sees their roster.
drop policy if exists "group_joins: student or tutor reads"
  on public.group_tutoring_joins;
create policy "group_joins: student or tutor reads"
  on public.group_tutoring_joins for select to authenticated
  using (student_id = (select auth.uid())
    or exists (select 1 from public.group_tutoring_sessions g
                where g.id = group_session_id
                  and g.tutor_id = (select auth.uid())));

-- Joining: guardian consent for a minor student, never your own
-- session, session published and in the future. Capacity itself is
-- the trigger below (row lock), not this policy.
drop policy if exists "group_joins: join with minors gate"
  on public.group_tutoring_joins;
create policy "group_joins: join with minors gate"
  on public.group_tutoring_joins for insert to authenticated
  with check (student_id = (select auth.uid())
    and status = 'joined'
    and exists (select 1 from private.profile_flags((select auth.uid())) s
                where (not s.is_minor or s.guardian_consent))
    and exists (select 1 from public.group_tutoring_sessions g
                where g.id = group_session_id
                  and g.status = 'published'
                  and g.starts_at > now()
                  and g.tutor_id <> (select auth.uid())));

drop policy if exists "group_joins: student cancels or rejoins"
  on public.group_tutoring_joins;
create policy "group_joins: student cancels or rejoins"
  on public.group_tutoring_joins for update to authenticated
  using (student_id = (select auth.uid()))
  with check (student_id = (select auth.uid())
    and (status = 'cancelled'
         or exists (select 1 from public.group_tutoring_sessions g
                     where g.id = group_session_id
                       and g.status = 'published'
                       and g.starts_at > now())));

drop policy if exists "group_joins: student deletes own"
  on public.group_tutoring_joins;
create policy "group_joins: student deletes own"
  on public.group_tutoring_joins for delete to authenticated
  using (student_id = (select auth.uid()));

-- Capacity as a database fact: lock the session row, count joined
-- seats, refuse beyond capacity; snapshot the seat price into the
-- ledger row; keep seats_taken exact on every change.
create or replace function private.guard_group_capacity()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  cap int;
  taken int;
  seat_price int;
begin
  if tg_op = 'INSERT' or (tg_op = 'UPDATE'
      and new.status = 'joined' and old.status <> 'joined') then
    select capacity, price_per_seat_cents into cap, seat_price
      from public.group_tutoring_sessions
     where id = new.group_session_id
     for update;
    select count(*) into taken from public.group_tutoring_joins
     where group_session_id = new.group_session_id
       and status = 'joined' and id <> new.id;
    if taken >= cap then
      raise exception 'this group session is full';
    end if;
    new.price_cents := seat_price;
  end if;
  if tg_op = 'UPDATE' then
    new.price_cents := case when new.status = 'joined'
                            then new.price_cents else old.price_cents end;
    new.group_session_id := old.group_session_id;
    new.student_id := old.student_id;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_group_capacity() from public;
grant execute on function private.guard_group_capacity() to authenticated;
drop trigger if exists trg_group_capacity on public.group_tutoring_joins;
create trigger trg_group_capacity
  before insert or update on public.group_tutoring_joins
  for each row execute function private.guard_group_capacity();

create or replace function private.sync_group_seats()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  gid uuid := coalesce(new.group_session_id, old.group_session_id);
begin
  update public.group_tutoring_sessions g
     set seats_taken = (select count(*) from public.group_tutoring_joins j
                         where j.group_session_id = gid
                           and j.status = 'joined')
   where g.id = gid;
  return coalesce(new, old);
end;
$$;
revoke all on function private.sync_group_seats() from public;
grant execute on function private.sync_group_seats() to authenticated;
drop trigger if exists trg_group_seats on public.group_tutoring_joins;
create trigger trg_group_seats
  after insert or update or delete on public.group_tutoring_joins
  for each row execute function private.sync_group_seats();

drop trigger if exists trg_group_joins_touch
  on public.group_tutoring_joins;
create trigger trg_group_joins_touch
  before update on public.group_tutoring_joins
  for each row execute function private.touch_updated_at();

-- ------------------------------------------------ tutor verification
create table if not exists public.tutor_verifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id)
    on delete cascade,
  qualification text not null
    check (char_length(btrim(qualification)) between 3 and 200),
  institution text not null
    check (char_length(btrim(institution)) between 2 and 200),
  subject_area text not null default ''
    check (char_length(subject_area) <= 120),
  document_path text check (document_path is null
    or char_length(document_path) <= 400),
  document_name text check (document_name is null
    or char_length(document_name) <= 255),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  reviewer_note text check (reviewer_note is null
    or char_length(reviewer_note) <= 500),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (document_path is null
         or document_path like profile_id::text || '/%')
);
alter table public.tutor_verifications enable row level security;
revoke all on public.tutor_verifications from anon, authenticated;
grant select on public.tutor_verifications to authenticated;
grant insert (profile_id, qualification, institution, subject_area,
              document_path, document_name)
  on public.tutor_verifications to authenticated;
grant update (qualification, institution, subject_area, document_path,
              document_name, status, reviewer_note, submitted_at,
              updated_at)
  on public.tutor_verifications to authenticated;

drop policy if exists "tutor_verifications: own or owner reads"
  on public.tutor_verifications;
create policy "tutor_verifications: own or owner reads"
  on public.tutor_verifications for select to authenticated
  using (profile_id = (select auth.uid()) or private.is_owner());

-- Minors cannot tutor, so minors cannot submit credentials either.
drop policy if exists "tutor_verifications: adult submits own"
  on public.tutor_verifications;
create policy "tutor_verifications: adult submits own"
  on public.tutor_verifications for insert to authenticated
  with check (profile_id = (select auth.uid())
    and status = 'pending'
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                 where not f.is_minor));

drop policy if exists "tutor_verifications: own resubmits, owner reviews"
  on public.tutor_verifications;
create policy "tutor_verifications: own resubmits, owner reviews"
  on public.tutor_verifications for update to authenticated
  using (profile_id = (select auth.uid()) or private.is_owner())
  with check (profile_id = (select auth.uid()) or private.is_owner());

-- Only the owner changes status; a tutor editing their submission
-- sends it back to pending. Approval flips the public badge on the
-- profile and every listing in the same transaction.
create or replace function private.guard_tutor_verification()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null and not private.is_owner() then
    if new.profile_id <> old.profile_id then
      raise exception 'verification belongs to its tutor';
    end if;
    new.status := 'pending';
    new.reviewer_note := old.reviewer_note;
    new.reviewed_at := old.reviewed_at;
    new.submitted_at := now();
  elsif new.status <> old.status then
    new.reviewed_at := now();
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.guard_tutor_verification() from public;
grant execute on function private.guard_tutor_verification()
  to authenticated;
drop trigger if exists trg_tutor_verification_guard
  on public.tutor_verifications;
create trigger trg_tutor_verification_guard
  before update on public.tutor_verifications
  for each row execute function private.guard_tutor_verification();

create or replace function private.sync_tutor_verified()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  ok boolean := coalesce(new.status, '') = 'approved';
  pid uuid := coalesce(new.profile_id, old.profile_id);
begin
  if tg_op = 'DELETE' then ok := false; end if;
  update public.profiles set tutor_verified = ok where id = pid;
  update public.tutor_listings set credential_verified = ok
   where profile_id = pid;
  return coalesce(new, old);
end;
$$;
revoke all on function private.sync_tutor_verified() from public;
grant execute on function private.sync_tutor_verified() to authenticated;
drop trigger if exists trg_tutor_verified_sync
  on public.tutor_verifications;
create trigger trg_tutor_verified_sync
  after insert or update or delete on public.tutor_verifications
  for each row execute function private.sync_tutor_verified();

-- New listings inherit the tutor's current badge state.
create or replace function private.sync_listing_credential()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  new.credential_verified := coalesce(
    (select p.tutor_verified from public.profiles p
      where p.id = new.profile_id), false);
  return new;
end;
$$;
revoke all on function private.sync_listing_credential() from public;
grant execute on function private.sync_listing_credential()
  to authenticated;
drop trigger if exists trg_listing_credential on public.tutor_listings;
create trigger trg_listing_credential
  before insert on public.tutor_listings
  for each row execute function private.sync_listing_credential();

-- Backfill badges from any pre-existing approved rows (none expected).
update public.tutor_listings l
   set credential_verified = coalesce(
     (select p.tutor_verified from public.profiles p
       where p.id = l.profile_id), false);

-- --------------------------------------- private credential bucket
insert into storage.buckets
  (id, name, public, file_size_limit, allowed_mime_types)
values
  ('tutor-credentials', 'tutor-credentials', false,
   10485760,
   array['application/pdf', 'image/png', 'image/jpeg', 'image/webp',
         'text/plain',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Owner-folder only, plus the reviewer (owner account) may read any
-- submitted document to review it. No anon policy: denied.
drop policy if exists "tutor-credentials: owner reads own folder"
  on storage.objects;
create policy "tutor-credentials: owner reads own folder"
  on storage.objects for select to authenticated
  using (bucket_id = 'tutor-credentials'
    and ((storage.foldername(name))[1] = (select auth.uid())::text
         or private.is_owner()));

drop policy if exists "tutor-credentials: owner uploads to own folder"
  on storage.objects;
create policy "tutor-credentials: owner uploads to own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'tutor-credentials'
    and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "tutor-credentials: owner updates own folder"
  on storage.objects;
create policy "tutor-credentials: owner updates own folder"
  on storage.objects for update to authenticated
  using (bucket_id = 'tutor-credentials'
    and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'tutor-credentials'
    and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "tutor-credentials: owner deletes own folder"
  on storage.objects;
create policy "tutor-credentials: owner deletes own folder"
  on storage.objects for delete to authenticated
  using (bucket_id = 'tutor-credentials'
    and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------- indexes
create index if not exists tutor_availability_tutor_idx
  on public.tutor_availability (tutor_id, weekday, start_time)
  where active;
create index if not exists tutor_exceptions_tutor_date_idx
  on public.tutor_availability_exceptions (tutor_id, exception_date);
create index if not exists tutor_packages_tutor_idx
  on public.tutor_packages (tutor_id) where active;
create index if not exists session_requests_tutor_time_idx
  on public.session_requests (tutor_id, proposed_time)
  where status in ('requested', 'accepted');
create index if not exists session_requests_student_time_idx
  on public.session_requests (student_id, proposed_time desc);
create index if not exists group_sessions_starts_idx
  on public.group_tutoring_sessions (starts_at)
  where status = 'published';
create index if not exists group_sessions_tutor_idx
  on public.group_tutoring_sessions (tutor_id, starts_at desc);
create index if not exists group_joins_student_idx
  on public.group_tutoring_joins (student_id, created_at desc);
create index if not exists group_joins_session_idx
  on public.group_tutoring_joins (group_session_id)
  where status = 'joined';
create index if not exists tutor_verifications_status_idx
  on public.tutor_verifications (status, submitted_at);

-- Upsert conflict columns must be update-granted for PostgREST
-- ON CONFLICT DO UPDATE; guard triggers pin them to the old values.
grant update (group_session_id, student_id)
  on public.group_tutoring_joins to authenticated;
grant update (profile_id) on public.tutor_verifications to authenticated;
