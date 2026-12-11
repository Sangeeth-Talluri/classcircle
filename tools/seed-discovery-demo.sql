-- Course & career discovery demo seed (v1.24): Maya Chen (demo
-- high-school senior) and Jordan Ellis (demo college student),
-- both labeled demo members in the UI — never real students.
-- Each gets a saved interest-quiz result (computed by the same
-- logic the app uses) and roadmap checklists at different stages,
-- so the pillar can be seen working end to end. Idempotent:
-- clears prior discovery rows for demo profiles, then re-inserts.
-- Apply: supabase.py query --ref <ref> --file tools/seed-discovery-demo.sql

begin;

delete from public.career_assessments where profile_id in
  (select id from public.profiles where is_demo);
delete from public.career_roadmap_progress where profile_id in
  (select id from public.profiles where is_demo);

insert into public.career_assessments
  (profile_id, answers, result, top_codes, dataset_version)
select p.id, '{"r1": 4, "r2": 4, "i1": 5, "i2": 5, "a1": 3, "a2": 3, "s1": 3, "s2": 3, "e1": 3, "e2": 3, "c1": 4, "c2": 4, "st-analytical": 5, "st-creative": 3, "st-people": 3, "st-communication": 3, "st-hands-on": 4, "st-organized": 4, "ws-independent": 3, "ws-team": 4, "ws-structured": 3, "ws-flexible": 3}'::jsonb,
  '{"profile": {"riasec": {"R": 75, "I": 100, "A": 50, "S": 50, "E": 50, "C": 75}, "strengths": {"analytical": 100, "creative": 50, "people": 50, "communication": 50, "hands-on": 75, "organized": 75}, "workStyles": {"independent": 50, "team": 75, "structured": 50, "flexible": 50, "people-facing": 50}, "topCodes": ["I", "C", "R"], "topStrengths": ["analytical", "hands-on", "organized"], "topWorkStyles": ["team", "flexible"]}, "topMajors": [{"id": "environment", "score": 81}, {"id": "computer-science", "score": 79}, {"id": "data-statistics", "score": 76}, {"id": "engineering", "score": 74}, {"id": "medicine-health", "score": 74}, {"id": "psychology", "score": 68}], "topCareers": [{"id": "environmental-scientist", "score": 81}, {"id": "data-scientist", "score": 79}, {"id": "software-engineer", "score": 79}, {"id": "civil-engineer", "score": 74}, {"id": "physician", "score": 74}, {"id": "registered-nurse", "score": 74}]}'::jsonb,
  array['I', 'C', 'R']::text[], '1.1.0'
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.career_assessments
  (profile_id, answers, result, top_codes, dataset_version)
select p.id, '{"r1": 3, "r2": 3, "i1": 3, "i2": 3, "a1": 4, "a2": 4, "s1": 5, "s2": 5, "e1": 3, "e2": 3, "c1": 3, "c2": 3, "st-analytical": 3, "st-creative": 4, "st-people": 5, "st-communication": 4, "st-hands-on": 3, "st-organized": 3, "ws-independent": 3, "ws-team": 5, "ws-structured": 3, "ws-flexible": 4}'::jsonb,
  '{"profile": {"riasec": {"R": 50, "I": 50, "A": 75, "S": 100, "E": 50, "C": 50}, "strengths": {"analytical": 50, "creative": 75, "people": 100, "communication": 75, "hands-on": 50, "organized": 50}, "workStyles": {"independent": 50, "team": 100, "structured": 50, "flexible": 75, "people-facing": 100}, "topCodes": ["S", "A", "C"], "topStrengths": ["people", "communication", "creative"], "topWorkStyles": ["people-facing", "team"]}, "topMajors": [{"id": "education", "score": 85}, {"id": "psychology", "score": 81}, {"id": "medicine-health", "score": 78}, {"id": "arts-design", "score": 74}, {"id": "law-policy", "score": 73}, {"id": "business", "score": 71}], "topCareers": [{"id": "teacher", "score": 85}, {"id": "psychologist", "score": 81}, {"id": "ux-designer", "score": 81}, {"id": "physician", "score": 78}, {"id": "registered-nurse", "score": 78}, {"id": "lawyer", "score": 73}]}'::jsonb,
  array['S', 'A', 'C']::text[], '1.1.0'
from public.profiles p
where p.is_demo and p.display_name = 'Jordan Ellis';


-- Maya: software-engineer roadmap, high-school step done.
insert into public.career_roadmap_progress
  (profile_id, career_id, career_title, target_major_id,
   done_steps, notes)
select p.id, 'software-engineer', 'Software engineer',
  'computer-science', array['hs']::text[],
  'Demo row: robotics captain; building one small app this term.'
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

-- Maya: civil-engineer roadmap as a second direction to compare.
insert into public.career_roadmap_progress
  (profile_id, career_id, career_title, target_major_id,
   done_steps, notes)
select p.id, 'civil-engineer', 'Civil engineer', 'engineering',
  array[]::text[],
  'Demo row: comparing CS vs engineering before applications.'
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

-- Jordan: teacher roadmap, three steps in (college student).
insert into public.career_roadmap_progress
  (profile_id, career_id, career_title, target_major_id,
   done_steps, notes)
select p.id, 'teacher', 'Teacher', 'education',
  array['hs','college-early','experience']::text[],
  'Demo row: tutoring weekly; practicum placement next term.'
from public.profiles p
where p.is_demo and p.display_name = 'Jordan Ellis';

commit;
