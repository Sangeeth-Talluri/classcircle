-- ClassCircle v1.17.0 (Dec 11, 2026): growth engine slice.
-- Owner strategy: a business, not just an app — acquisition,
-- engagement, retention, monetization, network effect. This
-- migration adds the honest plumbing: Invite Your Class links,
-- referral attribution with activation, a non-cash points ledger,
-- campus ambassadors (owner-approved, free founding Pro), and
-- founder metrics (owner-only). docs/STRATEGY.md is the policy:
-- contextual ads only, later; minors never behaviorally profiled;
-- no pay-to-rank; renunciations unchanged.
--
-- Safety model:
--   * profiles.is_ambassador is NOT user-writable (no column grant);
--     only the owner approval RPC / service role can set it, same
--     pattern as plan / verified_student / is_demo.
--   * referrals: an invitee can only attribute themselves, once,
--     never to themselves. Points are awarded by RPC from real
--     activation (profile + first action), idempotently — clients
--     cannot mint points or fake activation.
--   * founder_metrics is owner-only (private.is_owner) and returns
--     aggregates only, never per-student rows.
--   * Circle invite codes resolve to public circle facts only
--     (name, kind, college, topic, member count) — no member list,
--     no contact details, ever.

-- ------------------------------------------------- ambassador flag
alter table public.profiles
  add column if not exists is_ambassador boolean not null default false,
  add column if not exists ambassador_since timestamptz;

-- Public badge is safe to show; deliberately NO insert/update grant.
grant select (is_ambassador) on public.profiles to anon, authenticated;

create index if not exists profiles_ambassador_idx
  on public.profiles (is_ambassador) where is_ambassador;

-- ------------------------------------------------- circle invite codes
alter table public.circles
  add column if not exists invite_code text unique;

create or replace function private.generate_circle_invite_code()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  candidate text;
begin
  if new.invite_code is null then
    loop
      candidate := 'c' || substr(md5(random()::text || clock_timestamp()::text), 1, 9);
      exit when not exists (
        select 1 from public.circles c where c.invite_code = candidate
      );
    end loop;
    new.invite_code := candidate;
  end if;
  return new;
end;
$$;
revoke all on function private.generate_circle_invite_code() from public;
grant execute on function private.generate_circle_invite_code() to authenticated;

drop trigger if exists trg_circles_invite_code on public.circles;
create trigger trg_circles_invite_code
  before insert on public.circles
  for each row execute function private.generate_circle_invite_code();

-- Backfill existing circles.
do $$
declare
  r record;
  candidate text;
begin
  for r in select id from public.circles where invite_code is null loop
    loop
      candidate := 'c' || substr(md5(random()::text || clock_timestamp()::text || r.id::text), 1, 9);
      exit when not exists (
        select 1 from public.circles c where c.invite_code = candidate
      );
    end loop;
    update public.circles set invite_code = candidate where id = r.id;
  end loop;
end;
$$;

-- Deliberately NO select grant on circles.invite_code: codes are
-- handed out by circle_invite_code() to members/creator/owner only,
-- so listCircles can never leak every community's join link.
create or replace function public.circle_invite_code(circle_id uuid)
returns text
language plpgsql stable security definer set search_path = public
as $$
declare
  code text;
begin
  select c.invite_code into code
  from public.circles c
  where c.id = circle_id
    and (c.created_by = (select auth.uid())
         or exists (select 1 from public.circle_members m
                    where m.circle_id = c.id
                      and m.profile_id = (select auth.uid()))
         or private.is_owner());
  return code;
end;
$$;
revoke all on function public.circle_invite_code(uuid) from public, anon;
grant execute on function public.circle_invite_code(uuid) to authenticated;

-- Public resolve for an Invite Your Class link: the community that
-- is waiting (facts only) plus who invited you, if a personal
-- invite code rides along. Minors' names are never exposed: an
-- inviter who is a minor resolves to no name.
create or replace function public.resolve_circle_invite(
  circle_code text, inviter_code text default null)
returns table (
  circle_id uuid, circle_name text, kind text, college text,
  topic text, description text, member_count int, is_sample boolean,
  inviter_id uuid, inviter_name text, inviter_school text
)
language sql stable security definer set search_path = public
as $$
  select c.id, c.name, c.kind, c.college, c.topic, c.description,
         c.member_count, c.is_sample,
         p.id,
         case when p.is_minor then null else p.display_name end,
         case when p.is_minor then null else p.school end
  from public.circles c
  left join public.profiles p
    on inviter_code is not null
   and p.invite_code = lower(btrim(inviter_code))
  where c.invite_code = lower(btrim(circle_code))
  limit 1;
