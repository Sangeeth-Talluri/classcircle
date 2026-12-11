-- Tutors & Mentors demo seed (v1.22): availability windows +
-- exceptions, bookings in every state, a group session with
-- reserved seats, bundle packages and credential verification
-- states for labeled demo members (profiles.is_demo, badged in
-- the UI — never real students), so booking can be seen working
-- end to end. Idempotent: clears prior tutor rows for demo
-- profiles, then re-inserts with dates relative to now.
-- Apply: supabase.py query --ref <ref> --file tools/seed-tutors-demo.sql

begin;

delete from public.group_tutoring_joins where student_id in
  (select id from public.profiles where is_demo);
delete from public.group_tutoring_sessions where tutor_id in
  (select id from public.profiles where is_demo);
delete from public.session_ratings where student_id in
  (select id from public.profiles where is_demo)
  or tutor_id in (select id from public.profiles where is_demo);
delete from public.session_requests where student_id in
  (select id from public.profiles where is_demo)
  or tutor_id in (select id from public.profiles where is_demo);
delete from public.tutor_packages where tutor_id in
  (select id from public.profiles where is_demo);
delete from public.tutor_availability_exceptions where tutor_id in
  (select id from public.profiles where is_demo);
delete from public.tutor_availability where tutor_id in
  (select id from public.profiles where is_demo);
delete from public.tutor_verifications where profile_id in
  (select id from public.profiles where is_demo);

-- Weekly windows (weekday: 0=Sunday .. 6=Saturday).
insert into public.tutor_availability
  (tutor_id, weekday, start_time, end_time, timezone)
select p.id, d.weekday, d.start_time, d.end_time, 'America/New_York'
from public.profiles p
join (values
  ('Marcus Lee', 1, time '16:00', time '19:00'),
  ('Marcus Lee', 3, time '16:00', time '19:00'),
  ('Marcus Lee', 5, time '15:00', time '18:00'),
  ('Priya Nair', 2, time '17:00', time '20:00'),
  ('Priya Nair', 4, time '17:00', time '20:00'),
  ('Priya Nair', 6, time '10:00', time '13:00'),
  ('Sofia Ramirez', 1, time '18:00', time '21:00'),
  ('Sofia Ramirez', 4, time '18:00', time '21:00'),
  ('Aisha Khan', 2, time '15:00', time '18:00'),
  ('Aisha Khan', 6, time '11:00', time '14:00'),
  ('Grace Kim', 3, time '17:00', time '19:00'),
  ('Grace Kim', 0, time '14:00', time '17:00')
) as d(name, weekday, start_time, end_time)
  on p.display_name = d.name
where p.is_demo;

-- Exceptions: Marcus is out tomorrow (all day); Priya adds extra
-- hours this coming Sunday.
insert into public.tutor_availability_exceptions
  (tutor_id, exception_date, kind, note)
select p.id, (current_date + 1), 'unavailable', 'Demo: exam day'
from public.profiles p
where p.is_demo and p.display_name = 'Marcus Lee';

insert into public.tutor_availability_exceptions
  (tutor_id, exception_date, kind, start_time, end_time, note)
select p.id,
  current_date + ((7 - extract(dow from current_date)::int) % 7 + 7),
  'extra', time '14:00', time '16:00', 'Demo: extra Sunday hours'
from public.profiles p
where p.is_demo and p.display_name = 'Priya Nair';

-- Bundle packages.
insert into public.tutor_packages
  (tutor_id, listing_id, title, sessions_count, price_cents)
select p.id, l.id, '4-session mathematics pack (demo)', 4, 8000
from public.profiles p
join public.tutor_listings l on l.profile_id = p.id and l.active
where p.is_demo and p.display_name = 'Marcus Lee'
limit 1;

insert into public.tutor_packages
  (tutor_id, listing_id, title, sessions_count, price_cents)
select p.id, l.id, '6-session chemistry pack (demo)', 6, 11000
from public.profiles p
join public.tutor_listings l on l.profile_id = p.id and l.active
where p.is_demo and p.display_name = 'Priya Nair'
limit 1;

-- Credential verification states: Sofia approved (badge shows,
-- still badged as a demo member), Marcus pending review.
insert into public.tutor_verifications
  (profile_id, qualification, institution, subject_area, status,
   reviewer_note, reviewed_at)
select p.id, 'BSc Computer Science (demo credential)',
  'Georgia Institute of Technology', 'Computer Science', 'approved',
  'Demo approval so the verified badge can be seen.', now()
