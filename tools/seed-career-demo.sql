-- Career & Future demo seed (v1.26): Liam O'Connor (demo college
-- senior) with a public/private portfolio, internship pipeline,
-- mock practice, LinkedIn progress and certification tracking;
-- Grace Kim (demo mentor) with an opt-in alumni listing +
-- mentorship offer; Maya Chen (demo HS senior) with one light
-- exploration portfolio item; plus labeled sample rows
-- (is_sample, no owner) for the portfolio and alumni directory.
-- All demo members are labeled in the UI — never real students,
-- and no sample row is a real job listing or referral.
-- Idempotent: clears prior career rows for demo profiles and
-- sample rows, then re-inserts.
-- Apply: supabase.py query --ref <ref> --file tools/seed-career-demo.sql

begin;

delete from public.career_reports where reporter_id in
  (select id from public.profiles where is_demo);
delete from public.portfolio_items
 where is_sample or owner_id in
  (select id from public.profiles where is_demo);
delete from public.internship_applications where profile_id in
  (select id from public.profiles where is_demo);
delete from public.mock_interview_practice where profile_id in
  (select id from public.profiles where is_demo);
delete from public.linkedin_progress where profile_id in
  (select id from public.profiles where is_demo);
delete from public.alumni_profiles
 where is_sample or profile_id in
  (select id from public.profiles where is_demo);
delete from public.certification_progress where profile_id in
  (select id from public.profiles where is_demo);

-- Liam (senior): portfolio, public + private.
insert into public.portfolio_items
  (owner_id, display_name, title, kind, role_title, org, summary,
   outcomes, skills, link_url, dates_label, visibility, sort_order)
select p.id, p.display_name, v.title, v.kind, v.role_title, v.org,
       v.summary, v.outcomes, v.skills, v.link_url, v.dates_label,
       v.visibility, v.sort_order
  from public.profiles p
  cross join (values
    ('Campus food-bank inventory app', 'project', 'Builder',
     'Georgia Tech service club',
     'Built a small web app so volunteers could log donations and see what runs low before the weekend rush.',
     'Used by about 40 volunteers in the demo story; counting time roughly halved.',
     array['JavaScript', 'Teamwork', 'Data cleaning'],
     'https://example.com/food-bank-app', 'Fall 2026', 'public', 0),
    ('Data structures course project', 'project', 'Team lead',
     'CS 1332 (demo)',
     'Led a four-person team building a route planner; owned the graph module and the demo.',
     'Top-quartile project grade in the demo story.',
     array['Java', 'Algorithms', 'Leadership'],
     '', 'Spring 2026', 'public', 1),
    ('Weekend retail job', 'experience', 'Sales associate',
     'Demo retailer',
     'Customer service, register, and training two new hires.',
     'Kept the job through three semesters while studying full time.',
     array['Communication', 'Reliability'],
     '', '2024–2026', 'private', 2)
  ) as v(title, kind, role_title, org, summary, outcomes, skills,
         link_url, dates_label, visibility, sort_order)
 where p.is_demo and p.display_name = 'Liam O''Connor';

-- Maya (HS senior): light exploration item, private.
insert into public.portfolio_items
  (owner_id, display_name, title, kind, role_title, org, summary,
   outcomes, skills, link_url, dates_label, visibility, sort_order)
select p.id, p.display_name,
  'Science fair: water quality in our creek', 'research',
  'Student researcher', 'Riverside High School',
  'Tested creek samples monthly and presented findings to the county science fair.',
  'Regional finalist in the demo story.',
  array['Research', 'Presenting'], '', '2026', 'private', 0
  from public.profiles p
 where p.is_demo and p.display_name = 'Maya Chen';

-- Sample portfolio item (no owner, labeled sample).
insert into public.portfolio_items
  (owner_id, display_name, title, kind, role_title, org, summary,
   outcomes, skills, link_url, dates_label, visibility, is_sample)
values (null, 'ClassCircle sample',
  'Sample: library study-room booking board', 'project', 'Builder',
  'Sample college',
  'Sample portfolio item from the pilot demo community. Shows the shape: what you did, your role, honest outcome, skills, link.',
  'Sample outcome text — replace with your real numbers.',
  array['HTML', 'CSS', 'Problem solving'],
  'https://example.com/sample-project', 'Sample term',
  'public', true);

-- Liam: internship pipeline (student-added demo rows, no fake
-- listing feed — companies are generic demo labels).
insert into public.internship_applications
  (profile_id, company, role_title, program_type, url, deadline,
   applied_on, status, next_step, notes)
