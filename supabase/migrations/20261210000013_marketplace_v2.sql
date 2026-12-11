-- ClassCircle v1.9.0 (Dec 10, 2026): Marketplace v2.
--
-- Owner: marketplace looked dummy, unclear what it offers. This
-- migration backs the category map in docs/MARKETPLACE.md:
--   Learn    tutoring, tutoring_pack, notes, study_guide,
--            practice_pack, project_help, essay_feedback
--   Services resume_review, career_prep, language_practice,
--            translation, music_lessons, art_lessons,
--            creative_services, event_services, moving_help,
--            research_help
--   Stuff    used_book, materials, dorm_stuff, furniture,
--            bike_scooter, regalia, free_giveaway
-- Excluded by construction (no type exists): completed assignments,
-- exam answers, meal-swipe resale, ticket scalping, anything
-- violating college policy/law (docs/MARKETPLACE.md).
--
-- Plus: category column derived by trigger from listing_type (never
-- client-chosen), tutoring bundles (pack_sessions), a wanted board
-- (demand capture with responses), and favorites/watchlist.
-- Safety model unchanged: RLS everywhere, minors cannot sell, minor
-- buyers/posters need guardian consent, contact stays in-app,
-- report/auto-hide, ratings only from completed requests, earnings
-- ledger honesty (no money moves yet). Scale: indexes with tables,
-- plain-column public policies, (select auth.uid()) initplan form.

-- ------------------------------------------------- taxonomy extension
alter table public.marketplace_listings
  drop constraint if exists marketplace_listings_listing_type_check;
alter table public.marketplace_listings
  add constraint marketplace_listings_listing_type_check
  check (listing_type in (
    'tutoring','tutoring_pack','notes','study_guide','practice_pack',
    'project_help','essay_feedback',
    'resume_review','career_prep','language_practice','translation',
    'music_lessons','art_lessons','creative_services','event_services',
    'moving_help','research_help',
    'used_book','materials','dorm_stuff','furniture','bike_scooter',
    'regalia','free_giveaway'));

alter table public.marketplace_listings
  add column if not exists category text
    check (category in ('learn','services','stuff'));
alter table public.marketplace_listings
  add column if not exists pack_sessions int
    check (pack_sessions is null or pack_sessions between 2 and 20);
alter table public.marketplace_listings
  drop constraint if exists marketplace_listings_pack_sessions_type;
alter table public.marketplace_listings
  add constraint marketplace_listings_pack_sessions_type
  check (pack_sessions is null or listing_type = 'tutoring_pack');

-- Category is derived, never client-chosen: the trigger overwrites
-- whatever a client sends, so taxonomy cannot drift from the type.
create or replace function private.sync_marketplace_category()
returns trigger
language plpgsql set search_path = public
as $$
begin
  new.category := case
    when new.listing_type in ('tutoring','tutoring_pack','notes',
      'study_guide','practice_pack','project_help','essay_feedback')
      then 'learn'
    when new.listing_type in ('resume_review','career_prep',
      'language_practice','translation','music_lessons','art_lessons',
      'creative_services','event_services','moving_help',
      'research_help')
      then 'services'
    else 'stuff'
  end;
  return new;
end;
$$;
revoke all on function private.sync_marketplace_category() from public;
grant execute on function private.sync_marketplace_category()
  to authenticated;

drop trigger if exists trg_marketplace_listings_category
  on public.marketplace_listings;
create trigger trg_marketplace_listings_category
  before insert or update of listing_type
  on public.marketplace_listings
  for each row execute function private.sync_marketplace_category();

-- Backfill existing rows through the same derivation.
update public.marketplace_listings set listing_type = listing_type
where category is null;

grant select (category, pack_sessions)
  on public.marketplace_listings to anon, authenticated;
grant insert (pack_sessions) on public.marketplace_listings
  to authenticated;
grant update (pack_sessions) on public.marketplace_listings
  to authenticated;
-- No client grant on category writes: trigger-owned.

create index if not exists marketplace_listings_category_idx
  on public.marketplace_listings (category, created_at desc)
  where active and report_count < 3;

