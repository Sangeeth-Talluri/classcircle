-- ClassCircle v1.3.0 (Dec 10, 2026): past-questions bank, structured
-- lecturer ratings, semester plans.
--
-- Safety model unchanged and nowhere weakened:
--   * RLS on every table; default deny; column grants limit what any
--     client role can read or write (moderation state, report counts,
--     sample flags are never client-writable).
--   * Past questions: public read is APPROVED rows only, and a row
--     auto-hides from public read once 3 distinct signed-in users have
--     reported it (pending human review / takedown). Contributor id is
--     never in the public column grant, so contributors — minors
--     included — are not identifiable and there is no contact path.
--     Sharing requires a rights attestation (check constraint, not
--     just UI) and submissions start 'pending': nothing a user shares
--     is public until a moderator approves it (service role).
--   * Lecturer ratings: NO raw row is publicly readable. The only
--     public read is lecturer_aggregates(), which returns averages
--     only when at least 3 ratings exist, otherwise just the count
--     and enough=false. Insert requires a verified student profile
--     (service-role-set flag, as before); a verified minor also needs
--     guardian consent on record. One rating per user per
--     lecturer/course/term (unique constraint on normalized keys).
--     Free-text comments carry a moderation state and are not exposed
--     by any client read path in v1.3.
--   * Semester plans: owner-only rows, same pattern as applications.
--   * Scale (docs/SCALE.md): indexes ship with the tables, public
--     list policy reads plain columns (no per-row function calls),
--     auth.uid() in (select ...) initplan form, per-user daily caps
--     on the two user-generated-content tables.

