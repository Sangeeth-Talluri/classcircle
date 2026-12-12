-- ClassCircle v1.31.0 (Dec 11, 2026): logged-in command center.
--
-- Owner critique: a signed-in student saw the landing feature
-- catalog again. Logged-in home is now personal only; this
-- migration backs the new pieces:
--   1. student_progression — grade/year/semester + term dates.
--      The app PROPOSES transitions (HS 9->12->freshman, college
--      semester/year rollover, graduation); the student confirms
--      or dismisses. Nothing here auto-changes a profile.
--   2. Books & materials front — material_kind/isbn/edition/
--      condition/new_price_cents/pickup_area/seller_year on
--      marketplace_listings, isbn/material_kind on wanted.
--   3. marketplace_messages — seller chat that opens only after
--      a mutual request accept, with the healthy-chat rules
--      (moderation hold, minors gate, blocks) enforced in DB.
--   4. marketplace_wanted_alerts — trigger-created in-app alerts
--      when a new listing matches an open wanted post.
--
-- Safety: RLS everywhere, no anon grant on progression/messages/
-- alerts, (select auth.uid()) initplan form, indexes with tables
-- (docs/SCALE.md). Minors still cannot sell (migration 9 gate
-- untouched); minor buyers/posters still need guardian consent.

-- ------------------------------------------------- progression
create table if not exists public.student_progression (
  profile_id uuid primary key references public.profiles (id)
    on delete cascade,
  stage text not null default 'college'
    check (stage in ('high_school', 'college', 'graduated')),
  grade_level int check (grade_level is null
    or grade_level between 9 and 12),
  college_year int check (college_year is null
    or college_year between 1 and 6),
  semester_in_year int check (semester_in_year is null
    or semester_in_year in (1, 2)),
  term_label text check (term_label is null
    or char_length(btrim(term_label)) <= 80),
  term_start date,
  term_end date,
  admitted_college text check (admitted_college is null
    or char_length(btrim(admitted_college)) between 1 and 160),
  admitted boolean not null default false,
  dismissed_proposal_key text
    check (dismissed_proposal_key is null
      or char_length(dismissed_proposal_key) <= 160),
  dismissed_at timestamptz,
  last_confirmed_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (term_start is null or term_end is null
         or term_end >= term_start),
  check (stage <> 'high_school' or grade_level is not null),
  check (stage <> 'college' or college_year is not null)
);
alter table public.student_progression enable row level security;
revoke all on public.student_progression from anon, authenticated;
grant select on public.student_progression to authenticated;
grant insert (profile_id, stage, grade_level, college_year,
              semester_in_year, term_label, term_start, term_end,
              admitted_college, admitted, dismissed_proposal_key,
              dismissed_at, last_confirmed_at)
  on public.student_progression to authenticated;
grant update (stage, grade_level, college_year, semester_in_year,
              term_label, term_start, term_end, admitted_college,
              admitted, dismissed_proposal_key, dismissed_at,
              last_confirmed_at, updated_at)
  on public.student_progression to authenticated;
grant delete on public.student_progression to authenticated;

drop policy if exists "student_progression: owner only"
  on public.student_progression;
create policy "student_progression: owner only"
  on public.student_progression for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create index if not exists student_progression_term_end_idx
  on public.student_progression (term_end)
  where stage <> 'graduated';

-- --------------------------------------- materials listing fields
alter table public.marketplace_listings
  add column if not exists material_kind text
    check (material_kind is null or material_kind in
      ('textbook','notes','lab_kit','calculator','drafting',
       'art','music','other')),
  add column if not exists isbn text
    check (isbn is null or isbn ~ '^[0-9]{9}[0-9X]$|^[0-9]{13}$'),
  add column if not exists edition text
    check (edition is null
      or char_length(btrim(edition)) between 1 and 40),
  add column if not exists condition text
    check (condition is null or condition in
      ('new','like_new','good','fair')),
  add column if not exists new_price_cents int
    check (new_price_cents is null
      or (new_price_cents >= 0 and new_price_cents <= 200000)),
  add column if not exists pickup_area text
    check (pickup_area is null
      or char_length(btrim(pickup_area)) between 1 and 80),
  add column if not exists seller_year int
    check (seller_year is null or seller_year between 1 and 6);

