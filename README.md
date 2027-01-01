<p align="center">
  <img src="assets/brand/og-image.png" alt="ClassCircle — Your entire student life. One circle." width="720">
</p>

<h1 align="center">ClassCircle</h1>

<p align="center">
  <strong>Your entire student life. One circle.</strong><br>
  Learn · Connect · Grow · Discover<br>
  <em>For high-school and college students — by Sangeeth Talluri.</em>
</p>

<p align="center">
  <a href="https://classcircle-ten.vercel.app"><img src="https://img.shields.io/badge/live-classcircle--ten.vercel.app-4338ca.svg" alt="Live: classcircle-ten.vercel.app"></a>
  <img src="https://img.shields.io/badge/tests-627%20passing-brightgreen.svg" alt="Tests: 627 passing">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/dependencies-none-blue.svg" alt="No dependencies">
  <img src="https://img.shields.io/badge/build%20step-none-blue.svg" alt="No build step">
</p>

<p align="center">
  <strong><a href="https://classcircle-ten.vercel.app">Open the live app</a></strong>
  · <a href="docs/VISION.md">Vision &amp; roadmap</a>
  · <a href="docs/PRICING.md">Pricing</a>
  · <a href="CONTRIBUTING.md">Contribute</a>
</p>

A student should not need fifteen apps — one to find colleges, one for
study groups, one for tutors, one for deadlines, one for selling last
semester's textbooks. ClassCircle carries one account through the whole
journey: high school → apply → freshman → senior → first career. It
remembers where you are, shows the next step, and connects you with
people at your own school who can help.

It is built for students, not advertisers: no lead-selling, no
pay-to-rank, no sale of student data, no fake precision. Where a number
is an estimate, the app says so. Where content is demo, the app labels
it. Where a feature is not live yet, the app says that too.

## Screenshots

| Home — My Day | Marketplace | Pricing |
| --- | --- | --- |
| ![ClassCircle home](docs/assets/home.png) | ![ClassCircle marketplace](docs/assets/marketplace.png) | ![ClassCircle pricing](docs/assets/pricing.png) |

## The 12 pillars

All twelve pillars are shipped — a pillar is never called shipped for a
stub. The honest per-pillar state, including what is still missing,
lives in [`docs/VISION.md`](docs/VISION.md).

