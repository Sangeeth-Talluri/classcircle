# ClassCircle is a testbed product

ClassCircle is a real product for students **and** the standing testbed for
two open-source agent projects:

- **OpenAgentHarness (`oah`)** — an agent harness with memory, confirmed
  lessons, outcome-fed routing, and honest checks.
- **OpenSoftwareFactory (`osf`)** — a spec-gated software factory:
  markdown spec in, verified code change out.
- **OpenAgentEval** — labelled eval claims (read-from-source vs
  inferred, complete vs partial) for agent runs; used where a
  feature's quality claim needs evidence, not adjectives.

## The loop

1. **The projects build the product.** Features land one at a time from
   specs in [`specs/`](specs/), built through `osf` (spec gate, mechanical
   checks, critic) or `oah auto` (planned tracks, completion proven by a
   check command) — the same daily cadence that improves oah/osf themselves.
2. **The product tests the projects.** Every feature exercises planning,
   tool use, cost metering, and verification on a real codebase with real
   users' needs. Friction found while building — a missing usage field, a
   bad plan, a swallowed error — becomes a fix in oah/osf/eval, with
   tests. Using our own stack to build our pet project improves both
   sides: the product gets real features, the tools get real friction.
3. **Honesty rules apply to both sides.** No fake functionality in the
   product; no unproven "done" from the agents. A feature ships only with
   its tests passing and its checks proven.

## How a feature lands

- Pick a spec from `specs/` (osf format: frontmatter id/title/areas/
  acceptance, then what/why/how-we-know).
- Build it through osf or oah auto; keep changes modular — one feature
  module at a time (`assets/js/<feature>.js`, pure logic in
  `assets/js/logic.js`, data in `data/*.json`).
- Full test suite passes (`python3 -m unittest discover tests` and
  `node --test tests/`), version bump, CHANGELOG, commit, push.
- Deploy stack (decided 2026-12-10): Vercel frontend + Supabase
  backend, free tiers — see `DEPLOY.md`. Schema changes land as
  migrations in `supabase/migrations/` with RLS and the minors-safety
  gates intact; the app must keep working in local mode (no backend)
  on GitHub Pages and `file://`.
- Record friction: what the harness/factory got wrong becomes an issue or
  fix in that project, not a silent workaround here.

## Why a student product?

Students face the whole stack of problems at once — money, belonging,
choices with lifelong consequences, exams, and now AI everywhere with
little guidance. A product that must be trustworthy, cheap to run,
mobile-first, and safe for minors is a demanding, honest testbed. If the
agents can build this well, feature by feature, in public, they can build
a lot of things well.

## Scale constraint (owner directive, Dec 10, 2026)

ClassCircle is designed for **100,000 users**. Every feature and
design decision passes the 100k test in `docs/SCALE.md`: bounded
paginated queries, indexes with every table, per-user realtime
filters, no per-row function calls in public SELECT policies,
cacheable-by-default, and minors-safety gates never traded for
performance. Every spec in `specs/` carries a scale note (rows per
user, queries per screen, realtime cost, cost at 100k).

## Friction log

- **2026-12-10, design-theme-v2:** spec written in `specs/` and the
  bounded FAQ/voices item passed the osf spec gate (`osf validate` +
  `osf add` with factory.yaml now in this repo), but the live factory
  build hit Gemini free-tier quota (HTTP 429, per-minute limit) on
  the first model call. Per quota rules the stack-built portion is
  held — item `design-theme-v2-faq-voices` stays pending in the
  factory for the next quota window; the design elevation itself was
  hand-built and is labeled as such, not claimed as factory output.
- **Friction found in osf:** that 429 propagated out of `run_item`
  and left the run row dangling in `state='running'` (only
  `osf resume` interruption-marking would close it; error detail lost
  from the run record). Fixed in OpenSoftwareFactory v0.5.5: model
  errors in any stage finish terminally — quota/rate-limit as
  `needs-human`, others `failed` — with factory-problem event and
  error detail recorded. 370 tests.
- **2026-12-10, design-theme-v3-genz:** owner rejected the v1.1.0
  plum/coral theme and picked direction A (vibrant gradient) +
  C-dark from mockups. Spec passed the osf gate (`osf validate` +
  `osf add`); the factory build attempt hit Gemini free-tier quota
  (HTTP 429) again, so the retheme was hand-built and labeled as
  such; item `design-theme-v3-genz` held as needs-human for the next
  quota window. Positive friction check: osf v0.5.5's fix held —
  the run ended terminally as `needs-human` with the 429 detail in
  the report instead of dangling in `running`. (The older
  design-theme-v2-faq-voices run row still shows `running` from
  before the fix — cosmetic state debt in .osf, not product code.)

- **2026-12-11, study-rooms-course-exam:** spec passed the osf gate
  (`osf validate` + `osf add`; item registered pending in the
  factory). No live factory model run was attempted this cycle, so
  v1.15.0 Study Rooms was hand-built and is labeled as such in the
  CHANGELOG — not claimed as factory output. Note: `osf add`
  requires the exact section headings `## What the change does`,
  `## How we will know it works`, `## What it must not break`; the
  first spec draft used prose labels and was rejected with a clear
  error (good gate behavior, fixed in the spec).
