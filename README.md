# ClassCircle

<p align="center">
  <strong>One trusted circle for student life.</strong><br>
  College search · study buddy finder · find a tutor · college application
  tracker · lecturer insights · exam planner · major guide<br>
  <em>For high-school and college students — by Sangeeth Talluri.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/tests-424%20passing-brightgreen.svg" alt="Tests: 424 passing">
  <img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License: MIT">
  <img src="https://img.shields.io/badge/dependencies-none-blue.svg" alt="No dependencies">
</p>

**Live:** https://classcircle-ten.vercel.app (Vercel) ·
mirror https://sangeeth-talluri.github.io/classcircle/

**v1.6.0 — same-college course marketplace + Semester Autopilot, with Circle AI:** accounts (email + Google-ready), onboarding,
dashboard, real study-buddy matching and requests, tutor listings with
session booking and an earnings dashboard (tutors keep 90%; payments
launch with Stripe Connect), synced application tracker and exam
planner, campus pilot invites, feedback, and an owner admin view.
Design system (v1.12, docs/DESIGN.md): Plus Jakarta Sans, deep
indigo/violet primary with sparing warm amber on neutral surfaces,
one inline-SVG icon set (no emoji as UI), editorial de-boxed layout,
refined dark mode, mobile bottom-nav + desktop sidebar.

ClassCircle brings the whole student journey into one place: choosing a
college, applying without panic, finding study buddies and tutors, picking
lecturers and majors wisely, and surviving exams. It is built for students,
not advertisers — no lead-selling, no pay-to-rank, no fake precision.

## What's inside

- **Find colleges** — 154 US colleges to explore by default (6
  international behind a toggle). Search by name, abbreviation (GSU,
  GT), city, state or major; save to your list, compare side by side,
  start an application when ready. Honest cost/acceptance bands.
- **Application command center** (`#/apply`) — one-shot reach/match/
  safety curation, per-college workspaces, generated component
  checklists, deadline calendar, fee/net-price snapshot and a private
  document vault. Students submit on official portals.
- **Course inventory** (`#/courses`) — 101 searchable courses and
  typical eight-semester maps for 10 majors.
- **Study buddies** — grow together: same-college/major/course
  matching with reasons, opt-in coarse presence (Online now), and
  healthy chat that opens only after both accept — text only,
  study-focused starters, flagged messages held for review,
  report/block, study-session planning, shared goals, kudos and
  streak check-ins. Not dating, not open social chat.
- **Academic Hub** (v1.18, `#/academic`) — pillar 1 complete:
  assignment/homework tracker with overdue grouping, group projects
  with milestones, weekly timetable, grade/GPA tracker with a
  what-do-I-need forecast, attendance with shortage warnings,
  syllabus topic confidence, and a progress report. Persona-aware
  labels (high-school homework = college assignments, one system);
  records are private to each student and never paywalled. My Day
  shows today's classes, overdue and due work from the same rows.
- **AI Study Buddy** (v1.19, `#/study`) — pillar 2 complete:
  quiz generator (AI from topic/notes, labeled AI-generated) +
  manual quiz builder that works without AI, take quizzes with
  scoring/explanations/saved attempts; flashcards (manual + AI)
  with SM-2-lite spaced review (again/hard/good/easy) and
  optional read-only sharing to a circle (members copy decks,
  grades stay private); timed practice tests / mock exams with
  per-topic breakdown; document tutor (paste or upload .txt/.md,
  answers grounded only in the document; keyword line search
  without AI; PDF = paste text, honestly); lecture summarizer
  (structured summary + key terms + likely exam points; rule-based
  outline without AI); weak-topic detection from attempts +
  syllabus confidence with next actions; rule-based revision
  planner (AI enrich optional); explain-like-15 + step-by-step
  solver in Circle AI (teaches the method, refuses copy-ready
  graded work). AI generation is live when the owner adds
  `GEMINI_API_KEY` in Vercel; until then the page says so and
  every manual path works — no fake AI answers.
- **Focus & Productivity** (v1.20, `#/focus`, docs/FOCUS.md) —
  pillar 3 complete: habit tracker (target days/week, daily
  check-ins, streaks, Mon–Sun week); smart in-app reminder
  center generated from real assignments, exams, sessions,
  deadlines, plan blocks, habits and challenges, with
  preferences, snooze/dismiss — email/push preferences are
  saved but **not sending yet**, documented honestly, no fake
  notifications; daily/weekly planner (study/class/personal
  blocks, week view, My Day integration); distraction journal
  with pattern summary; 7/14/30-day personal + circle study
  challenges with daily check-ins (circle aggregates are counts
  only, no ranking); accountability partner on top of the
  mutual-accept buddy gate (second accept, shared goals,
  weekly check-in prompts, minors gates in the database);
  productivity analytics (SVG charts, several honest signals,
  never a worth score); gentle non-diagnostic burnout/rest
  signals with wellbeing support; daily question + today's
  challenge and weekly progress summary on My Day. Daily goals
  and Pomodoro sessions now sync to the account.
