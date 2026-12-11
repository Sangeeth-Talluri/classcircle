-- ClassCircle v1.19.0 (Dec 11, 2026): AI Study Buddy complete.
-- Pillar 2 (docs/VISION.md): quiz generator + manual builder,
-- flashcards with spaced review, timed practice tests, document
-- tutor, lecture summarizer, weak topics, revision planner,
-- explain-like-15. AI runs through /api/ai (new modes below);
-- manual/rule-based paths work before the Gemini key exists.
--
-- Safety model:
--   * Owner-only by default: RLS on, no anon grant, column
--     grants (profile_id insert-only), (select auth.uid())
--     initplan policies (docs/SCALE.md rule 2).
--   * Quizzes/decks may be shared READ-ONLY to one circle:
--     members can take a shared quiz (their attempt is theirs)
--     or copy a shared deck (their schedule is theirs). Nobody
--     can edit another student's rows; attempts and study notes
--     (documents, summaries, plans) are never shared.
--   * Sharing creates no contact surface: no author contact
--     columns, no messaging path. Minors gates elsewhere are
--     untouched; a shared row is visible only inside a circle
--     the viewer already belongs to.
--   * JSON payloads are size-capped; text is length-capped.
--
-- Scale note: ~5-50 quizzes, ~2-20 decks, ~50-500 cards,
-- ~10-200 attempts, ~5-50 notes per student. Lists bounded
-- client-side (<=200, cards <=1000 for due review). Indexes
-- cover each screen; no realtime.

-- ------------------------------------------------------ study_quizzes
-- questions: [{kind, prompt, choices[], answerIndex, answerText,
-- explanation, topic}] — validated/normalized in logic.js.
create table if not exists public.study_quizzes (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  title text not null
    check (char_length(btrim(title)) between 1 and 160),
  subject text not null
    check (char_length(btrim(subject)) between 1 and 80),
  topic text not null default ''
    check (char_length(topic) <= 120),
  source text not null default 'manual'
    check (source in ('manual', 'ai')),
  questions jsonb not null default '[]'::jsonb
    check (jsonb_typeof(questions) = 'array'
           and jsonb_array_length(questions) between 1 and 30
           and octet_length(questions::text) <= 60000),
  shared_circle_id uuid references public.circles (id)
    on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.study_quizzes enable row level security;
revoke all on public.study_quizzes from anon, authenticated;
grant select on public.study_quizzes to authenticated;
grant insert (profile_id, title, subject, topic, source, questions,
              shared_circle_id)
  on public.study_quizzes to authenticated;
grant update (title, subject, topic, source, questions,
              shared_circle_id, updated_at)
  on public.study_quizzes to authenticated;
grant delete on public.study_quizzes to authenticated;

create policy "study_quizzes: owner writes"
  on public.study_quizzes for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
create policy "study_quizzes: circle members read shared"
  on public.study_quizzes for select to authenticated
  using (shared_circle_id is not null and exists (
    select 1 from public.circle_members m
    where m.circle_id = study_quizzes.shared_circle_id
      and m.profile_id = (select auth.uid())));

create trigger trg_study_quizzes_touch
  before update on public.study_quizzes
  for each row execute function private.touch_updated_at();

create index if not exists study_quizzes_profile_created_idx
  on public.study_quizzes (profile_id, created_at desc);
create index if not exists study_quizzes_shared_circle_idx
  on public.study_quizzes (shared_circle_id)
  where shared_circle_id is not null;

-- ----------------------------------------------------- study_attempts
-- One row per submitted quiz / timed practice test. Private
-- forever: scores never feed ranking, ads or matching.
create table if not exists public.study_attempts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  quiz_id uuid references public.study_quizzes (id)
    on delete set null,
  quiz_title text not null
    check (char_length(btrim(quiz_title)) between 1 and 160),
  subject text not null default ''
    check (char_length(subject) <= 80),
  mode text not null default 'quiz'
    check (mode in ('quiz', 'practice')),
  score int not null check (score >= 0),
  total int not null check (total between 1 and 30),
  percent int not null check (percent between 0 and 100),
  duration_seconds int not null default 0
    check (duration_seconds between 0 and 86400),
  answers jsonb not null default '[]'::jsonb
    check (jsonb_typeof(answers) = 'array'
           and octet_length(answers::text) <= 20000),
  topic_breakdown jsonb not null default '[]'::jsonb
    check (jsonb_typeof(topic_breakdown) = 'array'
           and octet_length(topic_breakdown::text) <= 8000),
  created_at timestamptz not null default now(),
  check (score <= total)
);