-- ------------------------------------------------------ wanted board
-- Demand capture: a buyer posts what they need; adult sellers
-- respond inside ClassCircle. Minors may post only with guardian
-- consent on record (poster_ok trigger flag, plain-column public
-- policy); a minor's post may only be answered by a verified
-- student. Samples labeled, non-respondable.
create table public.marketplace_wanted (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid references public.profiles (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  college text not null
    check (char_length(btrim(college)) between 1 and 160),
  category text not null default 'learn'
    check (category in ('learn','services','stuff')),
  subject text check (char_length(btrim(subject)) <= 80),
  course_code text check (char_length(btrim(course_code)) <= 40),
  title text not null
    check (char_length(btrim(title)) between 1 and 160),
  description text check (char_length(btrim(description)) <= 1000),
  budget_cents int check (budget_cents is null
    or (budget_cents >= 0 and budget_cents <= 50000)),
  format text not null default 'both'
    check (format in ('online','on_campus','both')),
  status text not null default 'open'
    check (status in ('open','fulfilled','closed')),
  is_sample boolean not null default false,
  poster_ok boolean not null default false,
  report_count int not null default 0 check (report_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_sample and buyer_id is null)
         or (not is_sample and buyer_id is not null)),
  check (not is_sample or display_name is not null),
  check (title !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (description is null
         or description !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);

alter table public.marketplace_wanted enable row level security;
revoke all on public.marketplace_wanted from anon, authenticated;
grant select (id, buyer_id, display_name, college, category, subject,
              course_code, title, description, budget_cents, format,
              status, is_sample, created_at, updated_at)
  on public.marketplace_wanted to anon, authenticated;
grant insert (buyer_id, display_name, college, category, subject,
              course_code, title, description, budget_cents, format)
  on public.marketplace_wanted to authenticated;
grant update (title, description, budget_cents, format, status,
              updated_at)
  on public.marketplace_wanted to authenticated;
grant delete on public.marketplace_wanted to authenticated;

create policy "marketplace_wanted: public read open ok"
  on public.marketplace_wanted for select to anon, authenticated
  using (status = 'open' and report_count < 3
         and (is_sample or poster_ok));
create policy "marketplace_wanted: owner reads own"
  on public.marketplace_wanted for select to authenticated
  using (buyer_id = (select auth.uid()));
create policy "marketplace_wanted: poster creates own with gate"
  on public.marketplace_wanted for insert to authenticated
  with check (
    buyer_id = (select auth.uid())
    and not is_sample
    and status = 'open'
    and report_count = 0
    and exists (select 1 from private.profile_flags(auth.uid()) f
                where (not f.is_minor or f.guardian_consent))
  );
create policy "marketplace_wanted: owner updates own"
  on public.marketplace_wanted for update to authenticated
  using (buyer_id = (select auth.uid()))
  with check (buyer_id = (select auth.uid()) and not is_sample);
create policy "marketplace_wanted: owner deletes own"
  on public.marketplace_wanted for delete to authenticated
  using (buyer_id = (select auth.uid()));

create or replace function private.sync_wanted_poster_ok()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.is_sample then
    new.poster_ok := true;
  else
    select coalesce((not p.is_minor) or p.guardian_consent, false)
      into new.poster_ok
    from public.profiles p where p.id = new.buyer_id;
    new.poster_ok := coalesce(new.poster_ok, false);
  end if;
  return new;
end;
$$;
revoke all on function private.sync_wanted_poster_ok() from public;
grant execute on function private.sync_wanted_poster_ok()
  to authenticated;

create trigger trg_marketplace_wanted_poster_ok
  before insert or update of buyer_id, is_sample
  on public.marketplace_wanted
  for each row execute function private.sync_wanted_poster_ok();
create trigger trg_marketplace_wanted_touch
  before update on public.marketplace_wanted
  for each row execute function private.touch_updated_at();

create index marketplace_wanted_public_idx
  on public.marketplace_wanted (college, category, created_at desc)
  where status = 'open' and report_count < 3;
create index marketplace_wanted_buyer_idx
  on public.marketplace_wanted (buyer_id, created_at desc);

-- Wanted responses: adult sellers only; minor poster only answered
-- by verified students; parties-only read; no contact details.
create table public.marketplace_wanted_responses (
  id uuid primary key default gen_random_uuid(),
  wanted_id uuid not null references public.marketplace_wanted (id)
    on delete cascade,
  seller_id uuid not null references public.profiles (id)
    on delete cascade,
  buyer_id uuid not null references public.profiles (id)
    on delete cascade,
  message text not null
    check (char_length(btrim(message)) between 1 and 500),
  price_cents int check (price_cents is null
    or (price_cents >= 0 and price_cents <= 50000)),
  created_at timestamptz not null default now(),
  check (seller_id <> buyer_id),
  check (message !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.marketplace_wanted_responses
  enable row level security;
revoke all on public.marketplace_wanted_responses
  from anon, authenticated;
grant select, delete on public.marketplace_wanted_responses
  to authenticated;
grant insert (wanted_id, seller_id, buyer_id, message, price_cents)
  on public.marketplace_wanted_responses to authenticated;

create policy "wanted_responses: parties read"
  on public.marketplace_wanted_responses for select to authenticated
  using (seller_id = (select auth.uid())
         or buyer_id = (select auth.uid()));
create policy "wanted_responses: adult seller responds with gate"
  on public.marketplace_wanted_responses for insert to authenticated
  with check (
    seller_id = (select auth.uid())
    and exists (select 1 from private.profile_flags(auth.uid()) s
                where not s.is_minor)
    and exists (select 1 from public.marketplace_wanted w
                where w.id = wanted_id
                  and w.buyer_id = marketplace_wanted_responses.buyer_id
                  and w.status = 'open'
                  and not w.is_sample
                  and w.report_count < 3)
    and exists (select 1 from private.profile_flags(buyer_id) b
                join private.profile_flags(auth.uid()) s on true
                where (not b.is_minor or s.verified_student))
  );
create policy "wanted_responses: seller withdraws own"
  on public.marketplace_wanted_responses for delete to authenticated
  using (seller_id = (select auth.uid()));

create index marketplace_wanted_responses_wanted_idx
  on public.marketplace_wanted_responses (wanted_id, created_at desc);
create index marketplace_wanted_responses_seller_idx
  on public.marketplace_wanted_responses (seller_id, created_at desc);
create index marketplace_wanted_responses_buyer_idx
  on public.marketplace_wanted_responses (buyer_id, created_at desc);

-- --------------------------------------------------------- favorites
create table public.marketplace_favorites (
  user_id uuid not null references public.profiles (id)
    on delete cascade,
  listing_id uuid not null references public.marketplace_listings (id)
    on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
alter table public.marketplace_favorites enable row level security;
revoke all on public.marketplace_favorites from anon, authenticated;
grant select, insert, delete on public.marketplace_favorites
  to authenticated;
create policy "marketplace_favorites: own rows"
  on public.marketplace_favorites for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create index marketplace_favorites_listing_idx
  on public.marketplace_favorites (listing_id);

-- ------------------------------------------------------------- seeds
-- Labeled samples across the new categories so the marketplace
-- demos alive. Idempotent by title guard; safe to delete:
--   delete from public.marketplace_listings where is_sample;
insert into public.marketplace_listings
  (display_name, college, course_code, subject, title, description,
   listing_type, price_cents, pack_sessions, format, active, is_sample,
   own_work_attested, integrity_attested)
select v.display_name, v.college, v.course_code, v.subject, v.title,
       v.description, v.listing_type, v.price_cents, v.pack_sessions,
       v.format, true, true, true, true
from (values
  ('Maya R. (sample scholar)', 'Georgia State University', 'MATH 2212',
   'Mathematics', 'Calculus II exam-season pack — 4 sessions (sample)',
   'Sample listing: four one-hour sessions across the month before your final, problem sets worked together step by step.',
   'tutoring_pack', 7000, 4, 'both'),
  ('Devon K. (sample scholar)', 'Georgia Institute of Technology',
   'CS 1332', 'Computer Science',
   'Data structures practice pack — 60 original questions (sample)',
   'Sample listing: original practice questions I wrote with explained answers. Not copied from any exam.',
   'practice_pack', 1000, null, 'online'),
  ('Priya S. (sample scholar)', 'University of Georgia', null,
   'English', 'Peer essay feedback — structure and voice (sample)',
   'Sample listing: honest feedback on your own draft. I never write or rewrite it for you.',
   'essay_feedback', 1200, null, 'online'),
  ('Marcus L. (sample scholar)', 'Arizona State University', null,
   'Career', 'Resume + LinkedIn review by a senior (sample)',
   'Sample listing: line-by-line feedback and a stronger summary, based on three internship cycles.',
   'resume_review', 1500, null, 'online'),
  ('Sana A. (sample scholar)', 'Spelman College', null,
   'Career', 'Mock interview practice — behavioral + case (sample)',
   'Sample listing: two mock rounds with feedback. Prep only; no referrals promised.',
   'career_prep', 2000, null, 'online'),
  ('Jordan T. (sample scholar)', 'Howard University', 'SPAN 200',
   'Languages', 'Spanish conversation practice, weekly (sample)',
   'Sample listing: relaxed conversation hours with a fluent speaker. All levels welcome.',
   'language_practice', 1000, null, 'both'),
  ('Aisha B. (sample scholar)', 'Georgia State University', null,
   'Music', 'Beginner piano lessons on campus (sample)',
   'Sample listing: 45-minute lessons in the music building practice rooms.',
   'music_lessons', 1800, null, 'on_campus'),
  ('Leo M. (sample scholar)', 'New York University', null,
   'Design', 'Club poster + social graphics design (sample)',
   'Sample listing: poster and three social templates for your club event, delivered as editable files.',
   'creative_services', 2500, null, 'online'),
  ('Nia W. (sample scholar)', 'Howard University', null,
   'Events', 'Event photography for club nights (sample)',
   'Sample listing: two hours of coverage, edited gallery within a week.',
   'event_services', 4000, null, 'on_campus'),
  ('Sam O. (sample scholar)', 'Ohio State University', null,
   'Campus life', 'Move-out help — lifting, packing, hauling (sample)',
   'Sample listing: two students, two hours, daytime on-campus moves.',
   'moving_help', 3000, null, 'on_campus'),
  ('Elena V. (sample scholar)', 'UCLA', 'CHEM 14A',
   'Chemistry', 'General Chemistry textbook, like new (sample)',
   'Sample listing: current edition, no highlighting, pickup near the science library.',
   'used_book', 3500, null, 'on_campus'),
  ('Chris D. (sample scholar)', 'University of Central Florida', null,
   'Dorm', 'Mini fridge + desk lamp bundle (sample)',
   'Sample listing: graduating senior passing on dorm essentials, pickup this week.',
   'furniture', 4500, null, 'on_campus'),
  ('Fatima H. (sample scholar)', 'Kennesaw State University', null,
   'Transport', 'Campus bike with lock, tuned up (sample)',
   'Sample listing: reliable commuter bike, new brakes, lock included.',
   'bike_scooter', 8000, null, 'on_campus'),
  ('Grace L. (sample scholar)', 'Spelman College', null,
   'Graduation', 'Cap and gown, worn once (sample)',
   'Sample listing: check your college regalia rules first; pickup on campus.',
   'regalia', 2000, null, 'on_campus'),
  ('Tom R. (sample scholar)', 'Georgia Institute of Technology', null,
   'Research', 'Literature-search help for your project (sample)',
   'Sample listing: I help you find and organize sources following your course rules. Your analysis stays yours.',
   'research_help', 1600, null, 'online')
) as v(display_name, college, course_code, subject, title, description,
       listing_type, price_cents, pack_sessions, format)
where not exists (
  select 1 from public.marketplace_listings l
  where l.is_sample and l.title = v.title
);

insert into public.marketplace_wanted
  (display_name, college, category, subject, course_code, title,
   description, budget_cents, format, status, is_sample)
select v.display_name, v.college, v.category, v.subject, v.course_code,
       v.title, v.description, v.budget_cents, v.format, 'open', true
from (values
  ('Alex P. (sample student)', 'Georgia State University', 'learn',
   'Mathematics', 'MATH 2211', 'Need Calculus I help before midterm (sample)',
   'Sample wanted post: stuck on limits and derivatives, looking for two sessions this week.',
   4000, 'both'),
  ('Ruth N. (sample student)', 'Howard University', 'stuff',
   'Biology', 'BIOL 101', 'Looking for used Biology textbook (sample)',
   'Sample wanted post: any clean copy of the current edition.',
   3000, 'on_campus'),
  ('Ken J. (sample student)', 'Arizona State University', 'services',
   'Career', null, 'Want a resume review before career fair (sample)',
   'Sample wanted post: junior, first internship hunt.',
   1500, 'online'),
  ('Mia S. (sample student)', 'UCLA', 'stuff',
   'Dorm', null, 'Free or cheap desk chair wanted (sample)',
   'Sample wanted post: moving into a new dorm room.',
   0, 'on_campus')
) as v(display_name, college, category, subject, course_code, title,
       description, budget_cents, format)
where not exists (
  select 1 from public.marketplace_wanted w
  where w.is_sample and w.title = v.title
);
