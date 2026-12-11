-- People & Community demo seed (v1.21): events, mentorship,
-- studying-now presence and Q&A for labeled demo members
-- (profiles.is_demo, badged in the UI — never real students),
-- so Community can be seen working end to end.
-- Idempotent: clears prior community rows for demo profiles,
-- then re-inserts with dates relative to now. Presence expires
-- in 2 hours by design — re-run this seed to refresh it.
-- Apply: supabase.py query --ref <ref> --file tools/seed-community-demo.sql

begin;

delete from public.qa_votes where voter_id in
  (select id from public.profiles where is_demo);
delete from public.qa_answers where author_id in
  (select id from public.profiles where is_demo);
delete from public.qa_questions where author_id in
  (select id from public.profiles where is_demo);
delete from public.study_proposals where from_id in
  (select id from public.profiles where is_demo)
  or to_id in (select id from public.profiles where is_demo);
delete from public.study_presence where profile_id in
  (select id from public.profiles where is_demo);
delete from public.mentorship_checkins where author_id in
  (select id from public.profiles where is_demo);
delete from public.mentorship_goals where author_id in
  (select id from public.profiles where is_demo);
delete from public.mentorship_requests where mentor_id in
  (select id from public.profiles where is_demo)
  or mentee_id in (select id from public.profiles where is_demo);
delete from public.mentorship_offers where profile_id in
  (select id from public.profiles where is_demo);
delete from public.community_event_rsvps where profile_id in
  (select id from public.profiles where is_demo);
delete from public.community_events where creator_id in
  (select id from public.profiles where is_demo);

-- Events: Jordan hosts a GSU study session, Grace an online
-- workshop, Sofia a community career talk.
insert into public.community_events
  (creator_id, display_name, title, description, event_type,
   visibility, college, subject, starts_at, ends_at,
   location_kind, location_label, capacity)
select p.id, p.display_name,
  'MATH 1113 problem-set session',
  'Work through the weekly problem set together. Bring one ' ||
  'attempted problem and one question.',
  'study_session', 'college', 'Georgia State University',
  'Mathematics', now() + interval '2 days',
  now() + interval '2 days 90 minutes',
  'campus_public', 'Library, main floor', 12
from public.profiles p
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.community_events
  (creator_id, display_name, title, description, event_type,
   visibility, college, subject, starts_at, ends_at,
   location_kind, location_label, online_url, capacity)
select p.id, p.display_name,
  'First-semester survival workshop',
  'Planning your week, office hours, and asking for help early. ' ||
  'For new students, by a senior who remembers.',
  'workshop', 'community', null, 'Psychology',
  now() + interval '4 days', now() + interval '4 days 1 hour',
  'online', '', 'https://meet.example.com/first-semester', 50
from public.profiles p
where p.is_demo and p.display_name = 'Grace Kim';

insert into public.community_events
  (creator_id, display_name, title, description, event_type,
   visibility, college, subject, starts_at,
   location_kind, location_label, capacity)
select p.id, p.display_name,
  'CS internships: how applications really work',
  'Timelines, projects that count, and honest answers about ' ||
  'rejections. Bring questions.',
  'career', 'college', 'Georgia Institute of Technology',
  'Computer Science', now() + interval '6 days',
  'campus_public', 'Student center, main hall', 40
from public.profiles p
where p.is_demo and p.display_name = 'Sofia Ramirez';

insert into public.community_event_rsvps (event_id, profile_id, status)
select e.id, p.id, 'going'
from public.community_events e
join public.profiles p
  on p.is_demo and p.display_name in ('Daniel Park', 'Priya Nair')
where e.title = 'MATH 1113 problem-set session'
on conflict (event_id, profile_id) do nothing;

-- Mentorship offers: Grace (GSU Psychology) and Sofia (GT CS),
-- both verified demo mentors.
insert into public.mentorship_offers
  (profile_id, display_name, college, major, subjects, topics,
   headline, capacity, active)
select p.id, p.display_name, p.school, p.major,
  array['Psychology', 'Statistics'],
  array['First semester', 'Study skills', 'Belonging & clubs'],
  'Senior psychology student — first-semester calm, study ' ||
  'skills and finding your people.', 3, true
from public.profiles p
where p.is_demo and p.display_name = 'Grace Kim';

insert into public.mentorship_offers
  (profile_id, display_name, college, major, subjects, topics,
   headline, capacity, active)
select p.id, p.display_name, p.school, p.major,
  array['Computer Science', 'Programming'],
  array['Majors & careers', 'Internships', 'Choosing courses'],
  'CS senior — course choices, projects and internship ' ||
  'applications without the panic.', 2, true
