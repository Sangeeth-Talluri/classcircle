-- Migration 5 (2026-12-10): single owner/admin email.
-- Owner directive: tallurisangeeth38@gmail.com (his Vercel email) is
-- THE ClassCircle owner. This replaces the two earlier owner emails
-- (cloudbytes37@gmail.com, sangeeth.talluri@gmail.com) in
-- private.is_owner(), which gates public.admin_stats(). The account
-- for the new owner email is pre-claimed in Supabase Auth with a
-- random password (pilot autoconfirm is on, so an unclaimed owner
-- address could be registered by anyone and pass this check); the
-- owner claims it via "Forgot password" on the login page.

create or replace function private.is_owner()
returns boolean
language sql stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) =
    'tallurisangeeth38@gmail.com'
$$;
revoke all on function private.is_owner() from public;
grant execute on function private.is_owner() to authenticated;
