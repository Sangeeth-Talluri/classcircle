-- Books & resources demo seed (v1.25): Maya Chen (demo high-school
-- senior) and Jordan Ellis (demo college student), both labeled
-- demo members in the UI — never real students — plus labeled
-- sample rows (is_sample, no owner). Shows the pillar working end
-- to end: cached Open Library metadata, a shared sample reading
-- list with owned/needed marks, personal shelves (wishlist,
-- reading, done), shared original notes with helpful/save
-- signals, and shelf-checked reviews whose basis matches the
-- reviewer's shelf row. Idempotent: clears prior books rows for
-- demo profiles and sample rows, then re-inserts.
-- Apply: supabase.py query --ref <ref> --file tools/seed-books-demo.sql

begin;

delete from public.shared_note_votes where voter_id in
  (select id from public.profiles where is_demo);
delete from public.shared_note_saves where profile_id in
  (select id from public.profiles where is_demo);
delete from public.book_reviews where profile_id in
  (select id from public.profiles where is_demo);
delete from public.shared_notes
 where is_sample or author_id in
  (select id from public.profiles where is_demo);
delete from public.reading_lists
 where is_sample or owner_id in
  (select id from public.profiles where is_demo);
delete from public.personal_library where profile_id in
  (select id from public.profiles where is_demo);

-- Cached metadata (as an Open Library lookup would have stored).
insert into public.book_cache
  (isbn13, title, authors, publisher, publish_year, pages,
   subjects, cover_url, source, source_url, fetched_at)
values
  ('9780262033848', 'Introduction to Algorithms',
   array['Thomas H. Cormen', 'Charles E. Leiserson',
         'Ronald L. Rivest', 'Clifford Stein'],
   'MIT Press', 2009, 1292,
   array['Computer Science', 'Algorithms'],
   'https://covers.openlibrary.org/b/isbn/9780262033848-M.jpg',
   'Open Library',
   'https://openlibrary.org/isbn/9780262033848', now()),
  ('9780132350884', 'Clean Code',
   array['Robert C. Martin'], 'Prentice Hall', 2008, 464,
   array['Computer Science', 'Software Engineering'],
   'https://covers.openlibrary.org/b/isbn/9780132350884-M.jpg',
   'Open Library',
   'https://openlibrary.org/isbn/9780132350884', now()),
  ('9781449373320', 'Designing Data-Intensive Applications',
   array['Martin Kleppmann'], 'O''Reilly Media', 2017, 616,
   array['Computer Science', 'Databases'],
   'https://covers.openlibrary.org/b/isbn/9781449373320-M.jpg',
   'Open Library',
   'https://openlibrary.org/isbn/9781449373320', now()),
  ('9780131103627', 'The C Programming Language',
   array['Brian W. Kernighan', 'Dennis M. Ritchie'],
   'Prentice Hall', 1988, 272,
   array['Computer Science', 'Programming'],
   'https://covers.openlibrary.org/b/isbn/9780131103627-M.jpg',
   'Open Library',
   'https://openlibrary.org/isbn/9780131103627', now())
on conflict (isbn13) do update set
  title = excluded.title, authors = excluded.authors,
  publisher = excluded.publisher,
  publish_year = excluded.publish_year, pages = excluded.pages,
  subjects = excluded.subjects, cover_url = excluded.cover_url,
  source_url = excluded.source_url, fetched_at = now();

-- Sample shared reading list (no owner, labeled sample).
insert into public.reading_lists
  (owner_id, display_name, title, subject, course_code, college,
   description, visibility, is_sample)
values (null, 'ClassCircle sample',
  'CS 201 Data Structures — required books', 'Computer Science',
  'CS 201', 'Sample college',
  'Sample list from the pilot demo community. Match the ISBN on your own syllabus before buying.',
  'shared', true);

insert into public.reading_list_items
  (list_id, added_by, title, author, isbn13, edition, requirement,
   note, sort_order, is_sample)
select l.id, null, 'Introduction to Algorithms',
  'Cormen, Leiserson, Rivest, Stein', '9780262033848', '3rd edition',
  'required', 'Chapters 1-14 this term; library reserve copies go fast.',
  0, true
from public.reading_lists l
where l.is_sample and l.title like 'CS 201%';

insert into public.reading_list_items
  (list_id, added_by, title, author, isbn13, edition, requirement,
   note, sort_order, is_sample)
