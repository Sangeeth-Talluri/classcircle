# ClassCircle — agent context

Keep this file lean. It holds only what cannot be inferred from the
code: boundaries, expensive commands, and pointers to the real docs.
Product detail lives in the docs below — read them, do not copy them
here. Audit this file when it grows: cut generic advice, move
procedures into specs, move must-hold rules into tests.

## Read first (real sources, not summaries)

- `TESTBED.md` — how features land; this repo is built with our own
  agent stack, friction becomes fixes there.
- `docs/PRODUCT.md` — pillars, renunciations, safety gates.
- `docs/SCALE.md` — the 100k test every feature must pass.
- `docs/DECLUTTER.md` — density budgets; calm surface, one job per
  screen. Richness behind doors, search, and Ask.
- `specs/` — queued feature specs; `CHANGELOG.md` — what shipped.

## Hard boundaries (also enforced in tests; never weaken)

- Minors: no open stranger contact, guardian/verified gates stay,
  safety and belonging are never paywalled, minors are never sold to.
- No fake functionality, no unlabeled sample data, no pay-to-rank,
  no student-data sale, no completed assignments or exam answers.
- No charges or plan upgrades without the owner's explicit tap;
  payment features ship as honest pending states until then.
- Supabase: publishable key only in the client; service-role key
  never ships. Schema changes are migrations with RLS intact.
- Persona relevance: college profiles do not carry high-school
  application tracking by default.

## Commands

- Full suite: `python3 -m unittest discover tests` and
  `node --test tests/*.mjs` — both must pass before any push.
- Releases bump the version everywhere it appears (meta version and
  asset cache-busting `?v=` move together), add a CHANGELOG entry,
  and label hand-built work as hand-built.
- Deploy is Vercel auto-deploy on push to `main`; verify the live
  version after pushing. Local mode (no backend) must keep working.

## Conventions a model cannot guess

- One feature module at a time: `assets/js/<feature>.js`, pure logic
  in `assets/js/logic.js`, data in `data/*.json`.
- Demo content is always visibly badged as demo.
- Prices and college facts come from sources, never invented;
  freshness labels stay on data surfaces.
