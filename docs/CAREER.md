# Career & Future — portfolio, internships, mock interviews, LinkedIn, alumni (v1.26.0)

Pillar 10 complete. One page, `#/career`, six tabs. Persona
framing (`careerFraming` in logic.js): high schoolers explore
lightly (collect projects, see how internships work, practice
talking about their work — applications stay first), college
students launch, tutors/mentors guide their students with the
same tools, alumni give back. Free for everyone — your career is
never paywalled (`FEATURE_MATRIX`). Resume builder (v1.23) and
career roadmaps + certification discovery (v1.24) are linked,
not duplicated.

**No fake listings, ever.** ClassCircle shows internship
*program types* with official links and typical windows, and
tracks only opportunities the student found and added. There is
no job/internship listing table, no scraped posting, no invented
deadline or pay figure, and no promised referral anywhere in
the schema or the UI.

## 1. Portfolio builder (`?tab=portfolio`)

Projects/experiences/research/volunteering/awards with title,
your role, organization, dates, what you did, honest outcomes,
skills (comma-separated, deduplicated), and an https link to
the work. Private by default; **public means visible to
signed-in ClassCircle members** through the share link
(`#/career?tab=portfolio&u=<id>`) — anonymous visitors stay
blocked everywhere, and a minor needs guardian consent on
record before anything goes public (logic + database).
Report auto-hide at three distinct reporters, same as books.
Print view (`printing-portfolio` CSS) and copy-as-text reuse
the same honest content (`portfolioPlainText`). Sample items
are labeled demo content.

## 2. Internship discovery + tracker (`?tab=internships`)

Discovery is `data/career.json` (v1.0.0): 16 curated program
types — federal Pathways, NSF REU, NASA OSTEM, NIH SIP,
big-tech/finance/consulting student programs, campus career
center + Handshake, nonprofit, AmeriCorps, registered
apprenticeships, state/local government, healthcare experience,
LinkedIn Jobs. Each entry: who it is for, where to find real
openings, an official link labeled as such, and a **typical
window** labeled as a planning pattern — never a current
deadline. Verify the current cycle, eligibility, and deadline
on the official page.

The tracker is student-added rows only: company, role, program
type, official posting link (https), deadline, applied date,
pipeline stage (saved → applied → interviewing → offer, plus
not selected / withdrawn), next step, private notes. Stage
changes inline; deadlines join the in-app reminder center
(`buildReminders` internship rows). "Track one I found" prefills
only the program type — never a fabricated company or role.

## 3. Mock interview practice (`?tab=interview`)

Original practice questions by field (technology, data, health,
business, engineering, education, public service) plus a
behavioral core, split behavioral vs technical/role
(`MOCK_QUESTIONS`). Timed practice reuses the admissions
interview timer pattern; self-review reuses
`interviewSelfReview` structure signals and adds STAR result +
target-time checks (`mockSelfReview`) — structure feedback,
never a score of worth. AI feedback uses the existing
`interview_coach` endpoint (prompt broadened to admissions +
job/internship mocks): it coaches the student's own words,
never scripts answers, invents experience, or promises
outcomes; when AI is not configured, the honest error shows
and self-review still works. Attempts save privately with
confidence 1–5.

## 4. LinkedIn guidance (`?tab=linkedin`)

Profile-completeness checklist (11 items with hints), headline
and summary templates with visible [brackets] the student
replaces with true details, and networking message templates
(alumni intro, after-event, asking how referrals work — not
asking for one — and thank-you). Drafts save privately;
ClassCircle never posts to LinkedIn for you. Honesty note
shown on page: templates to edit in your own true words, check
LinkedIn's minimum-age rules for your country, keep contact
details private. Profile URL, if saved, must be a
linkedin.com https link (logic + database check).

## 5. Alumni mentor role (`?tab=alumni`)

Graduates keep their account with role `alumni` (onboarding
card + profile role switch; migration 26 widens the role
check). The alumni directory is **opt-in**
(`directory_opt_in`), adult-only, signed-in only, with
self-reported current role/employer labeled as such. Matching
(`rankAlumni`) is same college → same major → give-back topics
→ mentoring/referral-guidance flags, with reasons shown and no
hidden person score — the peer-mentorship rule.

Give-back: office hours text, topics, capacity, and
`referral_guidance` — meaning the alum will *explain how
referrals work* at their employer. Nobody can promise a
referral, interview, or job; the honesty note says so on the
page and in the templates. Turning on mentoring also creates
a real `mentorship_offers` row, so requests reuse the existing
safe flow unchanged: alum accepts/declines, capacity applies,
blocks respected, minor mentees need guardian consent.
Alumni may create that offer without the verified-student
flag (a student concept); the adult gate is unchanged
(migration 26 policy + `validateMentorOffer`).

## 6. Career progress dashboard (`?tab=dashboard`)

One honest dashboard from real rows only (`careerDashboard`):
roadmap checklist progress (v1.24 rows, next step named),
portfolio count/skills/public split, internship pipeline
counts, mock practice count, LinkedIn checklist percent,
certifications tracked (planned/studying/earned/expired, target
dates in reminders, credential https link, earned requires a
date). Six foundations, next honest steps listed — a checklist
of the student's own tracking, never a worth score.

## Data, schema, scale

`data/career.json` v1.0.0 with freshness block (verifiedAt
null — curated, not live-verified; typical windows labeled).
Migration 26 adds seven tables (`portfolio_items`,
`internship_applications`, `mock_interview_practice`,
`linkedin_progress`, `alumni_profiles`,
`certification_progress`, `career_reports`) plus the alumni
role: RLS on, no anon grant (anon 401 verified), column grants
(report_count never client-readable/writable),
`(select auth.uid())` policies, https-only link checks,
contact-detail rejection in shared text, guardian-consent gate
for minor public portfolio, adult+role gate for alumni
listings, indexes on owner/directory/orderings. Tracker, mock,
LinkedIn, and certification rows are owner-only. Scale:
bounded lists (≤100), no realtime, directory/portfolio reads
are plain-column policies (docs/SCALE.md). Demo seed
`tools/seed-career-demo.sql`: Liam O'Connor (demo senior)
portfolio/pipeline/mock/LinkedIn/certs, Grace Kim (demo
mentor) alumni listing + offer, Maya Chen (demo HS senior)
one private exploration item, labeled sample portfolio +
alumni rows.

## Honest gaps

No live job/internship listing feed and no employer
partnerships — curated program types with official links
today, by design. Alumni role/employer are self-reported (no
institution verification yet). AI feedback is live only when
the owner adds the Gemini key; self-review works now. Email/
push reminder delivery remains future work (in-app reminder
center is the delivery today).
