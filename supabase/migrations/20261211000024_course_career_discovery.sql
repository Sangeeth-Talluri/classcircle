-- ClassCircle v1.24.0 (Dec 11, 2026): Course & Career Discovery
-- (pillar 8 complete). Interest/skills assessment results and
-- personal career-roadmap checklists. The datasets themselves
-- (majors, professions, certifications, online courses) ship with
-- the app as versioned JSON with typical/approximate labels.
--
-- Safety model:
--   * Owner-only everywhere: RLS on, no anon grant, column grants
--     (profile_id insert-only), (select auth.uid()) initplan
--     policies (docs/SCALE.md). Assessment answers/results are
--     private guidance for the student — never public, never used
--     for ranking/matching, never shared with colleges/employers.
--   * The assessment is guidance, not diagnosis/destiny (logic
--     ASSESSMENT_GUIDANCE_NOTE); retakes append new rows so growth
--     over time stays visible to the student themselves.
--
-- Scale note: <= ~20 assessment attempts, <= ~12 roadmaps per
-- student. Lists bounded client-side (<=100). No realtime.

-- ------------------------------------------------- career_assessments
create table if not exists public.career_assessments (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  -- Raw 1-5 answers keyed by question id (logic ASSESSMENT_QUESTIONS).
  answers jsonb not null
    check (jsonb_typeof(answers) = 'object'
           and pg_column_size(answers) <= 8192),
  -- Scored profile + top matches snapshot (logic scoreAssessment /
  -- assessmentMatches), so history survives dataset updates.
  result jsonb not null default '{}'::jsonb
    check (jsonb_typeof(result) = 'object'
           and pg_column_size(result) <= 32768),
  top_codes text[] not null default '{}'
    check (cardinality(top_codes) <= 3),
  dataset_version text check (dataset_version is null
    or char_length(dataset_version) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.career_assessments enable row level security;
revoke all on public.career_assessments from anon, authenticated;
grant select on public.career_assessments to authenticated;
grant insert (profile_id, answers, result, top_codes, dataset_version)
  on public.career_assessments to authenticated;
grant update (result, top_codes, dataset_version, updated_at)
  on public.career_assessments to authenticated;
grant delete on public.career_assessments to authenticated;
drop policy if exists "career_assessments: owner only"
  on public.career_assessments;
create policy "career_assessments: owner only"
  on public.career_assessments for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
drop trigger if exists trg_career_assessments_touch
  on public.career_assessments;
create trigger trg_career_assessments_touch
  before update on public.career_assessments
  for each row execute function private.touch_updated_at();
create index if not exists career_assessments_profile_created_idx
  on public.career_assessments (profile_id, created_at desc);

-- --------------------------------------------- career_roadmap_progress
create table if not exists public.career_roadmap_progress (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  career_id text not null
    check (char_length(btrim(career_id)) between 1 and 120),
  career_title text not null
    check (char_length(btrim(career_title)) between 1 and 200),
  target_major_id text check (target_major_id is null
    or char_length(target_major_id) <= 120),
  -- Step ids from the profession roadmap in data/professions.json.
  done_steps text[] not null default '{}'
    check (cardinality(done_steps) <= 20),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, career_id)
);
alter table public.career_roadmap_progress enable row level security;
revoke all on public.career_roadmap_progress from anon, authenticated;
grant select on public.career_roadmap_progress to authenticated;
grant insert (profile_id, career_id, career_title, target_major_id,
              done_steps, notes)
  on public.career_roadmap_progress to authenticated;
grant update (career_title, target_major_id, done_steps, notes,
              updated_at)
  on public.career_roadmap_progress to authenticated;
grant delete on public.career_roadmap_progress to authenticated;
-- Upsert conflict columns must be update-granted for PostgREST
-- ON CONFLICT DO UPDATE; the owner policy still pins the row.
grant update (profile_id, career_id)
  on public.career_roadmap_progress to authenticated;
drop policy if exists "career_roadmap_progress: owner only"
  on public.career_roadmap_progress;
create policy "career_roadmap_progress: owner only"
  on public.career_roadmap_progress for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
drop trigger if exists trg_career_roadmap_progress_touch
  on public.career_roadmap_progress;
create trigger trg_career_roadmap_progress_touch
  before update on public.career_roadmap_progress
  for each row execute function private.touch_updated_at();
create index if not exists career_roadmap_progress_profile_idx
  on public.career_roadmap_progress (profile_id, updated_at desc);
