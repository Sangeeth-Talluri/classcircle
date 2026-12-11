# Admissions extras — scholarships, cost, interviews, resume, recommenders, aid (v1.23.0)

Pillar 7 (Admissions & Scholarships) complete. One page,
`#/admissions`, six tabs, sitting next to the guided Apply
journey (`#/apply`, docs/APPLICATIONS.md). Persona rule is the
same as Apply: high schoolers always; college students, tutors
and mentors only after opting into a path that applies to them
(transfer / graduate school / scholarships — docs/PERSONAS.md).
A college student who turns on **Scholarships** gets this page
with the college level preselected.

## 1. Scholarship search + eligibility matching

- Curated dataset `data/scholarships.json` (42 well-known US
  programs: federal grants, national need/merit programs,
  identity- and field-based programs, graduate fellowships, and
  state programs for GA/FL/CA/TX/NY/WA/TN/IN). Versioned
  (`version`, `freshness` block like every dataset) and synced
  into the app by `tools/sync-data.py`.
- **Honesty rule:** amounts and deadlines are *typical /
  approximate labels* ("Typically $20,000 — verify", "Typically
  due in October — verify current cycle"), each row links the
  **official program site**, and the UI repeats "verify on the
  official site; never pay anyone to apply." No precise current
  deadline is ever stated from memory.
- Filters: search text, level (high school / college / transfer /
  graduate), state (state programs match only their state),
  major family, need/merit/both, first-generation focus.
- Eligibility matching (`scholarshipMatch` in logic.js) from
  level, GPA, state, major, first-gen and an **optional income
  band**. Result is *likely fit / check rules / probably not*
  with named reasons and blockers — never a promise of an award.
  Unknown inputs are named as checks, not assumed.
- **Income band and eligibility inputs stay in the browser**
  (`cc-admissions-profile` localStorage, seeded from the Apply
  profile). They are never sent to the server or stored in the
  database.
- Save & track (`saved_scholarships`, owner-only RLS): status
  (saved / applying / submitted / awarded / not awarded) and the
  deadline **the student verified** on the official site. Those
  deadlines join the Apply deadline calendar
  (`admissionsCalendar`) and the in-app reminder center
  (`buildReminders`, kind `deadlines`).

## 2. Tuition / net-price calculator

- Sticker tuition band vs estimated net-price range per college,
  from the curated college cost bands (`netPriceEstimate`).
  The optional income band scales the net-price band by a stated
  planning factor; four-year totals assume +3%/yr.
- Compare saved colleges + application-list colleges side by
  side (add any college), sorted by estimated net midpoint.
- Labeled everywhere as an **estimate for comparing, not an
  offer**; students are pointed to each college's own net price
  calculator. Fee-waiver guidance is plain-language and never a
  determination (`feeWaiverGuidance`).

## 3. Interview prep

- 18-question bank across six categories, each with a tip and a
  target length. Practice mode: timer, answer out loud, type
  what you said, **self-review checklist** from the answer itself
  (length, specific example, your actions, reflection, filler) —
  structure signals, never a score of the student.
- AI feedback via the existing authenticated `/api/ai` endpoint,
  new `interview_coach` mode (client `assets/js/ai.js`, server
  `api/ai.js`): coaches the student's own answer, refuses to
  script memorized answers, never promises admission. When the
  Gemini key is not configured the endpoint's honest
  not-configured message is shown and self-review still works.
- College-specific prep notes generated from the college row
  (strengths, type/size, city) plus "verify interview policy on
  the official admissions page — many colleges offer none."
- Saved attempts (`interview_practice`, owner-only) with timer,
  self-review and any AI feedback the student chose to request.

## 4. Resume builder

- Student resume: name/headline/contact, education, activities,
  awards, experience, skills (one entry per line:
  `Title | Organization | Dates | Detail`). Three clean
  templates (classic / modern / compact), live preview,
  completeness checklist, plain-text copy.
- Print / PDF via browser print CSS (`body.printing-resume`
  shows only the resume). Saved versions (`student_resumes`,
  owner-only, one primary enforced by a unique index).
- The same resume is the shared asset for the career pillar
  (pillar 10) when internship tracking ships — one resume,
  carried forward.

## 5. Recommendation tracker

- Recommenders with role, optional private email (never used by
  ClassCircle to send anything), colleges, asked/remind/deadline
  dates and status (to ask → asked → agreed → reminded →
  received → thanked). `recommenderNextStep` gives the one next
  action with honest timing guidance (ask 3–4 weeks early, one
  polite reminder, thank within a week).
- Deadlines join the Apply calendar + reminders, next to the
  per-college application deadlines they serve.
- Thank-you note helper: a short template the student edits and
  sends themselves — ClassCircle never messages recommenders.

## 6. Financial-aid offer comparison

- Students type each offer letter's yearly numbers (cost of
  attendance, grants, scholarships, loans, work-study, other
  gift aid). `aidOfferSummary` counts **only gift aid** against
  cost; loans and work-study are shown separately so a big loan
  never looks like a discount. Net cost/yr, four-year net,
  four-year loans, gift share, ranked by net cost then loans.
- Honest flags: loans covering more than net cost, four-year
  borrowing over $40k, work-study is earned, verify renewability
  and GPA rules, reconsideration is allowed. Numbers are private
  (`aid_offers`, owner-only); ClassCircle never contacts colleges.

## Data & safety

Migration 23 (`20261211000023_admissions_extras.sql`): five
owner-only tables (`saved_scholarships`, `interview_practice`,
`student_resumes`, `recommenders`, `aid_offers`), RLS on, no anon
grant, column grants with `profile_id` insert-only,
`(select auth.uid())` policies, bounded lists, indexes per
screen. Nothing here is public, feeds matching/ranking, or is
shared with colleges, recommenders or advertisers. Free for
everyone — your own applications are never paywalled
(`FEATURE_MATRIX`).

Demo: Maya Chen (labeled demo senior) has tracked scholarships,
a primary resume + second version, recommenders across the
lifecycle, saved interview practice and two aid offers
(`tools/seed-admissions-demo.sql`, idempotent).

## Honest gaps

No live scholarship deadline feed (typical labels + official
links + student-verified dates today); no institution-verified
aid data (band estimates and student-entered offers); state
scholarship coverage is eight states, not fifty; interview AI
feedback needs the owner's Gemini key like every AI mode.