| # | Pillar | Route | What it does |
| --- | --- | --- | --- |
| 1 | Academic Hub | `#/academic` | Assignment/homework tracker, Group-Project Team Planner (`#/group-project` — roles sized to your real team, milestones backwards from the due date, a fair team contract; plans your team, never matches strangers), timetable, grade/GPA tracker with a what-do-I-need forecast, Grade Rescue Plan (`#/grade-rescue` — honest math and a calm week-by-week plan when behind, never a promised grade), attendance, syllabus confidence, progress report, Campus Office Navigator (`#/campus-offices` — who owns my problem: the right office, what to bring, exact questions, and a polite email script; general guidance, not a directory, nothing sent), Course Drop Decision Planner (`#/course-drop` — before you drop or withdraw: credits after, checks that can change the answer, alternatives, exact questions; a thinking aid, not a decision, nothing sent), Registration Planner (`#/registration` — will my classes fit, and what is my backup if a section fills? Time conflicts, total credits, before-you-register checklist; on this device only, no invented deadlines or seat counts) |
| 2 | AI Study Buddy | `#/study`, `#/ai` | Circle AI advisor and coaches, quiz generator + manual builder, flashcards with spaced review, timed practice tests, document tutor, lecture summarizer, weak-topic detection, revision planner |
| 3 | Focus & Productivity | `#/focus` | Habit tracker, smart in-app reminder center, daily/weekly planner, distraction journal, study challenges, accountability partners, focus analytics, Study Memory Inbox (`#/study-memory` — capture quick notes, weekly review promotes what matters and archives what is done, secret/PII guard on capture; on this device only, nothing sent) |
| 4 | People & Community | `#/community`, `#/buddies`, `#/circles`, `#/rooms` | Circles and class feed, study-buddy matching with mutual-accept healthy chat, study rooms, help board, campus events, peer mentorship, studying-now presence, subject Q&A, Roommate Agreement Planner (`#/roommate-agreement` — exact cost split with the rounding remainder named, chore rotation, quiet hours and guests agreed calmly; a thinking aid, not a legal lease, nothing sent) |
| 5 | Tutors & Mentors | `#/tutors`, `#/earn` | Tutor directory with owner-reviewed credential badges, real availability and slot booking, group tutoring, session history, bundle packages, honest commission ledger |
| 6 | College Discovery | `#/colleges`, `#/journey` | 154 US colleges (6 international behind a toggle), search/compare/save, eligibility assessment, journey-based recommendations with reasons, verified enrolled-student reviews |
| 7 | Admissions & Scholarships | `#/admissions`, `#/apply` | Guided apply journey with checklists and deadlines, scholarship search and eligibility matching, net-price calculator, interview prep, resume builder, financial-aid offer comparison, Financial Aid Appeal Planner (`#/aid-appeal` — ask a college to look again: remaining gap, document checklist by name only, entered-deadline math, letter script from your own entries; a thinking aid, the college decides, nothing sent), Transfer Credit Planner (`#/transfer-credit` — track courses you hope will transfer: credits by status, document checklist by name only, registrar script from your own entries; a thinking aid, the receiving college decides, nothing sent), Degree Progress Planner (`#/degree-progress` — am I on track: requirement categories from your own degree audit, credits required/done/in progress and what remains; a thinking aid, the degree audit and advisor are the source of truth, nothing sent), Study Abroad Planner (`#/study-abroad` — compare programs from your own entered facts: entered deadline, estimated cost minus aid, course-approval checks and advisor script; a thinking aid, your college and program decide, nothing sent), Graduate School Application Planner (`#/grad-school` — track graduate programs from your own entered facts: entered deadline, estimated yearly cost minus funding, checks and advisor script; a thinking aid, the program decides, nothing sent), Summer Bridge (`#/summer-bridge` — deposit-to-move-in checklist: aid verification, housing, orientation, holds, billing, no guarantee) |
| 8 | Course & Career Discovery | `#/discover`, `#/courses`, `#/majors` | Interest/skills assessment with reasons, degree-to-career mapping, career roadmaps, BLS-sourced salary bands, certifications, prerequisite chains, Major Fit Validator (`#/major-fit` — switch-majors credit math and fit signals side by side, student-entered salary only, a thinking aid never a promise) |
| 9 | Books & Resources | `#/books` | Textbook search (Open Library) with library, used-copy, and free open alternatives; reading lists, curated OER library, personal shelf, shared original notes, past questions, Textbook Cost Saver (`#/textbook-saver` — cheapest legitimate copy from prices you saw, access-code trap flagged; a thinking aid, not a purchase, nothing bought) |
| 10 | Career & Future | `#/career` | Portfolio builder, internship program discovery and application tracker, mock interviews, LinkedIn guidance, alumni mentors, career progress dashboard, Research Opportunity Planner (`#/research-opportunities` — track labs and programs from your own entered facts: entered deadline, hours per week, eligibility checks and introduction script; a thinking aid, the lab, program, and college decide, nothing sent) |
| 11 | Student Marketplace | `#/marketplace`, `#/marketplace-extras` | Learn / Services / Stuff / Wanted, pass-it-on, rentals, adults-only roommate and accommodation discovery, curated student deals, seller analytics, Housing & Lease Safety Planner (`#/housing-safety` — true monthly cost per person, move-in cash, and lease red flags before signing; no listings, no matching, not legal advice) |
| 12 | Wellbeing & Support | `#/wellbeing` | Private mood check-in and journal, guided breathing, sleep log, counseling directory with crisis resources always visible, exam-stress toolkit, moderated peer-support circles, Money Companion (`#/money-companion` — your numbers in, one calm weekly safe-to-spend figure out, cushion progress and basic-needs guidance; no products recommended, nothing sent anywhere), Accessibility Support Planner (`#/access-plan` — plan support requests from your own entered facts: support needed, checks, review date and an office/instructor script; never a diagnosis or medical detail, a thinking aid, the accessibility office decides, nothing sent), Commuter Student Planner (`#/commute-plan` — plan your commute from your own entered facts: route, weekly minutes, monthly cost you enter, checks, review date and a transit/parking office script; no live transit data, a thinking aid, nothing sent) |