select l.id, null, 'Clean Code', 'Robert C. Martin',
  '9780132350884', '', 'recommended',
  'For the team project code reviews.', 1, true
from public.reading_lists l
where l.is_sample and l.title like 'CS 201%';

-- Jordan's shared list (demo college student).
insert into public.reading_lists
  (owner_id, display_name, title, subject, course_code, college,
   description, visibility, is_sample)
select p.id, 'Jordan Ellis',
  'Nursing prerequisites — anatomy and stats', 'Health & Nursing',
  'BIO 201', coalesce(p.school, ''),
  'Demo row: the two prerequisites that gate the nursing application, with free open editions.',
  'shared', false
from public.profiles p
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.reading_list_items
  (list_id, added_by, title, author, isbn13, edition, requirement,
   note, sort_order, is_sample)
select l.id, l.owner_id, 'Anatomy and Physiology 2e', 'OpenStax',
  '', 'OpenStax 2e', 'required',
  'Free open edition — see Open resources. Print only the chapters you annotate.',
  0, false
from public.reading_lists l
where l.title like 'Nursing prerequisites%';

insert into public.reading_list_items
  (list_id, added_by, title, author, isbn13, edition, requirement,
   note, sort_order, is_sample)
select l.id, l.owner_id, 'Introductory Statistics', 'OpenStax',
  '', 'OpenStax 2e', 'required',
  'Free open edition; calculator sections matter for the exam.',
  1, false
from public.reading_lists l
where l.title like 'Nursing prerequisites%';

-- Maya's private list (demo high-school senior).
insert into public.reading_lists
  (owner_id, display_name, title, subject, course_code, college,
   description, visibility, is_sample)
select p.id, 'Maya Chen', 'AP season reading', 'Mathematics',
  'AP Calculus', '', 'Demo row: private list for spring exams.',
  'private', false
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.reading_list_items
  (list_id, added_by, title, author, isbn13, edition, requirement,
   note, sort_order, is_sample)
select l.id, l.owner_id, 'Precalculus', 'OpenStax', '',
  'OpenStax 2e', 'recommended',
  'Free open edition for trig refreshers.', 0, false
from public.reading_lists l
where l.title = 'AP season reading';

-- Owned/needed marks on the sample list.
insert into public.reading_list_marks (list_item_id, profile_id, status)
select i.id, p.id, 'owned'
from public.reading_list_items i
join public.reading_lists l on l.id = i.list_id and l.is_sample
join public.profiles p
  on p.is_demo and p.display_name = 'Jordan Ellis'
where i.title = 'Introduction to Algorithms';

insert into public.reading_list_marks (list_item_id, profile_id, status)
select i.id, p.id, 'needed'
from public.reading_list_items i
join public.reading_lists l on l.id = i.list_id and l.is_sample
join public.profiles p
  on p.is_demo and p.display_name = 'Maya Chen'
where i.title = 'Introduction to Algorithms';

-- Personal shelves.
insert into public.personal_library
  (profile_id, book_key, title, author, isbn13, kind, subject,
   status, owned, progress_pct, notes)
select p.id, 'isbn:9780262033848', 'Introduction to Algorithms',
  'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein',
  '9780262033848', 'book', 'Computer Science', 'reading', false, 35,
  'Demo row: library copy, chapters 1-6 done.'
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.personal_library
  (profile_id, book_key, title, author, isbn13, kind, subject,
   status, owned, progress_pct, notes)
select p.id, 'title:precalculus', 'Precalculus', 'OpenStax', '',
  'oer', 'Mathematics', 'reading', false, 60,
  'Demo row: free open edition, trig chapters.'
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

insert into public.personal_library
  (profile_id, book_key, title, author, isbn13, kind, subject,
   status, owned, progress_pct, notes)
select p.id, 'isbn:9780132350884', 'Clean Code',
  'Robert C. Martin', '9780132350884', 'book',
  'Computer Science', 'done', true, 100,
  'Demo row: bought used from the marketplace, finished in March.'
from public.profiles p
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.personal_library
  (profile_id, book_key, title, author, isbn13, kind, subject,
   status, owned, progress_pct, notes)
select p.id, 'isbn:9781449373320',
  'Designing Data-Intensive Applications', 'Martin Kleppmann',
  '9781449373320', 'book', 'Computer Science', 'want', false, 0,
  'Demo row: wishlist — checking the library first.'
from public.profiles p
where p.is_demo and p.display_name = 'Jordan Ellis';

