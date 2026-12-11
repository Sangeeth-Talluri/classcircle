-- ClassCircle v1.4.0 (Dec 10, 2026): application command center.
--
-- Extends the owner-only applications tracker (migration 1) into a
-- per-college command center: richer application fields, a component
-- checklist per application (essays, recommendations, transcripts...),
-- and private document storage (metadata table + private bucket).
--
-- Safety model unchanged and nowhere weakened:
--   * RLS on every table; default deny; NO anon grant anywhere here.
--     Applications, components and documents are private to their
--     owner — minors included; nothing in this migration is public.
--   * Composite foreign keys (application_id, profile_id) ->
--     applications (id, profile_id) make it structurally impossible
--     to attach a component/document to someone else's application,
--     even knowing its uuid.
--   * Documents live in a PRIVATE storage bucket (public = false).
--     The only client access is via storage.objects policies that
--     pin every object to the owner's folder (<auth.uid()>/...);
--     reads happen through short-lived signed URLs minted by the
--     owner. Bucket enforces 10 MiB and a document mime allowlist
--     server-side; the metadata table mirrors both checks.
--   * Scale (docs/SCALE.md): indexes ship with the tables, policies
--     use the (select auth.uid()) initplan form, list reads are
--     bounded client-side (<=100/page in api.js).

-- ------------------------------------------- applications: new fields
alter table public.applications
  add column if not exists college_id text
    check (char_length(college_id) <= 120),
  add column if not exists application_system text
    check (char_length(application_system) <= 60),
  add column if not exists notes text
    check (char_length(notes) <= 4000),
  add column if not exists fee_cents int
    check (fee_cents >= 0),
  add column if not exists fee_waiver boolean not null default false,
  add column if not exists estimated_net_price_cents int
    check (estimated_net_price_cents >= 0),
  -- Free text (length-capped) rather than a check list: decision
  -- wording varies by college (accepted/admitted/waitlisted/...).
  add column if not exists decision text
    check (char_length(decision) <= 40);
-- updated_at already exists (migration 1); no column needed.
-- Table-level select/insert/update/delete grants to authenticated
-- (migration 1) already cover the new columns; owner-only RLS
-- policy (migration 4 initplan form) is unchanged.

-- Status lifecycle for the command center. 'planning' (the existing
-- default) and 'in_progress' (existing rows / current UI) are kept
-- so no existing row or client write breaks; the new stages are
-- researching -> drafting -> ready -> submitted -> decision.
alter table public.applications
  drop constraint if exists applications_status_check;
alter table public.applications
  add constraint applications_status_check
  check (status in ('planning', 'researching', 'in_progress',
                    'drafting', 'ready', 'submitted', 'decision'));

-- Round vocabulary: existing early/regular/rolling kept, specific
-- rounds added (ed/ea/rd/rea/transfer).
alter table public.applications
  drop constraint if exists applications_round_check;
alter table public.applications
  add constraint applications_round_check
  check (round in ('early', 'regular', 'rolling',
                    'ed', 'ea', 'rd', 'rea', 'transfer'));

-- Target for the composite FKs below: an (application, owner) pair
-- is unique, so children can reference the pair and never point at
-- another student's application.
create unique index if not exists applications_id_profile_uidx
  on public.applications (id, profile_id);

-- Keep updated_at honest on every write (migration 3 helper).
drop trigger if exists trg_applications_touch on public.applications;
create trigger trg_applications_touch
  before update on public.applications
  for each row execute function private.touch_updated_at();

-- Owner dashboard filters by stage then deadline; college_id lookup
-- supports "already tracking this college?" without a scan.
create index if not exists applications_profile_status_deadline_idx
  on public.applications (profile_id, status, deadline);
create index if not exists applications_profile_college_idx
  on public.applications (profile_id, college_id)
  where college_id is not null;

-- ------------------------------------------------ application_components
create table public.application_components (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null,
  profile_id uuid not null
    references public.profiles (id) on delete cascade,
  kind text not null default 'other'
    check (kind in ('essay', 'supplement', 'recommendation',
                    'transcript', 'test_scores', 'fee',
                    'financial_aid', 'portfolio', 'interview',
                    'other')),
  title text not null default ''
    check (char_length(title) <= 160),
  status text not null default 'todo'
    check (status in ('todo', 'drafting', 'ready', 'submitted',
                      'waived')),
  due_date date,
  notes text check (char_length(notes) <= 4000),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One row per named component per application (seeding defaults
  -- twice cannot duplicate); distinct titles allow e.g. two
  -- recommendation letters.
  unique (application_id, kind, title),
  foreign key (application_id, profile_id)
    references public.applications (id, profile_id)
    on delete cascade
);

