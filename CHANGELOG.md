# Changelog

## 0.2.0 — 2026-12-10

Deploy stack chosen and prepared: **Vercel + Supabase, free tiers**
(runbook in `DEPLOY.md`). No account was created by an agent; the two
one-time sign-in steps are the owner's, and until then the app runs
exactly as v0.1 in honest local mode.

- `vercel.json`: clean URLs, cache + security headers. Additive —
  GitHub Pages and `file://` keep working, no build step.
- `supabase/`: config plus the Layer 3 foundation migration —
  profiles, buddy_requests (request-only contact, no messages table),
  tutor_listings, applications, exam_plans. RLS on every table;
  minors' profiles never publicly readable; a minor cannot receive a
  request from an unverified adult or send one without guardian
  consent; safety flags are service-role-only. Realtime enabled for
  buddy-request status only. Sample seed labeled `is_sample`.
- Frontend wiring with graceful fallback (`assets/js/supabase-client.js`):
  config from gitignored `assets/js/config.js` (example committed);
  absent config = local mode, stated in the footer; Supabase client
  loads from CDN only when configured. No accounts UI pretending to
  work — that is Layer 3, behind its verification/moderation gates.
- Secret hygiene: `.gitignore` covers config/`.env`/`.vercel`;
  `.env.example` placeholders only.
- README committed (it was missing from the v0.1.0 commit) with deploy
  section; stack decision recorded in docs/PRODUCT.md and TESTBED.md.
- 15 new tests (38 total): deploy config, schema safety invariants,
  secret hygiene, backend-mode fallback.

## 0.1.0 — 2026-12-10

First release. A free, no-accounts, mobile-first static web app for
high-school and college students, and the standing testbed product for
OpenAgentHarness and OpenSoftwareFactory.

- College explorer over an open seed dataset (33 colleges, cost/acceptance
  bands, filters by major/cost/region/size/selectivity).
- Application tracker with deadlines, countdowns, and checklists
  (localStorage only).
- Study buddy finder with explainable matching against labeled sample
  profiles and copyable intro messages (no backend, no stranger contact).
- Tutor & mentor directory (sample profiles) with subject/level/rate
  filters; earning layer designed in docs, not faked in UI.
- Lecturer insights: structured how-to-choose guidance plus fictional
  example cards; no anonymous ratings of real people.
- Exam planner: confidence-aware revision plans with milestones.
- Subject/major guide: interests to subjects to careers with honest notes.
- Product design with researched student pain points (docs/PRODUCT.md),
  testbed loop (TESTBED.md), six Layer-2 specs in specs/, open datasets
  in data/ with a sync tool, 23 tests (10 Python + 13 Node).
