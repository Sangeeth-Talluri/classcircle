-- ClassCircle seed data: SAMPLE tutor listings mirroring data/tutors.json.
-- These are fictional, labeled is_sample = true, and carry no account.
-- They exist so a fresh Supabase project shows the same directory the
-- static app shows today. Delete them when real verified tutors arrive:
--   delete from public.tutor_listings where is_sample;

insert into public.tutor_listings
  (display_name, subject, level, rate_band, active, is_sample)
values
  ('Dr. Rivera (sample)', 'Calculus', 'both', '$$', true, true),
  ('Dr. Rivera (sample)', 'Statistics', 'both', '$$', true, true)
on conflict do nothing;
