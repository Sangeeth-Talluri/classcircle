-- ClassCircle v1.6.0 (Dec 10, 2026): same-college course marketplace.
--
-- Students/scholars sell help for subjects/courses at their own college:
-- tutoring, their own notes, study guides, and project help. The seller
-- keeps 90%; ClassCircle's published commission is 10%, charged only when
-- payments launch — no money moves today, and nothing here pretends it does.
--
-- Safety model unchanged and nowhere weakened:
--   * RLS on every table; default deny; column grants limit what any
--     client role can read or write (report_count, is_sample, owner_adult
--     and the attestation flags are never client-writable/readable beyond
--     what is granted below).
--   * Minors cannot sell. Creating a listing requires a non-minor profile
--     (private.profile_flags, the tutor_listings earning gate), public
--     read needs the trigger-maintained owner_adult flag (migration 4
--     pattern), and a profile that becomes minor-flagged hides its
--     listings in the same transaction.
--   * Academic integrity is a database fact, not a UI promise: a real
--     listing cannot exist without own-work + integrity attestations
--     (check constraint), listing_type has no 'completed assignment' /
--     'exam answers' value to pick, and contact details (email-shaped
--     text) are rejected in title/description — no side channel.
--   * Requests mirror the session_requests minors gate: a minor buyer
--     needs guardian consent on record; a (hypothetical) minor seller may
--     only be contacted by a verified student. The listing named must
--     belong to the seller, be active, not a sample, publicly visible
--     (adult owner, < 3 reports), and the price/title snapshots must
--     equal the listing's — a buyer cannot name their own price.
--   * Reports: one per user per listing (PK), write-only for clients,
--     nobody can report their own listing; a security-definer trigger
--     maintains report_count, and public read auto-hides a listing at
--     3 distinct reports pending human review (migration 6 pattern).
--   * Earnings are a ledger view over completed requests, computed by
--     an authenticated-only RPC pinned to auth.uid() (my_profile
--     pattern). It records what WOULD be owed; it is not a payout.
--   * Scale (docs/SCALE.md): indexes ship with the tables, the public
--     browse policy reads plain columns only (no per-row function
--     calls), auth.uid() in (select ...) initplan form, per-user daily
--     cap on listing creation.