$$;
revoke all on function public.resolve_circle_invite(text, text) from public;
grant execute on function public.resolve_circle_invite(text, text)
  to anon, authenticated;

-- ------------------------------------------------- referrals
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  invitee_id uuid not null unique references public.profiles (id) on delete cascade,
  circle_id uuid references public.circles (id) on delete set null,
  source text not null default 'invite_link'
    check (source in ('invite_link', 'invite_your_class', 'ambassador')),
  created_at timestamptz not null default now(),
  check (inviter_id <> invitee_id)
);
alter table public.referrals enable row level security;
revoke all on public.referrals from anon, authenticated;
grant select on public.referrals to authenticated;

drop policy if exists "referrals: own rows or owner" on public.referrals;
create policy "referrals: own rows or owner"
  on public.referrals for select to authenticated
  using (inviter_id = (select auth.uid())
         or invitee_id = (select auth.uid())
         or private.is_owner());
-- No client insert/update/delete: record_referral() is the only door.

create index if not exists referrals_inviter_idx
  on public.referrals (inviter_id, created_at desc);
create index if not exists referrals_circle_idx
  on public.referrals (circle_id) where circle_id is not null;

-- Backfill attribution that already exists on profiles.invited_by.
insert into public.referrals (inviter_id, invitee_id, source, created_at)
select invited_by, id, 'invite_link', created_at
from public.profiles
where invited_by is not null and invited_by <> id
on conflict (invitee_id) do nothing;

create or replace function public.record_referral(
  inviter uuid, circle uuid default null, src text default 'invite_link')
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null or inviter is null or inviter = me then
    return false;
  end if;
  if not exists (select 1 from public.profiles where id = inviter) then
    return false;
  end if;
  insert into public.referrals (inviter_id, invitee_id, circle_id, source)
  values (inviter, me, circle,
          case when src in ('invite_link', 'invite_your_class', 'ambassador')
               then src else 'invite_link' end)
  on conflict (invitee_id) do nothing;
  update public.profiles set invited_by = inviter
  where id = me and invited_by is null;
  return true;
end;
$$;
revoke all on function public.record_referral(uuid, uuid, text) from public, anon;
grant execute on function public.record_referral(uuid, uuid, text) to authenticated;

-- ------------------------------------------------- activity + activation
-- One honest definition of "did something": a first real action in
-- any core surface. Used for referral activation and founder
-- retention/WAU/MAU proxies. Aggregates only leave the database.
create or replace function private.user_activity()
returns table (profile_id uuid, at timestamptz)
language sql stable security definer set search_path = public
as $$
  select from_profile, created_at from public.buddy_requests
  union all select student_id, created_at from public.session_requests
  union all select buyer_id, created_at from public.marketplace_requests
  union all select seller_id, created_at from public.marketplace_listings
    where seller_id is not null
  union all select profile_id, created_at from public.tutor_listings
    where profile_id is not null
  union all select profile_id, joined_at from public.circle_members
  union all select author_id, created_at from public.circle_posts
    where author_id is not null
  union all select profile_id, created_at from public.help_requests
    where profile_id is not null
  union all select profile_id, created_at from public.applications
  union all select profile_id, day::timestamptz from public.study_checkins
  union all select to_id, created_at from public.kudos;
$$;
revoke all on function private.user_activity() from public, anon, authenticated;

create or replace function private.is_activated(uid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from private.user_activity() a where a.profile_id = uid
  );
$$;
revoke all on function private.is_activated(uuid) from public, anon, authenticated;

-- ------------------------------------------------- points ledger (non-cash)
-- Circle points: badges and, when payments launch, Pro trial days.
-- Never cash, never purchasable, never for spam: only activated
-- referrals and approved ambassadorship earn points.
create table if not exists public.points_ledger (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null
    check (kind in ('referral_activated', 'ambassador_approved')),
  points int not null check (points > 0 and points <= 100),
  ref_id uuid,
  created_at timestamptz not null default now(),
  unique (profile_id, kind, ref_id)
);
alter table public.points_ledger enable row level security;
revoke all on public.points_ledger from anon, authenticated;
grant select on public.points_ledger to authenticated;

drop policy if exists "points_ledger: own rows or owner" on public.points_ledger;
create policy "points_ledger: own rows or owner"
  on public.points_ledger for select to authenticated
  using (profile_id = (select auth.uid()) or private.is_owner());
-- No client insert: awarding happens inside RPCs below.

create index if not exists points_ledger_profile_idx
  on public.points_ledger (profile_id, created_at desc);

-- My invite dashboard numbers + idempotent point awarding for
-- referrals that have since activated. Safe to call on every load.
create or replace function public.my_referral_stats()
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := (select auth.uid());
  invited int;
  activated int;
