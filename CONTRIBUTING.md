# Contributing to ClassCircle

Thanks for helping build a calmer student life. Students are especially
welcome — if you use ClassCircle and something confused you, that report
is a contribution.

By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
Security or minors-safety problems do **not** go in public issues — see
[SECURITY.md](SECURITY.md).

## Ways to help

- **Report a bug** with the bug-report template: what you did, what you
  expected, what happened, and the route (for example `#/marketplace`).
- **Request a feature** with the feature-request template. Say which
  student problem it solves and which pillar it belongs to
  ([docs/VISION.md](docs/VISION.md) lists the 12 pillars).
- **Fix data.** College, course, scholarship, and other datasets live in
  `data/*.json` (see [data/README.md](data/README.md)). Cite an official
  source for every change — we label estimates as estimates and never
  invent figures, dates, or listings.
- **Improve docs.** Plain, confident, student-warm writing; no hype.
  See [docs/BRAND.md](docs/BRAND.md) for voice.
- **Write code.** See below.

## Ground rules (non-negotiable)

These come from the product's safety and honesty commitments. A change
that breaks one will not be merged, however good the code is:

1. **Minors safety first.** No unsolicited adult-to-minor messaging;
   chat only after mutual accept; guardian-consent and
   verified-counterpart gates belong in SQL (Row Level Security), not
   only in the UI. Adults-only surfaces stay adults-only in the
   database.
2. **Safety and belonging are never paywalled.** Reporting, blocking,
   moderation, and wellbeing support stay free for everyone. Pro is
   never sold directly to minors.
3. **No fake functionality.** Demo content is labeled demo, estimates
   are labeled estimates, and not-yet-live features say so in the
   product. No fake listings, ratings, deadlines, or AI answers.
4. **Academic integrity.** No completed assignments, exam answers,
   ghostwriting, or unauthorized textbook copies. AI teaches the
   method.
5. **No sale of student data, no lead-gen, no pay-to-rank.** Nothing
   buys a better rating or ranking.
6. **No secrets in the repo.** The Supabase anon (publishable) key is
   public by design; the `service_role` key and `GEMINI_API_KEY` are
   real secrets and live only in server-side environment variables.
   Never commit them, never paste them into an issue or PR.
7. **Wellbeing never diagnoses** and never scores a student's worth.

## Development setup

No build step, no dependencies to install. You need Python 3 and a
recent Node.js for the tests.

```bash
git clone https://github.com/Sangeeth-Talluri/classcircle.git
cd classcircle
python3 -m http.server 8000   # then open http://localhost:8000
```

Without a backend the app runs in honest local mode (the footer says
so). To work against real accounts and data, connect your own Supabase
project: apply `supabase/migrations/` in order, then copy
`assets/js/config.example.js` to `assets/js/config.js` with your
project URL and anon key. Full runbook: [DEPLOY.md](DEPLOY.md).
Please do not point pull requests at the production backend.

### Where things live

| Path | What |
| --- | --- |
| `index.html` | App shell and navigation |
| `assets/js/app.js` | Routes and screens |
| `assets/js/logic.js` | Pure logic (matching, pricing, pillars, …) |
| `assets/js/api.js`, `assets/js/ai.js` | Supabase and Circle AI clients |
| `assets/css/app.css` | Design system ([docs/DESIGN.md](docs/DESIGN.md)) |
| `api/ai.js` | The only server code: authenticated AI endpoint |
| `supabase/migrations/` | Schema + Row Level Security, in order |
| `data/*.json` | Open datasets; run `python3 tools/sync-data.py` after editing |
| `docs/` | Vision, pricing, per-pillar design notes |
| `tests/` | Python `unittest` + Node built-in test runner |

## Tests

Run the full suite before opening a pull request — 424 tests, nothing
to install:

```bash
python3 -m unittest discover tests   # datasets, honesty labels, deploy safety
node --test tests/*.mjs              # logic + backend + product + design
```

New behavior needs a test. Bug fixes need a regression test that fails
before the fix. If you touch a migration, say in the PR how you verified
the RLS behavior (a UI-only check is not enough for a safety gate).

## Pull requests

- Keep each PR to one change. Small and reviewable beats big and clever.
- Fill in the PR template, including the safety/honesty checklist.
- Match the existing style: vanilla JS, no new dependencies, inline-SVG
  icons (no emoji as UI), Plus Jakarta Sans, indigo/violet with sparing
  amber ([docs/DESIGN.md](docs/DESIGN.md), [docs/BRAND.md](docs/BRAND.md)).
- Persona relevance matters: check your change as a high schooler and
  as a college student. Neither should see the other's surfaces.
- Update the relevant doc in `docs/` when behavior changes, and note
  user-visible changes for the changelog.
- Contributions are accepted under the project's MIT license
  ([LICENSE](LICENSE)).

Not sure where to start? Open an issue describing the student problem
first — we would rather shape the idea with you than review a large PR
cold.
