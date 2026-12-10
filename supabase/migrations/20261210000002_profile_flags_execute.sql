-- Fix: anon reads of tutor_listings failed with
--   401 {"code":"42501","message":"permission denied for function profile_flags"}
--
-- Root cause: migration 1 granted EXECUTE on public.profile_flags(uuid)
-- to `authenticated` only, but the tutor_listings public-read policy
-- applies to `anon, authenticated` and calls profile_flags() to check
-- verified_student. RLS policy expressions run with the querying role's
-- privileges, so every anonymous read died on the function call - even
-- for labeled sample rows, because Postgres does not guarantee OR
-- short-circuiting.
--
-- Why not simply `grant execute ... to anon` on the public function?
-- profile_flags is SECURITY DEFINER and returns is_minor and
-- guardian_consent for any uid. In the public schema PostgREST exposes
-- it at /rest/v1/rpc/profile_flags, so an anonymous caller who knew a
-- profile's uuid could probe that person's minor status - exactly the
-- flag the schema elsewhere refuses to expose. (Authenticated callers
-- already had that exposure via the migration-1 grant.)
--
-- Fix (the Supabase-recommended pattern for policy helpers): move the
-- function to a `private` schema, which PostgREST does not expose, and
-- grant EXECUTE there to anon + authenticated so policies can call it.
-- The function body and both policies are otherwise unchanged; the
-- minors gate semantics are identical.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.profile_flags(uid uuid)
returns table (is_minor boolean, guardian_consent boolean,
               verified_student boolean)
language sql stable security definer set search_path = public
as $$
  select p.is_minor, p.guardian_consent, p.verified_student
  from public.profiles p where p.id = uid
$$;
revoke all on function private.profile_flags(uuid) from public;
grant execute on function private.profile_flags(uuid)
  to anon, authenticated;

-- Recreate the two policies that call the helper, pointing at the
-- private-schema function. Definitions identical to migration 1.
drop policy "buddy_requests: send with minors gate"
  on public.buddy_requests;
create policy "buddy_requests: send with minors gate"
  on public.buddy_requests for insert to authenticated
  with check (
    from_profile = auth.uid()
    and exists (select 1 from private.profile_flags(auth.uid()) s
                where (not s.is_minor or s.guardian_consent))
    and exists (select 1 from private.profile_flags(to_profile) r
                join private.profile_flags(auth.uid()) s on true
                where (not r.is_minor or s.verified_student))
  );

drop policy "tutor_listings: public read verified or sample"
  on public.tutor_listings;
create policy "tutor_listings: public read verified or sample"
  on public.tutor_listings for select to anon, authenticated
  using (
    active and (
      is_sample
      or exists (select 1 from private.profile_flags(profile_id) f
                 where f.verified_student)
    )
  );

-- Remove the PostgREST-exposed copy. Nothing references it any more.
drop function public.profile_flags(uuid);
