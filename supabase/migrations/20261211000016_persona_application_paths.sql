-- v1.14.0 persona relevance: applications belong to high schoolers.
-- College students opt into the application paths that apply to
-- them (transfer, graduate school, scholarships); off by default
-- (empty array). The column is a private preference: owner reads it
-- via my_profile() (setof profiles), nobody else can select it.

alter table public.profiles
  add column if not exists application_paths text[] not null default '{}'
  check (application_paths <@ array['transfer', 'grad_school', 'scholarships']::text[]);

-- Owner may set their own paths at onboarding and in profile
-- settings (row policies already restrict to id = auth.uid()).
-- Deliberately NO select grant to anon/authenticated: other
-- people's application plans are not public data.
grant insert (application_paths) on public.profiles to authenticated;
grant update (application_paths) on public.profiles to authenticated;
