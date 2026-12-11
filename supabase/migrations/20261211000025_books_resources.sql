-- ClassCircle v1.25.0 (Dec 11, 2026): Books & Resources
-- (pillar 9 complete). Textbook search cache, required reading
-- lists, personal shelf, shared original notes, shelf-checked
-- book reviews. The OER library ships as versioned JSON
-- (data/books.json) linking out to providers.
--
-- Integrity model (structural, not a UI promise):
--   * No table here can hold a textbook copy: book_cache stores
--     bibliographic metadata only (title/authors/publisher/cover
--     URL on covers.openlibrary.org), shared_notes stores the
--     author's own words behind a database-required own-work
--     attestation, and there is no file-upload column anywhere.
--   * Reviews are shelf-checked in the database: an insert must
--     name a book_key that exists on the reviewer's own
--     personal_library as owned and/or reading/done, and the
--     claimed basis must match that shelf row. A wishlist row
--     (want, not owned) never qualifies. This is self-attested
--     ownership, honestly labeled - not a purchase receipt.
--   * Moderation mirrors Q&A/marketplace: one report per student
--     per target, write-only reports, trigger-maintained
--     report_count, auto-hide at 3 distinct reporters, owner
--     (private.is_owner) can still read for review; authors can
--     unpublish (shared_notes.published, reading_lists visibility)
--     or delete their own work at any time (takedown).
--   * Minors gate: publishing shared content (shared reading
--     lists, shared notes, reviews, helpful votes) needs guardian
--     consent on record for minor profiles. Private shelf/lists
--     and saving bookmarks are the student's own records.
--   * RLS on, no anon grant anywhere, column grants (report_count
--     and attestation flags are never client-readable/writable
--     beyond what is granted), (select auth.uid()) initplan
--     policies (docs/SCALE.md).
--
-- Scale note: lists bounded client-side (<=100). Indexes ship
-- with the tables; public/shared read policies use plain columns
-- plus one parent-exists check for list items. No realtime.

