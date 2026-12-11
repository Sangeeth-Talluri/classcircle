-- ClassCircle v1.27.0 (Dec 11, 2026): Marketplace extras
-- (pillar 11 complete). Rentals, adults-only roommate discovery,
-- curated student deals (static data/deals.json + saved_deals),
-- adults-only accommodation listings, Pro seller analytics from
-- real view/request events, points-based featured listings.
--
-- Safety model (structural, not a UI promise):
--   * Roommate + accommodation: ADULTS ONLY on both sides.
--     Create and read policies require a non-minor profile
--     (private.profile_flags); minors are excluded entirely,
--     including sample rows. No anon grant anywhere in this
--     migration (anon reads 401).
--   * There is deliberately NO column that can hold an exact
--     home address. Accommodation carries a coarse area_label
--     only; street-address-shaped and email-shaped text is
--     rejected by check constraint in area/about/description.
--   * Accommodation posters must be verified students with a
--     right-to-list attestation on the row. Report auto-hide at
--     3 distinct reporters mirrors marketplace/books/community.
--   * Rentals: adult owners only (minors cannot rent out),
--     minor renters need guardian consent, rent/deposit/title
--     snapshots are pinned to the listing by trigger (the rent
--     is recomputed from period + dates in SQL), one active
--     rental per item (overlap trigger), return confirmation is
--     a two-sided state machine enforced by trigger. Deposits
--     are refundable labels handled between students; the
--     earnings ledger excludes them and no money moves today.
--   * Seller analytics: views are real recorded events (one per
--     signed-in viewer per listing per day, never own views);
--     my_seller_analytics() is Pro-gated in SQL. Featured
--     listings spend non-cash circle points (fixed cost, capped
--     active boosts) — no payment, never buys rating/rank over
--     safety, always labeled a points boost in the UI.
--   * RLS on, column grants (report_count/owner_adult never
--     client readable/writable), (select auth.uid()) initplan
--     policies (docs/SCALE.md). Bounded lists client-side
--     (<=100). Indexes ship with the tables. No realtime.

-- Adult-viewer helper for the adults-only boards. Returns false
-- for minors and for accounts with no profile row.
create or replace function private.is_adult_viewer()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1
                   from private.profile_flags((select auth.uid())) f
                  where not f.is_minor)
$$;
revoke all on function private.is_adult_viewer() from public;
grant execute on function private.is_adult_viewer() to authenticated;