grant select (material_kind, isbn, edition, condition,
              new_price_cents, pickup_area, seller_year)
  on public.marketplace_listings to anon, authenticated;
grant insert (material_kind, isbn, edition, condition,
              new_price_cents, pickup_area, seller_year)
  on public.marketplace_listings to authenticated;
grant update (material_kind, isbn, edition, condition,
              new_price_cents, pickup_area, seller_year)
  on public.marketplace_listings to authenticated;

create index if not exists marketplace_listings_isbn_idx
  on public.marketplace_listings (isbn)
  where active and isbn is not null;
create index if not exists marketplace_listings_material_idx
  on public.marketplace_listings
    (material_kind, college, created_at desc)
  where active and material_kind is not null;
create index if not exists marketplace_listings_course_idx
  on public.marketplace_listings (course_code, created_at desc)
  where active and course_code is not null;

alter table public.marketplace_wanted
  add column if not exists isbn text
    check (isbn is null or isbn ~ '^[0-9]{9}[0-9X]$|^[0-9]{13}$'),
  add column if not exists material_kind text
    check (material_kind is null or material_kind in
      ('textbook','notes','lab_kit','calculator','drafting',
       'art','music','other'));

grant select (isbn, material_kind)
  on public.marketplace_wanted to anon, authenticated;
grant insert (isbn, material_kind)
  on public.marketplace_wanted to authenticated;
grant update (isbn, material_kind)
  on public.marketplace_wanted to authenticated;

create index if not exists marketplace_wanted_isbn_idx
  on public.marketplace_wanted (isbn)
  where status = 'open' and isbn is not null;
create index if not exists marketplace_wanted_course_idx
  on public.marketplace_wanted (course_code, college)
  where status = 'open' and course_code is not null;

-- ------------------------------------------------- wanted alerts
create table if not exists public.marketplace_wanted_alerts (
  id uuid primary key default gen_random_uuid(),
  wanted_id uuid not null references public.marketplace_wanted (id)
    on delete cascade,
  listing_id uuid not null
    references public.marketplace_listings (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id)
    on delete cascade,
  reason text not null check (char_length(reason) <= 160),
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (wanted_id, listing_id)
);
alter table public.marketplace_wanted_alerts
  enable row level security;
revoke all on public.marketplace_wanted_alerts
  from anon, authenticated;
grant select on public.marketplace_wanted_alerts to authenticated;
grant update (seen_at) on public.marketplace_wanted_alerts
  to authenticated;
-- No client insert: the trigger below owns alert creation.

drop policy if exists "wanted_alerts: buyer reads own"
  on public.marketplace_wanted_alerts;
create policy "wanted_alerts: buyer reads own"
  on public.marketplace_wanted_alerts for select to authenticated
  using (buyer_id = (select auth.uid()));
drop policy if exists "wanted_alerts: buyer marks seen"
  on public.marketplace_wanted_alerts;
create policy "wanted_alerts: buyer marks seen"
  on public.marketplace_wanted_alerts for update to authenticated
  using (buyer_id = (select auth.uid()))
  with check (buyer_id = (select auth.uid()));

create index if not exists wanted_alerts_buyer_idx
  on public.marketplace_wanted_alerts (buyer_id, created_at desc);

