# Course & career discovery — quiz, mapping, roadmaps, certifications (v1.24.0)

Pillar 8 complete. One page, `#/discover`, five tabs, every persona
(high school choosing a direction, college confirming/adding/pivoting,
tutors/mentors guiding students with the same map). Free for everyone —
guidance is never paywalled (`FEATURE_MATRIX`).

## 1. Interest + skills assessment (`?tab=assessment`)

22 short statements rated 1–5: two per RIASEC type (Realistic,
Investigative, Artistic, Social, Enterprising, Conventional), six
strengths, four work styles (`ASSESSMENT_QUESTIONS` in logic.js).
Scoring (`scoreAssessment`) produces 0–100 profiles and top-3 codes;
matching (`assessmentMatches`) ranks majors by RIASEC overlap weighted
by code order plus strength/work-style overlap, and careers through
their best major — **every suggestion carries its reasons**, no black
box. Results save to the journey profile (`career_assessments`,
owner-only) with the raw answers and a snapshot of top matches;
retakes append new rows so growth over time stays visible.

Honesty rule, shown on the page: **guidance, not destiny** — not a
diagnosis, aptitude test, or verdict. Interests change; the quiz is a
compass for what to test with real classes and conversations.

## 2. Degree-to-career mapping explorer (`?tab=map`)

Browse/search majors with interest-type and math-intensity filters.
Each major shows workload and math levels (1–5 typical-pattern
labels), an outcomes label, typical courses from the catalog, and the
careers it leads to with approximate salary band + growth outlook.
Reverse direction: pick a career to see which majors lead there, its
skills, typical courses and entry path. Compare up to three majors
side by side (workload, math, outcomes, careers, typical courses).

## 3. Career roadmaps (`?tab=roadmaps`)

Per-career five-step path — high school → college years 1–2 → years
3–4 → experience → first job — with subjects, experiences,
internships and certifications named in each step
(`roadmap` in `data/professions.json`). Students tick steps off;
the personal checklist + private notes save per career
(`career_roadmap_progress`, unique per student+career), with
progress and next step shown. Related certifications link across.

## 4. Salary / demand data

Approximate US salary bands and growth-outlook labels (much faster /
faster / about average / slower) editorially summarized from the
**BLS Occupational Outlook Handbook**, with a per-career official
`blsUrl` and a "Verify at BLS" link. These are **typical ranges,
never precise current figures** and never a promise; entry roles
usually start below the band middle (`SALARY_SOURCE_NOTE` on page).

## 5. Certification discovery (`?tab=certifications`)

24 curated certifications across IT, health, business and trades
(`data/discovery.json`): provider, level, **typical cost range
label**, related majors, honest note, and the official provider
link. Verify current fee, discounts, eligibility and renewal rules
on the official page before paying anyone; a certificate supports a
path, it never guarantees a job.

## 6. Course discovery upgrade (`?tab=courses`)

- **Prerequisite chains**: pick a course, see the ordered chain that
  leads to it (visual steps, cycle-safe) and what it unlocks.
- **Major/minor comparison**: overlap courses counting for both,
  added courses/credits, and an honest load label; common pairings
  badged from `minorPairings`.
- **Open online courses**: 12 curated free/open providers (MIT OCW,
  Khan Academy, CS50, freeCodeCamp, OpenStax, …) with cost labels —
  audit-vs-certificate terms vary, verify on the provider page.

High schoolers see this as a preview map; college students as a
registration-planning tool. Typical catalog patterns only — the
student's college catalog and advisor decide.

## Data, schema, scale

Datasets versioned with freshness blocks: `majors.json` v1.1.0,
`professions.json` v1.1.0, `discovery.json` v1.0.0 (see
`data/README.md`, `docs/DATA-FRESHNESS.md`). Migration 24 adds two
owner-only tables (`career_assessments`, `career_roadmap_progress`):
RLS on, no anon grant (anon 401 verified), column grants,
`(select auth.uid())` policies, indexes on profile + ordering.
Assessment data is private guidance — never public, never used for
ranking/matching, never shared with colleges or employers.
Scale: ≤ ~20 attempts and ≤ ~12 roadmaps per student, bounded
lists, no realtime. Demo seed `tools/seed-discovery-demo.sql`:
Maya (HS) and Jordan (college) quiz results + roadmaps.

## Honest gaps

No live labor-market feed and no institution-specific program
outcomes — curated typical labels with official links today. Major
coverage is the 10 guidance families; career coverage is 12
professions with full roadmaps.