select p.id, v.company, v.role_title, v.program_type, v.url,
       v.deadline, v.applied_on, v.status, v.next_step, v.notes
  from public.profiles p
  cross join (values
    ('Demo federal agency', 'Pathways intern (demo)',
     'Federal Pathways', 'https://www.usajobs.gov/',
     (current_date + 21), null, 'saved',
     'Finish resume bullets from portfolio', 'Demo row.'),
    ('Demo research lab', 'Summer research assistant (demo)',
     'NSF REU style program',
     'https://www.nsf.gov/funding/initiatives/reu/students',
     (current_date + 45), current_date - 6, 'applied',
     'Prepare one story per skill in the posting', 'Demo row.'),
    ('Demo software company', 'Software engineering intern (demo)',
     'Industry summer internship', 'https://careers.google.com/',
     null, current_date - 20, 'interview',
     'Mock interview: project walkthrough', 'Demo row.')
  ) as v(company, role_title, program_type, url, deadline,
         applied_on, status, next_step, notes)
 where p.is_demo and p.display_name = 'Liam O''Connor';

-- Liam: mock practice + LinkedIn progress + certifications.
insert into public.mock_interview_practice
  (profile_id, field, kind, question, answer, seconds_used,
   confidence, self_review)
select p.id, 'technology', 'behavioral',
  'Tell me about a hard problem you solved.',
  'When our food-bank app kept double-counting donations, I traced it to two volunteers saving at once. I added a simple lock and a daily reconciliation view. After that, counts matched the paper log for a month, and the club kept using it every weekend.',
  105, 4,
  '{"words": 52, "ready": 4, "total": 6}'::jsonb
  from public.profiles p
 where p.is_demo and p.display_name = 'Liam O''Connor';

insert into public.linkedin_progress
  (profile_id, checklist, headline_draft, summary_draft,
   profile_url)
select p.id,
  '{"photo": true, "headline": true, "about": true,
    "education": true, "experience": true, "projects": true,
    "skills": true, "custom_url": false,
    "open_to_work": true, "connections": true,
    "privacy": true}'::jsonb,
  'Senior Computer Science student at Georgia Tech | Building campus tools | Seeking software internship',
  'I am a senior Computer Science student who builds small tools for campus groups. My food-bank inventory app is used by volunteers every week. I am looking for a software internship and glad to connect with people building products for communities.',
  ''
  from public.profiles p
 where p.is_demo and p.display_name = 'Liam O''Connor';

insert into public.certification_progress
  (profile_id, cert_id, name, provider, status, target_date,
   earned_on, credential_url, notes)
select p.id, v.cert_id, v.name, v.provider, v.status,
       v.target_date, v.earned_on, '', v.notes
  from public.profiles p
  cross join (values
    ('', 'Demo cloud fundamentals certificate', 'Demo provider',
     'studying', (current_date + 60), null,
     'Demo row — verify real fees on the official provider page.'),
    ('', 'Demo first-aid certificate', 'Demo provider',
     'earned', null, (current_date - 90), 'Demo row.')
  ) as v(cert_id, name, provider, status, target_date, earned_on,
         notes)
 where p.is_demo and p.display_name = 'Liam O''Connor';

-- Grace (mentor): opt-in alumni listing + mentorship offer, so
-- requests reuse the existing safe flow.
insert into public.alumni_profiles
  (profile_id, display_name, college, graduation_year, major,
   job_title, employer, field, headline, bio, topics,
   office_hours, referral_guidance, directory_opt_in,
   mentor_opt_in, capacity)
select p.id, p.display_name, 'Georgia State University', 2024,
  'Statistics', 'Data analyst (demo)', 'Demo employer', 'Data',
  'Happy to talk first jobs, interview practice, and grad school choices',
  'Demo alumni listing. I mentor students through first-job search and statistics careers, and I can explain how referrals work at my employer — guidance only, never a promised referral.',
  array['First job search', 'Interview practice',
        'Referral guidance'],
  'First Tuesday monthly, 30 minutes, request in-app first',
  true, true, true, 3
  from public.profiles p
 where p.is_demo and p.display_name = 'Grace Kim';

insert into public.mentorship_offers
  (profile_id, display_name, college, major, subjects, topics,
   headline, capacity, active)
select p.id, p.display_name, 'Georgia State University',
  'Statistics', array['Statistics', 'Mathematics'],
  array['First job search', 'Interview practice',
        'Referral guidance'],
  'Alumni mentor — data analyst (demo)', 3, true
  from public.profiles p
 where p.is_demo and p.display_name = 'Grace Kim'
on conflict (profile_id) do update set
  display_name = excluded.display_name,
  college = excluded.college, major = excluded.major,
  subjects = excluded.subjects, topics = excluded.topics,
  headline = excluded.headline, capacity = excluded.capacity,
  active = true, updated_at = now();

-- Sample alumni row (no owner, labeled sample, not requestable).
insert into public.alumni_profiles
  (profile_id, display_name, college, graduation_year, major,
   job_title, employer, field, headline, bio, topics,
   office_hours, referral_guidance, directory_opt_in,
   mentor_opt_in, capacity, is_sample)
values (null, 'ClassCircle sample alum', 'Sample college', 2022,
  'Biology', 'Research coordinator (sample)', 'Sample hospital',
  'Health',
  'Sample listing: health careers and research paths',
  'Sample alumni row from the pilot demo community — not a real person and not requestable. Real alumni opt in themselves.',
  array['First job search', 'Grad school'],
  'Sample office hours text', false, true, false, 3, true);

commit;
