-- ClassCircle v1.11.0 (Dec 10, 2026): study buddies that help students
-- grow together + healthy-by-design chat.
--
-- Owner critique: buddies' purpose was unclear, there was no way to
-- find people online, and chat (if it existed) had to be healthy only
-- — help students grow, never filthy chats. Colleges are USA-first in
-- the UI (no schema change needed: country already distinguishes the
-- 154 US colleges from the 6 international ones).
--
-- Design decisions (documented, enforced in SQL — not just UI):
--   * Chat opens ONLY after a mutual buddy accept (an accepted
--     buddy_requests row between exactly these two people). There is
--     no open stranger chat, ever.
--   * Text only. No image/file columns exist, so none can be sent.
--   * Flagged content (profanity, harassment/threats, sexual content,
--     contact details / moving off-platform) is HELD for review by a
--     trigger: the sender sees "held", the recipient never receives
--     it. The owner can release or keep it hidden from the admin
--     queue. Client-side moderation mirrors this for instant feedback.
--   * Report: the recipient can report a message; one report hides it
--     from both participants immediately (auto-hide) and queues it
--     for the owner, who can still read it.
--   * Block: either side can block; a blocked pair cannot message,
--     propose sessions, or send new buddy requests (either direction).
--   * Rate limit: max 10 messages per sender per minute (trigger).
--   * Minors: guardian consent required for the minor, and the
--     counterpart must be a verified student. Presence is never
--     exposed for minors. Existing gates are preserved, not weakened.
--   * Presence is opt-in and coarse: clients get "online / today /
--     this week" buckets from an RPC, never an exact timestamp.
--     last_active_at itself has no client select grant.
--   * Study sessions between buddies (propose topic/time, partner
--     accepts) + shared goal: growth mechanics, pair-visible only.

-- ---------------------------------------------------------- profiles
alter table public.profiles
  add column if not exists major text
    check (char_length(major) <= 80),
  add column if not exists is_online_optin boolean not null default false,
  add column if not exists last_active_at timestamptz;

-- Same-college / same-major / goals matching needs these fields
-- visible to signed-in students (buddies is behind the signup wall).
-- Minors' rows stay invisible via the existing is_minor=false policy,
-- and anon gets none of these columns.
grant select (school, major, study_style, goals)
  on public.profiles to authenticated;
grant insert (major, is_online_optin) on public.profiles to authenticated;
grant update (major, is_online_optin) on public.profiles to authenticated;
-- Deliberately NO select grant on is_online_optin / last_active_at:
-- presence is exposed only as a coarse bucket via presence_for().

-- Coarse presence buckets. Security definer so it can read
-- last_active_at without granting the column; returns nothing for
-- minors, non-opted-in profiles, or stale activity.
create or replace function public.presence_for(ids uuid[])
returns table (id uuid, presence text)
language sql stable security definer set search_path = public
as $$
  select p.id,
         case
           when p.last_active_at > now() - interval '5 minutes'
             then 'online'
           when p.last_active_at > now() - interval '24 hours'
             then 'today'
           when p.last_active_at > now() - interval '7 days'
             then 'this_week'
         end
  from public.profiles p
  where p.id = any (ids)
    and p.is_online_optin
    and not p.is_minor
    and p.last_active_at > now() - interval '7 days'
$$;
revoke all on function public.presence_for(uuid[]) from public, anon;
grant execute on function public.presence_for(uuid[]) to authenticated;

-- Heartbeat: only records activity while the student opted in.
create or replace function public.touch_presence()
returns void
language sql security definer set search_path = public
as $$
  update public.profiles
     set last_active_at = now()
   where id = auth.uid() and is_online_optin
$$;
revoke all on function public.touch_presence() from public, anon;
grant execute on function public.touch_presence() to authenticated;

-- ------------------------------------------------------------ blocks
create table if not exists public.buddy_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.buddy_blocks enable row level security;
revoke all on public.buddy_blocks from anon, authenticated;
grant select, insert, delete on public.buddy_blocks to authenticated;
drop policy if exists "buddy_blocks: own only" on public.buddy_blocks;
create policy "buddy_blocks: own only"
  on public.buddy_blocks for all to authenticated
  using (blocker_id = (select auth.uid()))
  with check (blocker_id = (select auth.uid()));