- **People & Community** (v1.21, `#/community`,
  docs/COMMUNITY.md) — pillar 4 extras: class activity feed
  (circle posts/questions/resources/wins, help, relevant
  listings, events and Q&A merged with filters and bounded
  pagination; blocked authors never appear, reports auto-hide
  at 3); campus events board (study session/workshop/club/
  career/social by college or circle, RSVP with database
  capacity, public-place or online locations only, minors need
  guardian consent and coarse locations); peer mentorship
  matching (verified senior mentors matched by college/major/
  subjects/goals with reasons shown, request/accept flow,
  shared goals and weekly check-ins inside the accepted pair);
  find someone studying now (opt-in coarse presence by
  subject/course, default off, max 4 hours, never a location,
  minors visible only to verified students with guardian
  consent; join a study room or propose a session); subject
  Q&A (accepted-answer marking, helpful votes on answers never
  people, search). Belonging is free, always.
- **Growth engine** (v1.17, docs/STRATEGY.md) — Invite Your Class
  (one link per community, `#/class/<code>`), referral attribution
  with activation-based circle points (non-cash), Campus
  Ambassadors (owner-approved, free founding Pro), founder metrics
  with D1/D7/D30 retention in the owner admin, and public SEO
  guides under `guides/`. Ads policy: contextual and clearly
  labeled later, never targeted at minors, no pay-to-rank.
- **Study rooms** (v1.15, `#/rooms`) — small member-only rooms for
  one course facing one exam date: countdown, a simple plan for the
  days left, duplicate-room detection so the group stays together.
  Built on circles, so the minors gates and report auto-hide apply
  unchanged; no open DMs.
- **Tutors & Mentors** (v1.22, `#/tutors` + `#/earn`,
  docs/TUTORS.md) — pillar 5 complete: directory with
  verified-credential badges (owner-reviewed submissions,
  private document bucket, badge only after approval); weekly
  availability windows + exception days with real open slots
  for the next 14 days; slot booking with tutor confirm/decline,
  the tutor's own https meeting link or a campus public place
  (no fake built-in video), cancel/reschedule rules and
  in-app reminders; group tutoring with database-enforced
  capacity and per-seat ledger prices; session history with
  notes and rating prompts (ratings only from completed
  sessions); bundle packages with per-session pricing; honest
  commission next to every price (10% Free / 5% Pro, tutors
  keep 90%/95%) and a combined earnings ledger — no money
  moves until payments launch. Minors cannot tutor; a minor
  booking needs guardian consent, in the database.
- **Admissions extras** (v1.23, `#/admissions`,
  docs/ADMISSIONS.md) — pillar 7 complete: scholarship search
  over a curated 42-program dataset (typical amount/deadline
  labels + official links, never fabricated dates) with filters
  and eligibility matching from GPA/state/major/first-gen and an
  optional device-only income band; save + deadline tracker
  merged into application deadlines and reminders; tuition vs
  estimated net-price calculator with saved-college comparison
  and fee-waiver guidance (estimate, not an offer); interview
  prep (18-question bank, timed practice, self-review checklist,
  AI feedback via the existing endpoint, college prep notes);
  resume builder with templates, saved versions and print/PDF;
  recommendation tracker with next steps and a thank-you note
  helper; financial-aid offer comparison where only gift aid
  lowers cost and loans/work-study stay separate. Persona rule
  matches Apply: high schoolers always, college students via
  the scholarships/transfer/grad opt-in. All records owner-only.
- **Course & Career Discovery** (v1.24, `#/discover`,
  docs/DISCOVERY.md) — pillar 8 complete: 22-question
  interest/skills quiz (RIASEC-style interests, strengths, work
  style) mapped to majors/careers **with reasons**, saved to the
  journey profile with retakes — labeled guidance, not diagnosis
  or destiny; degree-to-career mapping explorer both directions
  with major comparison (workload/math/outcomes typical-pattern
  labels); per-career roadmaps HS to first job with a saved
  checklist; approximate salary bands + growth-outlook labels
  summarized from BLS Occupational Outlook Handbook with official
  verify links (never precise current figures); 24 curated
  certifications (IT/health/business/trades, typical cost ranges,
  official provider links); course discovery upgrade —
  prerequisite chains, major/minor comparison, open online
  courses. Every persona; records owner-only.
- **Books & Resources** (v1.25, `#/books`, docs/BOOKS.md) —
  pillar 9 complete: textbook search by title/author/ISBN (Open
  Library public API, no key, cached in the database with a
  freshness date, graceful local fallback offline) linking to
  library search, matching marketplace used copies/pass-it-on and
  free open alternatives; required reading lists per
  course/college with owned/needed marks (moderated when shared);
  curated open educational resources library (26 OpenStax, MIT
  OCW, Khan, LibreTexts and more, license-labeled, verify on the
  provider page); personal shelf (want/wishlist, reading, done,
  progress %, notes); shared original notes with attribution,
  helpful/save quality signals, report/takedown and a database-
  required own-work attestation; shelf-checked book reviews (the
  database verifies the reviewer owns or has read the book —
  self-attested, not a purchase receipt). ClassCircle never hosts
  unauthorized textbook copies. Every persona.