-- ------------------------------------------------------- past_questions
create table public.past_questions (
  id uuid primary key default gen_random_uuid(),
  contributor_id uuid references public.profiles (id) on delete cascade,
  subject text not null check (char_length(btrim(subject)) between 1 and 80),
  course text not null check (char_length(btrim(course)) between 1 and 120),
  exam_type text not null default 'practice'
    check (exam_type in ('midterm', 'final', 'quiz', 'practice', 'other')),
  year int check (year between 1950 and 2100),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null check (char_length(btrim(body)) between 1 and 8000),
  answer text check (char_length(answer) <= 8000),
  -- Rights attestation is a database fact, not a UI promise: a row
  -- cannot exist without it.
  rights_attested boolean not null check (rights_attested),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'taken_down')),
  report_count int not null default 0 check (report_count >= 0),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (is_sample or contributor_id is not null),
  check (not is_sample or contributor_id is null),
  -- No contact info in shared material (minors-safe, no side channel).
  check (title !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (body !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (answer is null
         or answer !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);

alter table public.past_questions enable row level security;
revoke all on public.past_questions from anon, authenticated;
-- Public columns deliberately exclude contributor_id (never identify
-- a contributor, minor or not), rights_attested and report_count.
grant select (id, subject, course, exam_type, year, title, body,
              answer, status, is_sample, created_at, updated_at)
  on public.past_questions to anon, authenticated;
grant insert (contributor_id, subject, course, exam_type, year, title,
              body, answer, rights_attested)
  on public.past_questions to authenticated;
-- Owner may fix a submission while it is pending/rejected; status,
-- report_count and is_sample have no client grant at all.
grant update (subject, course, exam_type, year, title, body, answer,
              updated_at)
  on public.past_questions to authenticated;
grant delete on public.past_questions to authenticated;

-- Public read: approved only, and auto-hidden at 3 distinct reports
-- until a moderator reviews (takedown path). Plain columns only, so
-- the partial index below serves it (SCALE.md rule 3).
create policy "past_questions: public read approved"
  on public.past_questions for select to anon, authenticated
  using (status = 'approved' and report_count < 3);

create policy "past_questions: contributor reads own"
  on public.past_questions for select to authenticated
  using (contributor_id = (select auth.uid()));

create policy "past_questions: signed-in share with attestation"
  on public.past_questions for insert to authenticated
  with check (
    contributor_id = (select auth.uid())
    and rights_attested
    and status = 'pending'
    and not is_sample
    and report_count = 0
  );

create policy "past_questions: contributor edits own unapproved"
  on public.past_questions for update to authenticated
  using (contributor_id = (select auth.uid())
         and status in ('pending', 'rejected'))
  with check (contributor_id = (select auth.uid())
              and status in ('pending', 'rejected'));

create policy "past_questions: contributor deletes own"
  on public.past_questions for delete to authenticated
  using (contributor_id = (select auth.uid()));

create trigger trg_past_questions_touch
  before update on public.past_questions
  for each row execute function private.touch_updated_at();

-- Own submissions (incl. pending/rejected status) via RPC, because
-- contributor_id is deliberately absent from the client column
-- grants: granting it so clients could filter by it would also let
-- any signed-in user read other contributors' ids on approved rows.
-- The WHERE clause pins rows to auth.uid(); no parameter to point
-- it at anyone else (my_profile() pattern, migration 3).
create or replace function public.my_past_questions()
returns table (
  id uuid, subject text, course text, exam_type text, year int,
  title text, status text, is_sample boolean, created_at timestamptz
)
language sql stable security definer set search_path = public
as $$
  select q.id, q.subject, q.course, q.exam_type, q.year, q.title,
         q.status, q.is_sample, q.created_at
  from public.past_questions q
  where q.contributor_id = auth.uid()
  order by q.created_at desc
  limit 50
$$;
revoke all on function public.my_past_questions() from public, anon;
grant execute on function public.my_past_questions() to authenticated;

-- Reports: one per user per question (PK), write-only via RPC. No
-- client grants at all, so reporters are never identifiable either.
create table public.past_question_reports (
  question_id uuid not null references public.past_questions (id)
    on delete cascade,
  reporter_id uuid not null references public.profiles (id)
    on delete cascade,
  reason text not null default 'other'
    check (reason in ('copyright', 'inaccurate', 'unsafe', 'other')),
  created_at timestamptz not null default now(),
  primary key (question_id, reporter_id)
);

alter table public.past_question_reports enable row level security;
revoke all on public.past_question_reports from anon, authenticated;
-- Deliberately no policies: only the security-definer RPC below and
-- the service role (moderation) can touch this table.

-- Report action. Signed-in only (anonymous reports could be used to
-- hide legitimate material), idempotent per user, and the count it
-- maintains is what auto-hides a question at 3 distinct reporters.
create or replace function public.report_past_question(
  question_id uuid, reason text default 'other')
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  inserted int;
begin
  if auth.uid() is null then
    raise exception 'sign in to report';
  end if;
  if reason not in ('copyright', 'inaccurate', 'unsafe', 'other') then
    raise exception 'unknown report reason';
  end if;
  insert into public.past_question_reports (question_id, reporter_id, reason)
  values (question_id, auth.uid(), reason)
  on conflict (question_id, reporter_id) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 1 then
    update public.past_questions
    set report_count = report_count + 1
    where id = question_id;
  end if;
  return inserted = 1;
end;
$$;
revoke all on function public.report_past_question(uuid, text)
  from public, anon;
grant execute on function public.report_past_question(uuid, text)
  to authenticated;

-- Daily share cap (feedback-guard pattern, migration 4): a bot or a
-- dump account cannot flood the moderation queue.
create or replace function private.past_question_rate_guard()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  recent int;
begin
  select count(*) into recent from public.past_questions
  where contributor_id = new.contributor_id
    and created_at > now() - interval '1 day';
  if recent >= 20 then
    raise exception 'share limit: try again tomorrow';
  end if;
  return new;
end;
$$;
revoke all on function private.past_question_rate_guard() from public;
grant execute on function private.past_question_rate_guard()
  to authenticated;

create trigger trg_past_questions_rate_guard
  before insert on public.past_questions
  for each row execute function private.past_question_rate_guard();

-- ------------------------------------------------------ lecturer_ratings
create table public.lecturer_ratings (
  id uuid primary key default gen_random_uuid(),
  rater_id uuid not null references public.profiles (id)
    on delete cascade,
  lecturer_name text not null
    check (char_length(btrim(lecturer_name)) between 1 and 120),
  school text check (char_length(school) <= 160),
  course text not null check (char_length(btrim(course)) between 1 and 120),
  term text not null check (char_length(btrim(term)) between 1 and 40),
  -- Normalized keys make "Prof. A " and "prof. a" the same lecturer
  -- for the one-rating rule and the aggregate lookup.
  lecturer_key text generated always as
    (lower(btrim(lecturer_name))) stored,
  course_key text generated always as (lower(btrim(course))) stored,
  term_key text generated always as (lower(btrim(term))) stored,
  clarity int not null check (clarity between 1 and 5),
  fairness int not null check (fairness between 1 and 5),
  support int not null check (support between 1 and 5),
  -- Workload: 5 = heaviest. Labeled as such in the UI; it is context,
  -- not a quality score.
  workload int not null check (workload between 1 and 5),
  tags text[] not null default '{}'
    check (cardinality(tags) <= 5
           and tags <@ array[
             'clear explanations', 'worked examples', 'fast pace',
             'slow pace', 'generous office hours', 'tough grading',
             'fair grading', 'lots of homework', 'project based',
             'exam heavy', 'great feedback', 'recorded lectures',
             'discussion based', 'approachable']),
  comment text check (char_length(comment) <= 500),
  moderation_state text not null default 'pending'
    check (moderation_state in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (rater_id, lecturer_key, course_key, term_key),
  check (comment is null
         or comment !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);

alter table public.lecturer_ratings enable row level security;
revoke all on public.lecturer_ratings from anon, authenticated;
-- Own-row read only (so a student can see/withdraw their rating).
-- There is NO public select policy and no anon grant: raw rows, and
-- therefore raters, are never publicly readable.
grant select (id, lecturer_name, school, course, term, clarity,
              fairness, support, workload, tags, comment,
              moderation_state, created_at, updated_at)
  on public.lecturer_ratings to authenticated;
grant insert (rater_id, lecturer_name, school, course, term, clarity,
              fairness, support, workload, tags, comment)
  on public.lecturer_ratings to authenticated;
grant update (clarity, fairness, support, workload, tags, comment,
              updated_at)
  on public.lecturer_ratings to authenticated;
grant delete on public.lecturer_ratings to authenticated;

create policy "lecturer_ratings: rater reads own"
  on public.lecturer_ratings for select to authenticated
  using (rater_id = (select auth.uid()));

-- Verified students only — the whole point vs anonymous rating
-- sites. A verified minor additionally needs guardian consent, the
-- same participation gate as buddy/session requests.
create policy "lecturer_ratings: verified student rates"
  on public.lecturer_ratings for insert to authenticated
  with check (
    rater_id = (select auth.uid())
    and moderation_state = 'pending'
    and exists (select 1 from private.profile_flags(auth.uid()) f
                where f.verified_student
                  and (not f.is_minor or f.guardian_consent))
  );

create policy "lecturer_ratings: rater edits own"
  on public.lecturer_ratings for update to authenticated
  using (rater_id = (select auth.uid()))
  with check (rater_id = (select auth.uid()));

create policy "lecturer_ratings: rater withdraws own"
  on public.lecturer_ratings for delete to authenticated
  using (rater_id = (select auth.uid()));

create trigger trg_lecturer_ratings_touch
  before update on public.lecturer_ratings
  for each row execute function private.touch_updated_at();

-- Editing a comment re-queues it for moderation; a previously
-- approved comment cannot be swapped for unreviewed text.
create or replace function private.reset_comment_moderation()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.comment is distinct from old.comment then
    new.moderation_state := 'pending';
  end if;
  return new;
end;
$$;
revoke all on function private.reset_comment_moderation() from public;
grant execute on function private.reset_comment_moderation()
  to authenticated;

create trigger trg_lecturer_ratings_comment_moderation
  before update of comment on public.lecturer_ratings
  for each row execute function private.reset_comment_moderation();

-- Daily cap across lecturers (unique constraint already stops
-- repeat-rating the same lecturer/course/term).
create or replace function private.lecturer_rating_rate_guard()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  recent int;
begin
  select count(*) into recent from public.lecturer_ratings
  where rater_id = new.rater_id
    and created_at > now() - interval '1 day';
  if recent >= 20 then
    raise exception 'rating limit: try again tomorrow';
  end if;
  return new;
end;
$$;
revoke all on function private.lecturer_rating_rate_guard() from public;
grant execute on function private.lecturer_rating_rate_guard()
  to authenticated;

create trigger trg_lecturer_ratings_rate_guard
  before insert on public.lecturer_ratings
  for each row execute function private.lecturer_rating_rate_guard();

-- The ONLY public read of lecturer ratings: aggregates, thresholded.
-- Below 3 ratings the averages and tags are null/empty — a single
-- rater can never be reverse-identified from a published average.
-- Bounded input (<= 50 names) so one call serves a whole page of
-- lecturer cards (SCALE.md: no unbounded queries).
create or replace function public.lecturer_aggregates(
  lecturer_names text[])
returns table (
  lecturer_name text,
  rating_count bigint,
  enough boolean,
  clarity numeric,
  fairness numeric,
  support numeric,
  workload numeric,
  top_tags jsonb
)
language sql stable security definer set search_path = public
as $$
  with wanted as (
    select distinct lower(btrim(n)) as key, btrim(n) as display
    from unnest(coalesce(lecturer_names, '{}'::text[])) as n
    where btrim(n) <> ''
    limit 50
  ),
  agg as (
    select r.lecturer_key,
           count(*) as n,
           round(avg(r.clarity), 1) as clarity,
           round(avg(r.fairness), 1) as fairness,
           round(avg(r.support), 1) as support,
           round(avg(r.workload), 1) as workload
    from public.lecturer_ratings r
    join wanted w on w.key = r.lecturer_key
    group by r.lecturer_key
  ),
  tag_counts as (
    select r.lecturer_key, t.tag, count(*) as n
    from public.lecturer_ratings r
    join wanted w on w.key = r.lecturer_key
    cross join lateral unnest(r.tags) as t(tag)
    group by r.lecturer_key, t.tag
  )
  select w.display,
         coalesce(a.n, 0),
         coalesce(a.n, 0) >= 3,
         case when coalesce(a.n, 0) >= 3 then a.clarity end,
         case when coalesce(a.n, 0) >= 3 then a.fairness end,
         case when coalesce(a.n, 0) >= 3 then a.support end,
         case when coalesce(a.n, 0) >= 3 then a.workload end,
         case when coalesce(a.n, 0) >= 3 then coalesce(
           (select jsonb_agg(jsonb_build_object('tag', tc.tag,
                                                'count', tc.n)
                             order by tc.n desc, tc.tag)
            from (select * from tag_counts
                  where lecturer_key = w.key
                  order by n desc, tag limit 5) tc),
           '[]'::jsonb)
         else '[]'::jsonb end
  from wanted w
  left join agg a on a.lecturer_key = w.key
$$;
revoke all on function public.lecturer_aggregates(text[]) from public;
grant execute on function public.lecturer_aggregates(text[])
  to anon, authenticated;

-- -------------------------------------------------------- semester_plans
create table public.semester_plans (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  term_label text not null
    check (char_length(btrim(term_label)) between 1 and 60),
  -- courses: [{name, credits, expected_grade}] and milestones:
  -- [{label, done}] — validated in app logic; size-capped here so a
  -- plan row stays small at 100k users.
  courses jsonb not null default '[]'::jsonb
    check (jsonb_typeof(courses) = 'array'
           and octet_length(courses::text) <= 20000),
  milestones jsonb not null default '[]'::jsonb
    check (jsonb_typeof(milestones) = 'array'
           and octet_length(milestones::text) <= 20000),
  credits_target numeric(5, 1)
    check (credits_target > 0 and credits_target <= 40),
  gpa_goal numeric(3, 2) check (gpa_goal >= 0 and gpa_goal <= 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, term_label)
);

alter table public.semester_plans enable row level security;
revoke all on public.semester_plans from anon, authenticated;
grant select on public.semester_plans to authenticated;
grant insert (profile_id, term_label, courses, milestones,
              credits_target, gpa_goal)
  on public.semester_plans to authenticated;
grant update (term_label, courses, milestones, credits_target,
              gpa_goal, updated_at)
  on public.semester_plans to authenticated;
grant delete on public.semester_plans to authenticated;

create policy "semester_plans: owner only"
  on public.semester_plans for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create trigger trg_semester_plans_touch
  before update on public.semester_plans
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------- indexes
-- Public past-question browse: only visible rows, filterable the way
-- the UI filters (subject / exam type / year, newest first).
create index past_questions_public_idx
  on public.past_questions (subject, exam_type, year desc,
                            created_at desc)
  where status = 'approved' and report_count < 3;
create index past_questions_course_idx
  on public.past_questions (lower(course))
  where status = 'approved' and report_count < 3;
create index past_questions_contributor_idx
  on public.past_questions (contributor_id, created_at desc);
-- Moderation queue: oldest pending first; reported approved rows.
create index past_questions_moderation_idx
  on public.past_questions (status, created_at)
  where status = 'pending';
create index past_question_reports_question_idx
  on public.past_question_reports (question_id, created_at desc);

-- Aggregate lookup + one-rating rule (unique index covers rater).
create index lecturer_ratings_lecturer_idx
  on public.lecturer_ratings (lecturer_key, course_key);
create index lecturer_ratings_rater_created_idx
  on public.lecturer_ratings (rater_id, created_at desc);
-- Moderation queue for comments.
create index lecturer_ratings_moderation_idx
  on public.lecturer_ratings (moderation_state, created_at)
  where moderation_state = 'pending' and comment is not null;

create index semester_plans_profile_idx
  on public.semester_plans (profile_id, updated_at desc);

-- ------------------------------------------------------------- seed data
-- Labeled SAMPLE past questions: original practice material written
-- for ClassCircle (mirrors data/past-questions.json), not real exam
-- papers. is_sample = true, no contributor. Safe to delete when real
-- approved material exists:
--   delete from public.past_questions where is_sample;
insert into public.past_questions
  (subject, course, exam_type, year, title, body, answer,
   rights_attested, status, is_sample)
values
  ('Mathematics', 'Calculus I', 'midterm', 2025,
   'Derivative of a product (sample)',
   'Find d/dx of x^2 * sin(x). Show each step.',
   'Use the product rule: 2x*sin(x) + x^2*cos(x).',
   true, 'approved', true),
  ('Biology', 'Intro Biology', 'quiz', 2025,
   'Photosynthesis inputs (sample)',
   'List the inputs and outputs of photosynthesis, and name the organelle where it happens.',
   'Inputs: carbon dioxide, water, light energy. Outputs: glucose and oxygen. It happens in the chloroplast.',
   true, 'approved', true),
  ('Computer Science', 'Data Structures', 'final', 2025,
   'Binary search complexity (sample)',
   'Why is binary search O(log n)? Explain in two or three sentences.',
   'Each comparison halves the remaining search space, so after k steps n/2^k items remain; reaching 1 item takes log2(n) steps.',
   true, 'approved', true)
on conflict do nothing;