from public.profiles p
where p.is_demo and p.display_name = 'Sofia Ramirez';

insert into public.tutor_verifications
  (profile_id, qualification, institution, subject_area, status)
select p.id, 'BSc Mathematics (demo credential)',
  'Georgia State University', 'Mathematics', 'pending'
from public.profiles p
where p.is_demo and p.display_name = 'Marcus Lee';

-- Bookings: confirmed upcoming (Jordan with Marcus, campus place),
-- requested (Daniel with Sofia), completed with notes (Maya with
-- Priya) so history + rating prompt are visible.
insert into public.session_requests
  (student_id, tutor_id, listing_id, subject, message, proposed_time,
   duration_min, rate_cents, status, location_kind, location_label)
select s.id, t.id, l.id, 'Mathematics',
  'Demo booking: limits and derivatives before the quiz.',
  now() + interval '2 days', 60, 2500, 'accepted', 'campus',
  'Library, main floor'
from public.profiles s, public.profiles t
join public.tutor_listings l on l.profile_id = t.id and l.active
where s.is_demo and s.display_name = 'Jordan Ellis'
  and t.is_demo and t.display_name = 'Marcus Lee'
limit 1;

insert into public.session_requests
  (student_id, tutor_id, listing_id, subject, message, proposed_time,
   duration_min, rate_cents, status, location_kind)
select s.id, t.id, l.id, 'Computer Science',
  'Demo request: recursion finally clicks, hopefully.',
  now() + interval '3 days', 60, 2800, 'requested', 'online'
from public.profiles s, public.profiles t
join public.tutor_listings l on l.profile_id = t.id and l.active
where s.is_demo and s.display_name = 'Daniel Park'
  and t.is_demo and t.display_name = 'Sofia Ramirez'
limit 1;

insert into public.session_requests
  (student_id, tutor_id, listing_id, subject, message, proposed_time,
   duration_min, rate_cents, status, location_kind, location_label,
   tutor_notes)
select s.id, t.id, l.id, 'Chemistry',
  'Demo completed session: stoichiometry practice.',
  now() - interval '2 days', 60, 2200, 'completed', 'campus',
  'Science building, study room',
  'Covered mole ratios and limiting reactants. Practice: chapter 4 problems 1-10.'
from public.profiles s, public.profiles t
join public.tutor_listings l on l.profile_id = t.id and l.active
where s.is_demo and s.display_name = 'Maya Chen'
  and t.is_demo and t.display_name = 'Priya Nair'
limit 1;

-- Group sessions: Sofia hosts an upcoming CS group with two seats
-- reserved; Marcus ran a completed maths group (ledger value).
insert into public.group_tutoring_sessions
  (tutor_id, display_name, subject, topic, description, starts_at,
   duration_min, capacity, price_per_seat_cents, location_kind,
   meeting_url, status)
select p.id, p.display_name, 'Computer Science',
  'Recursion and trees, together (demo)',
  'Worked examples, then pairs solve one problem each. Bring a laptop.',
  now() + interval '4 days', 90, 6, 1000, 'online',
  'https://meet.example.com/classcircle-demo', 'published'
from public.profiles p
where p.is_demo and p.display_name = 'Sofia Ramirez';

insert into public.group_tutoring_joins
  (group_session_id, student_id, status, price_cents)
select g.id, p.id, 'joined', 1000
from public.group_tutoring_sessions g
join public.profiles p
  on p.is_demo and p.display_name in ('Jordan Ellis', 'Daniel Park')
where g.topic = 'Recursion and trees, together (demo)'
on conflict (group_session_id, student_id) do nothing;

insert into public.group_tutoring_sessions
  (tutor_id, display_name, subject, topic, description, starts_at,
   duration_min, capacity, price_per_seat_cents, location_kind,
   location_label, status)
select p.id, p.display_name, 'Mathematics',
  'Calculus problem-set clinic (demo)',
  'Bring one attempted problem; we solve the pattern together.',
  now() - interval '1 day', 60, 8, 800, 'campus',
  'Library, main floor', 'completed'
from public.profiles p
where p.is_demo and p.display_name = 'Marcus Lee';

insert into public.group_tutoring_joins
  (group_session_id, student_id, status, price_cents)
select g.id, p.id, 'joined', 800
from public.group_tutoring_sessions g
join public.profiles p
  on p.is_demo and p.display_name in ('Maya Chen', 'Ethan Brooks',
                                     'Zoe Carter')
where g.topic = 'Calculus problem-set clinic (demo)'
on conflict (group_session_id, student_id) do nothing;

commit;