alter table public.application_components enable row level security;
revoke all on public.application_components from anon, authenticated;
grant select on public.application_components to authenticated;
grant insert (application_id, profile_id, kind, title, status,
              due_date, notes, sort_order)
  on public.application_components to authenticated;
-- A component cannot be moved to another application/owner.
grant update (kind, title, status, due_date, notes, sort_order,
              updated_at)
  on public.application_components to authenticated;
grant delete on public.application_components to authenticated;

create policy "application_components: owner only"
  on public.application_components for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create trigger trg_application_components_touch
  before update on public.application_components
  for each row execute function private.touch_updated_at();

-- Per-application checklist in display order; cross-application
-- "what is due / still open" list for the owner.
create index application_components_application_sort_idx
  on public.application_components (application_id, sort_order,
                                     due_date);
create index application_components_profile_status_due_idx
  on public.application_components (profile_id, status, due_date);

-- ------------------------------------------------- application_documents
-- Metadata only; bytes live in the private bucket below. A document
-- may be unattached (application_id null, e.g. a general transcript)
-- or attached to one of the owner's applications (composite FK).
create table public.application_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid,
  profile_id uuid not null
    references public.profiles (id) on delete cascade,
  storage_path text not null unique
    check (char_length(storage_path) between 1 and 512),
  file_name text not null
    check (char_length(file_name) between 1 and 255),
  mime_type text not null
    check (mime_type in ('application/pdf', 'image/png',
                         'image/jpeg', 'image/webp', 'text/plain',
                         'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  size_bytes bigint not null
    check (size_bytes >= 0 and size_bytes <= 10485760),
  -- Free text (length-capped): document kinds are a UI vocabulary,
  -- the safety-relevant checks are mime/size/owner above.
  document_kind text not null default 'other'
    check (char_length(document_kind) <= 40),
  created_at timestamptz not null default now(),
  foreign key (application_id, profile_id)
    references public.applications (id, profile_id)
    on delete cascade
);

alter table public.application_documents enable row level security;
revoke all on public.application_documents from anon, authenticated;
grant select on public.application_documents to authenticated;
grant insert (application_id, profile_id, storage_path, file_name,
              mime_type, size_bytes, document_kind)
  on public.application_documents to authenticated;
-- Re-file a document under another own application / rename it;
-- storage_path, mime and size are facts of the upload, immutable.
grant update (application_id, file_name, document_kind)
  on public.application_documents to authenticated;
grant delete on public.application_documents to authenticated;

create policy "application_documents: owner only"
  on public.application_documents for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create index application_documents_profile_created_idx
  on public.application_documents (profile_id, created_at desc);
create index application_documents_application_created_idx
  on public.application_documents (application_id, created_at desc)
  where application_id is not null;

-- --------------------------------------------- private document bucket
-- Private bucket: no public URLs, ever. 10 MiB cap and the same
-- mime allowlist as the metadata table, enforced by Storage itself
-- so a client that skips api.js validation still cannot store
-- executables or oversize files.
insert into storage.buckets
  (id, name, public, file_size_limit, allowed_mime_types)
values
  ('application-documents', 'application-documents', false,
   10485760,
   array['application/pdf', 'image/png', 'image/jpeg', 'image/webp',
         'text/plain',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Object policies: authenticated owners only, and only inside their
-- own folder (<auth.uid()>/... — api.js uploads to exactly that
-- prefix). No anon policy exists, so anonymous access is denied.
-- storage.objects already has RLS enabled by Supabase.
drop policy if exists "application-documents: owner reads own folder"
  on storage.objects;
create policy "application-documents: owner reads own folder"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'application-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "application-documents: owner uploads to own folder"
  on storage.objects;
create policy "application-documents: owner uploads to own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'application-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "application-documents: owner updates own folder"
  on storage.objects;
create policy "application-documents: owner updates own folder"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'application-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'application-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "application-documents: owner deletes own folder"
  on storage.objects;
create policy "application-documents: owner deletes own folder"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'application-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
