-- ClassCircle v1.5.0 (Dec 10, 2026): Circle AI usage counter.
--
-- The Gemini key lives only in Vercel environment variables and is
-- used by api/ai.js after Supabase JWT verification. This table is
-- the durable per-user daily cap behind that endpoint: at 100k users
-- cost control cannot depend on one serverless instance's memory.
--
-- Safety model:
--   * RLS on, default deny, no anon access.
--   * A signed-in user may read only their own usage rows.
--   * Clients cannot insert/update/delete usage directly. The only
--     write path is record_ai_usage(), which derives the user from
--     auth.uid(), hard-codes the daily limit, and allowlists modes.
--   * No prompts, responses, profile data, or student content are
--     stored here — only counts and input size for cost control.
--   * Minors use the same cap; AI chat is not stranger contact and
--     does not change guardian-consent gates anywhere else.

create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  usage_date date not null default (timezone('utc', now()))::date,
  feature text not null check (feature in (
    'advisor', 'essay_coach', 'study_coach',
    'match_explain', 'deadline_plan'
  )),
  request_count int not null default 0 check (request_count >= 0),
  input_chars bigint not null default 0 check (input_chars >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date, feature)
);

alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
grant select on public.ai_usage to authenticated;

create policy ai_usage_select_own
  on public.ai_usage
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create index ai_usage_date_idx
  on public.ai_usage (usage_date, user_id);

-- Atomically reserve one AI request for the signed-in user.
-- The limit is intentionally hard-coded here, not a parameter a
-- client can raise. An advisory transaction lock serializes the
-- check-and-increment per user/day across serverless instances.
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
  v_limit constant int := 30;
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
      'daily_limit', v_limit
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
    'daily_limit', v_limit
  );
end;
$$;

revoke all on function public.record_ai_usage(text, int)
  from public, anon;
grant execute on function public.record_ai_usage(text, int)
  to authenticated;
