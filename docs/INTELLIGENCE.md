# Intelligence layer + College Discovery (v1.29.0)

The last partial pillar closes: College Discovery is shipped
(12/12 pillars), and the intelligence layer across all twelve
is real — a journey profile with explicit consent, rule-based
recommendations that show their reasons, a weekly progress
coach, and context-aware Ask. **No data sale, no profiling
for ads, no black box, no anonymous person ratings.**

## Journey profile (`#/journey`, Profile door)

Goals, struggles, interests, learning preferences, target
colleges/careers, GPA/SAT/ACT, annual budget, preferred
regions/size/type. Owner-private in RLS (migration 29,
`profile_id = auth.uid()`, no public read, no anon grant).
Correct anything anytime; delete the whole profile in one
tap; export a JSON summary of your own rows (journey,
feedback, applications, assignments, exams, habits,
assessments, saved colleges) with sensitive keys stripped.

## Consent — explicit, per data type, default off

Seven toggles, all `default false` in the database:
personalized recommendations (master), Circle AI context,
and per-signal academic / focus / community / career /
college. A signal shapes suggestions only when both the
master toggle and its own toggle are on (`consentAllows` in
logic.js, tested). Circle AI receives a minimized journey
summary only when the AI-context toggle is on
(`journeyAiContext`); otherwise nothing personal is sent.
Minors get the same controls. There is no ad-profiling or
data-sale column anywhere, by design.

## Recommendations on My Day + journey page

Simple deterministic rules over the student's own real rows:
weak topics (quiz topic breakdowns), overdue assignments,
exams within a week, application deadlines, habit targets,
saved-college balance, target careers, assessment not taken,
listed struggles. Every item carries a plain reason
("Because you scored 40% across 10 practice questions…"),
an Open link, Helpful and Dismiss. Dismissals persist in
`recommendation_feedback` (owner-private) and filter future
suggestions. With consent off, My Day shows the control, not
suggestions. AI enrich ("Ask Circle AI to explain my plan")
goes through the existing `/api/ai` endpoint and shows the
honest not-configured state until the owner adds the Gemini
key; the rule-based coach works without AI.

## Weekly progress coach

One calm summary across academic / focus / community /
career from real rows (assignments finished, overdue count,
habits on target, focus minutes, community and career steps)
plus the next 3 actions from the recommendation engine.
Never a score of the student's worth.

## College Discovery completion (`#/colleges`)

- **Eligibility assessment** — GPA/SAT/ACT vs each college's
  typical admitted bands → reach / target / likely with the
  inputs shown and the uncertainty stated ("planning
  guidance, never a promise"). Very selective colleges cap
  at target; no numbers means "not enough data", not a guess.
- **Journey college recommendations** — fit (interests,
  budget, region, size, type, targets) + eligibility balance,
  reasons shown, only with college-signal consent. No college
  can buy a place.
- **Official / virtual-tour links** — moderated approved
  links first (community-submitted, owner-approved, https
  only); otherwise honest labeled link-outs: College
  Scorecard search and official-site/virtual-tour web
  searches. Nothing is dressed up as an official page we
  have not verified.
- **Verified student reviews** — verified enrolled students only; INSERT requires
  `verified_student` AND the profile school matching the
  college (enrolled students only, enforced in RLS).
  Structured ratings: teaching / campus / support — the
  experience, never a named person. Reviews land pending,
  owner moderates in Admin, report auto-hide at 3 reporters,
  authors edit/delete their own.
- **Accommodation / campus life** — community-contributed
  fields (accommodation, campus-life, dining, transport,
  support), moderated the same way, with a confirm-on-the-
  official-site warning. Minors need guardian consent to
  contribute, like circles.

## Ask Class Circle upgrade

Suggestion chips under the ask bar come from the journey
profile only when recommendations/AI consent is on
(struggles, target-college eligibility, target-career
roadmap, interests, goals); otherwise generic starters.
Ask routing understands journey/consent/export/coach and
eligibility/virtual-tour/review/campus-life queries.

## Honest gaps

Live College Scorecard API data (link-out + importer ready,
API key pending), institution-verified accommodation data
(community-contributed, moderated today), AI generation live
when the owner adds the Gemini key. Demo seed is six
well-known official college homepages as approved links —
no fake reviews, no fake campus info.