-- ------------------------------------------------- marketplace_listings
create table public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  -- Null only for labeled samples; real listings belong to a profile.
  seller_id uuid references public.profiles (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  college text not null
    check (char_length(btrim(college)) between 1 and 160),
  course_code text check (char_length(btrim(course_code)) <= 40),
  subject text not null
    check (char_length(btrim(subject)) between 1 and 80),
  title text not null
    check (char_length(btrim(title)) between 1 and 160),
  description text not null
    check (char_length(btrim(description)) between 1 and 2000),
  -- Help a student may honestly sell. There is deliberately no
  -- completed-assignment or exam-answers type.
  listing_type text not null
    check (listing_type in ('tutoring', 'notes', 'study_guide',
                            'project_help')),
  -- 0 = free. Cap mirrors tutor rate_cents ($500).
  price_cents int not null default 0
    check (price_cents >= 0 and price_cents <= 50000),
  format text not null default 'both'
    check (format in ('online', 'on_campus', 'both')),
  active boolean not null default true,
  is_sample boolean not null default false,
  -- Integrity attestations are database facts: a real listing cannot
  -- exist without both. Samples are seeded attested as well.
  own_work_attested boolean not null default false,
  integrity_attested boolean not null default false,
  report_count int not null default 0 check (report_count >= 0),
  -- Trigger-maintained visibility flag (migration 4 pattern).
  -- Fail-safe default: hidden until proven adult (or labeled sample).
  owner_adult boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_sample and seller_id is null)
         or (not is_sample and seller_id is not null)),
  check (is_sample or (own_work_attested and integrity_attested)),
  check (not is_sample or display_name is not null),
  -- No contact info in listings (minors-safe, no side channel).
  check (title !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (description !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);

alter table public.marketplace_listings enable row level security;
revoke all on public.marketplace_listings from anon, authenticated;
-- Public columns deliberately exclude report_count (moderation state),
-- the attestation flags, and owner_adult (reveals nothing the policy
-- does not already imply; the frontend never requests them).
grant select (id, seller_id, display_name, college, course_code, subject,
              title, description, listing_type, price_cents, format,
              active, is_sample, created_at, updated_at)
  on public.marketplace_listings to anon, authenticated;
-- is_sample / report_count / owner_adult have no client grant at all:
-- clients cannot mint a sample, reset reports, or fake adulthood.
grant insert (seller_id, display_name, college, course_code, subject,
              title, description, listing_type, price_cents, format,
              active, own_work_attested, integrity_attested)
  on public.marketplace_listings to authenticated;
grant update (display_name, college, course_code, subject, title,
              description, listing_type, price_cents, format, active,
              own_work_attested, integrity_attested, updated_at)
  on public.marketplace_listings to authenticated;
grant delete on public.marketplace_listings to authenticated;

-- Public browse: active, not auto-hidden by reports, and either a
-- labeled sample or an adult seller. Plain columns only, so the
-- partial index below serves it (SCALE.md rule 3). A minor's listing
-- is never public, active or not.
create policy "marketplace_listings: public read sample or adult"
  on public.marketplace_listings for select to anon, authenticated
  using (active and report_count < 3 and (is_sample or owner_adult));

-- Owner can always read their own listing, including while paused or
-- auto-hidden (the public policy only exposes visible rows).
create policy "marketplace_listings: owner reads own"
  on public.marketplace_listings for select to authenticated
  using (seller_id = (select auth.uid()));

-- Earning gate: only non-minor profiles may create a listing, never a
-- sample, and only with both integrity attestations on the row.
create policy "marketplace_listings: adult owner creates own"
  on public.marketplace_listings for insert to authenticated
  with check (
    seller_id = (select auth.uid())
    and not is_sample
    and own_work_attested
    and integrity_attested
    and report_count = 0
    and exists (select 1 from private.profile_flags(auth.uid()) f
                where not f.is_minor)
  );

-- Owner edits/pauses own listing. (A profile that becomes
-- minor-flagged can still pause or delete; the public-read policy and
-- owner_adult already hide it meanwhile — tutor_listings pattern.)
create policy "marketplace_listings: owner updates own"
  on public.marketplace_listings for update to authenticated
  using (seller_id = (select auth.uid()))
  with check (
    seller_id = (select auth.uid())
    and not is_sample
    and own_work_attested
    and integrity_attested
  );

create policy "marketplace_listings: owner deletes own"
  on public.marketplace_listings for delete to authenticated
  using (seller_id = (select auth.uid()));

-- Derive owner_adult on listing insert / owner change (migration 4
-- sync_listing_owner_adult pattern, marketplace edition).
create or replace function private.sync_marketplace_owner_adult()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.is_sample then
    new.owner_adult := true;
  else
    select coalesce(not p.is_minor, false) into new.owner_adult
    from public.profiles p where p.id = new.seller_id;
    new.owner_adult := coalesce(new.owner_adult, false);
  end if;
  return new;
end;
$$;
revoke all on function private.sync_marketplace_owner_adult() from public;
grant execute on function private.sync_marketplace_owner_adult()
  to authenticated;

create trigger trg_marketplace_listings_owner_adult
  before insert or update of seller_id, is_sample
  on public.marketplace_listings
  for each row execute function private.sync_marketplace_owner_adult();

-- Propagate profile minor-flag changes to BOTH listing tables in the
-- same transaction, so visibility can never lag the gate. Replaces the
-- migration 4 body; tutor_listings behavior is unchanged.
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
  end if;
  return new;
end;
$$;
revoke all on function private.propagate_minor_flag() from public;
grant execute on function private.propagate_minor_flag()
  to authenticated;

create trigger trg_marketplace_listings_touch
  before update on public.marketplace_listings
  for each row execute function private.touch_updated_at();

-- Daily listing cap (feedback/past-question guard pattern): a bot or
-- dump account cannot flood the marketplace.
create or replace function private.marketplace_listing_rate_guard()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  recent int;
begin
  if new.seller_id is not null then
    select count(*) into recent from public.marketplace_listings
    where seller_id = new.seller_id
      and created_at > now() - interval '1 day';
    if recent >= 20 then
      raise exception 'listing limit: try again tomorrow';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.marketplace_listing_rate_guard() from public;
grant execute on function private.marketplace_listing_rate_guard()
  to authenticated;

create trigger trg_marketplace_listings_rate_guard
  before insert on public.marketplace_listings
  for each row execute function private.marketplace_listing_rate_guard();

-- ------------------------------------------------- marketplace_requests
create table public.marketplace_requests (
  id uuid primary key default gen_random_uuid(),
  -- Set null if the listing is later deleted: request/earnings history
  -- (and ratings) survive, with title/price snapshots below.
  listing_id uuid references public.marketplace_listings (id)
    on delete set null,
  buyer_id uuid not null references public.profiles (id)
    on delete cascade,
  seller_id uuid not null references public.profiles (id)
    on delete cascade,
  -- Snapshots pinned to the listing by the insert policy; neither
  -- party can rewrite them afterwards (status-only update grant).
  listing_title text check (char_length(listing_title) <= 160),
  message text check (char_length(message) <= 500),
  price_cents int not null default 0
    check (price_cents >= 0 and price_cents <= 50000),
  status text not null default 'requested'
    check (status in ('requested', 'accepted', 'declined',
                      'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (buyer_id <> seller_id)
);

alter table public.marketplace_requests enable row level security;
revoke all on public.marketplace_requests from anon, authenticated;
grant select, delete on public.marketplace_requests to authenticated;
grant insert (listing_id, buyer_id, seller_id, listing_title, message,
              price_cents, status)
  on public.marketplace_requests to authenticated;
-- Only the status (and timestamp) may change after creation.
grant update (status, updated_at) on public.marketplace_requests
  to authenticated;

-- Is this listing requestable by a buyer naming this seller/price/
-- title? Security definer because the check reads owner_adult and
-- report_count, which clients deliberately have no column grant on —
-- an inline subquery in the insert policy would permission-fail.
-- Returns a boolean only; it leaks nothing about hidden listings
-- beyond "not requestable", which the public browse already shows.
create or replace function private.marketplace_listing_requestable(
  p_listing_id uuid, p_seller_id uuid, p_price_cents int,
  p_listing_title text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.marketplace_listings l
    where l.id = p_listing_id
      and l.seller_id = p_seller_id
      and l.active
      and not l.is_sample
      and l.owner_adult
      and l.report_count < 3
      and l.price_cents = p_price_cents
      and l.title = p_listing_title)
$$;
revoke all on function private.marketplace_listing_requestable(
  uuid, uuid, int, text) from public;
grant execute on function private.marketplace_listing_requestable(
  uuid, uuid, int, text) to authenticated;

create policy "marketplace_requests: parties can read"
  on public.marketplace_requests for select to authenticated
  using (buyer_id = (select auth.uid())
         or seller_id = (select auth.uid()));

-- Minors gate, mirroring session_requests, plus listing integrity:
--   * a minor buyer needs guardian consent on record;
--   * a minor seller (should be impossible — selling is adult-gated)
--     may only be contacted by a verified student;
--   * the listing must belong to the seller, be active, not a sample,
--     publicly visible (adult owner, < 3 reports), and the price and
--     title snapshots must equal the listing's own values.
create policy "marketplace_requests: buyer sends with minors gate"
  on public.marketplace_requests for insert to authenticated
  with check (
    buyer_id = (select auth.uid())
    and status = 'requested'
    and exists (select 1 from private.profile_flags(auth.uid()) b
                where (not b.is_minor or b.guardian_consent))
    and exists (select 1 from private.profile_flags(seller_id) s
                join private.profile_flags(auth.uid()) b on true
                where (not s.is_minor or b.verified_student))
    and private.marketplace_listing_requestable(
          listing_id, seller_id, price_cents, listing_title)
  );

create policy "marketplace_requests: seller responds"
  on public.marketplace_requests for update to authenticated
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid())
              and status in ('accepted', 'declined', 'completed'));

create policy "marketplace_requests: buyer cancels"
  on public.marketplace_requests for update to authenticated
  using (buyer_id = (select auth.uid()))
  with check (buyer_id = (select auth.uid())
              and status = 'cancelled');

create policy "marketplace_requests: buyer withdraws while requested"
  on public.marketplace_requests for delete to authenticated
  using (buyer_id = (select auth.uid()) and status = 'requested');

create trigger trg_marketplace_requests_touch
  before update on public.marketplace_requests
  for each row execute function private.touch_updated_at();

-- Realtime: status changes only (accepted/declined/completed
-- notifications), same as session_requests. Not a chat channel;
-- subscriptions stay filtered per user in the client (SCALE.md).
alter publication supabase_realtime add table public.marketplace_requests;

-- -------------------------------------------------- marketplace_ratings
create table public.marketplace_ratings (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique
    references public.marketplace_requests (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id)
    on delete cascade,
  seller_id uuid not null references public.profiles (id)
    on delete cascade,
  stars int not null check (stars between 1 and 5),
  review text check (char_length(review) <= 500),
  created_at timestamptz not null default now(),
  check (buyer_id <> seller_id),
  check (review is null
         or review !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);

alter table public.marketplace_ratings enable row level security;
revoke all on public.marketplace_ratings from anon, authenticated;
grant select on public.marketplace_ratings to anon, authenticated;
grant insert (request_id, buyer_id, seller_id, stars, review)
  on public.marketplace_ratings to authenticated;
-- No update/delete grants: a rating, once left, cannot be edited or
-- withdrawn through the API.

create policy "marketplace_ratings: public read"
  on public.marketplace_ratings for select to anon, authenticated
  using (true);

-- Only the buyer of a completed request may rate it, exactly once
-- (unique request_id), and the seller named must be the request's
-- seller — ratings cannot be pinned on a third party.
create policy "marketplace_ratings: buyer rates completed request"
  on public.marketplace_ratings for insert to authenticated
  with check (
    buyer_id = (select auth.uid())
    and exists (select 1 from public.marketplace_requests r
                where r.id = marketplace_ratings.request_id
                  and r.buyer_id = (select auth.uid())
                  and r.seller_id = marketplace_ratings.seller_id
                  and r.status = 'completed')
  );

-- -------------------------------------------------- marketplace_reports
-- One report per user per listing (PK). Write-only for clients: no
-- select grant, so reporters are never identifiable, and nobody can
-- report their own listing.
create table public.marketplace_reports (
  listing_id uuid not null references public.marketplace_listings (id)
    on delete cascade,
  reporter_id uuid not null references public.profiles (id)
    on delete cascade,
  reason text not null default 'other'
    check (reason in ('integrity', 'copyright', 'inaccurate',
                      'unsafe', 'other')),
  created_at timestamptz not null default now(),
  primary key (listing_id, reporter_id)
);

alter table public.marketplace_reports enable row level security;
revoke all on public.marketplace_reports from anon, authenticated;
grant insert (listing_id, reporter_id, reason)
  on public.marketplace_reports to authenticated;
-- Deliberately NO select/update/delete grant or policy for clients:
-- moderation reads via the service role / dashboard.

create policy "marketplace_reports: signed-in reports others listing"
  on public.marketplace_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and exists (select 1 from public.marketplace_listings l
                where l.id = marketplace_reports.listing_id
                  and not l.is_sample
                  and l.seller_id <> (select auth.uid()))
  );

-- Maintain the auto-hide counter. Security definer so the increment
-- lands even though clients have no grant on report_count; the PK
-- above guarantees one increment per distinct reporter, so 3 reports
-- always means 3 different signed-in users (migration 6 pattern).
create or replace function private.bump_marketplace_report_count()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.marketplace_listings
  set report_count = report_count + 1
  where id = new.listing_id;
  return new;
end;
$$;
revoke all on function private.bump_marketplace_report_count() from public;
grant execute on function private.bump_marketplace_report_count()
  to authenticated;

create trigger trg_marketplace_reports_bump
  after insert on public.marketplace_reports
  for each row execute function private.bump_marketplace_report_count();

-- ------------------------------------------------------ earnings ledger
-- What completed marketplace sales WOULD pay out once payments launch:
-- gross, the published 10% platform commission (rounded per request,
-- matching logic.js commissionSplit), and the seller's 90%. Pending =
-- accepted-but-not-completed gross. Pinned to auth.uid(); there is no
-- parameter to point it at anyone else (my_profile pattern). This is
-- a ledger, not a payout — no money has moved.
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
  select
    coalesce(sum(price_cents) filter (where status = 'completed'), 0),
    coalesce(sum(round(price_cents::numeric / 10)::bigint)
             filter (where status = 'completed'), 0),
    coalesce(sum(price_cents) filter (where status = 'completed'), 0)
      - coalesce(sum(round(price_cents::numeric / 10)::bigint)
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

-- ---------------------------------------------------------------- indexes
-- Public browse: only visible rows, filterable the way the UI filters
-- (college / subject / course code, newest first), plus type chips.
create index marketplace_listings_public_idx
  on public.marketplace_listings
    (college, subject, course_code, created_at desc)
  where active and report_count < 3;
create index marketplace_listings_type_idx
  on public.marketplace_listings (listing_type, created_at desc)
  where active and report_count < 3;
create index marketplace_listings_college_lower_idx
  on public.marketplace_listings (lower(college), created_at desc)
  where active and report_count < 3;
-- Seller dashboard ("my listings"), ordered as the UI reads them.
create index marketplace_listings_seller_idx
  on public.marketplace_listings (seller_id, created_at desc);

-- Buyer/seller inboxes by status; listing lookup for moderation.
create index marketplace_requests_buyer_status_idx
  on public.marketplace_requests (buyer_id, status, created_at desc);
create index marketplace_requests_seller_status_idx
  on public.marketplace_requests (seller_id, status, created_at desc);
create index marketplace_requests_listing_idx
  on public.marketplace_requests (listing_id);

-- Seller reputation reads; buyer history.
create index marketplace_ratings_seller_created_idx
  on public.marketplace_ratings (seller_id, created_at desc);
create index marketplace_ratings_buyer_idx
  on public.marketplace_ratings (buyer_id);

-- Moderation queue: reported listings, newest report first.
create index marketplace_reports_listing_created_idx
  on public.marketplace_reports (listing_id, created_at desc);

-- ------------------------------------------------------------- seed data
-- Labeled SAMPLE listings: fictional scholars showing how the
-- marketplace looks, across colleges/courses/types, one free.
-- is_sample = true, no seller account; the UI labels them and they
-- cannot be requested (insert policy requires not is_sample).
-- Idempotent: re-running inserts nothing twice (title + is_sample
-- guard). Safe to delete when real listings exist:
--   delete from public.marketplace_listings where is_sample;
insert into public.marketplace_listings
  (display_name, college, course_code, subject, title, description,
   listing_type, price_cents, format, active, is_sample,
   own_work_attested, integrity_attested)
select v.display_name, v.college, v.course_code, v.subject, v.title,
       v.description, v.listing_type, v.price_cents, v.format,
       true, true, true, true
from (values
  ('Maya R. (sample scholar)', 'Georgia State University', 'MATH 2211',
   'Mathematics',
   'Calculus I weekly tutoring — limits to integrals (sample)',
   'Sample listing: one-hour sessions working through problem sets together, step by step. Bring your questions; we solve them together, never for you.',
   'tutoring', 2000, 'both'),
  ('Devon K. (sample scholar)', 'Georgia Institute of Technology',
   'CS 1331', 'Computer Science',
   'My CS 1331 lecture notes, cleaned up (sample)',
   'Sample listing: my own typed notes from last term with worked examples and the mistakes I made so you can skip them.',
   'notes', 800, 'online'),
  ('Priya S. (sample scholar)', 'University of Georgia', 'BIOL 1107',
   'Biology',
   'BIOL 1107 final study guide + practice questions (sample)',
   'Sample listing: a study guide I built from the syllabus with original practice questions and an answer key with explanations.',
   'study_guide', 1200, 'online'),
  ('Marcus L. (sample scholar)', 'Arizona State University', 'ENG 102',
   'English',
   'Essay structure help — outline and feedback (sample)',
   'Sample listing: I help you plan your own essay and give feedback on your draft. I never write it for you.',
   'project_help', 1500, 'online'),
  ('Sana A. (sample scholar)', 'Spelman College', 'CHEM 111',
   'Chemistry',
   'Gen Chem problem-solving sessions (sample)',
   'Sample listing: small-group sessions on stoichiometry and equilibrium, on campus near the science center.',
   'tutoring', 1800, 'on_campus'),
  ('Jordan T. (sample scholar)', 'Howard University', 'ECON 001',
   'Economics',
   'Free intro economics notes for first-years (sample)',
   'Sample listing: free starter notes I wish I had in week one — supply, demand, and how to read the graphs.',
   'notes', 0, 'online')
) as v(display_name, college, course_code, subject, title, description,
       listing_type, price_cents, format)
where not exists (
  select 1 from public.marketplace_listings l
  where l.is_sample and l.title = v.title
);