- **Career & Future** (v1.26, `#/career`, docs/CAREER.md) —
  pillar 10 complete: portfolio builder (projects/experiences,
  public/private with signed-in share link, print view);
  internship program discovery (16 curated program types with
  official links and typical windows labeled — never fake
  listings) plus a student-added opportunity tracker pipeline
  (saved/applied/interview/offer) with deadline reminders; mock
  interview practice by field (behavioral + technical, timed,
  STAR self-review, AI feedback via the interview coach);
  LinkedIn guidance checklist with headline/summary and
  networking templates the student edits; alumni mentor role
  with opt-in directory, office hours and referral *guidance*
  (never promised referrals), requests reusing the safe
  mentorship flow; career progress dashboard (roadmap, skills,
  portfolio, pipeline, certifications tracked). HS explores
  lightly, college launches, alumni gives back.
- **Marketplace extras** (v1.27, `#/marketplace-extras`,
  docs/MARKETPLACE.md) — pillar 11 complete: rentals (textbooks,
  calculators, dorm gear per day/week/semester, refundable-deposit
  labels, availability dates, two-sided return confirmation,
  ledger that excludes deposits); **adults-only** roommate
  discovery (college, budget, move-in, habits; mutual-interest
  contact in-app, no exact address, minors excluded entirely in
  the database); curated student deals board (19 programs,
  official links, "verify on the provider", typical-expiry
  labels, sponsored-label framework with none sponsored, no fake
  coupons); **adults-only** accommodation listings (verified
  student posters, coarse area only, scam-safety guidance and
  flags, report auto-hide); Pro seller analytics (views/requests/
  conversion from real recorded events) and points-based featured
  listings (50 circle points, no payment, never buys rating).
- **Wellbeing & Support** (v1.28, `#/wellbeing`,
  docs/WELLBEING.md) — pillar 12 complete, the last missing
  pillar: daily mood/energy/stress check-in with private
  history and gentle trends; private journal (prompts, search,
  export, delete — owner-only in RLS, no public read ever);
  guided breathing (box, 4-7-8, calm) with a visual timer and a
  mindfulness library; sleep log with consistency chart and
  wind-down checklist; moderated campus counseling directory
  with curated national crisis resources (988, Crisis Text
  Line, SAMHSA) always visible on the page; exam-stress
  toolkit with grounding and a study-break planner;
  pseudonym peer-support circles with extra moderation and
  strict minors gates. Never diagnoses, never scores worth,
  **never paywalled**.
- **Intelligence layer + College Discovery complete** (v1.29,
  `#/journey` + `#/colleges`, docs/INTELLIGENCE.md) — pillar 6
  shipped, **12/12 pillars**: journey profile (goals, struggles,
  interests, learning preferences, target colleges/careers) with
  explicit per-type consent toggles (default off), correct/delete
  and JSON data export; rule-based recommendations on My Day,
  every one showing its reason, with dismiss/feedback; weekly
  progress coach across academic/focus/community/career with the
  next 3 actions; eligibility assessment (reach/target/likely,
  honest uncertainty); journey-based college recommendations;
  official/virtual-tour link-outs (moderated links + labeled
  searches + College Scorecard); verified enrolled-student
  reviews (teaching/campus/support, moderated, never person
  ratings); moderated accommodation/campus-life info;
  context-aware Ask suggestions. No data sale, no ad profiling.
- **Lecturer insights** — how to choose courses beyond biased star
  ratings: style, workload, grading, support.
- **Exam planner** — revision plan from days left and your confidence.
- **Subject & major guide** — interests → subjects → careers, with
  honest notes (about 4 in 10 graduates would pick a different major;
  clear pathways prevent most regret).
- **Past questions bank** (v1.3) — labeled sample practice questions,
  timed practice, and moderated student sharing with rights attestation
  and report/takedown.
- **Lecturer ratings, safely** (v1.3) — verified students only,
  structured scores, averages publish only at 3+ ratings; raters are
  never shown.
- **Professions explorer** (v1.3) — day in the life, skills, and
  approximate salary bands (BLS-sourced, labeled).
- **Semester journey** (v1.3) — courses, credits, GPA goal and
  milestones with a progress ring on the dashboard.
- **Circle AI** (v1.5, `#/ai`) — advisor, essay coach (feedback,
  never ghostwriting), study/exam coach, smart match explanations
  and deadline assistant, grounded in the student's journey.
  Authenticated serverless endpoint; Gemini key only in Vercel env;
  honest not-configured state until the owner adds it. See
  [`docs/AI.md`](docs/AI.md).

**Honest scope:** college/course figures are approximate bands to verify
officially; sample profiles are labeled; payments are not live yet.
Application documents are private to the signed-in owner. Roadmap:
[`docs/PRODUCT.md`](docs/PRODUCT.md).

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
python3 -m unittest discover tests   # datasets, honesty labels, deploy safety (29)
node --test tests/*.mjs  # logic + backend + product + design (395)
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

Vision blueprint (12 pillars, 5 doors): docs/VISION.md · Pricing model: docs/PRICING.md
