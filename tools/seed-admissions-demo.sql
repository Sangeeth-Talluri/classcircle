-- Admissions extras demo seed (v1.23): Maya Chen (labeled demo
-- high-school senior, badged in the UI — never a real student)
-- gets tracked scholarships with verified-style deadlines, a
-- primary resume, recommenders in every state, saved interview
-- practice and two aid offers to compare, so the whole pillar can
-- be seen working end to end. Idempotent: clears prior admissions
-- rows for demo profiles, then re-inserts with dates relative to
-- now. Amounts/deadlines here are demo rows, not program facts.
-- Apply: supabase.py query --ref <ref> --file tools/seed-admissions-demo.sql

begin;

delete from public.saved_scholarships where profile_id in
  (select id from public.profiles where is_demo);
delete from public.interview_practice where profile_id in
  (select id from public.profiles where is_demo);
delete from public.student_resumes where profile_id in
  (select id from public.profiles where is_demo);
delete from public.recommenders where profile_id in
  (select id from public.profiles where is_demo);
delete from public.aid_offers where profile_id in
  (select id from public.profiles where is_demo);

-- Maya: tracked scholarships (statuses + near deadlines so the
-- calendar/reminders show them).
insert into public.saved_scholarships
  (profile_id, scholarship_id, scholarship_name, status, deadline,
   amount_label, official_url, notes)
select p.id, v.scholarship_id, v.scholarship_name, v.status,
       (current_date + v.days), v.amount_label, v.official_url,
       v.notes
from public.profiles p
join (values
  ('dell-scholars', 'Dell Scholars Program', 'applying', 12,
   'Typically $20,000 plus support services — verify',
   'https://www.dellscholars.org/',
   'Demo row: essay draft in progress.'),
  ('coca-cola-scholars', 'Coca-Cola Scholars Program', 'submitted',
   -20, 'Typically $20,000 — verify',
   'https://www.coca-colascholarsfoundation.org/',
   'Demo row: submitted, waiting.'),
  ('georgia-hope', 'Georgia HOPE / Zell Miller Scholarships',
   'saved', 45,
   'Covers a share (HOPE) or typically full tuition (Zell Miller) at eligible Georgia colleges — verify',
   'https://www.gafutures.org/hope-state-aid-programs/hope-zell-miller-grants/',
   'Demo row: confirm GSFAPPS steps with counselor.')
) as v(scholarship_id, scholarship_name, status, days,
       amount_label, official_url, notes) on true
where p.is_demo and p.display_name = 'Maya Chen';

-- Maya: primary resume + a second version.
insert into public.student_resumes
  (profile_id, title, template, content, is_primary)
select p.id, 'College applications', 'classic',
  jsonb_build_object(
    'name', 'Maya Chen',
    'headline', 'Senior · robotics captain · future engineer',
    'email', 'maya.demo@example.com',
    'city', 'Atlanta, GA',
    'education', jsonb_build_array(jsonb_build_object(
      'title', 'Riverside High School', 'org', 'Class of 2027',
      'dates', '2023-2027',
      'detail', 'GPA 3.8 · AP Calculus, AP Physics')),
    'activities', jsonb_build_array(
      jsonb_build_object('title', 'Robotics Club Captain',
        'org', 'Riverside HS', 'dates', '2025-present',
        'detail', 'Led 14 students to the state finals'),
      jsonb_build_object('title', 'Math Tutor',
        'org', 'School tutoring center', 'dates', '2024-present',
        'detail', 'Algebra and geometry, 3 afternoons a week')),
    'awards', jsonb_build_array(jsonb_build_object(
      'title', 'Regional Science Fair, 2nd place',
      'org', 'Metro STEM Fair', 'dates', '2026',
      'detail', 'Low-cost water quality sensor')),
    'experience', jsonb_build_array(jsonb_build_object(
      'title', 'Weekend Cashier', 'org', 'Neighborhood market',
      'dates', '2025-present',
      'detail', 'Register, stocking, closing counts')),
    'skills', jsonb_build_array('Python', 'Spanish (conversational)',
      'CPR certified', 'CAD basics')),
  true
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.student_resumes
  (profile_id, title, template, content, is_primary)
select p.id, 'Scholarship version', 'modern',
  jsonb_build_object(
    'name', 'Maya Chen',
    'headline', 'First-generation senior · STEM + service',
    'email', 'maya.demo@example.com', 'city', 'Atlanta, GA',
    'education', jsonb_build_array(jsonb_build_object(
      'title', 'Riverside High School', 'org', 'Class of 2027',
      'dates', '2023-2027', 'detail', 'GPA 3.8')),
    'activities', jsonb_build_array(jsonb_build_object(
      'title', 'Robotics Club Captain', 'org', 'Riverside HS',
      'dates', '2025-present', 'detail', 'State finalists')),
    'awards', '[]'::jsonb, 'experience', '[]'::jsonb,
    'skills', jsonb_build_array('Python', 'Spanish')),
  false
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

-- Maya: recommenders across the lifecycle.
insert into public.recommenders
  (profile_id, name, role, status, asked_on, remind_on, deadline,
   colleges, thank_you_sent, notes)
select p.id, v.name, v.role, v.status,
       case when v.asked_days is null then null
            else current_date + v.asked_days end,
       case when v.remind_days is null then null
            else current_date + v.remind_days end,
       current_date + v.deadline_days,
       v.colleges, v.thanked, v.notes
from public.profiles p
join (values
  ('Ms. Johnson', 'AP English teacher', 'agreed', -14, 5, 12,
   array['Georgia State University', 'University of Georgia'],
   false, 'Demo row: brag sheet sent.'),
  ('Mr. Patel', 'Physics teacher / robotics coach', 'asked', -3,
   null, 12, array['Georgia Institute of Technology'], false,
   'Demo row: asked in person, sending details.'),
  ('Counselor Rivera', 'School counselor', 'received', -30, null,
   12, array['Georgia State University'], false,
   'Demo row: school report submitted; thank-you next.')
) as v(name, role, status, asked_days, remind_days, deadline_days,
       colleges, thanked, notes) on true
where p.is_demo and p.display_name = 'Maya Chen';

-- Maya: one saved interview practice attempt.
insert into public.interview_practice
  (profile_id, question_id, question, college_name, answer,
   seconds_used, self_review)
select p.id, 'why-us', 'Why do you want to attend this college?',
  'Georgia State University',
  'Demo practice answer: When I visited the robotics lab last '
  || 'spring, I watched first-year students testing a water '
  || 'sensor like the one I built for the science fair. I '
  || 'decided I wanted that kind of hands-on start, and I '
  || 'learned from a student guide that first-generation '
  || 'students get a mentor in the first semester. That is why '
  || 'this college fits how I learn.',
  95,
  '{"words": 62, "ready": 3, "total": 6}'::jsonb
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

-- Maya: two aid offers to compare (demo numbers).
insert into public.aid_offers
  (profile_id, college_id, college_name,
   cost_of_attendance_cents, grants_cents, scholarships_cents,
   loans_cents, work_study_cents, other_cents, notes)
select p.id, v.college_id, v.college_name, v.cost, v.grants,
       v.scholarships, v.loans, v.work, 0, v.notes
from public.profiles p
join (values
  ('gsu', 'Georgia State University', 3200000, 900000, 1100000,
   550000, 250000, 'Demo offer letter numbers.'),
  ('uga', 'University of Georgia', 3400000, 700000, 800000,
   750000, 0, 'Demo offer letter numbers.')
) as v(college_id, college_name, cost, grants, scholarships,
       loans, work, notes) on true
where p.is_demo and p.display_name = 'Maya Chen';

commit;
