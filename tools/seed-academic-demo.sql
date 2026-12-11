-- Academic Hub demo seed (v1.18): realistic academic records for
-- labeled demo members Jordan Ellis (college) and Maya Chen (high
-- school), so the Hub and My Day can be seen working end to end.
-- Demo members are badged in the UI (profiles.is_demo); these rows
-- are owner-only like every student's and never shown publicly.
-- Idempotent: clears prior academic rows for these two demo
-- profiles, then re-inserts with dates relative to today.
-- Apply: supabase.py query --ref <ref> --file tools/seed-academic-demo.sql
-- Purge: delete from academic_* where profile_id in
--   (select id from profiles where is_demo);

begin;

delete from public.academic_assignments where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.academic_classes where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.academic_grades where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.academic_attendance where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.academic_topics where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));

-- Jordan Ellis: GSU freshman, CS major.
insert into public.academic_assignments
  (profile_id, kind, subject, title, due_at, status, priority, notes,
   group_members, subtasks)
select p.id, v.kind, v.subject, v.title, now() + v.due_in,
       v.status, v.priority, v.notes, v.members, v.subtasks::jsonb
from public.profiles p
cross join (values
  ('assignment', 'CS 1301', 'Lab 6: loops and lists',
   interval '1 day', 'in_progress', 'high',
   'Submit the .py file, not a screenshot.', null, '[]'),
  ('assignment', 'MATH 1113', 'Problem set: trig identities',
   interval '3 days', 'not_started', 'normal',
   'Odd problems, show working.', null, '[]'),
  ('assignment', 'ENGL 1101', 'Essay draft: campus belonging',
   interval '-1 day', 'in_progress', 'high',
   '750 words, two sources minimum.', null, '[]'),
  ('project', 'CS 1301', 'Group project: study-room finder',
   interval '9 days', 'in_progress', 'high',
   'Demo in lab, 5 minutes.', 'Priya, Daniel',
   '[{"label":"Pick topic and roles","done":true},
     {"label":"Build first version","done":true},
     {"label":"Test with two classmates","done":false},
     {"label":"Slides and rehearsal","done":false}]'),
  ('assignment', 'CS 1301', 'Quiz 3: functions',
   interval '-6 days', 'graded', 'normal', null, null, '[]')
) as v(kind, subject, title, due_in, status, priority, notes,
       members, subtasks)
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.academic_classes
  (profile_id, course, day_of_week, start_time, end_time, location,
   instructor)
select p.id, v.course, v.day, v.starts::time, v.ends::time,
       v.location, v.instructor
from public.profiles p
cross join (values
  ('CS 1301', 1, '09:30', '10:45', 'Langdale Hall 300', 'Dr. Patel'),
  ('CS 1301', 3, '09:30', '10:45', 'Langdale Hall 300', 'Dr. Patel'),
  ('CS 1301 Lab', 5, '11:00', '12:40', 'Petit Science 210', 'TA: Sofia'),
  ('MATH 1113', 2, '13:00', '14:15', 'Classroom South 104', 'Prof. Nguyen'),
  ('MATH 1113', 4, '13:00', '14:15', 'Classroom South 104', 'Prof. Nguyen'),
  ('ENGL 1101', 1, '11:00', '12:15', 'Troy Moore Library', 'Dr. Brooks'),
  ('ENGL 1101', 3, '11:00', '12:15', 'Troy Moore Library', 'Dr. Brooks'),
  ('HIST 2110', 2, '09:30', '10:45', '25 Park Place 720', 'Prof. Carter'),
  ('HIST 2110', 4, '09:30', '10:45', '25 Park Place 720', 'Prof. Carter')
) as v(course, day, starts, ends, location, instructor)
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.academic_grades
  (profile_id, course, title, percent, points_earned,
   points_possible, credits, graded_on)
select p.id, v.course, v.title, v.pct, v.earned, v.possible,
       v.credits, current_date - v.days_ago
from public.profiles p
cross join (values
  ('CS 1301', 'Quiz 1', null, 18, 20, 4, 35),
  ('CS 1301', 'Quiz 2', null, 16, 20, 4, 21),
  ('CS 1301', 'Quiz 3: functions', null, 19, 20, 4, 6),
  ('CS 1301', 'Midterm', null, 82, 100, 4, 12),
  ('MATH 1113', 'Test 1', 78, null, null, 3, 28),
  ('MATH 1113', 'Test 2', 85, null, null, 3, 9),
  ('ENGL 1101', 'Essay 1', 91, null, null, 3, 18),
  ('HIST 2110', 'Midterm', 88, null, null, 3, 14)
) as v(course, title, pct, earned, possible, credits, days_ago)
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.academic_attendance (profile_id, course, day, status)
select p.id, v.course, current_date - v.days_ago, v.status
from public.profiles p
cross join (values
  ('CS 1301', 2, 'present'), ('CS 1301', 4, 'present'),
  ('CS 1301', 7, 'late'), ('CS 1301', 9, 'present'),
  ('CS 1301', 11, 'present'), ('CS 1301', 14, 'present'),
  ('MATH 1113', 1, 'present'), ('MATH 1113', 3, 'absent'),
  ('MATH 1113', 6, 'present'), ('MATH 1113', 8, 'present'),
  ('MATH 1113', 10, 'late'), ('MATH 1113', 13, 'present'),
  ('ENGL 1101', 2, 'present'), ('ENGL 1101', 4, 'present'),
  ('ENGL 1101', 7, 'present'), ('ENGL 1101', 9, 'absent'),
  ('HIST 2110', 1, 'present'), ('HIST 2110', 3, 'present'),
  ('HIST 2110', 6, 'present'), ('HIST 2110', 8, 'present')
) as v(course, days_ago, status)
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.academic_topics
  (profile_id, subject, topic, confidence)