-- ------------------------------------------------- moderation helpers
-- Mirror of logic.js moderateMessage: leetspeak + repeated letters
-- are normalized, then whole-word/phrase terms are matched. Terms
-- below are written in already-normalized form (repeated letters
-- collapsed: asshole -> ashole, kill -> kil, worthless -> worthles).
create or replace function private.moderation_flag(raw text)
returns boolean
language plpgsql immutable
as $$
declare
  norm_text text;
  term text;
  terms text[] := array[
    'fuck','shit','bitch','bastard','ashole','dick','pusy','whore',
    'slut','motherfucker','bulshit','damn you',
    'kil yourself','kys','i wil kil','hurt you','beat you up',
    'you are worthles','nobody likes you','go die','hate you',
    'stupid idiot','shut up loser',
    'send nudes','send pics of yourself','sex chat','hook up',
    'hookup','are you single','you are hot','sexy','porn',
    'onlyfans','date me','be my girlfriend','be my boyfriend'
  ];
begin
  if raw is null then return false; end if;
  -- Contact details / moving off-platform.
  if raw ~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'
     or raw ~ '(\+?[0-9][[:space:]().-]?){7,}[0-9]'
     or raw ~* 'https?://'
     or raw ~* '\m(whatsapp|telegram|snapchat|instagram|signal|discord)\M'
  then
    return true;
  end if;
  norm_text := ' ' || btrim(regexp_replace(
    regexp_replace(
      translate(lower(raw), '@40135$', 'aaoies'),
      '[^a-z ]+', ' ', 'g'),
    '(.)\1+', '\1', 'g')) || ' ';
  norm_text := regexp_replace(norm_text, '\s+', ' ', 'g');
  foreach term in array terms loop
    if position(' ' || term || ' ' in norm_text) > 0
       or position(' ' || term || 's ' in norm_text) > 0 then
      return true;
    end if;
  end loop;
  return false;
end;
$$;
revoke all on function private.moderation_flag(text) from public;
grant execute on function private.moderation_flag(text)
  to anon, authenticated;

create or replace function private.is_blocked_pair(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.buddy_blocks
    where (blocker_id = a and blocked_id = b)
       or (blocker_id = b and blocked_id = a))
$$;
revoke all on function private.is_blocked_pair(uuid, uuid) from public;
grant execute on function private.is_blocked_pair(uuid, uuid)
  to anon, authenticated;

-- The one gate every buddy interaction passes: accepted request
-- between exactly this pair, no block either way, minors protected
-- (guardian consent for the minor + verified-student counterpart).
create or replace function private.can_chat_pair(
  sender uuid, recipient uuid, req uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select sender <> recipient
    and exists (
      select 1 from public.buddy_requests r
      where r.id = req and r.status = 'accepted'
        and ((r.from_profile = sender and r.to_profile = recipient)
          or (r.from_profile = recipient and r.to_profile = sender)))
    and not private.is_blocked_pair(sender, recipient)
    and exists (
      select 1
      from private.profile_flags(sender) s
      join private.profile_flags(recipient) r on true
      where (not s.is_minor or (s.guardian_consent and r.verified_student))
        and (not r.is_minor or (r.guardian_consent and s.verified_student)))
$$;
revoke all on function private.can_chat_pair(uuid, uuid, uuid) from public;
grant execute on function private.can_chat_pair(uuid, uuid, uuid)
  to anon, authenticated;

-- Buddy requests: same minors gate as before, plus blocks, plus a
-- clean-intro trigger (requests are first contact — keep them kind).
drop policy if exists "buddy_requests: send with minors gate"
  on public.buddy_requests;
create policy "buddy_requests: send with minors gate"
  on public.buddy_requests for insert to authenticated
  with check (
    from_profile = (select auth.uid())
    and not private.is_blocked_pair(from_profile, to_profile)
    and exists (select 1 from private.profile_flags((select auth.uid())) s
                where (not s.is_minor or s.guardian_consent))
    and exists (select 1 from private.profile_flags(to_profile) r
                join private.profile_flags((select auth.uid())) s on true
                where (not r.is_minor or s.verified_student))
  );

create or replace function private.guard_buddy_intro()
returns trigger
language plpgsql
as $$
begin
  if new.intro_message is not null
     and private.moderation_flag(new.intro_message) then
    raise exception 'Keep your intro study-focused and kind — no contact details.';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_buddy_intro_clean on public.buddy_requests;
create trigger trg_buddy_intro_clean
  before insert on public.buddy_requests
  for each row execute function private.guard_buddy_intro();

-- ---------------------------------------------------------- messages
create table if not exists public.buddy_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.buddy_requests (id)
    on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null default 'text' check (kind in ('text', 'starter')),
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  status text not null default 'visible'
    check (status in ('visible', 'held', 'hidden')),
  report_count int not null default 0,
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);
alter table public.buddy_messages enable row level security;
revoke all on public.buddy_messages from anon, authenticated;
grant select on public.buddy_messages to authenticated;
-- Clients cannot set status/report_count: moderation owns those.
grant insert (request_id, sender_id, recipient_id, kind, body)
  on public.buddy_messages to authenticated;
