# ClassCircle

<p align="center">
  <strong>One trusted circle for student life.</strong><br>
  College search · study buddy finder · find a tutor · college application
  tracker · lecturer insights · exam planner · major guide<br>
  <em>For high-school and college students — by Sangeeth Talluri.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/tests-38%20passing-brightgreen.svg" alt="Tests: 38 passing">
  <img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License: MIT">
  <img src="https://img.shields.io/badge/dependencies-none-blue.svg" alt="No dependencies">
</p>

**Live demo:** https://sangeeth-talluri.github.io/classcircle/ — works on
your phone, no sign-up, your data stays on your device.

ClassCircle brings the whole student journey into one place: choosing a
college, applying without panic, finding study buddies and tutors, picking
lecturers and majors wisely, and surviving exams. It is built for students,
not advertisers — no lead-selling, no pay-to-rank, no fake precision.

## What's inside (v0.1)

- 🎓 **College explorer** — search/filter 33 seed colleges by major, cost
  band, region, size, selectivity. Open dataset in `data/colleges.json`.
- 🗂 **Application tracker** — deadlines, countdowns, and checklists
  (essays, recommendations, scores, aid forms), saved on your device.
- 👥 **Study buddy finder** — profile quiz matched against sample buddies
  with explainable scores and reasons; copyable intro messages.
- 🧑‍🏫 **Tutors & mentors** — directory by subject, level, and rate band.
  Paid booking and student earning arrive in a later layer, with verified
  student status and a transparent small fee.
- 📚 **Lecturer insights** — how to choose courses beyond biased star
  ratings: style, workload, grading, support.
- 📝 **Exam planner** — revision plan from days left and your confidence.
- 🧭 **Subject & major guide** — interests → subjects → careers, with
  honest notes (about 4 in 10 graduates would pick a different major;
  clear pathways prevent most regret).

**Honest scope:** v0.1 has no accounts, no messaging, and no payments.
Sample profiles are labeled as samples. Everything you enter stays in your
browser. The full roadmap — real data, accounts with safety for minors,
and student earning — is in [`docs/PRODUCT.md`](docs/PRODUCT.md).

## Run it anywhere

No build step, no dependencies. Clone and open `index.html`, or serve the
folder with any static host:

```bash
git clone https://github.com/Sangeeth-Talluri/classcircle.git
cd classcircle
python3 -m http.server 8000   # then open http://localhost:8000
```

GitHub Pages works as-is (Settings → Pages → deploy from `main`).

## Deploy stack: Vercel + Supabase (free tiers)

**Vercel** hosts the frontend (preview deployment per push for
real-time testing); **Supabase** (Postgres + Auth + Realtime) is the
backend foundation for Layer 3 accounts and matching, with Row Level
Security and minors-safety gates encoded in
[`supabase/migrations/`](supabase/migrations/). Without a connected
backend the app runs in honest **local mode** (footer says so) —
everything stays on the device. Full runbook, free-tier limits, and
the two one-time account steps: [`DEPLOY.md`](DEPLOY.md).

## Tests

```bash
python3 -m unittest discover tests   # datasets, honesty labels, deploy safety (23)
node --test tests/test_logic.mjs tests/test_backend.mjs  # logic + backend fallback (17)
```

## Data products

`data/*.json` are open datasets anyone can reuse — see
[`data/README.md`](data/README.md). After editing data, run
`python3 tools/sync-data.py`.

## A testbed product

ClassCircle is built feature by feature by two open-source agent projects —
[OpenAgentHarness](https://github.com/Sangeeth-Talluri/open-agent-harness)
and [OpenSoftwareFactory](https://github.com/Sangeeth-Talluri/open-software-factory)
— from specs in [`specs/`](specs/). The loop, and why a student product is
the testbed, is explained in [`TESTBED.md`](TESTBED.md).

## License

MIT — see [LICENSE](LICENSE).
