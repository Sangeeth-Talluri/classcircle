# Deploying ClassCircle — Vercel + Supabase (free tiers)

Stack decision (2026-12-10): **Vercel** hosts the frontend, **Supabase**
(Postgres + Auth + Realtime) is the backend for Layer 3 accounts and
matching. GitHub Pages keeps working as a mirror; the app also runs
from `file://` with no backend at all ("local mode", shown in the
footer). Nothing here needs a build step.

Current state: the owner has created the Vercel and Supabase projects.
What remains is wiring: commit the publishable Supabase config
(step 2.4 below) so Vercel and the Pages mirror both serve it, and
confirm the production URL. Sign-in is never done by an agent, and no
passwords are shared.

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
4. Wire the frontend (option A, chosen 2026-12-10): copy
   `assets/js/config.example.js` to `assets/js/config.js`, fill in the
   Project URL + anon key, and **commit `config.js`**. It must be
   committed — Vercel deploys from GitHub, so a gitignored config
   would never reach the site (that was the original v0.2.0 setup
   error). Committing is safe: the anon key is *publishable* — every
   visitor's browser receives it by design — and Row Level Security
   on every table is what actually protects the data. The
   `service_role` key is the opposite: a real secret that bypasses
   RLS; it never goes in this repo or the browser. Secret-hygiene
   tests enforce exactly this split.
5. Push; Vercel redeploys and the Pages mirror updates. Reload the
   site: the footer switches from "Local mode" to "Connected mode".
   Until real values are committed, missing/placeholder config keeps
   the honest local-mode footer. Accounts UI itself is Layer 3 work
   and arrives only with its verification/moderation gates
   (docs/PRODUCT.md).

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

## 3. v1.0.0 product state (Dec 10, 2026)

- Auth config set via Management API: `site_url` =
  https://classcircle-ten.vercel.app, redirect allow-list includes
  Vercel + GitHub Pages + localhost, `mailer_autoconfirm = true`.
  **Why autoconfirm:** Supabase built-in SMTP allows only a few
  confirmation emails/hour — a 100-student pilot signup wave would be
  rate-limited (observed live: HTTP 429). Before public launch, add
  custom SMTP (Resend/Postmark) and turn confirmation back on.
- Migration 3 (`20261210000003_product_flows.sql`) applied live:
  session_requests, session_ratings, feedback, invite codes,
  admin_stats, DOB minor trigger, my_profile/resolve_invite/
  invite_count RPCs.

### Owner step: enable Google sign-in (~5 minutes)

The Google button is wired; the provider needs your credentials:

1. Google Cloud Console → APIs & Services → Credentials → Create
   OAuth client ID (Web application).
2. Authorized redirect URI:
   `https://hvcshqgivjaggzatzpxe.supabase.co/auth/v1/callback`
3. Supabase dashboard → Authentication → Providers → Google → paste
   Client ID + Client Secret → enable.
4. Done — the button works immediately, no redeploy.

### Owner step: Vercel git link

Vercel → Account Settings → Login Connections → connect GitHub, then
link the `classcircle` project to `Sangeeth-Talluri/classcircle`.
Until then deploys are file-uploads via the connector, whose argument
limit (~128 KB) the v1.0.0 app exceeds — GitHub Pages mirror carries
v1.0.0 first.

### Payments gate (earning)

Charging requires, in order: Stripe account + Stripe Connect (tutor
payouts, identity/tax), Vercel Pro (Hobby is non-commercial), student
verification + moderation. Until then earnings are tracked and shown,
never charged. Published fee: 10% (tutors keep 90%).

### Free-tier keep-alive

Supabase free projects pause after ~1 week without activity. Pilot
traffic prevents it; if quiet, wake it in the dashboard or add a
weekly ping. Queries are limited/paginated for 100 concurrent
students on free tiers.

### Owner accounts pre-claimed (security)

Because pilot autoconfirm is on and `admin_stats()` trusts the JWT
email, the owner email (tallurisangeeth38@gmail.com, migration 5) was
pre-registered with a random password so nobody else can claim it.
Owner: use "Forgot password" on the login page with
tallurisangeeth38@gmail.com to set your real password, then complete
onboarding; `#/admin` then opens for you. When custom SMTP + email
confirmation return, this concern disappears.
