# ClassCircle pricing — freemium model (v1.8.0, Dec 10, 2026)

Owner directive: capture the user base — even free features need
signup — and attract upgrades to Pro at a monthly/yearly fee that is
reasonable, attractive and worthwhile.

## The model

| | Free | Pro |
|---|---|---|
| Price | $0 forever | **$4.99/month or $39/year** ($3.25/mo) |
| Access | Signup required for features; landing/pilot/pricing public | Same, plus depth below |
| Circle | Profile, buddy matching, same-college circle | Advanced matching: same-course priority, unlimited AI explanations |
| Tutors & marketplace | Browse + request; sell at **10% fee** (keep 90%) | Sell at **5% fee** (keep 95%) |
| Applications | Tracker up to **5 colleges**, document vault | **Unlimited** colleges, larger vault |
| Past questions | Browse + basic practice | Analytics + AI practice generation |
| Semester | Planner + Autopilot parser | Autopilot **AI syllabus parsing** |
| Circle AI | **10 requests/day** | **100 requests/day** + deep essay reviews |
| Reminders | In-app smart reminder center | Email/push reminders as they ship (preferences saved, not sending yet) |
| Identity | — | Pro profile badge, priority support |
| Safety & belonging | **Always free, never paywalled** | Same — Pro never buys safety |

**Founding pilot offer:** pilot members join the founding list now
(no card, no checkout) and lock founding pricing/benefits when
payments launch.

**Free Pro where money is the barrier:**
- Low-income / fee-waiver students: Pro free (honor-based during the
  pilot, light verification later).
- High-school students: Pro free through application season via the
  same path.
- Under 18: Pro is **never sold directly to minors** — a guardian or
  school activates it; every protection stays free regardless.

**Future B2B:** college/institution tier with aggregate-only
retention/belonging dashboards. Never per-student surveillance,
never student data for sale. Not built yet.

## Feature matrix (v1.8.0 clarity review — single source of truth)

Free = belong + basics. Pro = depth and power. The in-app table is
generated from `FEATURE_MATRIX` in `assets/js/logic.js`; a feature may
not carry a ✨ Pro badge anywhere unless it is in this matrix with a
real gate behind it, and no gate may exist without a clear label.

| Group | Feature | Free | Pro | Gate |
|---|---|---|---|---|
| Belong | Circles, feed, help board, kudos, streaks | Full access | Full access | None — belonging is never paywalled |
| Belong | Buddy matching | Matching + requests | Same-course priority + unlimited AI explanations | AI daily cap |
| Learn | Colleges/courses/majors/professions/lecturers inventory | Full + freshness labels | Full + freshness labels | None — inventory is free |
| Learn | Study Buddy (quizzes, flashcards, practice tests, revision planner) | Full manual + rule-based tools; AI generation within daily cap | Same tools, 100 AI requests/day | AI daily cap |
| Learn | Past questions | Browse + basic practice | Analytics + AI practice generation | AI daily cap |
| Learn | Semester planner + Autopilot parser | Planner + smart parser | AI syllabus parsing | AI daily cap |
| Apply | Application tracker | Up to 5 colleges | Unlimited + larger vault | DB trigger |
| Learn | Focus & Productivity (habits, planner, challenges, analytics) | Full access — focus tools are never paywalled | Full access | None |
| Apply | Deadline reminders | In-app reminder center (assignments, exams, sessions, deadlines, habits) | Email/push as they ship — preferences saved, not sending yet | Plan check at send (future) |
| AI | Circle AI advisor + coaches | 10/day | 100/day + deep essay reviews | `record_ai_usage` cap |
| Earn | Tutor + marketplace selling incl. pass-it-on | Keep 90% (10% fee); free giveaways $0 fee | Keep 95% (5% fee) | Earnings ledger fee by plan |
| Identity | Pro badge + priority support | — | Included | Label |
| Safety | Minors protections, moderation, reporting | Always | Always | None — never paywalled |

Audit result (v1.8.0): circles/help/streaks and the full inventory
were explicitly added to Free so the difference is obvious — Pro is
AI depth, unlimited applications, reminders, analytics and the halved
seller fee. Nothing social or safety-related moved behind Pro.

