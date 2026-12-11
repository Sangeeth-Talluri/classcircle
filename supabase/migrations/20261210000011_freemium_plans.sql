-- ClassCircle v1.7.0 (Dec 10, 2026): freemium plans + signup capture.
--
-- Model (docs/PRICING.md): Free is genuinely useful and signup-gated;
-- Pro ($4.99/mo or $39/yr planned) sells depth, never safety,
-- belonging, basic access, or minors protections. Payments are NOT
-- live: no checkout exists yet, so plan changes are service-role /
-- owner actions only and the founding waitlist collects intent.
--
-- Safety model:
--   * profiles.plan / plan_expires are NOT user-writable (no column
--     grants) — same pattern as verified_student / guardian_consent.
--     Only service role (future Stripe webhook) or the owner can set
--     them. Clients can read their own plan via my_profile().
--   * pro_waitlist: insert/select own rows only; no anon access;
--     minors may join the waitlist (intent only, no sale) — Pro is
--     never sold directly to minors (guardian/school path, PRICING.md).
--   * Free application cap (5) enforced by trigger for free-plan
--     profiles; existing rows above the cap are grandfathered
--     (trigger fires on insert only).
--   * record_ai_usage cap becomes plan-aware: Free 10/day,
--     Pro/Founding 100/day, expired plan falls back to Free.
--   * Marketplace earnings ledger uses the seller's current plan fee
--     (Free 10%, Pro/Founding 5%). Ledger only — no money moves.

-- ---------------------------------------------------------- profiles: plan
alter table public.profiles
  add column if not exists plan text not null default 'free'
    check (plan in ('free', 'pro', 'founding')),
  add column if not exists plan_expires timestamptz;

-- Deliberately NO grant insert/update on plan/plan_expires to
-- authenticated: column privileges keep them service-role only.
-- Public badge: plan is safe to show on non-minor public profiles.
grant select (plan) on public.profiles to anon, authenticated;

create index if not exists profiles_plan_idx
  on public.profiles (plan) where plan <> 'free';

-- ---------------------------------------------------------- pro waitlist
create table if not exists public.pro_waitlist (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  plan_interest text not null default 'founding'
    check (plan_interest in ('founding', 'monthly', 'yearly', 'free_pro')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  unique (profile_id, plan_interest)
);

alter table public.pro_waitlist enable row level security;
revoke all on public.pro_waitlist from anon, authenticated;
grant select, insert, delete on public.pro_waitlist to authenticated;

drop policy if exists "pro_waitlist: own rows" on public.pro_waitlist;
create policy "pro_waitlist: own rows"
  on public.pro_waitlist for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create index if not exists pro_waitlist_created_idx
  on public.pro_waitlist (created_at desc);

-- ------------------------------------------- free application cap (5)
create or replace function private.enforce_application_limit()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_plan text;
  v_expires timestamptz;
  v_count int;
begin
  select plan, plan_expires into v_plan, v_expires
    from public.profiles where id = new.profile_id;
  if v_plan in ('pro', 'founding')
     and (v_expires is null or v_expires > now()) then
    return new;
  end if;
  select count(*) into v_count
    from public.applications where profile_id = new.profile_id;
  if v_count >= 5 then
    raise exception 'free_plan_application_limit'
      using errcode = 'P0001',
            hint = 'Free tracks up to 5 colleges. Pro removes the limit.';
  end if;
  return new;
end;
$$;
revoke all on function private.enforce_application_limit() from public;
grant execute on function private.enforce_application_limit() to authenticated;

drop trigger if exists trg_applications_free_limit on public.applications;
create trigger trg_applications_free_limit
  before insert on public.applications
  for each row execute function private.enforce_application_limit();

-- ------------------------------------------- AI cap by plan (10 / 100)
create or replace function public.record_ai_usage(
  p_feature text,
  p_input_chars int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_date date := (timezone('utc', now()))::date;
  v_limit int := 10;
  v_plan text := 'free';
  v_used int := 0;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  if p_feature not in (
    'advisor', 'essay_coach', 'study_coach',
    'match_explain', 'deadline_plan'
  ) then
    raise exception 'unknown AI feature' using errcode = '22023';
  end if;

  select case
           when plan in ('pro', 'founding')
            and (plan_expires is null or plan_expires > now())
           then plan else 'free' end
    into v_plan
    from public.profiles where id = v_user_id;
  v_plan := coalesce(v_plan, 'free');
  v_limit := case when v_plan = 'free' then 10 else 100 end;

  perform pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':' || v_date::text, 0)
  );

  select coalesce(sum(request_count), 0)::int
    into v_used
    from public.ai_usage
   where user_id = v_user_id
     and usage_date = v_date;

  if v_used >= v_limit then
    return jsonb_build_object(
      'allowed', false,
      'used', v_used,
      'remaining', 0,
      'daily_limit', v_limit,
      'plan', v_plan
    );
  end if;

  insert into public.ai_usage (
    user_id, usage_date, feature, request_count, input_chars, updated_at
  ) values (
    v_user_id,
    v_date,
    p_feature,
    1,
    greatest(0, least(coalesce(p_input_chars, 0), 30000)),
    now()
  )
  on conflict (user_id, usage_date, feature) do update
    set request_count = public.ai_usage.request_count + 1,
        input_chars = public.ai_usage.input_chars + excluded.input_chars,
        updated_at = now();

  return jsonb_build_object(
    'allowed', true,
    'used', v_used + 1,
    'remaining', v_limit - v_used - 1,
    'daily_limit', v_limit,
    'plan', v_plan
  );
end;
$$;

revoke all on function public.record_ai_usage(text, int)
  from public, anon;
grant execute on function public.record_ai_usage(text, int)
  to authenticated;

-- ------------------------------------------- marketplace fee by plan
create or replace function public.my_marketplace_earnings()
returns table (
  gross_cents bigint,
  platform_cents bigint,
  seller_cents bigint,
  completed_count bigint,
  pending_cents bigint,
  pending_count bigint,
  requested_count bigint
)
language sql stable security definer set search_path = public
as $$
  with me as (
    select case
             when plan in ('pro', 'founding')
              and (plan_expires is null or plan_expires > now())
             then 0.05 else 0.10 end as fee_rate
      from public.profiles where id = auth.uid()
  )
  select
    coalesce(sum(price_cents) filter (where status = 'completed'), 0),
    coalesce(sum(round(price_cents::numeric *
                       (select fee_rate from me))::bigint)
             filter (where status = 'completed'), 0),
    coalesce(sum(price_cents) filter (where status = 'completed'), 0)
      - coalesce(sum(round(price_cents::numeric *
                           (select fee_rate from me))::bigint)
                     filter (where status = 'completed'), 0),
    count(*) filter (where status = 'completed'),
    coalesce(sum(price_cents) filter (where status = 'accepted'), 0),
    count(*) filter (where status = 'accepted'),
    count(*) filter (where status = 'requested')
  from public.marketplace_requests
  where seller_id = auth.uid()
$$;
revoke all on function public.my_marketplace_earnings() from public, anon;
grant execute on function public.my_marketplace_earnings()
  to authenticated;