begin
  if me is null then
    return null;
  end if;
  insert into public.points_ledger (profile_id, kind, points, ref_id)
  select me, 'referral_activated', 10, r.id
  from public.referrals r
  where r.inviter_id = me and private.is_activated(r.invitee_id)
  on conflict (profile_id, kind, ref_id) do nothing;

  select count(*) into invited
  from public.referrals where inviter_id = me;
  select count(*) into activated
  from public.referrals r
  where r.inviter_id = me and private.is_activated(r.invitee_id);

  return jsonb_build_object(
    'invited', invited,
    'activated', activated,
    'points', coalesce((select sum(points) from public.points_ledger
                         where profile_id = me), 0),
    'is_ambassador', coalesce((select is_ambassador from public.profiles
                                where id = me), false)
  );
end;
$$;
revoke all on function public.my_referral_stats() from public, anon;
grant execute on function public.my_referral_stats() to authenticated;

-- ------------------------------------------------- ambassadors
create table if not exists public.ambassador_applications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  campus text not null check (char_length(btrim(campus)) between 2 and 160),
  pitch text not null check (char_length(btrim(pitch)) between 20 and 1000),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  check (pitch !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.ambassador_applications enable row level security;
revoke all on public.ambassador_applications from anon, authenticated;
grant select, insert on public.ambassador_applications to authenticated;
-- Status is never client-writable: no update grant at all. A fresh
-- application after rejection goes through reapply_ambassador().

drop policy if exists "ambassador_applications: own or owner read"
  on public.ambassador_applications;
create policy "ambassador_applications: own or owner read"
  on public.ambassador_applications for select to authenticated
  using (profile_id = (select auth.uid()) or private.is_owner());

drop policy if exists "ambassador_applications: apply as self"
  on public.ambassador_applications;
create policy "ambassador_applications: apply as self"
  on public.ambassador_applications for insert to authenticated
  with check (profile_id = (select auth.uid()) and status = 'pending'
    and exists (select 1 from private.profile_flags((select auth.uid())) f
                where not f.is_minor));

create index if not exists ambassador_applications_status_idx
  on public.ambassador_applications (status, created_at desc);

-- Re-apply after a rejection (or update a pending pitch). Adults
-- only: ambassadors represent the platform on campus.
create or replace function public.reapply_ambassador(
  campus_name text, pitch_text text)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then return false; end if;
  if exists (select 1 from private.profile_flags(me) f where f.is_minor) then
    return false;
  end if;
  insert into public.ambassador_applications (profile_id, campus, pitch)
  values (me, btrim(campus_name), btrim(pitch_text))
  on conflict (profile_id) do update
    set campus = excluded.campus, pitch = excluded.pitch,
        status = 'pending', reviewed_at = null, created_at = now()
    where public.ambassador_applications.status <> 'approved';
  return true;
end;
$$;
revoke all on function public.reapply_ambassador(text, text) from public, anon;
grant execute on function public.reapply_ambassador(text, text) to authenticated;

-- Owner approval: badge + free founding Pro + points. The only
-- client-reachable path that can set is_ambassador or plan.
create or replace function public.review_ambassador(
  application_id uuid, approve boolean)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  applicant uuid;
begin
  if not private.is_owner() then
    return false;
  end if;
  update public.ambassador_applications
  set status = case when approve then 'approved' else 'rejected' end,
      reviewed_at = now()
  where id = application_id
  returning profile_id into applicant;
  if applicant is null then
    return false;
  end if;
  if approve then
    update public.profiles
    set is_ambassador = true, ambassador_since = now(),
        plan = 'founding', plan_expires = null
    where id = applicant;
    insert into public.points_ledger (profile_id, kind, points, ref_id)
    values (applicant, 'ambassador_approved', 50, application_id)
    on conflict (profile_id, kind, ref_id) do nothing;
  else
    update public.profiles
    set is_ambassador = false, ambassador_since = null
    where id = applicant;
  end if;
  return true;
end;
$$;
revoke all on function public.review_ambassador(uuid, boolean) from public, anon;
grant execute on function public.review_ambassador(uuid, boolean) to authenticated;

-- Owner queue: applications with applicant facts (no emails).
create or replace function public.ambassador_queue()
returns table (
  id uuid, profile_id uuid, display_name text, campus text,
  pitch text, status text, created_at timestamptz, is_demo boolean
)
language sql stable security definer set search_path = public
as $$
  select a.id, a.profile_id, p.display_name, a.campus, a.pitch,
         a.status, a.created_at, p.is_demo
  from public.ambassador_applications a
  join public.profiles p on p.id = a.profile_id
  where private.is_owner()
  order by (a.status = 'pending') desc, a.created_at desc
  limit 100;
$$;
revoke all on function public.ambassador_queue() from public, anon;
grant execute on function public.ambassador_queue() to authenticated;

-- ------------------------------------------------- founder metrics
-- Owner-only aggregates. Honest labels: WAU/MAU are activity
-- proxies (distinct students with a core action in 7/30 days),
-- retention cohorts count students old enough for the window who
-- were active on/after that day. Demo members excluded unless
-- include_demo is true.
create or replace function public.founder_metrics(include_demo boolean default false)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  result jsonb;
begin
  if not private.is_owner() then
    return null;
  end if;
  with cohort as (
    select p.id, p.created_at, p.is_demo
    from public.profiles p
    where include_demo or not p.is_demo
  ),
  activity as (
    select a.profile_id, a.at
    from private.user_activity() a
    join cohort c on c.id = a.profile_id
  ),
  retention as (
    select
      count(*) filter (where created_at <= now() - interval '1 day') as d1_eligible,
      count(*) filter (where created_at <= now() - interval '1 day'
        and exists (select 1 from activity a where a.profile_id = cohort.id
                    and a.at >= cohort.created_at + interval '1 day')) as d1_retained,
      count(*) filter (where created_at <= now() - interval '7 days') as d7_eligible,
      count(*) filter (where created_at <= now() - interval '7 days'
        and exists (select 1 from activity a where a.profile_id = cohort.id
                    and a.at >= cohort.created_at + interval '7 days')) as d7_retained,
      count(*) filter (where created_at <= now() - interval '30 days') as d30_eligible,
      count(*) filter (where created_at <= now() - interval '30 days'
        and exists (select 1 from activity a where a.profile_id = cohort.id
                    and a.at >= cohort.created_at + interval '30 days')) as d30_retained
    from cohort
  )
  select jsonb_build_object(
    'include_demo', include_demo,
    'signups_total', (select count(*) from cohort),
    'signups_7d', (select count(*) from cohort
                   where created_at >= now() - interval '7 days'),
    'signups_30d', (select count(*) from cohort
                    where created_at >= now() - interval '30 days'),
    'wau_proxy', (select count(distinct profile_id) from activity
                  where at >= now() - interval '7 days'),
    'mau_proxy', (select count(distinct profile_id) from activity
                  where at >= now() - interval '30 days'),
    'activated_total', (select count(*) from cohort c
                        where exists (select 1 from activity a
                                      where a.profile_id = c.id)),
    'community_join_pct', (
      select case when count(*) = 0 then 0
             else round(100.0 * count(*) filter (
               where exists (select 1 from public.circle_members m
                             where m.profile_id = cohort.id))
               / count(*), 1) end
      from cohort),
    'referrals_total', (select count(*) from public.referrals r
                        join cohort c on c.id = r.invitee_id),
    'referrals_activated', (select count(*) from public.referrals r
                            join cohort c on c.id = r.invitee_id
                            where private.is_activated(r.invitee_id)),
    'invites_per_active', (
      select case when mau = 0 then 0
             else round(invites::numeric / mau, 2) end
      from (select (select count(distinct profile_id) from activity
                    where at >= now() - interval '30 days') as mau,
                   (select count(*) from public.referrals r
                    join cohort c on c.id = r.inviter_id
                    where r.created_at >= now() - interval '30 days')
                     as invites) x),
    'pro_waitlist', (select count(distinct w.profile_id)
                     from public.pro_waitlist w
                     join cohort c on c.id = w.profile_id),
    'free_to_pro_waitlist_pct', (
      select case when count(*) = 0 then 0
             else round(100.0 * (select count(distinct w.profile_id)
                                 from public.pro_waitlist w
                                 join cohort c2 on c2.id = w.profile_id)
                        / count(*), 1) end
      from cohort),
    'ambassadors', (select count(*) from public.profiles p
                    join cohort c on c.id = p.id where p.is_ambassador),
    'ambassador_pending', (select count(*)
                           from public.ambassador_applications
                           where status = 'pending'),
    'd1_eligible', (select d1_eligible from retention),
    'd1_retained', (select d1_retained from retention),
    'd7_eligible', (select d7_eligible from retention),
    'd7_retained', (select d7_retained from retention),
    'd30_eligible', (select d30_eligible from retention),
    'd30_retained', (select d30_retained from retention)
  ) into result;
  return result;
end;
$$;
revoke all on function public.founder_metrics(boolean) from public, anon;
grant execute on function public.founder_metrics(boolean) to authenticated;
