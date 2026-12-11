-- Marketplace extras demo seed (v1.27): labeled sample rentals,
-- roommate profiles and accommodation listings (is_sample, no
-- owner — never requestable, never real students or real rooms),
-- plus demo-member rows for Jordan Ellis (college) and Priya
-- Nair so flows can be seen working. Roommate/accommodation
-- samples are still adults-only in RLS. Idempotent.
-- Apply: supabase.py query --ref <ref> --file tools/seed-extras-demo.sql

begin;

delete from public.extras_reports where reporter_id in
  (select id from public.profiles where is_demo);
delete from public.rental_requests
 where renter_id in (select id from public.profiles where is_demo)
    or owner_id in (select id from public.profiles where is_demo);
delete from public.rental_listings
 where is_sample or seller_id in
  (select id from public.profiles where is_demo);
delete from public.roommate_interests
 where from_id in (select id from public.profiles where is_demo)
    or to_id in (select id from public.profiles where is_demo);
delete from public.roommate_profiles
 where is_sample or profile_id in
  (select id from public.profiles where is_demo);
delete from public.accommodation_interests
 where requester_id in (select id from public.profiles where is_demo)
    or poster_id in (select id from public.profiles where is_demo);
delete from public.accommodation_listings
 where is_sample or poster_id in
  (select id from public.profiles where is_demo);
delete from public.saved_deals
 where profile_id in (select id from public.profiles where is_demo);

-- Sample rentals (labeled, non-requestable).
insert into public.rental_listings
  (seller_id, display_name, college, kind, title, description,
   price_cents, period, deposit_cents, avail_from, avail_to,
   is_sample, own_item_attested)
values
  (null, 'Sample student', 'Georgia State University', 'calculator',
   'TI-84 Plus for exam week (sample)',
   'Sample listing: graphing calculator, fresh batteries, meet on campus.',
   500, 'week', 4000, current_date, current_date + 60, true, true),
  (null, 'Sample student', 'Georgia State University', 'textbook',
   'Calculus textbook for the semester (sample)',
   'Sample listing: clean copy, no highlighting in problem sets.',
   2500, 'semester', 6000, current_date, current_date + 120,
   true, true),
  (null, 'Sample student', 'Georgia Tech', 'dorm_item',
   'Mini fridge for the term (sample)',
   'Sample listing: dorm-size fridge, cleaned and defrosted.',
   1500, 'semester', 5000, current_date, current_date + 90,
   true, true);

-- Jordan (demo college student): one real-shaped rental + saved deal.
insert into public.rental_listings
  (seller_id, display_name, college, kind, title, description,
   price_cents, period, deposit_cents, avail_from, avail_to,
   own_item_attested)
select p.id, p.display_name, 'Georgia State University', 'calculator',
       'Scientific calculator (demo)',
       'Demo listing from the pilot community — request flow works end to end.',
       300, 'week', 2000, current_date, current_date + 45, true
  from public.profiles p
 where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.saved_deals (profile_id, deal_id)
select p.id, 'github-student-pack' from public.profiles p
 where p.is_demo and p.display_name = 'Jordan Ellis'
on conflict do nothing;

-- Sample roommate profiles (adults-only board; labeled samples).
insert into public.roommate_profiles
  (profile_id, display_name, college, budget_min_cents,
   budget_max_cents, move_in, sleep_schedule, cleanliness, guests,
   study_at_home, about, looking, is_sample)
values
  (null, 'Sample student', 'Georgia State University', 60000, 85000,
   current_date + 30, 'early', 'tidy', 'rarely', true,
   'Sample profile: quiet weeknights, shared cooking on Sundays.',
   true, true),
  (null, 'Sample student', 'Georgia Tech', 70000, 95000,
   current_date + 45, 'night_owl', 'moderate', 'sometimes', false,
   'Sample profile: library studier, weekend hiker, plant keeper.',
   true, true);

-- Priya (demo): roommate profile so matching can be seen.
insert into public.roommate_profiles
  (profile_id, display_name, college, budget_min_cents,
   budget_max_cents, move_in, sleep_schedule, cleanliness, guests,
   study_at_home, about, looking)
select p.id, p.display_name, 'Georgia State University', 65000, 90000,
       current_date + 35, 'flexible', 'tidy', 'sometimes', true,
       'Demo profile: grad-track senior, early classes, tidy kitchen.',
       true
  from public.profiles p
 where p.is_demo and p.display_name = 'Priya Nair'
on conflict (profile_id) do nothing;

-- Sample accommodation (coarse area only, labeled, not contactable).
insert into public.accommodation_listings
  (poster_id, display_name, college, kind, area_label, price_cents,
   avail_from, avail_to, furnished, utilities_included, description,
   is_sample, right_to_list_attested)
values
  (null, 'Sample student', 'Georgia State University', 'sublet',
   'Near campus — downtown side (sample)', 75000,
   current_date + 14, current_date + 120, true, true,
   'Sample listing: one room in a shared student apartment. Exact address is never public.',
   true, true),
  (null, 'Sample student', 'Georgia Tech', 'room',
   'Near campus — west side (sample)', 85000,
   current_date + 30, current_date + 180, true, false,
   'Sample listing: furnished room, shared kitchen, lease allows sublet.',
   true, true);

commit;
