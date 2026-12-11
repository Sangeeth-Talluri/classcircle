-- ClassCircle v1.21.0 (Dec 11, 2026): People & Community extras.
-- Pillar 4 (docs/VISION.md): class activity feed (read model over
-- circle posts / help / listings / events / Q&A — no new feed
-- table, RLS of each source decides), campus events board with
-- RSVP + capacity, peer mentorship matching (senior -> junior,
-- goals + check-ins), find-someone-studying-now (opt-in coarse
-- presence by subject), subject Q&A with accepted answers and
-- helpful votes.
--
-- Safety model (nowhere weakened):
--   * No anon access to any new table. Authenticated only, RLS on,
--     column grants (moderation counters / safety flags are never
--     client-writable), (select auth.uid()) initplan policies.
--   * Minors: creating/RSVPing to events, requesting mentorship,
--     sharing studying-now presence, proposing a session and
--     posting Q&A all need guardian consent on record for a minor.
--     Mentors must be verified, non-minor students. A minor's
--     studying-now presence is visible only to verified students
--     (and only with guardian consent) — never publicly. Event
--     locations are public-place labels or an https online link
--     only; there is no private/home location kind, and a
--     minor-created event may carry only a coarse public label
--     (no room numbers / exact addresses — trigger-enforced).
--   * Blocks are respected in the database for mentorship
--     requests, study proposals and Q&A answers, and in the feed
--     read model (blocked authors are filtered out).
--   * Moderation: healthy-chat moderation_flag on shared text,
--     no contact details, report + auto-hide at 3 distinct
--     reports (events, Q&A questions and answers).
--   * Helpful votes rate an ANSWER, never a person; there is no
--     anonymous person-rating surface. One vote per student per
--     answer, never on your own answer.
--   * Presence is coarse and time-boxed: subject/course + mode +
--     an expiry the student picks (max 4 hours). No location, no
--     exact start time is exposed; default is off (no row / opt_in
--     false) and turning it off hides the row immediately.
--
-- Scale note (docs/SCALE.md): events ~1-20/student/term, RSVPs
-- bounded by capacity (<=500), mentorship offers 1/student,
-- presence 1 row/student, Q&A bounded lists (<=100/page client
-- side). Indexes cover college/circle/subject + time orderings;
-- no realtime.

