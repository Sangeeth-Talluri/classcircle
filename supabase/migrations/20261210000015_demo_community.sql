-- ClassCircle v1.13.0 — living demo community.
-- Demo members are real auth accounts with real activity, but they are
-- NEVER presented as real students: profiles.is_demo is set only by the
-- service role / owner SQL (no insert/update grant to authenticated),
-- the UI badges every demo member "Demo member", and the owner can
-- purge all demo data in one statement (docs/DEMO.md).

alter table public.profiles
  add column if not exists is_demo boolean not null default false;

-- Readable so the UI can badge demo members; not user-writable.
grant select (is_demo) on public.profiles to anon, authenticated;

-- Live demo-community counts for the public tour page. Aggregate only:
-- no ids, no emails, no personal fields.
create or replace function public.demo_community_stats()
returns table (
  demo_members bigint,
  tutor_listings bigint,
  marketplace_listings bigint,
  circles bigint,
  circle_posts bigint,
  help_posts bigint,
  wanted_posts bigint,
  completed_sessions bigint,
  completed_marketplace bigint,
  ratings bigint,
  buddy_pairs bigint,
  applications bigint
)
language sql stable security definer set search_path = public
as $$
  select
    (select count(*) from profiles where is_demo),
    (select count(*) from tutor_listings t
       join profiles p on p.id = t.profile_id where p.is_demo and t.active),
    (select count(*) from marketplace_listings m
       join profiles p on p.id = m.seller_id where p.is_demo and m.active),
    (select count(*) from circles c
       join profiles p on p.id = c.created_by where p.is_demo),
    (select count(*) from circle_posts cp
       join profiles p on p.id = cp.author_id where p.is_demo),
    (select count(*) from help_requests h
       join profiles p on p.id = h.profile_id where p.is_demo),
    (select count(*) from marketplace_wanted w
       join profiles p on p.id = w.buyer_id where p.is_demo),
    (select count(*) from session_requests s
       join profiles p on p.id = s.tutor_id
       where p.is_demo and s.status = 'completed'),
    (select count(*) from marketplace_requests r
       join profiles p on p.id = r.seller_id
       where p.is_demo and r.status = 'completed'),
    (select count(*) from session_ratings sr
       join profiles p on p.id = sr.student_id where p.is_demo)
      + (select count(*) from marketplace_ratings mr
           join profiles p on p.id = mr.buyer_id where p.is_demo),
    (select count(*) from buddy_requests b
       join profiles p on p.id = b.from_profile
       where p.is_demo and b.status = 'accepted'),
    (select count(*) from applications a
       join profiles p on p.id = a.profile_id where p.is_demo)
$$;
revoke all on function public.demo_community_stats() from public;
grant execute on function public.demo_community_stats() to anon, authenticated;

-- Bug found seeding demo wanted-responses: the response insert policy
-- reads marketplace_wanted.poster_ok, but authenticated had no SELECT
-- grant on that column, so every response insert failed with 42501.
-- Boolean safety flag only; no personal data.
grant select (poster_ok) on public.marketplace_wanted to authenticated;
grant select (report_count) on public.marketplace_wanted to authenticated;