-- ------------------------------------------------- rental_listings
create table if not exists public.rental_listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid references public.profiles (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  college text not null
    check (char_length(btrim(college)) between 1 and 160),
  kind text not null
    check (kind in ('textbook', 'calculator', 'dorm_item',
                    'lab_gear', 'other')),
  title text not null
    check (char_length(btrim(title)) between 3 and 160),
  description text not null default ''
    check (char_length(description) <= 2000),
  price_cents int not null default 0
    check (price_cents >= 0 and price_cents <= 50000),
  period text not null default 'week'
    check (period in ('day', 'week', 'semester')),
  -- Refundable deposit LABEL only: arranged and returned between
  -- students, never held by ClassCircle, never counted as income.
  deposit_cents int not null default 0
    check (deposit_cents >= 0 and deposit_cents <= 100000),
  avail_from date,
  avail_to date,
  active boolean not null default true,
  is_sample boolean not null default false,
  own_item_attested boolean not null default false,
  report_count int not null default 0 check (report_count >= 0),
  owner_adult boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_sample and seller_id is null)
         or (not is_sample and seller_id is not null)),
  check (is_sample or own_item_attested),
  check (avail_from is null or avail_to is null
         or avail_to >= avail_from),
  check (title !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (description !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.rental_listings enable row level security;
revoke all on public.rental_listings from anon, authenticated;
grant select (id, seller_id, display_name, college, kind, title,
              description, price_cents, period, deposit_cents,
              avail_from, avail_to, active, is_sample, created_at,
              updated_at)
  on public.rental_listings to authenticated;
grant insert (seller_id, display_name, college, kind, title,
              description, price_cents, period, deposit_cents,
              avail_from, avail_to, active, own_item_attested)
  on public.rental_listings to authenticated;
grant update (display_name, college, kind, title, description,
              price_cents, period, deposit_cents, avail_from,
              avail_to, active, own_item_attested, updated_at)
  on public.rental_listings to authenticated;
grant delete on public.rental_listings to authenticated;
drop policy if exists "rental_listings: signed-in read visible"
  on public.rental_listings;
create policy "rental_listings: signed-in read visible"
  on public.rental_listings for select to authenticated
  using ((active and report_count < 3 and (is_sample or owner_adult))
         or seller_id = (select auth.uid())
         or private.is_owner());
drop policy if exists "rental_listings: adult owner creates"
  on public.rental_listings;
create policy "rental_listings: adult owner creates"
  on public.rental_listings for insert to authenticated
  with check (seller_id = (select auth.uid()) and not is_sample
    and own_item_attested and report_count = 0
    and not private.moderation_flag(title)
    and not private.moderation_flag(description)
    and private.is_adult_viewer());
drop policy if exists "rental_listings: owner updates"
  on public.rental_listings;
create policy "rental_listings: owner updates"
  on public.rental_listings for update to authenticated
  using (seller_id = (select auth.uid()) and not is_sample)
  with check (seller_id = (select auth.uid()) and own_item_attested
    and not private.moderation_flag(title)
    and not private.moderation_flag(description));
drop policy if exists "rental_listings: owner deletes"
  on public.rental_listings;
create policy "rental_listings: owner deletes"
  on public.rental_listings for delete to authenticated
  using (seller_id = (select auth.uid()) and not is_sample);
-- Reuse the marketplace owner_adult sync (same seller_id shape).
drop trigger if exists trg_rental_listings_owner_adult
  on public.rental_listings;
create trigger trg_rental_listings_owner_adult
  before insert or update of seller_id, is_sample
  on public.rental_listings
  for each row execute function private.sync_marketplace_owner_adult();
drop trigger if exists trg_rental_listings_touch
  on public.rental_listings;
create trigger trg_rental_listings_touch
  before update on public.rental_listings
  for each row execute function private.touch_updated_at();
create index if not exists rental_listings_public_idx
  on public.rental_listings (lower(college), kind, created_at desc)
  where active and report_count < 3;
create index if not exists rental_listings_seller_idx
  on public.rental_listings (seller_id, created_at desc);

-- ------------------------------------------------- rental_requests
create table if not exists public.rental_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.rental_listings (id)
    on delete set null,
  renter_id uuid not null references public.profiles (id)
    on delete cascade,
  owner_id uuid not null references public.profiles (id)
    on delete cascade,
  listing_title text check (char_length(listing_title) <= 160),
  message text check (char_length(message) <= 500),
  start_date date not null,
  end_date date not null,
  rent_cents int not null default 0
    check (rent_cents >= 0 and rent_cents <= 500000),
  deposit_cents int not null default 0
    check (deposit_cents >= 0 and deposit_cents <= 100000),
  status text not null default 'requested'
    check (status in ('requested', 'accepted', 'declined',
                      'active', 'returned', 'completed',
                      'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (renter_id <> owner_id),
  check (end_date > start_date),
  check (message is null
         or message !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.rental_requests enable row level security;
revoke all on public.rental_requests from anon, authenticated;
grant select, delete on public.rental_requests to authenticated;
grant insert (listing_id, renter_id, owner_id, listing_title,
              message, start_date, end_date, rent_cents,
              deposit_cents, status)
  on public.rental_requests to authenticated;
grant update (status, updated_at) on public.rental_requests
  to authenticated;
drop policy if exists "rental_requests: parties read"
  on public.rental_requests;
create policy "rental_requests: parties read"
  on public.rental_requests for select to authenticated
  using (renter_id = (select auth.uid())
         or owner_id = (select auth.uid()));
drop policy if exists "rental_requests: renter sends gated"
  on public.rental_requests;
create policy "rental_requests: renter sends gated"
  on public.rental_requests for insert to authenticated
  with check (renter_id = (select auth.uid())
    and status = 'requested'
    and exists (select 1
                  from private.profile_flags((select auth.uid())) b
                 where (not b.is_minor or b.guardian_consent)));
-- Owner/renter status moves; the transition trigger below pins
-- exactly which from->to pairs each side may make.
drop policy if exists "rental_requests: owner responds"
  on public.rental_requests;
create policy "rental_requests: owner responds"
  on public.rental_requests for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid())
    and status in ('accepted', 'declined', 'active', 'completed'));
drop policy if exists "rental_requests: renter updates"
  on public.rental_requests;
create policy "rental_requests: renter updates"
  on public.rental_requests for update to authenticated
  using (renter_id = (select auth.uid()))
  with check (renter_id = (select auth.uid())
    and status in ('cancelled', 'returned'));
drop policy if exists "rental_requests: renter withdraws"
  on public.rental_requests;
create policy "rental_requests: renter withdraws"
  on public.rental_requests for delete to authenticated
  using (renter_id = (select auth.uid()) and status = 'requested');
drop trigger if exists trg_rental_requests_touch
  on public.rental_requests;
create trigger trg_rental_requests_touch
  before update on public.rental_requests
  for each row execute function private.touch_updated_at();
create index if not exists rental_requests_renter_idx
  on public.rental_requests (renter_id, status, created_at desc);
create index if not exists rental_requests_owner_idx
  on public.rental_requests (owner_id, status, created_at desc);
create index if not exists rental_requests_listing_idx
  on public.rental_requests (listing_id, status, start_date);

-- Pin snapshots + recompute rent; enforce availability window.
create or replace function private.rental_request_guard()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  l public.rental_listings%rowtype;
  units int;
  expected int;
begin
  select * into l from public.rental_listings
   where id = new.listing_id;
  if not found or l.is_sample or not l.active or not l.owner_adult
     or l.report_count >= 3 or l.seller_id <> new.owner_id then
    raise exception 'rental listing is not requestable';
  end if;
  if new.listing_title is distinct from l.title
     or new.deposit_cents <> l.deposit_cents then
    raise exception 'rental snapshot must match the listing';
  end if;
  if l.avail_from is not null and new.start_date < l.avail_from then
    raise exception 'rental starts before availability';
  end if;
  if l.avail_to is not null and new.end_date > l.avail_to then
    raise exception 'rental ends after availability';
  end if;
  units := case l.period
    when 'day' then greatest(1, new.end_date - new.start_date)
    when 'semester' then 1
    else greatest(1, ceil((new.end_date - new.start_date)::numeric
                          / 7)::int)
  end;
  expected := l.price_cents * units;
  if new.rent_cents <> expected then
    raise exception 'rent must equal the listing quote';
  end if;
  return new;
end $$;
revoke all on function private.rental_request_guard() from public;
grant execute on function private.rental_request_guard()
  to authenticated;
drop trigger if exists trg_rental_request_guard
  on public.rental_requests;
create trigger trg_rental_request_guard
  before insert on public.rental_requests
  for each row execute function private.rental_request_guard();

-- Two-sided return-confirmation state machine + one active
-- rental per item (accepted/active windows may not overlap).
create or replace function private.rental_transition_guard()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  if not (
    (old.status = 'requested'
       and new.status in ('accepted', 'declined', 'cancelled'))
    or (old.status = 'accepted'
       and new.status in ('active', 'declined', 'cancelled'))
    or (old.status = 'active' and new.status = 'returned')
    or (old.status = 'returned' and new.status = 'completed')
  ) then
    raise exception 'invalid rental transition % -> %',
      old.status, new.status;
  end if;
  if new.status in ('accepted', 'active') and exists (
    select 1 from public.rental_requests r
     where r.listing_id = new.listing_id and r.id <> new.id
       and r.status in ('accepted', 'active')
       and r.start_date < new.end_date
       and new.start_date < r.end_date) then
    raise exception 'item already rented for those dates';
  end if;
  return new;
end $$;
revoke all on function private.rental_transition_guard() from public;
grant execute on function private.rental_transition_guard()
  to authenticated;
drop trigger if exists trg_rental_transition_guard
  on public.rental_requests;
create trigger trg_rental_transition_guard
  before update of status on public.rental_requests
  for each row execute function private.rental_transition_guard();

-- Rental ledger: completed only, deposit excluded, plan fee.
create or replace function public.my_rental_earnings()
returns table (gross_cents bigint, platform_cents bigint,
               seller_cents bigint, completed_count bigint,
               pending_cents bigint, pending_count bigint,
               requested_count bigint)
language sql stable security definer set search_path = public
as $$
  select
    coalesce(sum(rent_cents) filter (where status = 'completed'), 0),
    coalesce(sum(round(rent_cents::numeric *
      (select case when p.plan in ('pro', 'founding')
                    and (p.plan_expires is null
                         or p.plan_expires > now())
                   then 0.05 else 0.10 end
         from public.profiles p where p.id = auth.uid()))::bigint)
      filter (where status = 'completed'), 0),
    coalesce(sum(rent_cents) filter (where status = 'completed'), 0)
      - coalesce(sum(round(rent_cents::numeric *
      (select case when p.plan in ('pro', 'founding')
                    and (p.plan_expires is null
                         or p.plan_expires > now())
                   then 0.05 else 0.10 end
         from public.profiles p where p.id = auth.uid()))::bigint)
      filter (where status = 'completed'), 0),
    count(*) filter (where status = 'completed'),
    coalesce(sum(rent_cents)
      filter (where status in ('accepted', 'active')), 0),
    count(*) filter (where status in ('accepted', 'active')),
    count(*) filter (where status = 'requested')
  from public.rental_requests
  where owner_id = auth.uid()
$$;
revoke all on function public.my_rental_earnings() from public, anon;
grant execute on function public.my_rental_earnings()
  to authenticated;

-- ------------------------------------------------ roommate_profiles
-- Adults only, coarse preferences only. No address column exists.
create table if not exists public.roommate_profiles (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id)
    on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  college text not null
    check (char_length(btrim(college)) between 1 and 160),
  budget_min_cents int not null default 0
    check (budget_min_cents >= 0 and budget_min_cents <= 500000),
  budget_max_cents int not null default 0
    check (budget_max_cents >= budget_min_cents
           and budget_max_cents <= 500000),
  move_in date,
  sleep_schedule text not null default 'flexible'
    check (sleep_schedule in ('early', 'flexible', 'night_owl')),
  cleanliness text not null default 'moderate'
    check (cleanliness in ('tidy', 'moderate', 'relaxed')),
  guests text not null default 'sometimes'
    check (guests in ('rarely', 'sometimes', 'often')),
  study_at_home boolean not null default false,
  about text not null default '' check (char_length(about) <= 1000),
  looking boolean not null default true,
  is_sample boolean not null default false,
  report_count int not null default 0 check (report_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_sample and profile_id is null)
         or (not is_sample and profile_id is not null)),
  check (about !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (about !~* '\m[0-9]{1,6}\s+[A-Za-z0-9.''-]+\s+(st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|ct|court|pl|place|way|ter|terrace|cir|circle)\M')
);
alter table public.roommate_profiles enable row level security;
revoke all on public.roommate_profiles from anon, authenticated;
grant select (id, profile_id, display_name, college,
              budget_min_cents, budget_max_cents, move_in,
              sleep_schedule, cleanliness, guests, study_at_home,
              about, looking, is_sample, created_at, updated_at)
  on public.roommate_profiles to authenticated;
grant insert (profile_id, display_name, college, budget_min_cents,
              budget_max_cents, move_in, sleep_schedule, cleanliness,
              guests, study_at_home, about, looking)
  on public.roommate_profiles to authenticated;
grant update (display_name, college, budget_min_cents,
              budget_max_cents, move_in, sleep_schedule, cleanliness,
              guests, study_at_home, about, looking, updated_at)
  on public.roommate_profiles to authenticated;
grant delete on public.roommate_profiles to authenticated;
-- Adults-only read: minors see nothing, not even samples.
drop policy if exists "roommate_profiles: adults-only read"
  on public.roommate_profiles;
create policy "roommate_profiles: adults-only read"
  on public.roommate_profiles for select to authenticated
  using (private.is_adult_viewer()
    and ((looking and report_count < 3)
         or profile_id = (select auth.uid())
         or private.is_owner()));
drop policy if exists "roommate_profiles: adult creates own"
  on public.roommate_profiles;
create policy "roommate_profiles: adult creates own"
  on public.roommate_profiles for insert to authenticated
  with check (profile_id = (select auth.uid()) and not is_sample
    and report_count = 0 and private.is_adult_viewer()
    and not private.moderation_flag(about));
drop policy if exists "roommate_profiles: adult updates own"
  on public.roommate_profiles;
create policy "roommate_profiles: adult updates own"
  on public.roommate_profiles for update to authenticated
  using (profile_id = (select auth.uid()) and not is_sample
         and private.is_adult_viewer())
  with check (profile_id = (select auth.uid())
    and not private.moderation_flag(about));
drop policy if exists "roommate_profiles: own deletes"
  on public.roommate_profiles;
create policy "roommate_profiles: own deletes"
  on public.roommate_profiles for delete to authenticated
  using (profile_id = (select auth.uid()) and not is_sample);
drop trigger if exists trg_roommate_profiles_touch
  on public.roommate_profiles;
create trigger trg_roommate_profiles_touch
  before update on public.roommate_profiles
  for each row execute function private.touch_updated_at();
create index if not exists roommate_profiles_college_idx
  on public.roommate_profiles (lower(college), move_in)
  where looking and report_count < 3;

-- ------------------------------------------------ roommate_interests
create table if not exists public.roommate_interests (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles (id)
    on delete cascade,
  to_id uuid not null references public.profiles (id)
    on delete cascade,
  message text check (char_length(message) <= 500),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined',
                      'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_id <> to_id),
  check (message is null
         or message !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  unique (from_id, to_id)
);
alter table public.roommate_interests enable row level security;
revoke all on public.roommate_interests from anon, authenticated;
grant select, delete on public.roommate_interests to authenticated;
grant insert (from_id, to_id, message, status)
  on public.roommate_interests to authenticated;
grant update (status, updated_at) on public.roommate_interests
  to authenticated;
drop policy if exists "roommate_interests: adult parties read"
  on public.roommate_interests;
create policy "roommate_interests: adult parties read"
  on public.roommate_interests for select to authenticated
  using (private.is_adult_viewer()
    and (from_id = (select auth.uid())
         or to_id = (select auth.uid())));
-- Mutual-interest contact under the existing request rules: both
-- adults, target is actively looking, neither has blocked the
-- other, no contact details in the message.
drop policy if exists "roommate_interests: adult sends gated"
  on public.roommate_interests;
create policy "roommate_interests: adult sends gated"
  on public.roommate_interests for insert to authenticated
  with check (from_id = (select auth.uid()) and status = 'pending'
    and private.is_adult_viewer()
    and exists (select 1 from private.profile_flags(to_id) t
                 where not t.is_minor)
    and exists (select 1 from public.roommate_profiles rp
                 where rp.profile_id = to_id and rp.looking
                   and rp.report_count < 3)
    and not exists (select 1 from public.buddy_blocks b
                     where (b.blocker_id = (select auth.uid())
                            and b.blocked_id = to_id)
                        or (b.blocker_id = to_id
                            and b.blocked_id = (select auth.uid()))));
drop policy if exists "roommate_interests: recipient responds"
  on public.roommate_interests;
create policy "roommate_interests: recipient responds"
  on public.roommate_interests for update to authenticated
  using (to_id = (select auth.uid()) and private.is_adult_viewer())
  with check (to_id = (select auth.uid())
    and status in ('accepted', 'declined'));
drop policy if exists "roommate_interests: sender withdraws"
  on public.roommate_interests;
create policy "roommate_interests: sender withdraws"
  on public.roommate_interests for update to authenticated
  using (from_id = (select auth.uid()))
  with check (from_id = (select auth.uid())
    and status = 'withdrawn');
drop trigger if exists trg_roommate_interests_touch
  on public.roommate_interests;
create trigger trg_roommate_interests_touch
  before update on public.roommate_interests
  for each row execute function private.touch_updated_at();
create index if not exists roommate_interests_to_idx
  on public.roommate_interests (to_id, status, created_at desc);
create index if not exists roommate_interests_from_idx
  on public.roommate_interests (from_id, status, created_at desc);

-- ------------------------------------------- accommodation_listings
-- Adults only, verified-student posters, coarse area only.
create table if not exists public.accommodation_listings (
  id uuid primary key default gen_random_uuid(),
  poster_id uuid references public.profiles (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  college text not null
    check (char_length(btrim(college)) between 1 and 160),
  kind text not null
    check (kind in ('sublet', 'room', 'shared_room', 'whole_place')),
  area_label text not null
    check (char_length(btrim(area_label)) between 3 and 120),
  price_cents int not null
    check (price_cents > 0 and price_cents <= 500000),
  avail_from date,
  avail_to date,
  furnished boolean not null default false,
  utilities_included boolean not null default false,
  description text not null default ''
    check (char_length(description) <= 2000),
  active boolean not null default true,
  is_sample boolean not null default false,
  right_to_list_attested boolean not null default false,
  report_count int not null default 0 check (report_count >= 0),
  owner_adult boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_sample and poster_id is null)
         or (not is_sample and poster_id is not null)),
  check (is_sample or right_to_list_attested),
  check (avail_from is null or avail_to is null
         or avail_to >= avail_from),
  check (area_label !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (description !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (area_label !~* '\m[0-9]{1,6}\s+[A-Za-z0-9.''-]+\s+(st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|ct|court|pl|place|way|ter|terrace|cir|circle)\M'),
  check (description !~* '\m[0-9]{1,6}\s+[A-Za-z0-9.''-]+\s+(st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|ct|court|pl|place|way|ter|terrace|cir|circle)\M')
);
alter table public.accommodation_listings enable row level security;
revoke all on public.accommodation_listings from anon, authenticated;
grant select (id, poster_id, display_name, college, kind,
              area_label, price_cents, avail_from, avail_to,
              furnished, utilities_included, description, active,
              is_sample, created_at, updated_at)
  on public.accommodation_listings to authenticated;
grant insert (poster_id, display_name, college, kind, area_label,
              price_cents, avail_from, avail_to, furnished,
              utilities_included, description, active,
              right_to_list_attested)
  on public.accommodation_listings to authenticated;
grant update (display_name, college, kind, area_label, price_cents,
              avail_from, avail_to, furnished, utilities_included,
              description, active, right_to_list_attested, updated_at)
  on public.accommodation_listings to authenticated;
grant delete on public.accommodation_listings to authenticated;
drop policy if exists "accommodation_listings: adults-only read"
  on public.accommodation_listings;
create policy "accommodation_listings: adults-only read"
  on public.accommodation_listings for select to authenticated
  using (private.is_adult_viewer()
    and ((active and report_count < 3
          and (is_sample or owner_adult))
         or poster_id = (select auth.uid())
         or private.is_owner()));
drop policy if exists "accommodation_listings: verified adult posts"
  on public.accommodation_listings;
create policy "accommodation_listings: verified adult posts"
  on public.accommodation_listings for insert to authenticated
  with check (poster_id = (select auth.uid()) and not is_sample
    and right_to_list_attested and report_count = 0
    and not private.moderation_flag(description)
    and exists (select 1
                  from private.profile_flags((select auth.uid())) f
                 where not f.is_minor and f.verified_student));
drop policy if exists "accommodation_listings: poster updates"
  on public.accommodation_listings;
create policy "accommodation_listings: poster updates"
  on public.accommodation_listings for update to authenticated
  using (poster_id = (select auth.uid()) and not is_sample)
  with check (poster_id = (select auth.uid())
    and right_to_list_attested
    and not private.moderation_flag(description));
drop policy if exists "accommodation_listings: poster deletes"
  on public.accommodation_listings;
create policy "accommodation_listings: poster deletes"
  on public.accommodation_listings for delete to authenticated
  using (poster_id = (select auth.uid()) and not is_sample);
create or replace function private.sync_accommodation_owner_adult()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.is_sample then
    new.owner_adult := true;
  else
    select coalesce(not p.is_minor, false) into new.owner_adult
    from public.profiles p where p.id = new.poster_id;
    new.owner_adult := coalesce(new.owner_adult, false);
  end if;
  return new;
end $$;
revoke all on function private.sync_accommodation_owner_adult()
  from public;
grant execute on function private.sync_accommodation_owner_adult()
  to authenticated;
drop trigger if exists trg_accommodation_owner_adult
  on public.accommodation_listings;
create trigger trg_accommodation_owner_adult
  before insert or update of poster_id, is_sample
  on public.accommodation_listings
  for each row execute function private.sync_accommodation_owner_adult();
drop trigger if exists trg_accommodation_touch
  on public.accommodation_listings;
create trigger trg_accommodation_touch
  before update on public.accommodation_listings
  for each row execute function private.touch_updated_at();
create index if not exists accommodation_public_idx
  on public.accommodation_listings
    (lower(college), kind, created_at desc)
  where active and report_count < 3;
create index if not exists accommodation_poster_idx
  on public.accommodation_listings (poster_id, created_at desc);

-- ------------------------------------------ accommodation_interests
create table if not exists public.accommodation_interests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.accommodation_listings (id)
    on delete set null,
  requester_id uuid not null references public.profiles (id)
    on delete cascade,
  poster_id uuid not null references public.profiles (id)
    on delete cascade,
  listing_area text check (char_length(listing_area) <= 120),
  message text check (char_length(message) <= 500),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined',
                      'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> poster_id),
  check (message is null
         or message !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.accommodation_interests enable row level security;
revoke all on public.accommodation_interests from anon, authenticated;
grant select, delete on public.accommodation_interests
  to authenticated;
grant insert (listing_id, requester_id, poster_id, listing_area,
              message, status)
  on public.accommodation_interests to authenticated;
grant update (status, updated_at) on public.accommodation_interests
  to authenticated;
drop policy if exists "accommodation_interests: adult parties read"
  on public.accommodation_interests;
create policy "accommodation_interests: adult parties read"
  on public.accommodation_interests for select to authenticated
  using (private.is_adult_viewer()
    and (requester_id = (select auth.uid())
         or poster_id = (select auth.uid())));
drop policy if exists "accommodation_interests: adult sends gated"
  on public.accommodation_interests;
create policy "accommodation_interests: adult sends gated"
  on public.accommodation_interests for insert to authenticated
  with check (requester_id = (select auth.uid())
    and status = 'pending' and private.is_adult_viewer()
    and exists (select 1 from private.profile_flags(poster_id) t
                 where not t.is_minor)
    and not exists (select 1 from public.buddy_blocks b
                     where (b.blocker_id = (select auth.uid())
                            and b.blocked_id = poster_id)
                        or (b.blocker_id = poster_id
                            and b.blocked_id = (select auth.uid()))));
drop policy if exists "accommodation_interests: poster responds"
  on public.accommodation_interests;
create policy "accommodation_interests: poster responds"
  on public.accommodation_interests for update to authenticated
  using (poster_id = (select auth.uid())
         and private.is_adult_viewer())
  with check (poster_id = (select auth.uid())
    and status in ('accepted', 'declined'));
drop policy if exists "accommodation_interests: requester withdraws"
  on public.accommodation_interests;
create policy "accommodation_interests: requester withdraws"
  on public.accommodation_interests for update to authenticated
  using (requester_id = (select auth.uid()))
  with check (requester_id = (select auth.uid())
    and status = 'withdrawn');
-- Pin poster + area snapshot to a live, visible listing.
create or replace function private.accommodation_interest_guard()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare l public.accommodation_listings%rowtype;
begin
  select * into l from public.accommodation_listings
   where id = new.listing_id;
  if not found or l.is_sample or not l.active or not l.owner_adult
     or l.report_count >= 3 or l.poster_id <> new.poster_id
     or new.listing_area is distinct from l.area_label then
    raise exception 'accommodation listing is not contactable';
  end if;
  return new;
end $$;
revoke all on function private.accommodation_interest_guard()
  from public;
grant execute on function private.accommodation_interest_guard()
  to authenticated;
drop trigger if exists trg_accommodation_interest_guard
  on public.accommodation_interests;
create trigger trg_accommodation_interest_guard
  before insert on public.accommodation_interests
  for each row execute function private.accommodation_interest_guard();
drop trigger if exists trg_accommodation_interests_touch
  on public.accommodation_interests;
create trigger trg_accommodation_interests_touch
  before update on public.accommodation_interests
  for each row execute function private.touch_updated_at();
create index if not exists accommodation_interests_poster_idx
  on public.accommodation_interests (poster_id, status, created_at desc);
create index if not exists accommodation_interests_requester_idx
  on public.accommodation_interests
    (requester_id, status, created_at desc);

-- Minor-flag propagation now also hides rentals + accommodation
-- in the same transaction (roommate rows are read-gated by the
-- viewer's own adult status, so no flag is needed there).
create or replace function private.propagate_minor_flag()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.is_minor is distinct from old.is_minor then
    update public.tutor_listings
    set owner_adult = not new.is_minor
    where profile_id = new.id and not is_sample;
    update public.marketplace_listings
    set owner_adult = not new.is_minor
    where seller_id = new.id and not is_sample;
    update public.rental_listings
    set owner_adult = not new.is_minor
    where seller_id = new.id and not is_sample;
    update public.accommodation_listings
    set owner_adult = not new.is_minor
    where poster_id = new.id and not is_sample;
  end if;
  return new;
end $$;
revoke all on function private.propagate_minor_flag() from public;
grant execute on function private.propagate_minor_flag()
  to authenticated;

-- --------------------------------------------------- extras_reports
create table if not exists public.extras_reports (
  target_type text not null
    check (target_type in ('rental', 'roommate', 'accommodation')),
  target_id uuid not null,
  reporter_id uuid not null references public.profiles (id)
    on delete cascade,
  reason text not null default 'other'
    check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (target_type, target_id, reporter_id)
);
alter table public.extras_reports enable row level security;
revoke all on public.extras_reports from anon, authenticated;
grant insert on public.extras_reports to authenticated;
drop policy if exists "extras_reports: report others"
  on public.extras_reports;
create policy "extras_reports: report others"
  on public.extras_reports for insert to authenticated
  with check (reporter_id = (select auth.uid())
    and ((target_type = 'rental' and not exists (
            select 1 from public.rental_listings i
             where i.id = target_id
               and i.seller_id = (select auth.uid())))
      or (target_type = 'roommate' and private.is_adult_viewer()
          and not exists (
            select 1 from public.roommate_profiles i
             where i.id = target_id
               and i.profile_id = (select auth.uid())))
      or (target_type = 'accommodation'
          and private.is_adult_viewer()
          and not exists (
            select 1 from public.accommodation_listings i
             where i.id = target_id
               and i.poster_id = (select auth.uid())))));
create or replace function private.sync_extras_report_count()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if new.target_type = 'rental' then
    update public.rental_listings i
       set report_count = (select count(*) from public.extras_reports r
                            where r.target_type = 'rental'
                              and r.target_id = new.target_id)
     where i.id = new.target_id;
  elsif new.target_type = 'roommate' then
    update public.roommate_profiles i
       set report_count = (select count(*) from public.extras_reports r
                            where r.target_type = 'roommate'
                              and r.target_id = new.target_id)
     where i.id = new.target_id;
  else
    update public.accommodation_listings i
       set report_count = (select count(*) from public.extras_reports r
                            where r.target_type = 'accommodation'
                              and r.target_id = new.target_id)
     where i.id = new.target_id;
  end if;
  return new;
end $$;
revoke all on function private.sync_extras_report_count() from public;
drop trigger if exists trg_extras_report_count
  on public.extras_reports;
create trigger trg_extras_report_count
  after insert on public.extras_reports
  for each row execute function private.sync_extras_report_count();
create index if not exists extras_reports_target_idx
  on public.extras_reports (target_type, target_id);

-- ------------------------------------------------------ saved_deals
-- Deals themselves are curated static data (data/deals.json);
-- only the student's own saves are rows.
create table if not exists public.saved_deals (
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  deal_id text not null check (char_length(deal_id) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (profile_id, deal_id)
);
alter table public.saved_deals enable row level security;
revoke all on public.saved_deals from anon, authenticated;
grant select, insert, delete on public.saved_deals to authenticated;
drop policy if exists "saved_deals: owner only" on public.saved_deals;
create policy "saved_deals: owner only"
  on public.saved_deals for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

-- ------------------------------------------ marketplace_listing_views
-- Real view events for seller analytics: one per signed-in viewer
-- per listing per day, never the seller's own view.
create table if not exists public.marketplace_listing_views (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.marketplace_listings (id)
    on delete cascade,
  viewer_id uuid not null references public.profiles (id)
    on delete cascade,
  seller_id uuid not null references public.profiles (id)
    on delete cascade,
  view_day date not null default current_date,
  created_at timestamptz not null default now(),
  check (viewer_id <> seller_id),
  unique (listing_id, viewer_id, view_day)
);
alter table public.marketplace_listing_views
  enable row level security;
revoke all on public.marketplace_listing_views
  from anon, authenticated;
grant insert (listing_id, viewer_id, seller_id)
  on public.marketplace_listing_views to authenticated;
-- No select grant: raw viewer rows are never client-readable;
-- sellers see aggregates only via my_seller_analytics().
drop policy if exists "listing_views: viewer records gated"
  on public.marketplace_listing_views;
create policy "listing_views: viewer records gated"
  on public.marketplace_listing_views for insert to authenticated
  with check (viewer_id = (select auth.uid())
    and exists (select 1 from public.marketplace_listings l
                 where l.id = listing_id
                   and l.seller_id = seller_id
                   and l.active and not l.is_sample));
create index if not exists listing_views_seller_idx
  on public.marketplace_listing_views (seller_id, listing_id, view_day);

-- Pro seller analytics from real events. Free plans get no rows;
-- conversion is null (not 0%) until the first request exists.
create or replace function public.my_seller_analytics()
returns table (listing_id uuid, title text, views bigint,
               requests bigint, completed bigint,
               conversion_pct int, view_to_request_pct int)
language sql stable security definer set search_path = public
as $$
  select l.id, l.title,
    (select count(*) from public.marketplace_listing_views v
      where v.listing_id = l.id),
    (select count(*) from public.marketplace_requests r
      where r.listing_id = l.id),
    (select count(*) from public.marketplace_requests r
      where r.listing_id = l.id and r.status = 'completed'),
    case when (select count(*) from public.marketplace_requests r
                where r.listing_id = l.id) > 0
         then round(100.0 *
           (select count(*) from public.marketplace_requests r
             where r.listing_id = l.id and r.status = 'completed')
           / (select count(*) from public.marketplace_requests r
               where r.listing_id = l.id))::int
         else null end,
    case when (select count(*) from public.marketplace_listing_views v
                where v.listing_id = l.id) > 0
         then round(100.0 *
           (select count(*) from public.marketplace_requests r
             where r.listing_id = l.id)
           / (select count(*) from public.marketplace_listing_views v
               where v.listing_id = l.id))::int
         else null end
  from public.marketplace_listings l
  where l.seller_id = auth.uid() and not l.is_sample
    and exists (select 1 from public.profiles p
                 where p.id = auth.uid()
                   and p.plan in ('pro', 'founding')
                   and (p.plan_expires is null
                        or p.plan_expires > now()))
  order by 3 desc, l.created_at desc
  limit 100
$$;
revoke all on function public.my_seller_analytics() from public, anon;
grant execute on function public.my_seller_analytics()
  to authenticated;

-- ------------------------------------------------- featured_listings
-- Points-based boost framework: fixed non-cash cost, 7-day
-- window, capped active boosts. No payment is taken; featured
-- never buys rating or rank over safety (UI label says so).
create table if not exists public.featured_listings (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.marketplace_listings (id)
    on delete cascade,
  seller_id uuid not null references public.profiles (id)
    on delete cascade,
  points_spent int not null check (points_spent = 50),
  status text not null default 'active'
    check (status in ('active', 'expired', 'cancelled')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at
         and ends_at <= starts_at + interval '8 days')
);
alter table public.featured_listings enable row level security;
revoke all on public.featured_listings from anon, authenticated;
grant select (id, listing_id, seller_id, points_spent, status,
              starts_at, ends_at, created_at)
  on public.featured_listings to authenticated;
grant insert (listing_id, seller_id, points_spent, ends_at)
  on public.featured_listings to authenticated;
grant update (status) on public.featured_listings to authenticated;
drop policy if exists "featured_listings: signed-in read active"
  on public.featured_listings;
create policy "featured_listings: signed-in read active"
  on public.featured_listings for select to authenticated
  using ((status = 'active' and ends_at > now())
         or seller_id = (select auth.uid()));
drop policy if exists "featured_listings: owner boosts own"
  on public.featured_listings;
create policy "featured_listings: owner boosts own"
  on public.featured_listings for insert to authenticated
  with check (seller_id = (select auth.uid())
    and status = 'active' and private.is_adult_viewer()
    and exists (select 1 from public.marketplace_listings l
                 where l.id = listing_id
                   and l.seller_id = (select auth.uid())
                   and l.active and not l.is_sample));
drop policy if exists "featured_listings: owner cancels"
  on public.featured_listings;
create policy "featured_listings: owner cancels"
  on public.featured_listings for update to authenticated
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid())
    and status = 'cancelled');
-- Capacity: at most 3 active boosts per seller, 1 per listing.
create unique index if not exists featured_one_active_per_listing
  on public.featured_listings (listing_id) where status = 'active';
create or replace function private.featured_capacity_guard()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare active_count int;
begin
  select count(*) into active_count from public.featured_listings
   where seller_id = new.seller_id and status = 'active'
     and ends_at > now();
  if active_count >= 3 then
    raise exception 'featured limit: at most 3 active boosts';
  end if;
  return new;
end $$;
revoke all on function private.featured_capacity_guard() from public;
grant execute on function private.featured_capacity_guard()
  to authenticated;
drop trigger if exists trg_featured_capacity
  on public.featured_listings;
create trigger trg_featured_capacity
  before insert on public.featured_listings
  for each row execute function private.featured_capacity_guard();
create index if not exists featured_active_idx
  on public.featured_listings (status, ends_at desc)
  where status = 'active';
create index if not exists featured_seller_idx
  on public.featured_listings (seller_id, created_at desc);