-- ------------------------------------------------- community_events
create table if not exists public.community_events (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid references public.profiles (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  title text not null
    check (char_length(btrim(title)) between 3 and 160),
  description text not null default ''
    check (char_length(description) <= 2000),
  event_type text not null default 'study_session'
    check (event_type in ('study_session', 'workshop', 'club',
                          'career', 'social')),
  visibility text not null default 'college'
    check (visibility in ('college', 'circle', 'community')),
  college text check (char_length(college) <= 160),
  circle_id uuid references public.circles (id) on delete cascade,
  subject text not null default '' check (char_length(subject) <= 80),
  starts_at timestamptz not null,
  ends_at timestamptz,
  location_kind text not null default 'campus_public'
    check (location_kind in ('campus_public', 'online')),
  -- Public-place label only ("Library, main floor"). There is
  -- deliberately no private/home location kind.
  location_label text not null default ''
    check (char_length(location_label) <= 160),
  online_url text check (online_url is null
    or (char_length(online_url) <= 300
        and online_url ~ '^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}')),
  capacity int not null default 30 check (capacity between 2 and 500),
  status text not null default 'published'
    check (status in ('published', 'cancelled')),
  is_sample boolean not null default false,
  -- Trigger-maintained safety flags, never client-writable.
  creator_minor boolean not null default false,
  report_count int not null default 0 check (report_count >= 0),
  rsvp_count int not null default 0 check (rsvp_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_sample and creator_id is null)
         or (not is_sample and creator_id is not null)),
  check (ends_at is null or ends_at > starts_at),
  check (visibility <> 'circle' or circle_id is not null),
  check (visibility <> 'college' or college is not null),
  check (location_kind <> 'online' or online_url is not null),
  check (title !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (description !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (location_label !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);

alter table public.community_events enable row level security;
revoke all on public.community_events from anon, authenticated;
grant select (id, creator_id, display_name, title, description,
              event_type, visibility, college, circle_id, subject,
              starts_at, ends_at, location_kind, location_label,
              online_url, capacity, status, is_sample, rsvp_count,
              created_at)
  on public.community_events to authenticated;
grant insert (creator_id, display_name, title, description,
              event_type, visibility, college, circle_id, subject,
              starts_at, ends_at, location_kind, location_label,
              online_url, capacity)
  on public.community_events to authenticated;
grant update (title, description, event_type, starts_at, ends_at,
              location_kind, location_label, online_url, capacity,
              status, updated_at)
  on public.community_events to authenticated;
grant delete on public.community_events to authenticated;

-- Visible to: sample readers, the creator, the owner, everyone
-- (community), same-college students (college), circle members
-- (circle). Auto-hidden at 3 reports; cancelled only for creator.
drop policy if exists "community_events: scoped read"
  on public.community_events;
create policy "community_events: scoped read"
  on public.community_events for select to authenticated
  using (creator_id = (select auth.uid()) or private.is_owner()
    or (status = 'published' and report_count < 3 and (
      is_sample or visibility = 'community'
      or (visibility = 'college' and exists (
            select 1 from public.profiles me
             where me.id = (select auth.uid())
               and lower(coalesce(me.school, '')) = lower(college)))
      or (visibility = 'circle' and exists (
            select 1 from public.circle_members m
             where m.circle_id = community_events.circle_id
               and m.profile_id = (select auth.uid()))))));

-- Creating needs guardian consent for a minor; a circle event
-- needs membership of that circle; text must pass moderation.
drop policy if exists "community_events: create own with minors gate"
  on public.community_events;
create policy "community_events: create own with minors gate"
  on public.community_events for insert to authenticated
  with check (creator_id = (select auth.uid())
    and not is_sample and status = 'published'
    and starts_at > now() - interval '1 hour'
    and not private.moderation_flag(title)
    and not private.moderation_flag(description)
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                 where (not f.is_minor or f.guardian_consent))
    and (visibility <> 'circle' or exists (
           select 1 from public.circle_members m
            where m.circle_id = community_events.circle_id
              and m.profile_id = (select auth.uid()))));

drop policy if exists "community_events: creator edits"
  on public.community_events;
create policy "community_events: creator edits"
  on public.community_events for update to authenticated
  using (creator_id = (select auth.uid()) and not is_sample)
  with check (creator_id = (select auth.uid())
    and not private.moderation_flag(title)
    and not private.moderation_flag(description));

drop policy if exists "community_events: creator deletes"
  on public.community_events;
create policy "community_events: creator deletes"
  on public.community_events for delete to authenticated
  using (creator_id = (select auth.uid()) and not is_sample);

drop trigger if exists trg_community_events_touch
  on public.community_events;
create trigger trg_community_events_touch
  before update on public.community_events
  for each row execute function private.touch_updated_at();

-- Stamp creator_minor from the profile and keep a minor-created
-- event's location coarse: public label only, no room numbers or
-- street-address shapes (private location sharing for minors is
-- impossible by construction).
create or replace function private.guard_community_event()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' and new.creator_id is not null then
    select p.is_minor into new.creator_minor
      from public.profiles p where p.id = new.creator_id;
  end if;
  if new.creator_minor then
    if new.location_label ~* '(room|rm\.?|apt|suite|ste\.?)\s*[0-9]'
       or new.location_label ~ '[0-9]{2,}\s+[A-Za-z]+\s+(st|street|ave|avenue|rd|road|blvd|dr|drive)\M'
    then
      raise exception 'minor-created events carry a coarse public location only';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.guard_community_event() from public;
drop trigger if exists trg_community_event_guard
  on public.community_events;
create trigger trg_community_event_guard
  before insert or update on public.community_events
  for each row execute function private.guard_community_event();

create index if not exists community_events_college_idx
  on public.community_events (lower(college), starts_at)
  where status = 'published';
create index if not exists community_events_circle_idx
  on public.community_events (circle_id, starts_at)
  where circle_id is not null;
create index if not exists community_events_starts_idx
  on public.community_events (starts_at)
  where status = 'published';
create index if not exists community_events_creator_idx
  on public.community_events (creator_id, starts_at desc);

-- -------------------------------------------- community_event_rsvps
create table if not exists public.community_event_rsvps (
  event_id uuid not null
    references public.community_events (id) on delete cascade,
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  status text not null default 'going'
    check (status in ('going', 'interested', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (event_id, profile_id)
);

alter table public.community_event_rsvps enable row level security;
revoke all on public.community_event_rsvps from anon, authenticated;
grant select, insert, delete on public.community_event_rsvps
  to authenticated;
grant update (status, updated_at) on public.community_event_rsvps
  to authenticated;

-- Attendee lists are not public: you see your own RSVPs, and the
-- creator sees RSVPs to their event. Everyone else sees the
-- rsvp_count aggregate on the event row.
drop policy if exists "community_event_rsvps: own or creator reads"
  on public.community_event_rsvps;
create policy "community_event_rsvps: own or creator reads"
  on public.community_event_rsvps for select to authenticated
  using (profile_id = (select auth.uid())
    or exists (select 1 from public.community_events e
                where e.id = event_id
                  and e.creator_id = (select auth.uid())));

drop policy if exists "community_event_rsvps: rsvp with minors gate"
  on public.community_event_rsvps;
create policy "community_event_rsvps: rsvp with minors gate"
  on public.community_event_rsvps for insert to authenticated
  with check (profile_id = (select auth.uid())
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                 where (not f.is_minor or f.guardian_consent))
    and exists (select 1 from public.community_events e
                 where e.id = event_id
                   and e.status = 'published' and e.report_count < 3
                   and (e.creator_id is null
                        or not private.is_blocked_pair(
                             (select auth.uid()), e.creator_id))));

drop policy if exists "community_event_rsvps: own updates"
  on public.community_event_rsvps;
create policy "community_event_rsvps: own updates"
  on public.community_event_rsvps for update to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

drop policy if exists "community_event_rsvps: own deletes"
  on public.community_event_rsvps;
create policy "community_event_rsvps: own deletes"
  on public.community_event_rsvps for delete to authenticated
  using (profile_id = (select auth.uid()));

drop trigger if exists trg_community_event_rsvps_touch
  on public.community_event_rsvps;
create trigger trg_community_event_rsvps_touch
  before update on public.community_event_rsvps
  for each row execute function private.touch_updated_at();

-- Capacity is a database fact: lock the event row, count 'going',
-- refuse beyond capacity. Keeps rsvp_count in sync.
create or replace function private.guard_event_rsvp()
returns trigger language plpgsql security definer
set search_path = public
as $$
declare
  cap int;
  going int;
begin
  if new.status = 'going'
     and (tg_op = 'INSERT' or old.status <> 'going') then
    select capacity into cap from public.community_events
     where id = new.event_id for update;
    select count(*) into going from public.community_event_rsvps
     where event_id = new.event_id and status = 'going'
       and profile_id <> new.profile_id;
    if going >= cap then
      raise exception 'event is full';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.guard_event_rsvp() from public;
drop trigger if exists trg_event_rsvp_guard
  on public.community_event_rsvps;
create trigger trg_event_rsvp_guard
  before insert or update on public.community_event_rsvps
  for each row execute function private.guard_event_rsvp();

create or replace function private.sync_event_rsvp_count()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  update public.community_events e
     set rsvp_count = (select count(*)
                         from public.community_event_rsvps r
                        where r.event_id = coalesce(new.event_id,
                                                    old.event_id)
                          and r.status = 'going')
   where e.id = coalesce(new.event_id, old.event_id);
  return coalesce(new, old);
end $$;
revoke all on function private.sync_event_rsvp_count() from public;
drop trigger if exists trg_event_rsvp_count
  on public.community_event_rsvps;
create trigger trg_event_rsvp_count
  after insert or update or delete on public.community_event_rsvps
  for each row execute function private.sync_event_rsvp_count();

create index if not exists community_event_rsvps_profile_idx
  on public.community_event_rsvps (profile_id, created_at desc);

-- ------------------------------------------ community_event_reports
create table if not exists public.community_event_reports (
  event_id uuid not null
    references public.community_events (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id)
    on delete cascade,
  reason text not null default 'other' check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (event_id, reporter_id)
);

alter table public.community_event_reports enable row level security;
revoke all on public.community_event_reports from anon, authenticated;
grant insert on public.community_event_reports to authenticated;

drop policy if exists "community_event_reports: report others"
  on public.community_event_reports;
create policy "community_event_reports: report others"
  on public.community_event_reports for insert to authenticated
  with check (reporter_id = (select auth.uid())
    and not exists (select 1 from public.community_events e
                     where e.id = event_id
                       and e.creator_id = (select auth.uid())));

create or replace function private.sync_event_report_count()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  update public.community_events e
     set report_count = (select count(*)
                           from public.community_event_reports r
                          where r.event_id = new.event_id)
   where e.id = new.event_id;
  return new;
end $$;
revoke all on function private.sync_event_report_count() from public;
drop trigger if exists trg_event_report_count
  on public.community_event_reports;
create trigger trg_event_report_count
  after insert on public.community_event_reports
  for each row execute function private.sync_event_report_count();

-- ------------------------------------------------ mentorship_offers
-- A senior offers to mentor juniors at the same college/major.
-- Mentors must be verified, non-minor students — enforced here,
-- not promised in the UI.
create table if not exists public.mentorship_offers (
  profile_id uuid primary key references public.profiles (id)
    on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  college text not null
    check (char_length(btrim(college)) between 1 and 160),
  major text not null default '' check (char_length(major) <= 80),
  subjects text[] not null default '{}'
    check (array_length(subjects, 1) is null
           or array_length(subjects, 1) <= 8),
  topics text[] not null default '{}'
    check (array_length(topics, 1) is null
           or array_length(topics, 1) <= 8),
  headline text not null default '' check (char_length(headline) <= 160),
  capacity int not null default 3 check (capacity between 1 and 10),
  active boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (headline !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);

alter table public.mentorship_offers enable row level security;
revoke all on public.mentorship_offers from anon, authenticated;
grant select (profile_id, display_name, college, major, subjects,
              topics, headline, capacity, active, is_sample,
              created_at)
  on public.mentorship_offers to authenticated;
grant insert (profile_id, display_name, college, major, subjects,
              topics, headline, capacity, active)
  on public.mentorship_offers to authenticated;
grant update (display_name, college, major, subjects, topics,
              headline, capacity, active, updated_at)
  on public.mentorship_offers to authenticated;
grant delete on public.mentorship_offers to authenticated;

drop policy if exists "mentorship_offers: read active or own"
  on public.mentorship_offers;
create policy "mentorship_offers: read active or own"
  on public.mentorship_offers for select to authenticated
  using (active or profile_id = (select auth.uid())
         or private.is_owner());

drop policy if exists "mentorship_offers: verified adult offers"
  on public.mentorship_offers;
create policy "mentorship_offers: verified adult offers"
  on public.mentorship_offers for insert to authenticated
  with check (profile_id = (select auth.uid()) and not is_sample
    and not private.moderation_flag(headline)
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                 where not f.is_minor and f.verified_student));

drop policy if exists "mentorship_offers: own updates"
  on public.mentorship_offers;
create policy "mentorship_offers: own updates"
  on public.mentorship_offers for update to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid())
    and not private.moderation_flag(headline));

drop policy if exists "mentorship_offers: own deletes"
  on public.mentorship_offers;
create policy "mentorship_offers: own deletes"
  on public.mentorship_offers for delete to authenticated
  using (profile_id = (select auth.uid()));

drop trigger if exists trg_mentorship_offers_touch
  on public.mentorship_offers;
create trigger trg_mentorship_offers_touch
  before update on public.mentorship_offers
  for each row execute function private.touch_updated_at();

create index if not exists mentorship_offers_college_idx
  on public.mentorship_offers (lower(college), lower(major))
  where active;

-- ---------------------------------------------- mentorship_requests
create table if not exists public.mentorship_requests (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.profiles (id)
    on delete cascade,
  mentee_id uuid not null references public.profiles (id)
    on delete cascade,
  goal text not null check (char_length(btrim(goal)) between 3 and 500),
  focus_area text not null default ''
    check (char_length(focus_area) <= 80),
  status text not null default 'requested'
    check (status in ('requested', 'accepted', 'declined', 'ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (mentor_id <> mentee_id),
  check (goal !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
-- One live request per pair.
create unique index if not exists mentorship_requests_live_pair_idx
  on public.mentorship_requests (mentor_id, mentee_id)
  where status in ('requested', 'accepted');

alter table public.mentorship_requests enable row level security;
revoke all on public.mentorship_requests from anon, authenticated;
grant select on public.mentorship_requests to authenticated;
grant insert (mentor_id, mentee_id, goal, focus_area)
  on public.mentorship_requests to authenticated;
grant update (status, updated_at) on public.mentorship_requests
  to authenticated;
grant delete on public.mentorship_requests to authenticated;

drop policy if exists "mentorship_requests: pair reads"
  on public.mentorship_requests;
create policy "mentorship_requests: pair reads"
  on public.mentorship_requests for select to authenticated
  using (mentor_id = (select auth.uid())
         or mentee_id = (select auth.uid())
         or private.is_owner());

-- Request flow reuses the contact rules: an active offer must
-- exist, no block either way, a minor mentee needs guardian
-- consent, and the mentor is verified (offer gate) — so no
-- unsolicited adult-to-minor contact can start here.
drop policy if exists "mentorship_requests: mentee requests with gates"
  on public.mentorship_requests;
create policy "mentorship_requests: mentee requests with gates"
  on public.mentorship_requests for insert to authenticated
  with check (mentee_id = (select auth.uid())
    and status = 'requested'
    and not private.moderation_flag(goal)
    and not private.is_blocked_pair(mentor_id, mentee_id)
    and exists (select 1 from public.mentorship_offers o
                 where o.profile_id = mentor_id and o.active)
    and exists (select 1 from private.profile_flags(mentee_id) f
                 where (not f.is_minor or f.guardian_consent)));

drop policy if exists "mentorship_requests: pair updates status"
  on public.mentorship_requests;
create policy "mentorship_requests: pair updates status"
  on public.mentorship_requests for update to authenticated
  using (mentor_id = (select auth.uid())
         or mentee_id = (select auth.uid()))
  with check (mentor_id = (select auth.uid())
              or mentee_id = (select auth.uid()));

drop policy if exists "mentorship_requests: mentee withdraws"
  on public.mentorship_requests;
create policy "mentorship_requests: mentee withdraws"
  on public.mentorship_requests for delete to authenticated
  using (mentee_id = (select auth.uid()) and status = 'requested');

drop trigger if exists trg_mentorship_requests_touch
  on public.mentorship_requests;
create trigger trg_mentorship_requests_touch
  before update on public.mentorship_requests
  for each row execute function private.touch_updated_at();

-- Transition guard: only the mentor accepts/declines a request;
-- either side may end an accepted mentorship; pair and goal are
-- immutable; mentor capacity counts accepted mentees.
create or replace function private.guard_mentorship_request()
returns trigger language plpgsql security definer
set search_path = public
as $$
declare
  cap int;
  accepted int;
begin
  if new.mentor_id <> old.mentor_id
     or new.mentee_id <> old.mentee_id
     or new.goal <> old.goal then
    raise exception 'mentorship pair and goal are immutable';
  end if;
  if new.status <> old.status then
    if old.status = 'requested'
       and new.status in ('accepted', 'declined') then
      if (select auth.uid()) <> old.mentor_id then
        raise exception 'only the mentor can accept or decline';
      end if;
    elsif old.status = 'accepted' and new.status = 'ended' then
      null; -- either side may end it
    else
      raise exception 'invalid mentorship transition';
    end if;
  end if;
  if new.status = 'accepted' and old.status <> 'accepted' then
    select capacity into cap from public.mentorship_offers
     where profile_id = new.mentor_id;
    select count(*) into accepted from public.mentorship_requests
     where mentor_id = new.mentor_id and status = 'accepted'
       and id <> new.id;
    if cap is not null and accepted >= cap then
      raise exception 'mentor is at capacity';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.guard_mentorship_request() from public;
drop trigger if exists trg_mentorship_request_guard
  on public.mentorship_requests;
create trigger trg_mentorship_request_guard
  before update on public.mentorship_requests
  for each row execute function private.guard_mentorship_request();

create index if not exists mentorship_requests_mentor_idx
  on public.mentorship_requests (mentor_id, status, created_at desc);
create index if not exists mentorship_requests_mentee_idx
  on public.mentorship_requests (mentee_id, status, created_at desc);

-- ------------------------------------------------- mentorship_goals
create table if not exists public.mentorship_goals (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null
    references public.mentorship_requests (id) on delete cascade,
  author_id uuid not null references public.profiles (id)
    on delete cascade,
  title text not null
    check (char_length(btrim(title)) between 3 and 200),
  status text not null default 'active'
    check (status in ('active', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (title !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);

alter table public.mentorship_goals enable row level security;
revoke all on public.mentorship_goals from anon, authenticated;
grant select on public.mentorship_goals to authenticated;
grant insert (request_id, author_id, title)
  on public.mentorship_goals to authenticated;
grant update (title, status, updated_at) on public.mentorship_goals
  to authenticated;
grant delete on public.mentorship_goals to authenticated;

-- Goals and check-ins exist only inside an accepted mentorship
-- and are visible only to that pair.
drop policy if exists "mentorship_goals: accepted pair reads"
  on public.mentorship_goals;
create policy "mentorship_goals: accepted pair reads"
  on public.mentorship_goals for select to authenticated
  using (exists (select 1 from public.mentorship_requests r
                  where r.id = request_id and r.status = 'accepted'
                    and ((select auth.uid()) in (r.mentor_id,
                                                 r.mentee_id))));

drop policy if exists "mentorship_goals: accepted pair writes"
  on public.mentorship_goals;
create policy "mentorship_goals: accepted pair writes"
  on public.mentorship_goals for insert to authenticated
  with check (author_id = (select auth.uid())
    and not private.moderation_flag(title)
    and exists (select 1 from public.mentorship_requests r
                 where r.id = request_id and r.status = 'accepted'
                   and author_id in (r.mentor_id, r.mentee_id)));

drop policy if exists "mentorship_goals: author updates"
  on public.mentorship_goals;
create policy "mentorship_goals: author updates"
  on public.mentorship_goals for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid())
    and not private.moderation_flag(title));

drop policy if exists "mentorship_goals: author deletes"
  on public.mentorship_goals;
create policy "mentorship_goals: author deletes"
  on public.mentorship_goals for delete to authenticated
  using (author_id = (select auth.uid()));

drop trigger if exists trg_mentorship_goals_touch
  on public.mentorship_goals;
create trigger trg_mentorship_goals_touch
  before update on public.mentorship_goals
  for each row execute function private.touch_updated_at();

create index if not exists mentorship_goals_request_idx
  on public.mentorship_goals (request_id, created_at);

-- ---------------------------------------------- mentorship_checkins
create table if not exists public.mentorship_checkins (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null
    references public.mentorship_requests (id) on delete cascade,
  author_id uuid not null references public.profiles (id)
    on delete cascade,
  note text not null check (char_length(btrim(note)) between 1 and 1000),
  created_at timestamptz not null default now(),
  check (note !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);

alter table public.mentorship_checkins enable row level security;
revoke all on public.mentorship_checkins from anon, authenticated;
grant select on public.mentorship_checkins to authenticated;
grant insert (request_id, author_id, note)
  on public.mentorship_checkins to authenticated;
grant delete on public.mentorship_checkins to authenticated;

drop policy if exists "mentorship_checkins: accepted pair reads"
  on public.mentorship_checkins;
create policy "mentorship_checkins: accepted pair reads"
  on public.mentorship_checkins for select to authenticated
  using (exists (select 1 from public.mentorship_requests r
                  where r.id = request_id and r.status = 'accepted'
                    and ((select auth.uid()) in (r.mentor_id,
                                                 r.mentee_id))));

drop policy if exists "mentorship_checkins: accepted pair writes"
  on public.mentorship_checkins;
create policy "mentorship_checkins: accepted pair writes"
  on public.mentorship_checkins for insert to authenticated
  with check (author_id = (select auth.uid())
    and not private.moderation_flag(note)
    and exists (select 1 from public.mentorship_requests r
                 where r.id = request_id and r.status = 'accepted'
                   and author_id in (r.mentor_id, r.mentee_id)));

drop policy if exists "mentorship_checkins: author deletes"
  on public.mentorship_checkins;
create policy "mentorship_checkins: author deletes"
  on public.mentorship_checkins for delete to authenticated
  using (author_id = (select auth.uid()));

create index if not exists mentorship_checkins_request_idx
  on public.mentorship_checkins (request_id, created_at desc);

-- --------------------------------------------------- study_presence
-- "Studying calculus now": opt-in, coarse, time-boxed. Default
-- off — no row means invisible; opt_in false hides immediately.
-- No location column exists, so none can leak.
create table if not exists public.study_presence (
  profile_id uuid primary key references public.profiles (id)
    on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  subject text not null
    check (char_length(btrim(subject)) between 1 and 80),
  course_code text not null default ''
    check (char_length(course_code) <= 40),
  mode text not null default 'quiet_then_discuss'
    check (mode in ('quiet_focus', 'quiet_then_discuss',
                    'problem_solving', 'teach_back')),
  circle_id uuid references public.circles (id) on delete set null,
  opt_in boolean not null default false,
  visible_until timestamptz not null default now(),
  -- Trigger-maintained safety flags, never client-writable.
  owner_minor boolean not null default false,
  owner_consent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.study_presence enable row level security;
revoke all on public.study_presence from anon, authenticated;
grant select (profile_id, display_name, subject, course_code, mode,
              circle_id, opt_in, visible_until, updated_at)
  on public.study_presence to authenticated;
grant insert (profile_id, display_name, subject, course_code, mode,
              circle_id, opt_in, visible_until)
  on public.study_presence to authenticated;
grant update (display_name, subject, course_code, mode, circle_id,
              opt_in, visible_until, updated_at)
  on public.study_presence to authenticated;
grant delete on public.study_presence to authenticated;

-- A minor's presence is never public: visible only to verified
-- students, and only when guardian consent is on record. Adults
-- are visible to signed-in students while opted in and unexpired.
-- Blocked pairs never see each other; a circle-scoped presence is
-- visible only to that circle's members.
drop policy if exists "study_presence: opt-in coarse read"
  on public.study_presence;
create policy "study_presence: opt-in coarse read"
  on public.study_presence for select to authenticated
  using (profile_id = (select auth.uid())
    or (opt_in and visible_until > now()
        and not private.is_blocked_pair((select auth.uid()),
                                        profile_id)
        and (not owner_minor
             or (owner_consent and exists (
                   select 1
                     from private.profile_flags((select auth.uid())) f
                    where f.verified_student)))
        and (circle_id is null or exists (
               select 1 from public.circle_members m
                where m.circle_id = study_presence.circle_id
                  and m.profile_id = (select auth.uid())))));

drop policy if exists "study_presence: own writes with minors gate"
  on public.study_presence;
create policy "study_presence: own writes with minors gate"
  on public.study_presence for insert to authenticated
  with check (profile_id = (select auth.uid())
    and visible_until <= now() + interval '4 hours'
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                 where (not f.is_minor or f.guardian_consent)));

drop policy if exists "study_presence: own updates"
  on public.study_presence;
create policy "study_presence: own updates"
  on public.study_presence for update to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid())
    and visible_until <= now() + interval '4 hours'
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                 where (not f.is_minor or f.guardian_consent)));

drop policy if exists "study_presence: own deletes"
  on public.study_presence;
create policy "study_presence: own deletes"
  on public.study_presence for delete to authenticated
  using (profile_id = (select auth.uid()));

drop trigger if exists trg_study_presence_touch
  on public.study_presence;
create trigger trg_study_presence_touch
  before update on public.study_presence
  for each row execute function private.touch_updated_at();

create or replace function private.guard_study_presence()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  select p.is_minor, p.guardian_consent
    into new.owner_minor, new.owner_consent
    from public.profiles p where p.id = new.profile_id;
  return new;
end $$;
revoke all on function private.guard_study_presence() from public;
drop trigger if exists trg_study_presence_guard
  on public.study_presence;
create trigger trg_study_presence_guard
  before insert or update on public.study_presence
  for each row execute function private.guard_study_presence();

create index if not exists study_presence_subject_idx
  on public.study_presence (lower(subject), visible_until)
  where opt_in;

-- -------------------------------------------------- study_proposals
create table if not exists public.study_proposals (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles (id)
    on delete cascade,
  to_id uuid not null references public.profiles (id)
    on delete cascade,
  subject text not null
    check (char_length(btrim(subject)) between 1 and 80),
  message text not null default '' check (char_length(message) <= 500),
  proposed_at timestamptz,
  circle_id uuid references public.circles (id) on delete set null,
  status text not null default 'requested'
    check (status in ('requested', 'accepted', 'declined',
                      'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_id <> to_id),
  check (message !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);

alter table public.study_proposals enable row level security;
revoke all on public.study_proposals from anon, authenticated;
grant select on public.study_proposals to authenticated;
grant insert (from_id, to_id, subject, message, proposed_at,
              circle_id)
  on public.study_proposals to authenticated;
grant update (status, updated_at) on public.study_proposals
  to authenticated;
grant delete on public.study_proposals to authenticated;

drop policy if exists "study_proposals: pair reads"
  on public.study_proposals;
create policy "study_proposals: pair reads"
  on public.study_proposals for select to authenticated
  using (from_id = (select auth.uid())
         or to_id = (select auth.uid())
         or private.is_owner());

-- Proposing reuses the contact rules: the recipient must be
-- studying now (opted in, unexpired), no block either way, and
-- the minors gate in both directions (a minor needs guardian
-- consent and a verified counterpart).
drop policy if exists "study_proposals: propose with contact gates"
  on public.study_proposals;
create policy "study_proposals: propose with contact gates"
  on public.study_proposals for insert to authenticated
  with check (from_id = (select auth.uid())
    and status = 'requested'
    and not private.moderation_flag(message)
    and not private.is_blocked_pair(from_id, to_id)
    and exists (select 1 from public.study_presence sp
                 where sp.profile_id = to_id and sp.opt_in
                   and sp.visible_until > now())
    and exists (select 1 from private.profile_flags(from_id) s
                 join private.profile_flags(to_id) r on true
                 where (not s.is_minor
                        or (s.guardian_consent and r.verified_student))
                   and (not r.is_minor
                        or (r.guardian_consent and s.verified_student))));

drop policy if exists "study_proposals: pair updates status"
  on public.study_proposals;
create policy "study_proposals: pair updates status"
  on public.study_proposals for update to authenticated
  using (from_id = (select auth.uid())
         or to_id = (select auth.uid()))
  with check (from_id = (select auth.uid())
              or to_id = (select auth.uid()));

drop policy if exists "study_proposals: sender withdraws"
  on public.study_proposals;
create policy "study_proposals: sender withdraws"
  on public.study_proposals for delete to authenticated
  using (from_id = (select auth.uid()) and status = 'requested');

drop trigger if exists trg_study_proposals_touch
  on public.study_proposals;
create trigger trg_study_proposals_touch
  before update on public.study_proposals
  for each row execute function private.touch_updated_at();

create or replace function private.guard_study_proposal()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if new.from_id <> old.from_id or new.to_id <> old.to_id
     or new.subject <> old.subject then
    raise exception 'study proposal pair and subject are immutable';
  end if;
  if new.status <> old.status then
    if old.status = 'requested'
       and new.status in ('accepted', 'declined') then
      if (select auth.uid()) <> old.to_id then
        raise exception 'only the recipient can accept or decline';
      end if;
    elsif old.status in ('requested', 'accepted')
       and new.status = 'cancelled' then
      null; -- either side may cancel
    else
      raise exception 'invalid study proposal transition';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.guard_study_proposal() from public;
drop trigger if exists trg_study_proposal_guard
  on public.study_proposals;
create trigger trg_study_proposal_guard
  before update on public.study_proposals
  for each row execute function private.guard_study_proposal();

create index if not exists study_proposals_to_idx
  on public.study_proposals (to_id, status, created_at desc);
create index if not exists study_proposals_from_idx
  on public.study_proposals (from_id, status, created_at desc);

-- ------------------------------------------------------ qa_questions
create table if not exists public.qa_questions (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  subject text not null
    check (char_length(btrim(subject)) between 1 and 80),
  course_code text not null default ''
    check (char_length(course_code) <= 40),
  college text check (char_length(college) <= 160),
  title text not null
    check (char_length(btrim(title)) between 5 and 200),
  body text not null default '' check (char_length(body) <= 3000),
  status text not null default 'open'
    check (status in ('open', 'answered', 'solved', 'closed')),
  accepted_answer_id uuid,
  is_sample boolean not null default false,
  report_count int not null default 0 check (report_count >= 0),
  answer_count int not null default 0 check (answer_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_sample and author_id is null)
         or (not is_sample and author_id is not null)),
  check (title !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (body !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);

alter table public.qa_questions enable row level security;
revoke all on public.qa_questions from anon, authenticated;
grant select (id, author_id, display_name, subject, course_code,
              college, title, body, status, accepted_answer_id,
              is_sample, answer_count, created_at)
  on public.qa_questions to authenticated;
grant insert (author_id, display_name, subject, course_code,
              college, title, body)
  on public.qa_questions to authenticated;
grant update (subject, course_code, title, body, status,
              accepted_answer_id, updated_at)
  on public.qa_questions to authenticated;
grant delete on public.qa_questions to authenticated;

drop policy if exists "qa_questions: read unless auto-hidden"
  on public.qa_questions;
create policy "qa_questions: read unless auto-hidden"
  on public.qa_questions for select to authenticated
  using (report_count < 3 or author_id = (select auth.uid())
         or private.is_owner());

drop policy if exists "qa_questions: ask with minors gate"
  on public.qa_questions;
create policy "qa_questions: ask with minors gate"
  on public.qa_questions for insert to authenticated
  with check (author_id = (select auth.uid()) and not is_sample
    and status = 'open' and accepted_answer_id is null
    and not private.moderation_flag(title)
    and not private.moderation_flag(body)
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                 where (not f.is_minor or f.guardian_consent)));

drop policy if exists "qa_questions: author edits and accepts"
  on public.qa_questions;
create policy "qa_questions: author edits and accepts"
  on public.qa_questions for update to authenticated
  using (author_id = (select auth.uid()) and not is_sample)
  with check (author_id = (select auth.uid())
    and not private.moderation_flag(title)
    and not private.moderation_flag(body));

drop policy if exists "qa_questions: author deletes"
  on public.qa_questions;
create policy "qa_questions: author deletes"
  on public.qa_questions for delete to authenticated
  using (author_id = (select auth.uid()) and not is_sample);

drop trigger if exists trg_qa_questions_touch
  on public.qa_questions;
create trigger trg_qa_questions_touch
  before update on public.qa_questions
  for each row execute function private.touch_updated_at();

create index if not exists qa_questions_subject_idx
  on public.qa_questions (lower(subject), status, created_at desc);
create index if not exists qa_questions_author_idx
  on public.qa_questions (author_id, created_at desc);
create index if not exists qa_questions_recent_idx
  on public.qa_questions (created_at desc);

-- -------------------------------------------------------- qa_answers
create table if not exists public.qa_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.qa_questions (id)
    on delete cascade,
  author_id uuid references public.profiles (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  is_sample boolean not null default false,
  helpful_count int not null default 0 check (helpful_count >= 0),
  report_count int not null default 0 check (report_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_sample and author_id is null)
         or (not is_sample and author_id is not null)),
  check (body !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);

alter table public.qa_answers enable row level security;
revoke all on public.qa_answers from anon, authenticated;
grant select (id, question_id, author_id, display_name, body,
              is_sample, helpful_count, created_at)
  on public.qa_answers to authenticated;
grant insert (question_id, author_id, display_name, body)
  on public.qa_answers to authenticated;
grant update (body, updated_at) on public.qa_answers
  to authenticated;
grant delete on public.qa_answers to authenticated;

drop policy if exists "qa_answers: read unless auto-hidden"
  on public.qa_answers;
create policy "qa_answers: read unless auto-hidden"
  on public.qa_answers for select to authenticated
  using ((report_count < 3 and exists (
            select 1 from public.qa_questions q
             where q.id = question_id and q.report_count < 3))
         or author_id = (select auth.uid())
         or private.is_owner());

-- Answering needs the minors gate, an open question, and no
-- block between asker and answerer.
drop policy if exists "qa_answers: answer with minors gate"
  on public.qa_answers;
create policy "qa_answers: answer with minors gate"
  on public.qa_answers for insert to authenticated
  with check (author_id = (select auth.uid()) and not is_sample
    and not private.moderation_flag(body)
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                 where (not f.is_minor or f.guardian_consent))
    and exists (select 1 from public.qa_questions q
                 where q.id = question_id
                   and q.status in ('open', 'answered')
                   and q.report_count < 3
                   and (q.author_id is null
                        or not private.is_blocked_pair(
                             (select auth.uid()), q.author_id))));

drop policy if exists "qa_answers: author edits"
  on public.qa_answers;
create policy "qa_answers: author edits"
  on public.qa_answers for update to authenticated
  using (author_id = (select auth.uid()) and not is_sample)
  with check (author_id = (select auth.uid())
    and not private.moderation_flag(body));

drop policy if exists "qa_answers: author deletes"
  on public.qa_answers;
create policy "qa_answers: author deletes"
  on public.qa_answers for delete to authenticated
  using (author_id = (select auth.uid()) and not is_sample);

drop trigger if exists trg_qa_answers_touch
  on public.qa_answers;
create trigger trg_qa_answers_touch
  before update on public.qa_answers
  for each row execute function private.touch_updated_at();

-- Accepted answer must belong to the question; marking one solves
-- the question, clearing it reopens (unless closed).
create or replace function private.guard_qa_question()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if new.accepted_answer_id is not null then
    if not exists (select 1 from public.qa_answers a
                    where a.id = new.accepted_answer_id
                      and a.question_id = new.id) then
      raise exception 'accepted answer must belong to the question';
    end if;
    new.status := 'solved';
  elsif old.accepted_answer_id is not null
        and new.status = 'solved' then
    new.status := 'answered';
  end if;
  return new;
end $$;
revoke all on function private.guard_qa_question() from public;
drop trigger if exists trg_qa_question_guard on public.qa_questions;
create trigger trg_qa_question_guard
  before update on public.qa_questions
  for each row execute function private.guard_qa_question();

create or replace function private.sync_qa_answer_count()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  update public.qa_questions q
     set answer_count = (select count(*) from public.qa_answers a
                          where a.question_id =
                                coalesce(new.question_id,
                                         old.question_id)),
         status = case
           when q.status = 'open'
                and exists (select 1 from public.qa_answers a
                             where a.question_id = q.id)
             then 'answered'
           else q.status end
   where q.id = coalesce(new.question_id, old.question_id);
  return coalesce(new, old);
end $$;
revoke all on function private.sync_qa_answer_count() from public;
drop trigger if exists trg_qa_answer_count on public.qa_answers;
create trigger trg_qa_answer_count
  after insert or delete on public.qa_answers
  for each row execute function private.sync_qa_answer_count();

create index if not exists qa_answers_question_idx
  on public.qa_answers (question_id, helpful_count desc,
                         created_at);
create index if not exists qa_answers_author_idx
  on public.qa_answers (author_id, created_at desc);

-- ---------------------------------------------------------- qa_votes
-- Helpful votes rate an answer, never a person.
create table if not exists public.qa_votes (
  answer_id uuid not null references public.qa_answers (id)
    on delete cascade,
  voter_id uuid not null references public.profiles (id)
    on delete cascade,
  created_at timestamptz not null default now(),
  primary key (answer_id, voter_id)
);

alter table public.qa_votes enable row level security;
revoke all on public.qa_votes from anon, authenticated;
grant select, insert, delete on public.qa_votes to authenticated;

drop policy if exists "qa_votes: read own votes"
  on public.qa_votes;
create policy "qa_votes: read own votes"
  on public.qa_votes for select to authenticated
  using (voter_id = (select auth.uid()));

drop policy if exists "qa_votes: vote helpful, never own answer"
  on public.qa_votes;
create policy "qa_votes: vote helpful, never own answer"
  on public.qa_votes for insert to authenticated
  with check (voter_id = (select auth.uid())
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                 where (not f.is_minor or f.guardian_consent))
    and not exists (select 1 from public.qa_answers a
                     where a.id = answer_id
                       and a.author_id = (select auth.uid())));

drop policy if exists "qa_votes: remove own vote"
  on public.qa_votes;
create policy "qa_votes: remove own vote"
  on public.qa_votes for delete to authenticated
  using (voter_id = (select auth.uid()));

create or replace function private.sync_qa_helpful_count()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  update public.qa_answers a
     set helpful_count = (select count(*) from public.qa_votes v
                           where v.answer_id =
                                 coalesce(new.answer_id,
                                          old.answer_id))
   where a.id = coalesce(new.answer_id, old.answer_id);
  return coalesce(new, old);
end $$;
revoke all on function private.sync_qa_helpful_count() from public;
drop trigger if exists trg_qa_helpful_count on public.qa_votes;
create trigger trg_qa_helpful_count
  after insert or delete on public.qa_votes
  for each row execute function private.sync_qa_helpful_count();

-- -------------------------------------------------------- qa_reports
create table if not exists public.qa_reports (
  target_type text not null check (target_type in ('question',
                                                   'answer')),
  target_id uuid not null,
  reporter_id uuid not null references public.profiles (id)
    on delete cascade,
  reason text not null default 'other' check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (target_type, target_id, reporter_id)
);

alter table public.qa_reports enable row level security;
revoke all on public.qa_reports from anon, authenticated;
grant insert on public.qa_reports to authenticated;

drop policy if exists "qa_reports: report others"
  on public.qa_reports;
create policy "qa_reports: report others"
  on public.qa_reports for insert to authenticated
  with check (reporter_id = (select auth.uid())
    and ((target_type = 'question' and not exists (
            select 1 from public.qa_questions q
             where q.id = target_id
               and q.author_id = (select auth.uid())))
         or (target_type = 'answer' and not exists (
            select 1 from public.qa_answers a
             where a.id = target_id
               and a.author_id = (select auth.uid())))));

create or replace function private.sync_qa_report_count()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if new.target_type = 'question' then
    update public.qa_questions q
       set report_count = (select count(*) from public.qa_reports r
                            where r.target_type = 'question'
                              and r.target_id = new.target_id)
     where q.id = new.target_id;
  else
    update public.qa_answers a
       set report_count = (select count(*) from public.qa_reports r
                            where r.target_type = 'answer'
                              and r.target_id = new.target_id)
     where a.id = new.target_id;
  end if;
  return new;
end $$;
revoke all on function private.sync_qa_report_count() from public;
drop trigger if exists trg_qa_report_count on public.qa_reports;
create trigger trg_qa_report_count
  after insert on public.qa_reports
  for each row execute function private.sync_qa_report_count();

create index if not exists qa_reports_target_idx
  on public.qa_reports (target_type, target_id);

alter table public.qa_questions
  drop constraint if exists qa_questions_accepted_answer_fk;
alter table public.qa_questions
  add constraint qa_questions_accepted_answer_fk
  foreign key (accepted_answer_id) references public.qa_answers (id)
  on delete set null;

-- Help board reports (feed moderation completeness): one report
-- per student per request, auto-hide at 3 via the existing
-- report_count policy on help_requests.
create table if not exists public.help_reports (
  help_id uuid not null references public.help_requests (id)
    on delete cascade,
  reporter_id uuid not null references public.profiles (id)
    on delete cascade,
  reason text not null default 'other' check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (help_id, reporter_id)
);

alter table public.help_reports enable row level security;
revoke all on public.help_reports from anon, authenticated;
grant insert on public.help_reports to authenticated;

drop policy if exists "help_reports: report others"
  on public.help_reports;
create policy "help_reports: report others"
  on public.help_reports for insert to authenticated
  with check (reporter_id = (select auth.uid())
    and not exists (select 1 from public.help_requests h
                     where h.id = help_id
                       and h.profile_id = (select auth.uid())));

create or replace function private.sync_help_report_count()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  update public.help_requests h
     set report_count = (select count(*) from public.help_reports r
                          where r.help_id = new.help_id)
   where h.id = new.help_id;
  return new;
end $$;
revoke all on function private.sync_help_report_count() from public;
drop trigger if exists trg_help_report_count on public.help_reports;
create trigger trg_help_report_count
  after insert on public.help_reports
  for each row execute function private.sync_help_report_count();
