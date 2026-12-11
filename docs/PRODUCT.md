# ClassCircle — product design

**One-line promise:** One trusted circle for student life — choose your
college, apply without panic, find study buddies and tutors, pick lecturers
and majors wisely, and survive exams — free, honest, and built for students,
not advertisers.

## The student pulse (researched Dec 2026)

What the evidence says students are actually facing:

1. **College choice is anxious and money-led.** 73% of applicants/parents
   report high or very high application stress; debt is the #1 worry (38%),
   ahead of not getting into a first-choice college; 98% plan to apply for
   aid (Princeton Review, College Hopes & Worries 2025, n=9,317).
   89% of seniors report moderate-to-high admissions anxiety, and it is
   worst for low-income and first-generation students (62% high anxiety under
   $60k household income vs 43% overall) — the students with the least
   guidance get the most stress (Art & Science Group studentPOLL, 2025).
   Affordability has been the top college-choice factor for a decade; 92% of
   parents call cost critical (Spark451/Jenzabar 2025, n≈3,200).
2. **Money stays tight after enrollment.** 54% of undergraduates faced basic
   needs insecurity in fall 2025; 65% ran out of money during the year
   (Trellis Strategies, n=65,816). Students need earning paths that fit
   study, not just loans.
3. **Loneliness and belonging.** 57% of students always/sometimes feel
   lonely (Trellis 2025); ~52% report high loneliness (Healthy Minds
   2024–25); about 1 in 3 do not feel they belong at their college (ACHA
   2024). "Nobody to go with" is the recurring reason students skip
   lectures, events, and study groups (WonkHE/Pearson belonging research).
4. **Major regret is common and preventable.** ~44% of graduates would
   choose a different major (Federal Reserve SHED); ~1 in 5 recent
   graduates already regret theirs (ZipRecruiter 2026). Top drivers: salary
   below expectations (43%), poor job availability (34%), no career
   direction (28%) — information failures, fixable before enrollment.
5. **Help is expensive and platforms take big cuts.** Tutor marketplaces
   keep 18–33% of every lesson (Wyzant 25% + 9% student fee; Preply 33%
   falling to 18%, plus 100% of trial lessons; Outschool 30% — platform
   pages read Nov 2026). Students pay more, student tutors earn less.
6. **Lecturer ratings are biased.** Anonymous professor-rating sites have
   no verification that reviewers are students; ratings correlate with
   easiness and likeability and show demographic bias (Katrompas 2021;
   Clemson review 2021; Felton et al.). Students still must choose courses
   with something — structured, verified feedback is the gap.
7. **AI is everywhere, guidance is not.** 62% of students used AI for
   homework by Dec 2025 (RAND American Youth Panel), 84% of high schoolers
   used generative AI for schoolwork (College Board 2025), yet only ~1/3
   say their school has a clear AI policy, and 67% worry AI is harming
   critical thinking. Students want help learning, not just answers.
8. **Discovery runs on social media.** 93% of students research colleges on
   social media; 1 in 3 used AI tools for college search (Spark451 2025).
   College-search sites are largely ad/lead-gen driven, so trust is scarce.

Sources: Princeton Review College Hopes & Worries 2025; Art & Science Group
studentPOLL "Who's Feelin' It?" (2025); Spark451/Jenzabar College-Bound
Survey 2025; Trellis Strategies Student Financial Wellness Survey fall 2025;
Healthy Minds Study 2024–25; ACHA NCHA spring 2024; Federal Reserve SHED;
ZipRecruiter Graduate Survey 2026; RAND American Youth Panel 2025; College
Board 2025; tutor marketplace fee pages read Nov 2026. Links are in the
research notes of the founding commit; figures above are as reported by
each source.

## Who it serves

- **High-school juniors/seniors** choosing colleges and applying (primary).
- **College freshmen/transfers** finding buddies, lecturers, and footing.
- **College students** needing tutors, exam plans, and earning paths.
- **International students** applying across borders and timezones.
- **Parents** as secondary users of college/cost exploration.

## Why one trusted place wins

Today a student juggles an ad-driven college-search site, a spreadsheet of
deadlines, a toxic rating site, an expensive tutor marketplace, and group
chats to find study partners. Each tool optimizes for someone else.
ClassCircle's wedge: **the whole journey, honest by design** — bands not
fake precision, sample data labeled, no pay-to-rank, no selling leads, and
(later) the smallest transparent fee in tutoring because students earning
is the point, not the product.