Navigation is five doors by everyday behavior — **Home, Learn, Circle,
Explore, Profile** — not twelve pillars in a menu. Persona rules keep
each surface relevant: a college student never sees essay deadlines; a
high schooler never sees seller earnings.

**Pricing:** Free forever, or Pro at $4.99/month or $39/year. Safety
and belonging are never paywalled, and Pro is never sold directly to
minors. Full model in [`docs/PRICING.md`](docs/PRICING.md).

## Architecture

No framework, no build step, no dependencies. The whole product is a
static single-page app plus a database that enforces the rules.

```
Browser (static SPA)
  index.html · assets/css/app.css · assets/js/{app,logic,api,ai,data,config}.js
        │
        ├── Supabase (Postgres + Auth + Realtime)
        │     Row Level Security on every table; minors-safety gates,
        │     plan limits, and capacity rules enforced in SQL, not just UI
        │     supabase/migrations/ (29 migrations)
        │
        └── Vercel Function  api/ai.js
              Circle AI endpoint: verifies the Supabase user JWT,
              per-user daily caps, Gemini key only in the Vercel
              environment — never in the browser or the repo

Hosting: Vercel (frontend + AI function), Supabase free tier (backend)
```

- **Static SPA** — hash-routed, one inline-SVG icon set (no emoji as
  UI), Plus Jakarta Sans, indigo/violet with sparing amber, refined
  dark mode, mobile bottom-nav + desktop sidebar. Design system:
  [`docs/DESIGN.md`](docs/DESIGN.md); brand: [`docs/BRAND.md`](docs/BRAND.md).
- **Supabase with RLS** — private records (journal, documents, grades)
  are owner-only in the database. Guardian-consent and
  verified-counterpart gates for minors live in SQL, so they hold even
  if the UI is bypassed.
- **Vercel function for AI** — the only server code. Authenticated,
  rate-capped, prompts never logged. See [`docs/AI.md`](docs/AI.md).
- **Open data** — `data/*.json` are reusable datasets (colleges,
  courses, majors, scholarships, and more); see
  [`data/README.md`](data/README.md). After editing data, run
  `python3 tools/sync-data.py`.
- **Honest local mode** — without a connected backend the app still
  runs, everything stays on the device, and the footer says so.

## Quickstart

```bash
git clone https://github.com/Sangeeth-Talluri/classcircle.git
cd classcircle
python3 -m http.server 8000   # then open http://localhost:8000
```

That is enough to explore the app in local mode. To run it with real
accounts and data, connect your own Supabase project:

1. Create a Supabase project and apply the SQL in
   [`supabase/migrations/`](supabase/migrations/) in order.
2. Copy `assets/js/config.example.js` to `assets/js/config.js` and fill
   in your project URL and **anon (publishable) key**. The anon key is
   public by design — Row Level Security protects the data. Never put
   the `service_role` key in the browser or in this repo.
3. Optional, for Circle AI: deploy to Vercel and set `GEMINI_API_KEY`
   in Vercel Environment Variables only (see `.env.example`). Without
   it, AI surfaces show an honest not-configured state and every manual
   or rule-based path still works.

