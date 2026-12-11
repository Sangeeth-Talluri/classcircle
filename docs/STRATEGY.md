# ClassCircle strategy — a business, not just an app

Owner strategy, Dec 11, 2026. Companion to `docs/VISION.md`
(12 pillars) and `docs/PRICING.md` (membership). The goal is to
own the student relationship through the whole journey — high
school, college, graduation, first career — by owning the
*connections* between experiences competitors solve in isolation:

> Question → Learning → Study Buddy → Tutor → Better Grades →
> College → Career — without leaving ClassCircle.

Free enough to attract millions, useful enough to be a daily
habit, valuable enough that a percentage willingly upgrade.

## The four engines

1. **Acquisition** — compelling reasons to discover and join.
2. **Engagement** — reasons to return every day (My Day first).
3. **Retention** — more valuable every term (journey history,
   relationships, resources accumulate).
4. **Monetization** — memberships, transactions, partnerships,
   institutional services; advertising later, carefully (below).

## Growth flywheel

```
More students join
  → more classes, communities, notes, questions, reviews
  → better learning, matching and discovery
  → higher satisfaction and retention (D30 above all)
  → more invitations, ambassadors and partnerships
  → (repeat)
```

The defensible assets are the ones that compound: verified course
communities, student-generated resources, course question banks,
study-buddy relationships, tutor performance history, academic
journey history, alumni mentoring. Invest there first.

## Acquisition channels, ranked

1. **Institution communities, one campus at a time.** A dedicated
   community per college/school/course/cohort; **Invite Your
   Class** — one link per community, the community already waiting
   when classmates arrive (shipped v1.17). Never hundreds of empty
   communities: start small, make each genuinely useful.
2. **Campus Ambassadors.** Students who build their campus
   community: free founding Pro, badge, points, recognition.
   Measured on *activated* referrals, not signups (shipped v1.17:
   apply → owner approval → badge + founding Pro).
3. **SEO content engine.** Genuinely useful public guides that
   link into real product utility (first three shipped v1.17 under
   `guides/`). No thin programmatic spam pages — every page must
   be accurate, useful and differentiated.
4. **Referral rewards.** Circle points for activated referrals
   (profile + first real action), useful resources, answered
   questions, organized groups. Points unlock badges now, Pro
   trial days when payments launch. Never cash, never for spam or
   fake accounts (ledger shipped v1.17).
5. **Social content.** Study tips, college-life stories, exam
   prep — always landing on a real ClassCircle utility.
6. **Partnerships.** Schools, student orgs, educators, publishers,
   scholarship and career organizations. Free community tools
   first, paid institutional packages later.
7. **Seasonal campaigns.** Back to School, Freshman Welcome,
   Exam Prep Month, Application Season, Scholarship Week.

Daily engagement hooks: My Day, daily question/challenge, Study
With Me rooms, exam countdowns, streaks that reward without
punishing, class activity feed, weekly progress, smart
notifications only for genuinely important events.

## Three businesses, one brand

| Business | What it is | Earns from |
|---|---|---|
| **ClassCircle Student** | Consumer platform: Free/Pro/Pro Plus, AI study tools, communities, discovery | Memberships |
| **ClassCircle Marketplace** | Tutors/mentors, courses/resources, textbooks, student discounts, sponsored listings | Commission (published 10% / 5% Pro), featured listings later |
| **ClassCircle Campus** | Institution communities, aggregate-only dashboards, events, support tools | Institutional subscriptions |

## Revenue mix hypothesis (planning, not a forecast)

Memberships ~35% · Advertising ~25% · Marketplace commissions
~20% · Institutional partnerships ~15% · Other ~5%. The mix
evolves with demand, margins and regulation. No dependence on
one source; no college, tutor or employer can buy a better
rating or manipulate organic recommendations — student trust is
the asset.

## Advertising policy (second-stage engine)

Advertising starts only after a trusted audience and real
engagement exist, and only in this shape:

- **Contextual only, clearly labeled "Sponsored".** Sponsored
  college/course listings, learning resources, campus deals,
  scholarships/opportunities, native Explore placements, brand
  sponsorships of challenges/events. CPM/CPC/CPA eventually;
  direct placements and disclosed affiliates first.