create or replace function private.alert_wanted_matches()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.is_sample or not new.active or new.seller_id is null then
    return new;
  end if;
  insert into public.marketplace_wanted_alerts
    (wanted_id, listing_id, buyer_id, reason)
  select w.id, new.id, w.buyer_id,
    case
      when w.isbn is not null and new.isbn is not null
           and w.isbn = new.isbn
        then 'Same ISBN you asked for'
      when w.course_code is not null and new.course_code is not null
           and lower(btrim(w.course_code))
               = lower(btrim(new.course_code))
        then 'Same course: ' || new.course_code
      else 'Matches your wanted post'
    end
  from public.marketplace_wanted w
  where w.status = 'open'
    and not w.is_sample
    and w.buyer_id is not null
    and w.buyer_id <> new.seller_id
    and (w.budget_cents is null
         or new.price_cents <= w.budget_cents)
    and (
      (w.isbn is not null and new.isbn is not null
       and w.isbn = new.isbn)
      or (w.course_code is not null and new.course_code is not null
          and lower(btrim(w.course_code))
              = lower(btrim(new.course_code))
          and lower(btrim(w.college)) = lower(btrim(new.college)))
      or (w.material_kind is not null
          and new.material_kind is not null
          and w.material_kind = new.material_kind
          and w.subject is not null and new.subject is not null
          and lower(btrim(w.subject)) = lower(btrim(new.subject))
          and lower(btrim(w.college)) = lower(btrim(new.college)))
    )
  on conflict (wanted_id, listing_id) do nothing;
  return new;
end;
$$;
revoke all on function private.alert_wanted_matches() from public;

drop trigger if exists trg_marketplace_wanted_alerts
  on public.marketplace_listings;
create trigger trg_marketplace_wanted_alerts
  after insert on public.marketplace_listings
  for each row execute function private.alert_wanted_matches();

-- ------------------------------------------------- seller chat
-- Opens only on an accepted/completed marketplace request between
-- exactly buyer and seller; healthy-chat rules reused: moderation
-- hold (private.moderation_flag), blocks, minors need guardian
-- consent + verified-student counterpart.
create table if not exists public.marketplace_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null
    references public.marketplace_requests (id) on delete cascade,
  sender_id uuid not null references public.profiles (id)
    on delete cascade,
  recipient_id uuid not null references public.profiles (id)
    on delete cascade,
  body text not null
    check (char_length(btrim(body)) between 1 and 1000),
  status text not null default 'visible'
    check (status in ('visible', 'held', 'hidden')),
  report_count int not null default 0 check (report_count >= 0),
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);
alter table public.marketplace_messages enable row level security;
revoke all on public.marketplace_messages from anon, authenticated;
grant select on public.marketplace_messages to authenticated;
grant insert (request_id, sender_id, recipient_id, body)
  on public.marketplace_messages to authenticated;
grant update (status) on public.marketplace_messages
  to authenticated;

create or replace function private.can_seller_chat(
  sender uuid, recipient uuid, req uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select sender <> recipient
    and exists (
      select 1 from public.marketplace_requests r
      where r.id = req
        and r.status in ('accepted', 'completed')
        and ((r.buyer_id = sender and r.seller_id = recipient)
          or (r.buyer_id = recipient and r.seller_id = sender)))
    and not private.is_blocked_pair(sender, recipient)
    and exists (
      select 1
      from private.profile_flags(sender) s
      join private.profile_flags(recipient) r on true
      where (not s.is_minor
             or (s.guardian_consent and r.verified_student))
        and (not r.is_minor
             or (r.guardian_consent and s.verified_student)))
$$;
revoke all on function private.can_seller_chat(uuid, uuid, uuid)
  from public;
grant execute on function private.can_seller_chat(uuid, uuid, uuid)
  to authenticated;

drop policy if exists "marketplace_messages: participants read"
  on public.marketplace_messages;
create policy "marketplace_messages: participants read"
  on public.marketplace_messages for select to authenticated
  using (
    (sender_id = (select auth.uid())
     and status in ('visible', 'held'))
    or (recipient_id = (select auth.uid()) and status = 'visible')
    or private.is_owner()
  );
drop policy if exists "marketplace_messages: accepted pair sends"
  on public.marketplace_messages;
create policy "marketplace_messages: accepted pair sends"
  on public.marketplace_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and private.can_seller_chat(sender_id, recipient_id, request_id)
  );