## Why $4.99 / $39 — pricing anchors (checked Dec 2026)

- Spotify Premium Student: **$6.99/mo** (US).
- Quizlet Plus: **$7.99/mo or $35.99/yr**; Plus Unlimited $9.99/mo.
- Chegg Study: **$15.95/mo**, no free tier.
- Duolingo Super: **$12.99/mo or $83.99/yr**.
- Khanmigo (AI tutor): **$4/mo or $44/yr** — the low anchor.

$4.99/mo sits below every mainstream student subscription except
Khanmigo, and $39/yr ($3.25/mo) rewards commitment without the
annual sticker shock of Duolingo/Chegg. The upgrade math is
self-funding for earners: one $25 tutoring hour covers a month, and
the 10%→5% fee halving means an active seller ($100/mo in sales)
saves $5/mo — Pro pays for itself. Free remains genuinely useful
(renunciation: no retroactive paywall of the core journey), so Pro
sells depth and earnings leverage, not rescue from a crippled free
tier.

## Signup capture

Feature routes (colleges, courses, majors, professions, buddies,
tutors, marketplace, questions, lecturers, apply, exams, semester,
AI, earn, dashboard) require a free account; guests get a signup
wall that preserves their destination through signup/onboarding.
Landing, pilot and pricing stay public for discovery/SEO. This
captures the user base the pilot needs while keeping the front door
open and honest.

## Enforcement (shipped v1.7.0)

- `profiles.plan` (`free|pro|founding`) + `plan_expires`; **not
  user-writable** (no column grants — service role / future Stripe
  webhook / owner only). Plan badge is public on non-minor profiles.
- `pro_waitlist` (RLS own-rows): founding/monthly/yearly/free_pro
  intent. Intent only — **no fake checkout, no card taken**.
- Free application cap 5: UI gate + DB trigger
  (`free_plan_application_limit`); existing rows grandfathered.
- Circle AI cap by plan in `record_ai_usage`: Free 10/day,
  Pro/Founding 100/day, expired plan falls back to Free.
- Marketplace earnings ledger fee by seller plan: Free 10%,
  Pro/Founding 5% (ledger only until payments launch).

## Gates to actually charge (owner steps)

1. Stripe account + Stripe Billing (subscriptions) and Stripe
   Connect (seller payouts) — identity/tax onboarding is the owner's.
2. Vercel Pro (Hobby is non-commercial) before charging anyone.
3. Tax handling (Stripe Tax or equivalent), refund/cancel policy,
   terms/privacy update for subscriptions.
4. Age compliance: sell only to adults; minors via guardian/school
   activation; free-Pro verification path for low-income students.
5. Webhook → service-role plan updates (`plan`, `plan_expires`);
   never trust client-side payment claims.

## Vision tiers: Pro Plus (v1.16.0, Dec 11, 2026)

Owner blueprint anchors Pro at $7.99/mo and Pro Plus at $14.99/mo.
Decision: **founding Pro stays $4.99/mo or $39/yr** (promised to the
founding list; below mainstream student anchors; self-funding for
earners). **Circle Pro Plus — $14.99/mo planned — is a designed
future tier** shown on the pricing page as "Coming later": highest
AI allowance, personalized AI advisor, advanced admission +
scholarship planning, AI interview simulations, career roadmaps,
knowledge library, premium mentor discovery. It is **not available,
has no checkout, and gates nothing** until its features are real and
payments are live. Tier data: `PRICING_TIERS` in logic.js. Safety
and belonging stay free on every tier; sponsored items are always
labeled; nobody can buy a better rating or ranking.

## Tutor pricing clarity (v1.22.0)

Tutor cards show the hourly rate, optional bundle packs with
per-session price and saving, and the published commission next
to every price: **10% Free / 5% Pro** (tutors keep 90% / 95%),
including group-session seat prices. All of it is a ledger
today — no money moves, no card is asked for — until Stripe
Connect payments launch (gates above). Booking, group seats and
credential verification are never paywalled. Full model:
docs/TUTORS.md.