- **Never in** AI tutoring conversations, private messages,
  grades/academic records, wellbeing experiences, or personal
  financial/scholarship-eligibility surfaces.
- **Minors: no behavioral advertising, no profiling, no
  personalized ad targeting, ever.** Age-appropriate contextual
  educational sponsorships only; financial products avoided.
  Adults: contextual by default, behavioral only with consent
  and legal review, with controls.
- **No pay-to-rank** in organic results; sponsored is visually
  and structurally separate. Sponsored scholarships are never
  presented as independent recommendations.
- **Counsel review before launch** — COPPA (under-13 data and
  targeted-ad disclosures), FERPA (education records in school
  partnerships), and state student-privacy laws. Age
  segmentation, consent management and data minimization are
  architecture, not afterthoughts.

Until then the product carries no ads, and copy says "no targeted
ads" so the promise stays true when contextual sponsorships arrive.

## Renunciations (unchanged, hard)

No student-data sale. No lead-gen. No pay-to-rank. No retroactive
paywall. No anonymous person-ratings. No fake functionality or
unlabeled sample/demo data. Safety, belonging and basic access
are never paywalled. Minors are never sold to directly, never
behaviorally profiled, and contact gates live in the database.

## Metrics — founder dashboard

Shipped v1.17 in the owner admin (`#/admin`), aggregates only,
demo members excluded by default with an honest toggle:

- Signups (total, 7d, 30d); WAU/MAU **proxies** (distinct
  students with a core action in 7/30 days — labeled as proxies).
- **D1 / D7 / D30 retention** cohorts (eligible = old enough for
  the window; retained = active on/after that day). **D30 is the
  number that matters most** — if students don't return, growth
  spend only accelerates churn.
- Activated students (profile + first real action), community
  join %, referrals activated/total, invites per active student,
  free→Pro waitlist conversion, ambassadors + pending.
- Still to instrument: onboarding completion %, study sessions
  per student, questions answered, CAC vs LTV (needs spend data).

Illustrative 12-month targets (planning only): 1k active
(months 1–3) → 10k (4–6) → 30k (7–9) → 100k (10–12), adjusted
after measuring acquisition cost, retention and product-market
fit. Milestones are active students, not registrations.

## 90-day MVP checklist vs shipped state

Student foundation: registration/onboarding ✓ · profiles +
interests ✓ · school/college/course selection ✓ · My Day ✓ ·
subject + assignment tracker ✓ (Academic Hub v1.18: assignments,
timetable, grades/GPA, attendance, syllabus topics, report).

Daily engagement: AI Study Buddy ✓ (key-gated live) · focus
timer + goals ✓ · study groups/rooms ✓ · Ask Class Circle ✓ ·
buddy discovery + healthy chat ✓.

Acquisition engine: institution communities ✓ (circles) ·
Invite Your Class ✓ v1.17 · referral tracking + points ✓ v1.17 ·
ambassadors ✓ v1.17 · shareable resources — partial (past
questions, marketplace notes) · public SEO guides ✓ v1.17
(first three).

Business foundation: Free/Pro infrastructure ✓ (plan state,
gates, waitlist; Pro Plus designed) · payments — gated on Stripe
+ Vercel Pro, owner's tap · sponsor framework — policy above,
build later · analytics/retention dashboard ✓ v1.17 · age,
privacy and moderation controls ✓ (database-enforced).

Deliberately postponed: large marketplace expansion, complex
career recruitment, extensive school integrations, full ad
network — until the core experience demonstrates traction.

## Risks and mitigations

Too many features → phased pillars, one release a day. Empty
communities → institution by institution, demo community labeled
and purgeable, useful solo (AI, planner, college data) before
density exists. Inaccurate college data → freshness labels,
corrections flow, Scorecard importer ready. Fake reviews →
verified, completed-experience-only ratings. AI misinformation →
grounded answers, integrity guardrails, crisis safe-completion.
AI cost → usage budgets by plan, model routing, paid tiers.
Safety/privacy → age-aware controls, moderation, data
minimization, report/block/appeal.