drop policy if exists "marketplace_messages: owner moderates"
  on public.marketplace_messages;
create policy "marketplace_messages: owner moderates"
  on public.marketplace_messages for update to authenticated
  using (private.is_owner()) with check (private.is_owner());

create index if not exists marketplace_messages_request_idx
  on public.marketplace_messages (request_id, created_at);
create index if not exists marketplace_messages_sender_idx
  on public.marketplace_messages (sender_id, created_at desc);
create index if not exists marketplace_messages_moderation_idx
  on public.marketplace_messages (status, created_at desc)
  where status <> 'visible';

create or replace function private.guard_marketplace_message()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if (select count(*) from public.marketplace_messages
      where sender_id = new.sender_id
        and created_at > now() - interval '1 minute') >= 10 then
    raise exception 'Slow down — take a breath between messages.';
  end if;
  new.report_count := 0;
  new.status := case when private.moderation_flag(new.body)
                     then 'held' else 'visible' end;
  return new;
end;
$$;
revoke all on function private.guard_marketplace_message()
  from public;

drop trigger if exists trg_marketplace_message_guard
  on public.marketplace_messages;
create trigger trg_marketplace_message_guard
  before insert on public.marketplace_messages
  for each row execute function private.guard_marketplace_message();

-- Backfill kind for pre-v1.31 material listings (derived, honest).
update public.marketplace_listings
set material_kind = case listing_type
  when 'used_book' then 'textbook'
  when 'notes' then 'notes'
  when 'study_guide' then 'notes'
  else 'other' end
where material_kind is null
  and listing_type in ('used_book','notes','study_guide',
                       'materials','free_giveaway');

-- Labeled SAMPLE materials so the front is legible on day one:
-- fictional seniors, is_sample, non-requestable, UI-labeled.
insert into public.marketplace_listings
  (display_name, college, course_code, subject, title, description,
   listing_type, price_cents, format, active, is_sample,
   own_work_attested, integrity_attested, material_kind, isbn,
   edition, condition, new_price_cents, pickup_area, seller_year)
select v.display_name, v.college, v.course_code, v.subject, v.title,
       v.description, v.listing_type, v.price_cents, 'on_campus',
       true, true, true, true, v.material_kind, v.isbn, v.edition,
       v.condition, v.new_price_cents, v.pickup_area, v.seller_year
from (values
  ('Jordan (sample senior)', 'Georgia State University', 'MATH 2211',
   'Mathematics',
   'Calculus textbook, 8th edition — passed down (sample)',
   'Sample listing: the exact edition MATH 2211 uses, highlighted in pencil only. Pickup at the library entrance.',
   'used_book', 3500, 'textbook', null, '8th', 'good', 12000,
   'Library entrance', 2),
  ('Priya (sample senior)', 'Georgia State University', 'CHEM 1211',
   'Chemistry',
   'General chemistry lab kit — complete (sample)',
   'Sample listing: goggles, apron and glassware kit from last year, cleaned and complete for CHEM 1211 labs.',
   'materials', 2500, 'lab_kit', null, null, 'like_new', 6500,
   'Science center lobby', 3),
  ('Marcus (sample senior)', 'Georgia State University', 'MATH 2211',
   'Mathematics',
   'Graphing calculator — exam approved (sample)',
   'Sample listing: graphing calculator in good working order, fresh batteries, approved for calculus exams.',
   'materials', 4000, 'calculator', null, null, 'good', 11000,
   'Student center', 4)
) as v(display_name, college, course_code, subject, title,
       description, listing_type, price_cents, material_kind, isbn,
       edition, condition, new_price_cents, pickup_area, seller_year)
where not exists (
  select 1 from public.marketplace_listings l
  where l.is_sample and l.title = v.title
);