from public.profiles p
where p.is_demo and p.display_name = 'Sofia Ramirez';

-- Accepted mentorship: Grace mentors Jordan, with goals and
-- check-ins so the pair view is alive.
insert into public.mentorship_requests
  (mentor_id, mentee_id, goal, focus_area, status)
select g.id, j.id,
  'Survive first semester and pick spring courses wisely.',
  'Computer Science', 'accepted'
from public.profiles g, public.profiles j
where g.is_demo and g.display_name = 'Grace Kim'
  and j.is_demo and j.display_name = 'Jordan Ellis';

insert into public.mentorship_goals (request_id, author_id, title, status)
select r.id, j.id, 'Plan spring courses with a balanced load', 'active'
from public.mentorship_requests r
join public.profiles j on j.id = r.mentee_id
where j.is_demo and j.display_name = 'Jordan Ellis';

insert into public.mentorship_goals (request_id, author_id, title, status)
select r.id, g.id, 'Visit one professor office hour this month', 'done'
from public.mentorship_requests r
join public.profiles g on g.id = r.mentor_id
where g.is_demo and g.display_name = 'Grace Kim';

insert into public.mentorship_checkins (request_id, author_id, note)
select r.id, j.id,
  'Went to MATH office hours. Bringing one attempted problem ' ||
  'made it easy to ask.'
from public.mentorship_requests r
join public.profiles j on j.id = r.mentee_id
where j.is_demo and j.display_name = 'Jordan Ellis';

insert into public.mentorship_checkins (request_id, author_id, note)
select r.id, g.id,
  'Proud of that step. Next: draft the spring course list ' ||
  'together before registration opens.'
from public.mentorship_requests r
join public.profiles g on g.id = r.mentor_id
where g.is_demo and g.display_name = 'Grace Kim';

-- Studying now: Jordan (calculus) and Daniel (finance),
-- opt-in, coarse, expiring in 2 hours.
insert into public.study_presence
  (profile_id, display_name, subject, course_code, mode,
   opt_in, visible_until)
select p.id, p.display_name, 'Calculus', 'MATH 1113',
  'quiet_then_discuss', true, now() + interval '2 hours'
from public.profiles p
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.study_presence
  (profile_id, display_name, subject, course_code, mode,
   opt_in, visible_until)
select p.id, p.display_name, 'Economics', 'ECON 2100',
  'problem_solving', true, now() + interval '90 minutes'
from public.profiles p
where p.is_demo and p.display_name = 'Daniel Park';

-- Q&A: Jordan asks, Marcus answers (accepted), Daniel votes
-- helpful; Maya asks an open English question.
insert into public.qa_questions
  (author_id, display_name, subject, course_code, college,
   title, body)
select p.id, p.display_name, 'Calculus', 'MATH 1113',
  'Georgia State University',
  'Why does the chain rule need the inner derivative?',
  'I can apply the formula, but I do not see why multiplying ' ||
  'by the inner derivative is not double-counting.'
from public.profiles p
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.qa_answers
  (question_id, author_id, display_name, body)
select q.id, p.id, p.display_name,
  'Think rates: the outer function changes at its rate per ' ||
  'unit of the inner value, and the inner value changes at its ' ||
  'rate per unit of x. Rates chain by multiplying, like ' ||
  'converting miles per hour through kilometers. Try it with ' ||
  'y = (3x)^2 and compare with expanding first.'
from public.qa_questions q
join public.profiles p
  on p.is_demo and p.display_name = 'Marcus Lee'
where q.title = 'Why does the chain rule need the inner derivative?';

update public.qa_questions q
   set accepted_answer_id = a.id
  from public.qa_answers a
 where a.question_id = q.id
   and q.title = 'Why does the chain rule need the inner derivative?';

insert into public.qa_votes (answer_id, voter_id)
select a.id, p.id
from public.qa_answers a
join public.qa_questions q on q.id = a.question_id
join public.profiles p
  on p.is_demo and p.display_name = 'Daniel Park'
where q.title = 'Why does the chain rule need the inner derivative?'
on conflict (answer_id, voter_id) do nothing;

insert into public.qa_questions
  (author_id, display_name, subject, course_code, college,
   title, body)
select p.id, p.display_name, 'English', '', null,
  'How do I write a thesis that is not just a summary?',
  'My English teacher says my thesis restates the prompt. ' ||
  'What makes a thesis arguable?'
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

commit;
