-- Study Buddy demo seed (v1.19): realistic quizzes, decks, cards
-- and attempts for labeled demo members Jordan Ellis (college)
-- and Maya Chen (high school), so the Study Buddy can be seen
-- working end to end. Demo members are badged in the UI
-- (profiles.is_demo); rows are owner-only like every student's.
-- Idempotent: clears prior study rows for these two profiles,
-- then re-inserts with due dates relative to today.
-- Apply: supabase.py query --ref <ref> --file tools/seed-study-demo.sql
-- Purge: delete from study_* where profile_id in
--   (select id from profiles where is_demo);

begin;

delete from public.study_attempts where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.study_cards where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.study_decks where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.study_quizzes where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));
delete from public.study_notes where profile_id in
  (select id from public.profiles where is_demo
     and display_name in ('Jordan Ellis', 'Maya Chen'));

-- Jordan Ellis: CS 1301 quiz (manual) + a saved attempt.
insert into public.study_quizzes
  (profile_id, title, subject, topic, source, questions)
select p.id, 'CS 1301 functions check', 'CS 1301', 'Functions',
  'manual',
  '[
    {"kind":"mcq","prompt":"What does a return statement do?",
     "choices":["Prints a value","Sends a value back to the caller",
                "Ends the program","Creates a variable"],
     "answerIndex":1,"answerText":"",
     "explanation":"Return hands a value back to the code that called the function.",
     "topic":"Functions"},
    {"kind":"mcq","prompt":"Which loop is best when you know how many times to repeat?",
     "choices":["while loop","for loop","if statement","try block"],
     "answerIndex":1,"answerText":"",
     "explanation":"A for loop fits a known count of repetitions.",
     "topic":"Loops"},
    {"kind":"short","prompt":"What keyword defines a function in Python?",
     "choices":[],"answerIndex":null,"answerText":"def",
     "explanation":"def starts a function definition in Python.",
     "topic":"Functions"},
    {"kind":"mcq","prompt":"What is the index of the first item in a Python list?",
     "choices":["1","0","-1","It depends"],
     "answerIndex":1,"answerText":"",
     "explanation":"Python lists are zero-indexed.",
     "topic":"Lists"}
  ]'::jsonb
from public.profiles p
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.study_attempts
  (profile_id, quiz_id, quiz_title, subject, mode, score, total,
   percent, duration_seconds, answers, topic_breakdown)
select p.id, q.id, q.title, 'CS 1301', 'quiz', 3, 4, 75, 240,
  '[1,1,"def",0]'::jsonb,
  '[{"topic":"Functions","correct":2,"total":2,"pct":100},
    {"topic":"Loops","correct":1,"total":1,"pct":100},
    {"topic":"Lists","correct":0,"total":1,"pct":0}]'::jsonb
from public.profiles p
join public.study_quizzes q on q.profile_id = p.id
where p.is_demo and p.display_name = 'Jordan Ellis';

-- Jordan: MATH 1113 deck with cards at mixed due dates.
insert into public.study_decks
  (profile_id, title, subject, topic, source)
select p.id, 'MATH 1113 trig identities', 'MATH 1113',
  'Trig identities', 'manual'
from public.profiles p
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.study_cards
  (profile_id, deck_id, front, back, hint, ease, interval_days,
   repetitions, lapses, due_on, last_grade)
select p.id, d.id, v.front, v.back, v.hint, v.ease, v.interval_days,
  v.repetitions, v.lapses, current_date + v.due_in, v.last_grade
from public.profiles p
join public.study_decks d on d.profile_id = p.id
cross join (values
  ('sin^2(x) + cos^2(x) = ?', '1', 'Pythagorean identity',
   2.5, 3, 2, 0, 0, 'good'),
  ('tan(x) in terms of sin and cos?', 'sin(x) / cos(x)', '',
   2.5, 1, 1, 0, 0, 'hard'),
  ('sin(2x) = ?', '2 sin(x) cos(x)', 'Double angle',
   2.35, 1, 0, 1, 0, 'again'),
  ('cos(0) = ?', '1', '', 2.65, 21, 5, 0, 9, 'easy'),
  ('sin(pi/2) = ?', '1', 'Unit circle top', 2.5, 6, 3, 0, 2, 'good')
) as v(front, back, hint, ease, interval_days, repetitions,
       lapses, due_in, last_grade)
where p.is_demo and p.display_name = 'Jordan Ellis';

-- Maya Chen: Biology quiz + deck + a saved revision plan note.
insert into public.study_quizzes
  (profile_id, title, subject, topic, source, questions)
select p.id, 'Biology: photosynthesis check', 'Biology',
  'Photosynthesis', 'manual',
  '[
    {"kind":"mcq","prompt":"Where does photosynthesis happen in a plant cell?",
     "choices":["Mitochondria","Chloroplast","Nucleus","Ribosome"],
     "answerIndex":1,"answerText":"",
     "explanation":"Chloroplasts contain chlorophyll, which captures light energy.",
     "topic":"Photosynthesis"},
    {"kind":"short","prompt":"What gas do plants take in for photosynthesis?",
     "choices":[],"answerIndex":null,"answerText":"carbon dioxide",
     "explanation":"Plants take in carbon dioxide and release oxygen.",
     "topic":"Photosynthesis"},
    {"kind":"mcq","prompt":"What is the main energy carrier made in respiration?",
     "choices":["DNA","ATP","Glucose","Oxygen"],
     "answerIndex":1,"answerText":"",
     "explanation":"ATP carries usable energy in the cell.",
     "topic":"Cell structure"}
  ]'::jsonb
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.study_attempts
  (profile_id, quiz_id, quiz_title, subject, mode, score, total,
   percent, duration_seconds, answers, topic_breakdown)
select p.id, q.id, q.title, 'Biology', 'practice', 2, 3, 67, 300,
  '[1,"oxygen",1]'::jsonb,
  '[{"topic":"Photosynthesis","correct":1,"total":2,"pct":50},
    {"topic":"Cell structure","correct":1,"total":1,"pct":100}]'::jsonb
from public.profiles p
join public.study_quizzes q on q.profile_id = p.id
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.study_decks
  (profile_id, title, subject, topic, source)
select p.id, 'Biology unit 3 flashcards', 'Biology',
  'Cell structure', 'manual'
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.study_cards
  (profile_id, deck_id, front, back, hint, ease, interval_days,
   repetitions, lapses, due_on, last_grade)
select p.id, d.id, v.front, v.back, '', 2.5, v.interval_days,
  v.repetitions, 0, current_date + v.due_in, v.last_grade
from public.profiles p
join public.study_decks d on d.profile_id = p.id
cross join (values
  ('What does ATP stand for?',
   'Adenosine triphosphate — the cell energy carrier', 1, 1, 0, 'good'),
  ('Which organelle makes proteins?', 'Ribosome', 3, 2, 0, 'good'),
  ('What gas is released in photosynthesis?', 'Oxygen', 0, 0, 0, null),
  ('Where is DNA stored in a cell?', 'The nucleus', 6, 3, 3, 'easy')
) as v(front, back, interval_days, repetitions, due_in, last_grade)
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.study_notes
  (profile_id, kind, title, subject, body, result, meta)
select p.id, 'revision_plan',
  'Revision plan to ' || (current_date + 7)::text, 'Biology',
  E'Photosynthesis\nGenetics\nCell structure',
  'Day-by-day plan saved from the Study Buddy revision planner.',
  jsonb_build_object('examDate', (current_date + 7)::text,
                     'minutesPerDay', 45)
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

commit;