## Layered feature map

### Layer 1 — v0.1 (shipped now, no accounts)
| Feature | Student problem it solves |
|---|---|
| College explorer (open seed dataset, filters) | "Which colleges fit my major, budget, region?" without lead-gen ads |
| Application command center (curation, components, documents, calendar, costs) | Deadline anxiety; nothing slips |
| Study buddy finder (explainable matching, sample profiles) | Loneliness; "nobody to study with" |
| Tutor & mentor directory (sample profiles, filters) | Finding affordable help; seeing the earning path |
| Lecturer insights (guidance + fictional examples) | Choosing courses without biased anonymous ratings |
| Exam planner (confidence-aware revision plan) | Exam stress; what to do each week |
| Subject/major guide (interests → subjects → careers) | Major regret from unclear pathways |

Honest scope: v0.1 has **no accounts, no messaging, no payments, no real
profiles**. Sample data is labeled. Everything a student enters stays in
their browser's localStorage.

### Layer 2 — next (still accounts-free where possible)
Real sourced college dataset import; scholarship finder; essay/deadline
reminders (calendar export); buddy matching v2 (schedule overlap, group
circles); lecturer review submission design with verification + moderation;
AI study guidance that teaches (Socratic help, integrity-first) rather
than doing homework.

### Layer 3 — accounts & matching at scale
Stack decision (2026-12-10): **Vercel** (frontend hosting, preview
deployments per push) + **Supabase** (Postgres/Auth/Realtime, free
tiers) — see `DEPLOY.md`. The schema foundation shipped in v0.2.0
(`supabase/migrations/`): profiles, buddy_requests (request-only
contact; chat arrived in v1.11 as healthy-by-design buddy_messages —
mutual-accept only, text only, flagged content held for review,
report/block, rate limits, minors gates), tutor_listings,
applications, exam_plans — RLS on every table, minors' profiles never
publicly readable, minors unreachable by unverified adults, safety
flags settable only by the service role after verification. App-layer
gates SQL cannot encode — identity verification, reporting/blocking,
moderation queues — remain launch blockers below.
Verified student accounts (school email), real buddy profiles and safe
in-app contact, circles/groups per course, tutor booking with calendars.
Safety gates before launch: identity verification, reporting/blocking,
moderation, and **minors' protections** — high-school users get
guardian-aware defaults, no open stranger messaging, age-appropriate
contact rules, and human moderation queues.

### Layer 4 — earning
Students earn as tutors/mentors: verified student status, subject
credentials (grades/courses), transparent ratings from completed sessions,
**small published platform fee** (target well under the 18–33% incumbents
take), no pay-to-rank, payouts with tax/age compliance per country.
Trust rules: identity + enrollment verification, session records,
dispute/refund policy, safeguarding training for anyone tutoring minors,
background checks where required by law.

## Safety principles (all layers)

- Minors are users from day one: no open messaging with strangers, ever.
  Buddy chat (v1.11) opens only after a mutual accept; minors need
  guardian consent and a verified-student counterpart, presence is
  never shown for minors, and flagged messages are held for review
  instead of delivered.
- No anonymous unverified ratings of real people.
- No fake precision: bands and "unknown" beat invented numbers.
- Student data is not the product: no selling leads, no ad targeting.

## v1.0.0 — real product (Dec 10, 2026)

Layers 1–3 collapsed into one shipped product after owner review:
design system + landing/pilot pages, real auth (email live, Google
wired pending owner credentials), onboarding with DOB minor gate,
dashboard, live buddy matching/requests (realtime), tutor listings +
session booking lifecycle + post-completion ratings, synced tracker/
exams, invites, feedback, owner admin stats. Earning model: tutors
set hourly rates, keep 90%, platform fee 10% published in UI;
booking/accept/complete/rate works today, money movement waits for
Stripe Connect + Vercel Pro + verification (no fake checkout).
Pilot: 100 users from one college — see docs/PILOT.md.

## v1.3.0 — questions, lecturer ratings, professions, semester (Dec 10, 2026)

Past questions bank (labeled original samples + moderated,
rights-attested student submissions; report/takedown with auto-hide
at 3 reports; timed practice), structured lecturer ratings
(verified students only, aggregate-only at 3+, raw rows never
public), professions explorer (approximate BLS-sourced salary
bands), and semester journey planner (owner-only persistence, guest
local fallback, dashboard progress ring). Migration 6; see
`specs/v13-questions-lecturers-professions-semester.md`.