grant update (status) on public.buddy_messages to authenticated;

drop policy if exists "buddy_messages: participants read" on public.buddy_messages;
create policy "buddy_messages: participants read"
  on public.buddy_messages for select to authenticated
  using (
    (sender_id = (select auth.uid()) and status in ('visible', 'held'))
    or (recipient_id = (select auth.uid()) and status = 'visible')
    or private.is_owner()
  );
drop policy if exists "buddy_messages: accepted buddies send" on public.buddy_messages;
create policy "buddy_messages: accepted buddies send"
  on public.buddy_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and private.can_chat_pair(sender_id, recipient_id, request_id)
  );
drop policy if exists "buddy_messages: owner moderates" on public.buddy_messages;
create policy "buddy_messages: owner moderates"
  on public.buddy_messages for update to authenticated
  using (private.is_owner()) with check (private.is_owner());

create index if not exists buddy_messages_request_idx
  on public.buddy_messages (request_id, created_at);
create index if not exists buddy_messages_sender_idx
  on public.buddy_messages (sender_id, created_at desc);
create index if not exists buddy_messages_moderation_idx
  on public.buddy_messages (status, created_at desc)
  where status <> 'visible';

create or replace function private.guard_buddy_message()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  -- Rate limit: 10 messages per sender per minute, held ones count.
  if (select count(*) from public.buddy_messages
      where sender_id = new.sender_id
        and created_at > now() - interval '1 minute') >= 10 then
    raise exception 'Slow down — take a breath between messages.';
  end if;
  new.report_count := 0;
  -- Flagged content is held for review; recipient never sees it.
  new.status := case when private.moderation_flag(new.body)
                     then 'held' else 'visible' end;
  return new;
end;
$$;
drop trigger if exists trg_buddy_message_guard on public.buddy_messages;
create trigger trg_buddy_message_guard
  before insert on public.buddy_messages
  for each row execute function private.guard_buddy_message();

-- ----------------------------------------------------------- reports
create table if not exists public.message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.buddy_messages (id)
    on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null default 'other'
    check (reason in ('profanity', 'harassment', 'sexual',
                      'contact_details', 'spam', 'other')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  unique (message_id, reporter_id)
);
alter table public.message_reports enable row level security;
revoke all on public.message_reports from anon, authenticated;
grant select on public.message_reports to authenticated;
grant insert (message_id, reporter_id, reason, note)
  on public.message_reports to authenticated;
drop policy if exists "message_reports: recipient reports" on public.message_reports;
create policy "message_reports: recipient reports"
  on public.message_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and exists (select 1 from public.buddy_messages m
                where m.id = message_id
                  and m.recipient_id = (select auth.uid()))
  );
drop policy if exists "message_reports: reporter or owner reads" on public.message_reports;
create policy "message_reports: reporter or owner reads"
  on public.message_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or private.is_owner());
