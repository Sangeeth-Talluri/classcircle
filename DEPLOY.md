# Deploying ClassCircle — Vercel + Supabase (free tiers)

Stack decision (2026-12-10): **Vercel** hosts the frontend, **Supabase**
(Postgres + Auth + Realtime) is the backend for Layer 3 accounts and
matching. GitHub Pages keeps working as a mirror; the app also runs
from `file://` with no backend at all ("local mode", shown in the
footer). Nothing here needs a build step.

Current state: everything in this repo is prepared. Two one-time
account steps remain, and only the project owner can do them (sign-in
is never done by an agent, and no passwords are shared):

1. Connect Vercel and import this repo (below).
2. Create the Supabase project and paste its URL + anon key (below).

## 1. Vercel (frontend)

Option A — through Muse: connect the Vercel connector
(https://agent.meta.ai/connectors/connect/vercel), then ask for the
deploy; preview and production URLs come back verified.

Option B — dashboard: vercel.com → Add New → Project → import
`Sangeeth-Talluri/classcircle` → framework preset **Other**, no build
command, output directory = repo root → Deploy. `vercel.json` already
carries clean URLs, cache headers, and security headers.

After import, every push gets a **preview deployment** (a unique URL
per commit/branch) and `main` deploys to production — that is the
real-time testing loop: share a preview link, test on a phone, merge
when it is right.

Free-tier limits that matter (Hobby plan, check current numbers):
- 100 GB bandwidth/month, generous static hosting.
- **Non-commercial use only.** The moment Layer 4 earning launches,
  Hobby no longer fits — budget for Pro before charging anyone.
- Serverless functions are capped; ClassCircle does not use them yet.

## 2. Supabase (backend, Layer 3 foundation)

1. supabase.com → New project (free tier). Pick a region near users,
   set a strong database password (store it in a password manager,
   never in this repo).
2. Apply the schema, either way:
   - SQL editor: paste `supabase/migrations/20261210000001_layer3_foundation.sql`,
     run it, then paste `supabase/seed.sql` and run it.
   - Or CLI: `supabase link --project-ref <ref>` then `supabase db push`
     (config in `supabase/config.toml`).
3. Project Settings → API: copy the **Project URL** and **anon
   (publishable) key**. Never copy the `service_role` key anywhere
   near the browser or this repo.
4. Wire the frontend: copy `assets/js/config.example.js` to
   `assets/js/config.js` (gitignored) and fill in the two values, or
   set `SUPABASE_URL` / `SUPABASE_ANON_KEY` as Vercel environment
   variables for a future build step. The anon key is browser-safe
   **only** because Row Level Security is on for every table.
5. Reload the site: the footer switches from "Local mode" to
   "Connected mode". Accounts UI itself is Layer 3 work and arrives
   only with its verification/moderation gates (docs/PRODUCT.md).

Free-tier limits that matter (check current numbers):
- 500 MB database, 50,000 monthly active auth users, 200 concurrent
  Realtime connections, 2M Realtime messages/month.
- **Free projects pause after about a week of inactivity** — the
  first bite: a quiet test project will sleep and need a dashboard
  click to wake. Fine for testing; plan around it before real users.
- Two free projects per organization.

## Safety invariants (do not weaken in deploys)

- RLS stays ON for every table; minors' profiles are never publicly
  readable; contact is request-only (no messages table exists).
- `verified_student` / `guardian_consent` / `is_minor` are settable
  only by the service role after real verification — never by users.
- Sample data stays labeled (`is_sample`) and deletable in one query.