-- Shared original notes: one sample, one per demo student.
insert into public.shared_notes
  (author_id, display_name, title, subject, course_code, college,
   summary, body, tags, own_work_attested, published, is_sample)
values (null, 'ClassCircle sample',
  'Data structures: trees in plain words', 'Computer Science',
  'CS 201', 'Sample college',
  'Sample notes: binary trees, traversals and when to use each.',
  'Sample original notes written for the ClassCircle demo. A binary tree is just a family tree for data: every node has at most two children, left and right. In-order traversal visits left, then the node, then right, which prints a search tree in sorted order. Pre-order copies the tree shape, post-order deletes safely from the leaves up. My rule of thumb: sorted output means in-order, copying means pre-order, cleanup means post-order. Draw small trees by hand until the pattern feels boring; that boredom is understanding.',
  array['trees', 'exam prep'], true, true, true);

insert into public.shared_notes
  (author_id, display_name, title, subject, course_code, college,
   summary, body, tags, own_work_attested, published, is_sample)
select p.id, 'Jordan Ellis',
  'Anatomy: body systems without the panic', 'Health & Nursing',
  'BIO 201', coalesce(p.school, ''),
  'Demo notes: learn systems by what they move, not by memorizing lists.',
  'Demo original notes. I stopped memorizing anatomy as lists and started asking one question per system: what does it move? The heart moves blood, the lungs move air, the gut moves food, nerves move signals. Once the cargo is clear, the structures make sense as pumps, pipes, filters and wires. For exams I redraw each system as a flow diagram from memory, then check the textbook figure. Two passes a week beat one long cram, and teaching the flow to a study buddy exposes every gap fast.',
  array['anatomy', 'study method'], true, true, false
from public.profiles p
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.shared_notes
  (author_id, display_name, title, subject, course_code, college,
   summary, body, tags, own_work_attested, published, is_sample)
select p.id, 'Maya Chen',
  'Algebra refreshers before calculus', 'Mathematics',
  'AP Calculus', '',
  'Demo notes: the five algebra moves calculus keeps reusing.',
  'Demo original notes. Calculus problems rarely fail on calculus; they fail on algebra. The five moves that keep returning: factoring out a common term, completing the square, splitting a fraction into partial fractions, rationalizing a denominator, and turning roots into fractional exponents. I keep one worked example of each on a single page and redo them cold every Sunday. When a derivative problem stalls, I check which of the five moves the expression is hiding before touching any calculus rule.',
  array['algebra', 'calculus prep'], true, true, false
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

-- Helpful/save signals between demo students.
insert into public.shared_note_votes (note_id, voter_id)
select n.id, p.id from public.shared_notes n
join public.profiles p
  on p.is_demo and p.display_name = 'Maya Chen'
where n.title like 'Anatomy: body systems%';

insert into public.shared_note_votes (note_id, voter_id)
select n.id, p.id from public.shared_notes n
join public.profiles p
  on p.is_demo and p.display_name = 'Jordan Ellis'
where n.title like 'Algebra refreshers%';

insert into public.shared_note_saves (note_id, profile_id)
select n.id, p.id from public.shared_notes n
join public.profiles p
  on p.is_demo and p.display_name = 'Maya Chen'
where n.is_sample;

-- Shelf-checked reviews (basis matches each shelf row above).
insert into public.book_reviews
  (profile_id, display_name, book_key, isbn13, title, author,
   rating, headline, body, basis, is_sample)
select p.id, 'Jordan Ellis', 'isbn:9780132350884', '9780132350884',
  'Clean Code', 'Robert C. Martin', 5,
  'Changed how our team reviews code',
  'Demo review. Bought a used copy and finished it in March. The naming and small-functions chapters paid off immediately in our project reviews. Some examples feel dated, but the habits are not.',
  'owned_and_read', true
from public.profiles p
where p.is_demo and p.display_name = 'Jordan Ellis';

insert into public.book_reviews
  (profile_id, display_name, book_key, isbn13, title, author,
   rating, headline, body, basis, is_sample)
select p.id, 'Maya Chen', 'isbn:9780262033848', '9780262033848',
  'Introduction to Algorithms',
  'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein',
  4, 'Heavy book, clear if you go slowly',
  'Demo review. Reading a library copy before college. The sorting chapters are clear with worked examples; the proofs need a second pass. Check the library before buying — it is expensive new.',
  'read', true
from public.profiles p
where p.is_demo and p.display_name = 'Maya Chen';

commit;