alter table public.study_attempts enable row level security;
revoke all on public.study_attempts from anon, authenticated;
grant select on public.study_attempts to authenticated;
grant insert (profile_id, quiz_id, quiz_title, subject, mode, score,
              total, percent, duration_seconds, answers,
              topic_breakdown)
  on public.study_attempts to authenticated;
grant delete on public.study_attempts to authenticated;

create policy "study_attempts: owner only"
  on public.study_attempts for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create index if not exists study_attempts_profile_created_idx
  on public.study_attempts (profile_id, created_at desc);
create index if not exists study_attempts_quiz_idx
  on public.study_attempts (quiz_id);

-- -------------------------------------------------------- study_decks
create table if not exists public.study_decks (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  title text not null
    check (char_length(btrim(title)) between 1 and 160),
  subject text not null
    check (char_length(btrim(subject)) between 1 and 80),
  topic text not null default ''
    check (char_length(topic) <= 120),
  source text not null default 'manual'
    check (source in ('manual', 'ai')),
  shared_circle_id uuid references public.circles (id)
    on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.study_decks enable row level security;
revoke all on public.study_decks from anon, authenticated;
grant select on public.study_decks to authenticated;
grant insert (profile_id, title, subject, topic, source,
              shared_circle_id)
  on public.study_decks to authenticated;
grant update (title, subject, topic, source, shared_circle_id,
              updated_at)
  on public.study_decks to authenticated;
grant delete on public.study_decks to authenticated;

create policy "study_decks: owner writes"
  on public.study_decks for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
create policy "study_decks: circle members read shared"
  on public.study_decks for select to authenticated
  using (shared_circle_id is not null and exists (
    select 1 from public.circle_members m
    where m.circle_id = study_decks.shared_circle_id
      and m.profile_id = (select auth.uid())));

create trigger trg_study_decks_touch
  before update on public.study_decks
  for each row execute function private.touch_updated_at();

create index if not exists study_decks_profile_created_idx
  on public.study_decks (profile_id, created_at desc);
create index if not exists study_decks_shared_circle_idx
  on public.study_decks (shared_circle_id)
  where shared_circle_id is not null;

-- -------------------------------------------------------- study_cards
-- SM-2-lite state per card (logic.js sm2Review): ease,
-- interval_days, repetitions, lapses, due_on, last_grade.
create table if not exists public.study_cards (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  deck_id uuid not null references public.study_decks (id)
    on delete cascade,
  front text not null
    check (char_length(btrim(front)) between 1 and 600),
  back text not null
    check (char_length(btrim(back)) between 1 and 1200),
  hint text not null default ''
    check (char_length(hint) <= 300),
  ease numeric(4, 2) not null default 2.5
    check (ease between 1.3 and 2.8),
  interval_days int not null default 0
    check (interval_days between 0 and 180),
  repetitions int not null default 0
    check (repetitions between 0 and 10000),
  lapses int not null default 0
    check (lapses between 0 and 10000),
  due_on date not null default current_date,
  last_grade text
    check (last_grade is null
           or last_grade in ('again', 'hard', 'good', 'easy')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.study_cards enable row level security;
revoke all on public.study_cards from anon, authenticated;
grant select on public.study_cards to authenticated;
grant insert (profile_id, deck_id, front, back, hint, ease,
              interval_days, repetitions, lapses, due_on, last_grade)
  on public.study_cards to authenticated;
grant update (deck_id, front, back, hint, ease, interval_days,
              repetitions, lapses, due_on, last_grade, updated_at)
  on public.study_cards to authenticated;
grant delete on public.study_cards to authenticated;

create policy "study_cards: owner writes"
  on public.study_cards for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
-- Members of the circle a deck is shared with may read its cards
-- (to copy the deck); grading always happens on their own copy.
create policy "study_cards: circle members read shared deck"
  on public.study_cards for select to authenticated
  using (exists (
    select 1 from public.study_decks d
    join public.circle_members m
      on m.circle_id = d.shared_circle_id
    where d.id = study_cards.deck_id
      and m.profile_id = (select auth.uid())));

create trigger trg_study_cards_touch
  before update on public.study_cards
  for each row execute function private.touch_updated_at();

create index if not exists study_cards_profile_due_idx
  on public.study_cards (profile_id, due_on);
create index if not exists study_cards_deck_idx
  on public.study_cards (deck_id, created_at);

-- -------------------------------------------------------- study_notes
-- Saved documents (document tutor), lecture summaries and
-- revision plans. Private; body/result capped.
create table if not exists public.study_notes (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  kind text not null
    check (kind in ('document', 'lecture_summary', 'revision_plan')),
  title text not null
    check (char_length(btrim(title)) between 1 and 160),
  subject text not null default ''
    check (char_length(subject) <= 80),
  body text not null default ''
    check (char_length(body) <= 20000),
  result text not null default ''
    check (char_length(result) <= 12000),
  meta jsonb not null default '{}'::jsonb
    check (jsonb_typeof(meta) = 'object'
           and octet_length(meta::text) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.study_notes enable row level security;
revoke all on public.study_notes from anon, authenticated;
grant select on public.study_notes to authenticated;
grant insert (profile_id, kind, title, subject, body, result, meta)
  on public.study_notes to authenticated;
grant update (kind, title, subject, body, result, meta, updated_at)
  on public.study_notes to authenticated;
grant delete on public.study_notes to authenticated;

create policy "study_notes: owner only"
  on public.study_notes for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create trigger trg_study_notes_touch
  before update on public.study_notes
  for each row execute function private.touch_updated_at();

create index if not exists study_notes_profile_kind_idx
  on public.study_notes (profile_id, kind, created_at desc);

-- ------------------------------------------- AI usage: new modes
-- Extend the feature allow-list for the Study Buddy modes.
-- Plan caps unchanged (Free 10/day, Pro 100/day across modes).
alter table public.ai_usage
  drop constraint if exists ai_usage_feature_check;
alter table public.ai_usage
  add constraint ai_usage_feature_check check (feature in (
    'advisor', 'essay_coach', 'study_coach', 'match_explain',
    'deadline_plan', 'quiz_gen', 'flashcard_gen', 'document_tutor',
    'lecture_summary', 'explain15'
  ));

create or replace function public.record_ai_usage(
  p_feature text,
  p_input_chars int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_date date := (timezone('utc', now()))::date;
  v_limit int := 10;
  v_plan text := 'free';
  v_used int := 0;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  if p_feature not in (
    'advisor', 'essay_coach', 'study_coach', 'match_explain',
    'deadline_plan', 'quiz_gen', 'flashcard_gen', 'document_tutor',
    'lecture_summary', 'explain15'
  ) then
    raise exception 'unknown AI feature' using errcode = '22023';
  end if;

  select case
           when plan in ('pro', 'founding')
            and (plan_expires is null or plan_expires > now())
           then plan else 'free' end
    into v_plan
    from public.profiles where id = v_user_id;
  v_plan := coalesce(v_plan, 'free');
  v_limit := case when v_plan = 'free' then 10 else 100 end;

  perform pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':' || v_date::text, 0)
  );

  select coalesce(sum(request_count), 0)::int
    into v_used
    from public.ai_usage
   where user_id = v_user_id
     and usage_date = v_date;

  if v_used >= v_limit then
    return jsonb_build_object(
      'allowed', false,
      'used', v_used,
      'remaining', 0,
      'daily_limit', v_limit,
      'plan', v_plan
    );
  end if;

  insert into public.ai_usage (
    user_id, usage_date, feature, request_count, input_chars, updated_at
  ) values (
    v_user_id,
    v_date,
    p_feature,
    1,
    greatest(0, least(coalesce(p_input_chars, 0), 30000)),
    now()
  )
  on conflict (user_id, usage_date, feature) do update
    set request_count = public.ai_usage.request_count + 1,
        input_chars = public.ai_usage.input_chars + excluded.input_chars,
        updated_at = now();

  return jsonb_build_object(
    'allowed', true,
    'used', v_used + 1,
    'remaining', v_limit - v_used - 1,
    'daily_limit', v_limit,
    'plan', v_plan
  );
end;
$$;

revoke all on function public.record_ai_usage(text, int)
  from public, anon;
grant execute on function public.record_ai_usage(text, int)
  to authenticated;
