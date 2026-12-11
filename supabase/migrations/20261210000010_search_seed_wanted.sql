-- v1.6.1: marketplace wanted-requests + richer labeled sample seed.
-- Search must demo like a real product: popular colleges/subjects
-- (incl. Georgia State math/stats) have labeled sample listings so
-- "Math" + "GSU" finds help instead of a dead end. Samples remain
-- is_sample = true, no seller account, UI-labeled, not requestable.

-- Wanted requests ride the feedback table as their own category.
alter table public.feedback
  drop constraint if exists feedback_category_check;
alter table public.feedback
  add constraint feedback_category_check
  check (category in ('bug', 'idea', 'praise', 'other',
                      'marketplace_wanted'));

insert into public.marketplace_listings
  (display_name, college, course_code, subject, title, description,
   listing_type, price_cents, format, active, is_sample,
   own_work_attested, integrity_attested)
select v.display_name, v.college, v.course_code, v.subject, v.title,
       v.description, v.listing_type, v.price_cents, v.format,
       true, true, true, true
from (values
  ('Alex M. (sample scholar)', 'Georgia State University', 'MATH 1070',
   'Statistics',
   'Elementary statistics tutoring — distributions made simple (sample)',
   'Sample listing: friendly weekly sessions on probability, z-scores, and hypothesis tests with practice problems we solve together.',
   'tutoring', 1800, 'both'),
  ('Jasmine K. (sample scholar)', 'Georgia State University', 'BIOL 2107',
   'Biology',
   'Principles of Biology I study guide + diagrams (sample)',
   'Sample listing: my own study guide with labeled diagrams, vocabulary drills, and original practice questions.',
   'study_guide', 1000, 'online'),
  ('Chris D. (sample scholar)', 'Georgia Institute of Technology',
   'MATH 1552', 'Mathematics',
   'Integral calculus problem sessions (sample)',
   'Sample listing: small-group problem solving for techniques of integration and series, step by step.',
   'tutoring', 2500, 'both'),
  ('Emily S. (sample scholar)', 'University of Georgia', 'CHEM 1211',
   'Chemistry',
   'Gen Chem I notes with worked examples (sample)',
   'Sample listing: cleaned-up lecture notes covering atomic structure through bonding, with the mistakes I made highlighted.',
   'notes', 900, 'online'),
  ('Noah P. (sample scholar)', 'Arizona State University', 'PSY 101',
   'Psychology',
   'Intro psych exam review sessions (sample)',
   'Sample listing: review sessions before each exam — key studies, vocabulary, and how the professor likes questions phrased.',
   'tutoring', 1500, 'online'),
  ('Sofia L. (sample scholar)', 'UCLA', 'ECON 1', 'Economics',
   'Principles of economics study guide (sample)',
   'Sample listing: graphs-first study guide for supply, demand, elasticity, and market structures with practice sets.',
   'study_guide', 1400, 'online'),
  ('Ben H. (sample scholar)', 'Ohio State University', 'PHYSICS 1250',
   'Physics',
   'Mechanics tutoring — free-body diagrams without tears (sample)',
   'Sample listing: patient tutoring on kinematics, forces, and energy. Bring homework questions; we work them together.',
   'tutoring', 2000, 'both'),
  ('Grace W. (sample scholar)', 'New York University', 'FINC-UB 2',
   'Business',
   'Foundations of finance notes + formula sheet (sample)',
   'Sample listing: my own notes and a one-page formula sheet for time value of money, bonds, and stocks.',
   'notes', 1600, 'online'),
  ('Imani J. (sample scholar)', 'Howard University', 'NURS 201',
   'Health Sciences',
   'Anatomy & physiology study sessions (sample)',
   'Sample listing: weekly review of body systems with labeled diagrams and recall drills for nursing students.',
   'tutoring', 1900, 'on_campus'),
  ('Kayla B. (sample scholar)', 'Spelman College', 'MATH 115',
   'Mathematics',
   'Precalculus confidence sessions (sample)',
   'Sample listing: supportive sessions on functions and trigonometry so calculus feels friendly next term.',
   'tutoring', 0, 'both'),
  ('Omar F. (sample scholar)', 'Kennesaw State University', 'CSE 1321',
   'Computer Science',
   'Intro programming project guidance (sample)',
   'Sample listing: I help you debug and plan your own projects — concepts, structure, and testing. Your code stays yours.',
   'project_help', 1700, 'online'),
  ('Lily C. (sample scholar)', 'University of Central Florida', 'ENC 1101',
   'English',
   'Composition essay feedback — outline to final draft (sample)',
   'Sample listing: feedback on your own drafts for structure and clarity. I never write essays for anyone.',
   'project_help', 1300, 'online')
) as v(display_name, college, course_code, subject, title, description,
       listing_type, price_cents, format)
where not exists (
  select 1 from public.marketplace_listings l
  where l.is_sample and l.title = v.title
);