Full runbook, free-tier limits, and account steps:
[`DEPLOY.md`](DEPLOY.md). GitHub Pages also works as-is
(Settings → Pages → deploy from `main`).

## Tests

627 tests, no test framework to install — Python's `unittest` and
Node's built-in test runner:

```bash
python3 -m unittest discover tests   # datasets, honesty labels, deploy safety (33)
node --test tests/*.mjs              # logic + backend + product + design (594)
```

## Safety and renunciations

These are hard rules, enforced in the database where possible — not
marketing copy:

- **No unsolicited adult-to-minor messaging.** Chat opens only after
  both sides accept; minors need guardian consent and a verified
  counterpart, in SQL. Roommate and accommodation discovery are
  adults-only, excluded for minors in the database.
- **Safety and belonging are never paywalled.** Reporting, blocking,
  moderation, and wellbeing support are free for everyone, always.
  Pro is never sold directly to minors.
- **No sale of student data, no lead-gen, no pay-to-rank.** No college,
  tutor, or employer can buy a better rating or ranking. Sponsored
  items, if they ever exist, will be labeled.
- **Academic integrity.** No completed assignments, exam answers,
  ghostwriting, or unauthorized textbook copies. Circle AI teaches the
  method; it is never an answer generator. Shared notes require an
  own-work attestation and support report/takedown.
- **No fake functionality.** Demo accounts and activity are labeled
  demo. Estimates are labeled estimates. Not-yet-live features say so
  in the product, not just here.
- **Wellbeing never diagnoses** and never scores a student's worth.
  Distress routes to qualified professionals and crisis resources
  (988, Crisis Text Line, SAMHSA), always visible on the wellbeing page.
- **Privacy by consent.** The journey profile has per-type consent
  toggles (default off), correct/delete rights, and JSON export.
  Recommendations always show their reason.

## Honest status

ClassCircle is in **pilot**: the goal is 100 test users from one
college before any wider launch or charging
([`docs/PILOT.md`](docs/PILOT.md)). All 12 pillars are built and live,
but some capabilities are gated on owner account steps:

- **Payments are not live.** Tutor and marketplace prices show the
  honest commission (10% Free / 5% Pro), and the earnings ledger is
  real — but no money moves until Stripe launches. Founding pilot
  members lock pricing with no card and no checkout.
- **AI generation needs the owner's Gemini key** in Vercel. Until then,
  AI surfaces say so plainly and manual/rule-based paths carry the
  feature. There are no fake AI answers.
- **Demo content is labeled.** A small demo community runs through the
  real tables, auth, and RLS so flows can be seen working end to end —
  clearly badged as demo ([`docs/DEMO.md`](docs/DEMO.md)).
- **Known gaps** are named per pillar in
  [`docs/VISION.md`](docs/VISION.md): live College Scorecard data
  (importer ready, key pending), email/push reminder delivery
  (preferences saved, not sending yet), built-in video (tutors paste
  their own meeting link today), live job/scholarship feeds (curated
  official links today, never fake listings).

## Roadmap

The vision blueprint, phased roadmap, and per-pillar honest state:
[`docs/VISION.md`](docs/VISION.md). Product notes:
[`docs/PRODUCT.md`](docs/PRODUCT.md).

ClassCircle is also the standing testbed for two open-source agent
projects — [OpenAgentHarness](https://github.com/Sangeeth-Talluri/open-agent-harness)
and [OpenSoftwareFactory](https://github.com/Sangeeth-Talluri/open-software-factory)
— built feature by feature from specs in [`specs/`](specs/). The loop
is explained in [`TESTBED.md`](TESTBED.md).

## Contributing

Contributions are welcome — students especially. Start with
[`CONTRIBUTING.md`](CONTRIBUTING.md), be kind per the
[Code of Conduct](CODE_OF_CONDUCT.md), and report security or
minors-safety issues privately per [`SECURITY.md`](SECURITY.md).

## License

MIT — see [LICENSE](LICENSE).