-- ------------------------------------------------------- book_cache
-- Open Library metadata cache, keyed by ISBN-13, with freshness
-- (fetched_at; logic BOOK_CACHE_TTL_DAYS). Any signed-in student
-- may refresh a row; constraints keep rows to sane metadata and
-- cover images to the Open Library cover host.
create table if not exists public.book_cache (
  isbn13 text primary key check (isbn13 ~ '^97[89][0-9]{10}$'),
  title text not null
    check (char_length(btrim(title)) between 1 and 300),
  authors text[] not null default '{}'
    check (cardinality(authors) <= 6),
  publisher text not null default ''
    check (char_length(publisher) <= 160),
  publish_year int check (publish_year is null
    or publish_year between 1400 and 2100),
  pages int check (pages is null or pages between 1 and 20000),
  subjects text[] not null default '{}'
    check (cardinality(subjects) <= 6),
  cover_url text not null default ''
    check (cover_url = ''
      or cover_url like 'https://covers.openlibrary.org/%'),
  source text not null default 'Open Library'
    check (source = 'Open Library'),
  source_url text not null default ''
    check (source_url = ''
      or source_url like 'https://openlibrary.org/%'),
  fetched_by uuid references public.profiles (id) on delete set null,
  fetched_at timestamptz not null default now(),
  check (title !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.book_cache enable row level security;
revoke all on public.book_cache from anon, authenticated;
grant select (isbn13, title, authors, publisher, publish_year,
              pages, subjects, cover_url, source, source_url,
              fetched_at)
  on public.book_cache to authenticated;
grant insert (isbn13, title, authors, publisher, publish_year,
              pages, subjects, cover_url, source, source_url,
              fetched_by, fetched_at)
  on public.book_cache to authenticated;
-- Upsert refresh: conflict column + payload columns update-granted.
grant update (isbn13, title, authors, publisher, publish_year,
              pages, subjects, cover_url, source, source_url,
              fetched_by, fetched_at)
  on public.book_cache to authenticated;
drop policy if exists "book_cache: signed-in read" on public.book_cache;
create policy "book_cache: signed-in read"
  on public.book_cache for select to authenticated
  using (true);
drop policy if exists "book_cache: signed-in cache metadata"
  on public.book_cache;
create policy "book_cache: signed-in cache metadata"
  on public.book_cache for insert to authenticated
  with check (fetched_by = (select auth.uid())
    and source = 'Open Library');
drop policy if exists "book_cache: signed-in refresh metadata"
  on public.book_cache;
create policy "book_cache: signed-in refresh metadata"
  on public.book_cache for update to authenticated
  using (true)
  with check (fetched_by = (select auth.uid())
    and source = 'Open Library');
create index if not exists book_cache_fetched_idx
  on public.book_cache (fetched_at desc);
create index if not exists book_cache_title_idx
  on public.book_cache (lower(title));

-- ---------------------------------------------------- reading_lists
create table if not exists public.reading_lists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  title text not null
    check (char_length(btrim(title)) between 3 and 160),
  subject text not null default '' check (char_length(subject) <= 80),
  course_code text not null default ''
    check (char_length(course_code) <= 40),
  college text not null default '' check (char_length(college) <= 160),
  description text not null default ''
    check (char_length(description) <= 1000),
  visibility text not null default 'private'
    check (visibility in ('private', 'shared')),
  is_sample boolean not null default false,
  report_count int not null default 0 check (report_count >= 0),
  item_count int not null default 0 check (item_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_sample and owner_id is null)
         or (not is_sample and owner_id is not null)),
  check (title !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (description !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.reading_lists enable row level security;
revoke all on public.reading_lists from anon, authenticated;
grant select (id, owner_id, display_name, title, subject,
              course_code, college, description, visibility,
              is_sample, item_count, created_at, updated_at)
  on public.reading_lists to authenticated;
grant insert (owner_id, display_name, title, subject, course_code,
              college, description, visibility)
  on public.reading_lists to authenticated;
grant update (display_name, title, subject, course_code, college,
              description, visibility, updated_at)
  on public.reading_lists to authenticated;
grant delete on public.reading_lists to authenticated;
drop policy if exists "reading_lists: shared or own read"
  on public.reading_lists;
create policy "reading_lists: shared or own read"
  on public.reading_lists for select to authenticated
  using ((visibility = 'shared' and report_count < 3)
         or is_sample
         or owner_id = (select auth.uid())
         or private.is_owner());
drop policy if exists "reading_lists: create own, sharing gated"
  on public.reading_lists;
create policy "reading_lists: create own, sharing gated"
  on public.reading_lists for insert to authenticated
  with check (owner_id = (select auth.uid()) and not is_sample
    and report_count = 0
    and not private.moderation_flag(title)
    and not private.moderation_flag(description)
    and (visibility = 'private'
         or exists (select 1
                      from private.profile_flags((select auth.uid())) f
                     where (not f.is_minor or f.guardian_consent))));
drop policy if exists "reading_lists: owner edits own"
  on public.reading_lists;
create policy "reading_lists: owner edits own"
  on public.reading_lists for update to authenticated
  using (owner_id = (select auth.uid()) and not is_sample)
  with check (owner_id = (select auth.uid())
    and not private.moderation_flag(title)
    and not private.moderation_flag(description)
    and (visibility = 'private'
         or exists (select 1
                      from private.profile_flags((select auth.uid())) f
                     where (not f.is_minor or f.guardian_consent))));
drop policy if exists "reading_lists: owner deletes own"
  on public.reading_lists;
create policy "reading_lists: owner deletes own"
  on public.reading_lists for delete to authenticated
  using (owner_id = (select auth.uid()) and not is_sample);
drop trigger if exists trg_reading_lists_touch on public.reading_lists;
create trigger trg_reading_lists_touch
  before update on public.reading_lists
  for each row execute function private.touch_updated_at();
create index if not exists reading_lists_shared_idx
  on public.reading_lists (visibility, lower(subject), created_at desc);
create index if not exists reading_lists_owner_idx
  on public.reading_lists (owner_id, created_at desc);

-- ----------------------------------------------- reading_list_items
create table if not exists public.reading_list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.reading_lists (id)
    on delete cascade,
  added_by uuid references public.profiles (id) on delete cascade,
  title text not null
    check (char_length(btrim(title)) between 2 and 300),
  author text not null default '' check (char_length(author) <= 200),
  isbn13 text not null default ''
    check (isbn13 = '' or isbn13 ~ '^97[89][0-9]{10}$'),
  edition text not null default '' check (char_length(edition) <= 60),
  requirement text not null default 'required'
    check (requirement in ('required', 'recommended', 'optional')),
  note text not null default '' check (char_length(note) <= 500),
  sort_order int not null default 0 check (sort_order between 0 and 999),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_sample and added_by is null)
         or (not is_sample and added_by is not null)),
  check (title !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (note !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.reading_list_items enable row level security;
revoke all on public.reading_list_items from anon, authenticated;
grant select (id, list_id, added_by, title, author, isbn13, edition,
              requirement, note, sort_order, is_sample, created_at)
  on public.reading_list_items to authenticated;
grant insert (list_id, added_by, title, author, isbn13, edition,
              requirement, note, sort_order)
  on public.reading_list_items to authenticated;
grant update (title, author, isbn13, edition, requirement, note,
              sort_order, updated_at)
  on public.reading_list_items to authenticated;
grant delete on public.reading_list_items to authenticated;
drop policy if exists "reading_list_items: read with parent list"
  on public.reading_list_items;
create policy "reading_list_items: read with parent list"
  on public.reading_list_items for select to authenticated
  using (exists (select 1 from public.reading_lists l
                  where l.id = list_id));
drop policy if exists "reading_list_items: list owner adds"
  on public.reading_list_items;
create policy "reading_list_items: list owner adds"
  on public.reading_list_items for insert to authenticated
  with check (added_by = (select auth.uid()) and not is_sample
    and not private.moderation_flag(title)
    and not private.moderation_flag(note)
    and exists (select 1 from public.reading_lists l
                 where l.id = list_id
                   and l.owner_id = (select auth.uid())
                   and not l.is_sample));
drop policy if exists "reading_list_items: list owner edits"
  on public.reading_list_items;
create policy "reading_list_items: list owner edits"
  on public.reading_list_items for update to authenticated
  using (not is_sample
    and exists (select 1 from public.reading_lists l
                 where l.id = list_id
                   and l.owner_id = (select auth.uid())))
  with check (not private.moderation_flag(title)
    and not private.moderation_flag(note));
drop policy if exists "reading_list_items: list owner deletes"
  on public.reading_list_items;
create policy "reading_list_items: list owner deletes"
  on public.reading_list_items for delete to authenticated
  using (not is_sample
    and exists (select 1 from public.reading_lists l
                 where l.id = list_id
                   and l.owner_id = (select auth.uid())));
drop trigger if exists trg_reading_list_items_touch
  on public.reading_list_items;
create trigger trg_reading_list_items_touch
  before update on public.reading_list_items
  for each row execute function private.touch_updated_at();
create or replace function private.sync_reading_list_item_count()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  update public.reading_lists l
     set item_count = (select count(*)
                         from public.reading_list_items i
                        where i.list_id =
                              coalesce(new.list_id, old.list_id))
   where l.id = coalesce(new.list_id, old.list_id);
  return coalesce(new, old);
end $$;
revoke all on function private.sync_reading_list_item_count()
  from public;
drop trigger if exists trg_reading_list_item_count
  on public.reading_list_items;
create trigger trg_reading_list_item_count
  after insert or delete on public.reading_list_items
  for each row execute function private.sync_reading_list_item_count();
create index if not exists reading_list_items_list_idx
  on public.reading_list_items (list_id, sort_order, created_at);

-- ----------------------------------------------- reading_list_marks
-- Per-student owned/needed/borrowed state over list items.
-- Owner-only: nobody sees what another student still needs.
create table if not exists public.reading_list_marks (
  list_item_id uuid not null references public.reading_list_items (id)
    on delete cascade,
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  status text not null check (status in ('needed', 'owned', 'borrowed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (list_item_id, profile_id)
);
alter table public.reading_list_marks enable row level security;
revoke all on public.reading_list_marks from anon, authenticated;
grant select, insert, delete on public.reading_list_marks
  to authenticated;
grant update (status, updated_at) on public.reading_list_marks
  to authenticated;
-- Upsert conflict columns must be update-granted for PostgREST.
grant update (list_item_id, profile_id) on public.reading_list_marks
  to authenticated;
drop policy if exists "reading_list_marks: owner only"
  on public.reading_list_marks;
create policy "reading_list_marks: owner only"
  on public.reading_list_marks for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid())
    and exists (select 1 from public.reading_list_items i
                 where i.id = list_item_id));
drop trigger if exists trg_reading_list_marks_touch
  on public.reading_list_marks;
create trigger trg_reading_list_marks_touch
  before update on public.reading_list_marks
  for each row execute function private.touch_updated_at();
create index if not exists reading_list_marks_profile_idx
  on public.reading_list_marks (profile_id, updated_at desc);

-- ------------------------------------------------- personal_library
-- The student's own shelf: want (wishlist) / reading / done,
-- owned flag, progress %, private notes. Owner-only everywhere;
-- this row is also the review gate's evidence.
create table if not exists public.personal_library (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  book_key text not null
    check (char_length(btrim(book_key)) between 3 and 120),
  title text not null
    check (char_length(btrim(title)) between 2 and 300),
  author text not null default '' check (char_length(author) <= 200),
  isbn13 text not null default ''
    check (isbn13 = '' or isbn13 ~ '^97[89][0-9]{10}$'),
  kind text not null default 'book'
    check (kind in ('book', 'oer', 'notes', 'other')),
  resource_url text not null default ''
    check (resource_url = '' or resource_url like 'https://%'),
  subject text not null default '' check (char_length(subject) <= 80),
  status text not null default 'want'
    check (status in ('want', 'reading', 'done')),
  owned boolean not null default false,
  progress_pct int not null default 0
    check (progress_pct between 0 and 100),
  notes text not null default '' check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, book_key)
);
alter table public.personal_library enable row level security;
revoke all on public.personal_library from anon, authenticated;
grant select on public.personal_library to authenticated;
grant insert (profile_id, book_key, title, author, isbn13, kind,
              resource_url, subject, status, owned, progress_pct,
              notes)
  on public.personal_library to authenticated;
grant update (title, author, isbn13, kind, resource_url, subject,
              status, owned, progress_pct, notes, updated_at)
  on public.personal_library to authenticated;
grant update (profile_id, book_key) on public.personal_library
  to authenticated;
grant delete on public.personal_library to authenticated;
drop policy if exists "personal_library: owner only"
  on public.personal_library;
create policy "personal_library: owner only"
  on public.personal_library for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));