select p.id, v.subject, v.topic, v.confidence
from public.profiles p
cross join (values
  ('CS 1301', 'Variables and types', 'confident'),
  ('CS 1301', 'Loops', 'confident'),
  ('CS 1301', 'Functions', 'learning'),
  ('CS 1301', 'Lists and dictionaries', 'learning'),
  ('CS 1301', 'File handling', 'not_started'),
  ('MATH 1113', 'Unit circle', 'confident'),
  ('MATH 1113', 'Trig identities', 'learning'),
  ('MATH 1113', 'Inverse trig functions', 'not_started')
) as v(subject, topic, confidence)
where p.is_demo and p.display_name = 'Jordan Ellis';

-- Maya Chen: high-school senior.
insert into public.academic_assignments
  (profile_id, kind, subject, title, due_at, status, priority, notes,
   group_members, subtasks)
select p.id, v.kind, v.subject, v.title, now() + v.due_in,
       v.status, v.priority, v.notes, v.members, v.subtasks::jsonb
from public.profiles p
cross join (values
  ('homework', 'Mathematics', 'Chapter 7 exercises 1-20',
   interval '12 hours', 'in_progress', 'normal',
   'Show working for word problems.', null, '[]'),
  ('homework', 'English', 'Read chapters 4-5, write summary',
   interval '2 days', 'not_started', 'normal', null, null, '[]'),
  ('homework', 'Biology', 'Lab report: photosynthesis',
   interval '4 days', 'not_started', 'high',
   'Include the results table.', null, '[]'),
  ('project', 'History', 'Group project: local history exhibit',
   interval '12 days', 'in_progress', 'normal', null,
   'Aisha, Noah',
   '[{"label":"Choose exhibit topic","done":true},
     {"label":"Interview and sources","done":false},
     {"label":"Build display board","done":false}]'),
  ('homework', 'Mathematics', 'Chapter 6 review sheet',
   interval '-3 days', 'submitted', 'low', null, null, '[]')
) as v(kind, subject, title, due_in, status, priority, notes,
       members, subtasks)
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.academic_classes
  (profile_id, course, day_of_week, start_time, end_time, location,
   instructor)
select p.id, v.course, v.day, v.starts::time, v.ends::time,
       v.location, v.instructor
from public.profiles p
cross join (values
  ('Mathematics', 1, '08:00', '08:50', 'Room 112', 'Ms. Alvarez'),
  ('Mathematics', 2, '08:00', '08:50', 'Room 112', 'Ms. Alvarez'),
  ('Mathematics', 3, '08:00', '08:50', 'Room 112', 'Ms. Alvarez'),
  ('Mathematics', 4, '08:00', '08:50', 'Room 112', 'Ms. Alvarez'),
  ('Mathematics', 5, '08:00', '08:50', 'Room 112', 'Ms. Alvarez'),
  ('English', 1, '09:00', '09:50', 'Room 204', 'Mr. Osei'),
  ('English', 3, '09:00', '09:50', 'Room 204', 'Mr. Osei'),
  ('English', 5, '09:00', '09:50', 'Room 204', 'Mr. Osei'),
  ('Biology', 2, '10:00', '10:50', 'Lab 3', 'Dr. Kim'),
  ('Biology', 4, '10:00', '10:50', 'Lab 3', 'Dr. Kim'),
  ('History', 1, '11:00', '11:50', 'Room 118', 'Ms. Grant'),
  ('History', 4, '11:00', '11:50', 'Room 118', 'Ms. Grant')
) as v(course, day, starts, ends, location, instructor)
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.academic_grades
  (profile_id, course, title, percent, points_earned,
   points_possible, credits, graded_on)
select p.id, v.course, v.title, v.pct, v.earned, v.possible,
       v.credits, current_date - v.days_ago
from public.profiles p
cross join (values
  ('Mathematics', 'Chapter 5 test', null, 42, 50, 1, 24),
  ('Mathematics', 'Chapter 6 test', null, 45, 50, 1, 8),
  ('English', 'Essay: identity', 93, null, null, 1, 15),
  ('Biology', 'Unit test: cells', 89, null, null, 1, 11),
  ('History', 'Quiz: primary sources', 95, null, null, 1, 5)
) as v(course, title, pct, earned, possible, credits, days_ago)
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.academic_attendance (profile_id, course, day, status)
select p.id, v.course, current_date - v.days_ago, v.status
from public.profiles p
cross join (values
  ('Mathematics', 1, 'present'), ('Mathematics', 2, 'present'),
  ('Mathematics', 3, 'present'), ('Mathematics', 4, 'late'),
  ('Mathematics', 7, 'present'), ('Mathematics', 8, 'present'),
  ('English', 2, 'present'), ('English', 4, 'present'),
  ('English', 7, 'present'), ('English', 9, 'present'),
  ('Biology', 1, 'present'), ('Biology', 3, 'present'),
  ('Biology', 6, 'absent'), ('Biology', 8, 'present'),
  ('History', 4, 'present'), ('History', 7, 'present')
) as v(course, days_ago, status)
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.academic_topics
  (profile_id, subject, topic, confidence)
select p.id, v.subject, v.topic, v.confidence
from public.profiles p
cross join (values
  ('Mathematics', 'Quadratic equations', 'confident'),
  ('Mathematics', 'Functions and graphs', 'learning'),
  ('Mathematics', 'Trigonometry basics', 'not_started'),
  ('Biology', 'Cell structure', 'confident'),
  ('Biology', 'Photosynthesis', 'learning'),
  ('Biology', 'Genetics', 'not_started')
) as v(subject, topic, confidence)
where p.is_demo and p.display_name = 'Maya Chen';

commit;