create index if not exists message_reports_created_idx
  on public.message_reports (created_at desc);

-- One report auto-hides the message from both participants; the
-- owner queue keeps it readable for review.
create or replace function private.sync_message_report()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.buddy_messages
     set report_count = report_count + 1, status = 'hidden'
   where id = new.message_id;
  return new;
end;
$$;
drop trigger if exists trg_message_report_sync on public.message_reports;
create trigger trg_message_report_sync
  after insert on public.message_reports
  for each row execute function private.sync_message_report();

-- ---------------------------------------------------- study sessions
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.buddy_requests (id)
    on delete cascade,
  proposer_id uuid not null references public.profiles (id) on delete cascade,
  partner_id uuid not null references public.profiles (id) on delete cascade,
  topic text not null check (char_length(btrim(topic)) between 1 and 160),
  shared_goal text check (char_length(shared_goal) <= 200),
  starts_at timestamptz not null,
  minutes int not null default 45 check (minutes between 15 and 240),
  status text not null default 'proposed'
    check (status in ('proposed', 'accepted', 'declined',
                      'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (proposer_id <> partner_id)
);
alter table public.study_sessions enable row level security;
revoke all on public.study_sessions from anon, authenticated;
grant select on public.study_sessions to authenticated;
grant insert (request_id, proposer_id, partner_id, topic, shared_goal,
              starts_at, minutes)
  on public.study_sessions to authenticated;
grant update (status, updated_at) on public.study_sessions to authenticated;
drop policy if exists "study_sessions: pair reads" on public.study_sessions;
create policy "study_sessions: pair reads"
  on public.study_sessions for select to authenticated
  using (proposer_id = (select auth.uid())
         or partner_id = (select auth.uid())
         or private.is_owner());
drop policy if exists "study_sessions: accepted buddies propose" on public.study_sessions;
create policy "study_sessions: accepted buddies propose"
  on public.study_sessions for insert to authenticated
  with check (
    proposer_id = (select auth.uid())
    and private.can_chat_pair(proposer_id, partner_id, request_id)
  );
drop policy if exists "study_sessions: pair updates" on public.study_sessions;
create policy "study_sessions: pair updates"
  on public.study_sessions for update to authenticated
  using (proposer_id = (select auth.uid())
         or partner_id = (select auth.uid()))
  with check (proposer_id = (select auth.uid())
              or partner_id = (select auth.uid()));
create index if not exists study_sessions_pair_idx
  on public.study_sessions (request_id, starts_at);

create or replace function private.guard_study_session()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    if private.moderation_flag(new.topic)
       or private.moderation_flag(coalesce(new.shared_goal, '')) then
      raise exception 'Keep the topic and goal study-focused and kind.';
    end if;
    if new.starts_at < now() - interval '1 minute' then
      raise exception 'Pick a time in the future.';
    end if;
    new.status := 'proposed';
    return new;
  end if;
  -- Transitions: partner accepts/declines a proposal; either side
  -- completes an accepted session or cancels an open one. The
  -- proposer cannot accept their own proposal.
  if new.status = old.status then return new; end if;
  if old.status = 'proposed' and new.status in ('accepted', 'declined')
     and auth.uid() = old.partner_id then
    return new;
  end if;
  if old.status = 'accepted' and new.status = 'completed'
     and auth.uid() in (old.proposer_id, old.partner_id) then
    return new;
  end if;
  if old.status in ('proposed', 'accepted') and new.status = 'cancelled'
     and auth.uid() in (old.proposer_id, old.partner_id) then
    return new;
  end if;
  raise exception 'That session change is not allowed.';
end;
$$;
drop trigger if exists trg_study_session_guard on public.study_sessions;
create trigger trg_study_session_guard
  before insert or update on public.study_sessions
  for each row execute function private.guard_study_session();

-- Realtime, scoped by the same RLS policies (participants only).
do $$
begin
  alter publication supabase_realtime add table public.buddy_messages;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.study_sessions;
exception when duplicate_object then null;
end $$;