drop trigger if exists trg_personal_library_touch
  on public.personal_library;
create trigger trg_personal_library_touch
  before update on public.personal_library
  for each row execute function private.touch_updated_at();
create index if not exists personal_library_profile_status_idx
  on public.personal_library (profile_id, status, updated_at desc);

-- ----------------------------------------------------- shared_notes
-- Original student notes/guides, text only (no file column, so no
-- textbook PDF can be distributed here), attribution via
-- display_name, own-work attestation required by check + policy.
create table if not exists public.shared_notes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  title text not null
    check (char_length(btrim(title)) between 5 and 200),
  subject text not null
    check (char_length(btrim(subject)) between 1 and 80),
  course_code text not null default ''
    check (char_length(course_code) <= 40),
  college text not null default '' check (char_length(college) <= 160),
  summary text not null default '' check (char_length(summary) <= 500),
  body text not null
    check (char_length(btrim(body)) between 100 and 20000),
  tags text[] not null default '{}' check (cardinality(tags) <= 8),
  own_work_attested boolean not null default false,
  published boolean not null default true,
  is_sample boolean not null default false,
  helpful_count int not null default 0 check (helpful_count >= 0),
  save_count int not null default 0 check (save_count >= 0),
  report_count int not null default 0 check (report_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((is_sample and author_id is null)
         or (not is_sample and author_id is not null)),
  check (is_sample or own_work_attested),
  check (title !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (summary !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (body !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.shared_notes enable row level security;
revoke all on public.shared_notes from anon, authenticated;
grant select (id, author_id, display_name, title, subject,
              course_code, college, summary, body, tags, published,
              is_sample, helpful_count, save_count, created_at,
              updated_at)
  on public.shared_notes to authenticated;
grant insert (author_id, display_name, title, subject, course_code,
              college, summary, body, tags, own_work_attested,
              published)
  on public.shared_notes to authenticated;
grant update (display_name, title, subject, course_code, college,
              summary, body, tags, published, updated_at)
  on public.shared_notes to authenticated;
grant delete on public.shared_notes to authenticated;
drop policy if exists "shared_notes: published or own read"
  on public.shared_notes;
create policy "shared_notes: published or own read"
  on public.shared_notes for select to authenticated
  using ((published and report_count < 3)
         or author_id = (select auth.uid())
         or private.is_owner());
drop policy if exists "shared_notes: publish own work, minors gated"
  on public.shared_notes;
create policy "shared_notes: publish own work, minors gated"
  on public.shared_notes for insert to authenticated
  with check (author_id = (select auth.uid()) and not is_sample
    and own_work_attested and report_count = 0
    and not private.moderation_flag(title)
    and not private.moderation_flag(summary)
    and not private.moderation_flag(body)
    and exists (select 1
                  from private.profile_flags((select auth.uid())) f
                 where (not f.is_minor or f.guardian_consent)));
drop policy if exists "shared_notes: author edits or unpublishes"
  on public.shared_notes;
create policy "shared_notes: author edits or unpublishes"
  on public.shared_notes for update to authenticated
  using (author_id = (select auth.uid()) and not is_sample)
  with check (author_id = (select auth.uid()) and own_work_attested
    and not private.moderation_flag(title)
    and not private.moderation_flag(summary)
    and not private.moderation_flag(body));
drop policy if exists "shared_notes: author deletes (takedown)"
  on public.shared_notes;
create policy "shared_notes: author deletes (takedown)"
  on public.shared_notes for delete to authenticated
  using (author_id = (select auth.uid()) and not is_sample);
drop trigger if exists trg_shared_notes_touch on public.shared_notes;
create trigger trg_shared_notes_touch
  before update on public.shared_notes
  for each row execute function private.touch_updated_at();
create index if not exists shared_notes_subject_idx
  on public.shared_notes (lower(subject), helpful_count desc,
                           created_at desc);
create index if not exists shared_notes_author_idx
  on public.shared_notes (author_id, created_at desc);
create index if not exists shared_notes_recent_idx
  on public.shared_notes (published, created_at desc);

-- ------------------------------------------- shared_note_votes/saves
create table if not exists public.shared_note_votes (
  note_id uuid not null references public.shared_notes (id)
    on delete cascade,
  voter_id uuid not null references public.profiles (id)
    on delete cascade,
  created_at timestamptz not null default now(),
  primary key (note_id, voter_id)
);
alter table public.shared_note_votes enable row level security;
revoke all on public.shared_note_votes from anon, authenticated;
grant select, insert, delete on public.shared_note_votes
  to authenticated;
drop policy if exists "shared_note_votes: read own votes"
  on public.shared_note_votes;
create policy "shared_note_votes: read own votes"
  on public.shared_note_votes for select to authenticated
  using (voter_id = (select auth.uid()));
drop policy if exists "shared_note_votes: helpful, never own notes"
  on public.shared_note_votes;
create policy "shared_note_votes: helpful, never own notes"
  on public.shared_note_votes for insert to authenticated
  with check (voter_id = (select auth.uid())
    and exists (select 1
                  from private.profile_flags((select auth.uid())) f
                 where (not f.is_minor or f.guardian_consent))
    and exists (select 1 from public.shared_notes n
                 where n.id = note_id and n.published
                   and n.report_count < 3
                   and (n.author_id is null
                        or n.author_id <> (select auth.uid()))));
drop policy if exists "shared_note_votes: remove own vote"
  on public.shared_note_votes;
create policy "shared_note_votes: remove own vote"
  on public.shared_note_votes for delete to authenticated
  using (voter_id = (select auth.uid()));
create or replace function private.sync_shared_note_helpful_count()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  update public.shared_notes n
     set helpful_count = (select count(*)
                            from public.shared_note_votes v
                           where v.note_id =
                                 coalesce(new.note_id, old.note_id))
   where n.id = coalesce(new.note_id, old.note_id);
  return coalesce(new, old);
end $$;
revoke all on function private.sync_shared_note_helpful_count()
  from public;
drop trigger if exists trg_shared_note_helpful_count
  on public.shared_note_votes;
create trigger trg_shared_note_helpful_count
  after insert or delete on public.shared_note_votes
  for each row execute function private.sync_shared_note_helpful_count();

create table if not exists public.shared_note_saves (
  note_id uuid not null references public.shared_notes (id)
    on delete cascade,
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  created_at timestamptz not null default now(),
  primary key (note_id, profile_id)
);
alter table public.shared_note_saves enable row level security;
revoke all on public.shared_note_saves from anon, authenticated;
grant select, insert, delete on public.shared_note_saves
  to authenticated;
drop policy if exists "shared_note_saves: owner only"
  on public.shared_note_saves;
create policy "shared_note_saves: owner only"
  on public.shared_note_saves for all to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid())
    and exists (select 1 from public.shared_notes n
                 where n.id = note_id));
create or replace function private.sync_shared_note_save_count()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  update public.shared_notes n
     set save_count = (select count(*)
                         from public.shared_note_saves s
                        where s.note_id =
                              coalesce(new.note_id, old.note_id))
   where n.id = coalesce(new.note_id, old.note_id);
  return coalesce(new, old);
end $$;
revoke all on function private.sync_shared_note_save_count()
  from public;
drop trigger if exists trg_shared_note_save_count
  on public.shared_note_saves;
create trigger trg_shared_note_save_count
  after insert or delete on public.shared_note_saves
  for each row execute function private.sync_shared_note_save_count();
create index if not exists shared_note_saves_profile_idx
  on public.shared_note_saves (profile_id, created_at desc);

-- ----------------------------------------------------- book_reviews
create table if not exists public.book_reviews (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id)
    on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  book_key text not null
    check (char_length(btrim(book_key)) between 3 and 120),
  isbn13 text not null default ''
    check (isbn13 = '' or isbn13 ~ '^97[89][0-9]{10}$'),
  title text not null
    check (char_length(btrim(title)) between 2 and 300),
  author text not null default '' check (char_length(author) <= 200),
  rating int not null check (rating between 1 and 5),
  headline text not null
    check (char_length(btrim(headline)) between 3 and 160),
  body text not null
    check (char_length(btrim(body)) between 20 and 3000),
  basis text not null
    check (basis in ('owned', 'read', 'owned_and_read')),
  is_sample boolean not null default false,
  report_count int not null default 0 check (report_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, book_key),
  check (headline !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'),
  check (body !~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
);
alter table public.book_reviews enable row level security;
revoke all on public.book_reviews from anon, authenticated;
grant select (id, profile_id, display_name, book_key, isbn13, title,
              author, rating, headline, body, basis, is_sample,
              created_at, updated_at)
  on public.book_reviews to authenticated;
grant insert (profile_id, display_name, book_key, isbn13, title,
              author, rating, headline, body, basis)
  on public.book_reviews to authenticated;
grant update (display_name, rating, headline, body, basis,
              updated_at)
  on public.book_reviews to authenticated;
grant delete on public.book_reviews to authenticated;
drop policy if exists "book_reviews: read unless auto-hidden"
  on public.book_reviews;
create policy "book_reviews: read unless auto-hidden"
  on public.book_reviews for select to authenticated
  using (report_count < 3
         or profile_id = (select auth.uid())
         or private.is_owner());
-- The shelf gate: basis must match the reviewer's own shelf row
-- for this book_key (owned flag and/or reading/done status).
drop policy if exists "book_reviews: shelf-checked reviewers only"
  on public.book_reviews;
create policy "book_reviews: shelf-checked reviewers only"
  on public.book_reviews for insert to authenticated
  with check (profile_id = (select auth.uid()) and not is_sample
    and report_count = 0
    and not private.moderation_flag(headline)
    and not private.moderation_flag(body)
    and exists (select 1
                  from private.profile_flags((select auth.uid())) f
                 where (not f.is_minor or f.guardian_consent))
    and exists (select 1 from public.personal_library s
                 where s.profile_id = (select auth.uid())
                   and s.book_key = book_reviews.book_key
                   and ((basis = 'owned' and s.owned)
                     or (basis = 'read'
                         and s.status in ('reading', 'done'))
                     or (basis = 'owned_and_read' and s.owned
                         and s.status in ('reading', 'done')))));
drop policy if exists "book_reviews: author edits own"
  on public.book_reviews;
create policy "book_reviews: author edits own"
  on public.book_reviews for update to authenticated
  using (profile_id = (select auth.uid()) and not is_sample)
  with check (profile_id = (select auth.uid())
    and not private.moderation_flag(headline)
    and not private.moderation_flag(body)
    and exists (select 1 from public.personal_library s
                 where s.profile_id = (select auth.uid())
                   and s.book_key = book_reviews.book_key
                   and ((basis = 'owned' and s.owned)
                     or (basis = 'read'
                         and s.status in ('reading', 'done'))
                     or (basis = 'owned_and_read' and s.owned
                         and s.status in ('reading', 'done')))));
drop policy if exists "book_reviews: author deletes own"
  on public.book_reviews;
create policy "book_reviews: author deletes own"
  on public.book_reviews for delete to authenticated
  using (profile_id = (select auth.uid()) and not is_sample);
drop trigger if exists trg_book_reviews_touch on public.book_reviews;
create trigger trg_book_reviews_touch
  before update on public.book_reviews
  for each row execute function private.touch_updated_at();
create index if not exists book_reviews_book_idx
  on public.book_reviews (book_key, created_at desc);
create index if not exists book_reviews_profile_idx
  on public.book_reviews (profile_id, created_at desc);
create index if not exists book_reviews_title_idx
  on public.book_reviews (lower(title), created_at desc);

-- ---------------------------------------------------- books_reports
create table if not exists public.books_reports (
  target_type text not null check (target_type in
    ('reading_list', 'shared_note', 'book_review')),
  target_id uuid not null,
  reporter_id uuid not null references public.profiles (id)
    on delete cascade,
  reason text not null default 'other' check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (target_type, target_id, reporter_id)
);
alter table public.books_reports enable row level security;
revoke all on public.books_reports from anon, authenticated;
grant insert on public.books_reports to authenticated;
drop policy if exists "books_reports: report others"
  on public.books_reports;
create policy "books_reports: report others"
  on public.books_reports for insert to authenticated
  with check (reporter_id = (select auth.uid())
    and ((target_type = 'reading_list' and not exists (
            select 1 from public.reading_lists l
             where l.id = target_id
               and l.owner_id = (select auth.uid())))
      or (target_type = 'shared_note' and not exists (
            select 1 from public.shared_notes n
             where n.id = target_id
               and n.author_id = (select auth.uid())))
      or (target_type = 'book_review' and not exists (
            select 1 from public.book_reviews r
             where r.id = target_id
               and r.profile_id = (select auth.uid())))));
create or replace function private.sync_books_report_count()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if new.target_type = 'reading_list' then
    update public.reading_lists l
       set report_count = (select count(*) from public.books_reports r
                            where r.target_type = 'reading_list'
                              and r.target_id = new.target_id)
     where l.id = new.target_id;
  elsif new.target_type = 'shared_note' then
    update public.shared_notes n
       set report_count = (select count(*) from public.books_reports r
                            where r.target_type = 'shared_note'
                              and r.target_id = new.target_id)
     where n.id = new.target_id;
  else
    update public.book_reviews r2
       set report_count = (select count(*) from public.books_reports r
                            where r.target_type = 'book_review'
                              and r.target_id = new.target_id)
     where r2.id = new.target_id;
  end if;
  return new;
end $$;
revoke all on function private.sync_books_report_count() from public;
drop trigger if exists trg_books_report_count on public.books_reports;
create trigger trg_books_report_count
  after insert on public.books_reports
  for each row execute function private.sync_books_report_count();
create index if not exists books_reports_target_idx
  on public.books_reports (target_type, target_id);
