# ClassCircle at 100,000 users — scale architecture notes

Owner directive (Dec 10, 2026): every design and feature decision
keeps 100k users and real concurrency in mind. This doc is the
honest map: what the current stack holds, what breaks first at each
stage, and the trigger + cost of each upgrade. Numbers are
order-of-magnitude from the providers' published free/paid tier
limits as of Dec 2026 — re-check pricing pages before buying.

## Current shape (v1.0.1)

- **Frontend:** static files on Vercel's CDN (GitHub Pages mirror).
  No server to scale; the CDN absorbs page traffic. Assets cached
  1h + stale-while-revalidate (`vercel.json`); `index.html`
  revalidates. JS payload ~140 KB uncompressed total (app + logic +
  data + api), fonts from Google Fonts CDN.
- **Backend:** one Supabase Postgres (us-east-1) with RLS on every
  table. PostgREST serves the API; connection pooling (Supavisor)
  sits in front, so client count is not DB connection count.
- **Realtime:** Postgres-changes subscriptions filtered per user
  (`to_profile=eq.<uid>` etc. since v1.0.1 — never table-wide).
- **Queries:** every list query is bounded (`limit`/`range`,
  max 100 rows/page) and filtered server-side; indexes cover every
  foreign key, policy column, and list ordering (migrations 3–4).
  The public tutor policy reads a trigger-maintained boolean, not a
  per-row function call. RLS policies use `(select auth.uid())`
  initplan form.
- **Counts:** `invite_count`/`admin_stats` are aggregate RPCs, not
  row fetches. `admin_stats` full-counts are owner-only and fine
  until ~1M rows; then switch to estimated counts / a stats table.

## What breaks first, by stage

### 100-user pilot (now)
Nothing in the stack. Risks are operational: Supabase free project
**pauses after ~1 week of inactivity** (keep-alive: any daily query;
the pilot's own traffic prevents it), and built-in SMTP is
rate-limited to a handful of emails/hour — pilot uses
auto-confirm; custom SMTP is required before public launch.

### ~1,000 users
- **Email**: password resets / confirmations need custom SMTP
  (e.g. Resend/SES free tiers cover this). Trigger: turning email
  confirmation back on.
- **Realtime free ceiling: 200 concurrent connections.** 1k users
  with ~10% online at peak = ~100 — inside, but a single college's
  class-change spike can touch it. Symptom: subscriptions drop,
  app still works via refresh. Trigger to upgrade: sustained
  >150 concurrent.
- DB size: ~1–3 MB. Nowhere near limits.

### ~10,000 users
- **Supabase free tier ends here in practice**: 500 MB database
  (10k profiles + requests/ratings ≈ 30–80 MB — actually fine),
  but **50k monthly-active auth users** cap, shared nano compute
  (0.5 GB RAM), 5 GB egress, and the pause risk make Pro the right
  call well before 10k *active* users. **Supabase Pro ≈ $25/mo**:
  no pausing, 8 GB disk included, 250 GB egress, 100k MAU,
  daily backups, bigger compute options.
- **Vercel Hobby**: 100 GB bandwidth/mo ≈ 500k–1M page loads with
  caching — enough; but Hobby is **non-commercial only**, so the
  moment tutor payments charge, Vercel Pro (~$20/user/mo) is
  required regardless of traffic.
- Postgres: single primary handles this easily with the indexes in
  place. Watch slow-query logs; add indexes from evidence, not
  guesses.

### ~100,000 users
Assume 100k registered, 10–20k MAU, 2–5k DAU, peak concurrent
500–2,000.
- **Auth MAU**: Pro includes 100k MAU; beyond that it's per-MAU
  pricing — budget, don't fear.
- **Realtime**: 500 concurrent included on Pro; peak above that
  needs the realtime add-on / higher tier, or a design change:
  notifications don't need a socket per idle user — subscribe only
  on dashboard/requests screens (already the pattern), and consider
  push-style polling fallback for free users. This is the first
  real concurrency wall.
- **Database**: 100k profiles ≈ 100–200 MB with indexes; requests,
  sessions, ratings at healthy activity ≈ 0.5–2 GB. Pro disk
  scales by GB. Compute: move up one or two sizes (~$50–110/mo
  total) when CPU p95 stays >70% — measure first.
- **Read scaling**: public tutor directory and college data are
  cacheable reads. Before read replicas, cache at the edge:
  short-TTL CDN caching for anonymous listing queries, and ship
  college/major datasets as static JSON (already the design).
  Read replica only when primary read load proves it.
- **Egress**: API rows are small; the static payload dominates and
  is CDN-cached. 250 GB Pro egress is ample at this stage.
- **Background work** (reminders, digests, matching recompute):
  add Supabase Edge Functions + pg_cron / a queue table when the
  first scheduled feature lands — never cron from a laptop.
  Session reminders spec is queued with this note.
- **Abuse at scale**: feedback is rate-capped in DB (migration 4);
  signup needs CAPTCHA (Supabase Auth supports hCaptcha/Turnstile)
  before any public marketing push; buddy/session request spam
  gets per-user daily caps when the first abuse appears — the
  trigger pattern from feedback generalizes.

## Standing rules for every feature (100k test)

1. No unbounded list queries. Server-side filter + `range`
   pagination, ≤100 rows/page.
2. Every new table: RLS on, indexes on FKs + policy columns +
   list orderings in the same migration.
3. No per-row function calls in SELECT policies on public tables;
   denormalize with a trigger-maintained, client-unwritable flag
   (migration 4 pattern) when a policy needs another table's fact.
4. Realtime subscriptions always filtered to the current user.
5. Counts via aggregate RPC / `count=exact` head requests, never
   by fetching rows.
6. Static/cacheable by default; personal data via API, public
   reference data as static JSON.
7. Minors-safety gates are never traded for performance. If a
   policy is slow, index or denormalize — never weaken the gate.
8. Each spec in `specs/` carries a scale note: rows/user, queries
   per screen, realtime cost, and what it costs at 100k.

## Upgrade triggers (in order)

| Trigger | Upgrade | Approx. cost |
|---|---|---|
| Email confirmation on / >pilot | Custom SMTP | $0–20/mo |
| Charging tutors | Vercel Pro (license) + Stripe Connect | $20/mo + Stripe % |
| >150 concurrent realtime, or pause risk | Supabase Pro | $25/mo |
| DB CPU p95 >70% sustained | Supabase compute size up | +$25–85/mo |
| >500 concurrent realtime | Realtime add-on / tier | check pricing |
| Public marketing push | CAPTCHA on signup | $0 (Turnstile) |
| Primary read saturation (proven) | Edge cache, then read replica | varies |
