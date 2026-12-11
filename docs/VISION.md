# ClassCircle vision blueprint — one student, one platform

Adopted Dec 11, 2026 from the owner's blueprint. **One student. One
platform. Every step of the education journey** — high school,
college, graduation, first career. A student should not need 15 apps
(Google for colleges, YouTube for explanations, WhatsApp for study
groups, LinkedIn for mentors, Reddit for reviews). ClassCircle is
the personal ecosystem that remembers the journey, understands where
the student is struggling, and guides what to do next:

1. Help me figure out what to study.
2. Help me figure out where to study.
3. Help me get into the right institution.
4. Help me succeed in my studies.
5. Help me find people who can help me.
6. Help me stay focused and motivated.
7. Help me build relationships and a network.
8. Help me prepare for my career.
9. Help me transition into the real world.

Positioning: **Learn · Connect · Grow · Discover** —
"Your entire student life. One circle."
Differentiators: **My Day** (daily command center), **Ask Class
Circle** (one universal search + AI entry), **Study With Me** (same
subject, right now), **Ask a Senior**, **Future Tracker**,
**Circle Challenges**, and a personal progress scorecard that never
reduces a student's worth to one number.

## The 12 pillars — honest current state (v1.29.0)

Status key: **shipped** = real, usable, data-backed · **partial** =
core shipped, named gaps remain · **missing** = not built yet.
The machine-readable map is `PILLARS` in `assets/js/logic.js`;
this table mirrors it. A pillar is never called shipped for a stub.

| # | Pillar | Status | Shipped | Missing |
|---|---|---|---|---|
| 1 | Academic Hub | shipped | Assignment/homework/project tracker, timetable, grade/GPA + forecast, attendance, syllabus topics, progress report (v1.18), semester planner, exam planner, course catalog, document vault | Transcript/LMS import |
| 2 | AI Study Buddy | shipped | Circle AI advisor/essay/study/deadline, quiz generator + manual builder, flashcards with spaced review, timed practice tests, document tutor, lecture summarizer, weak-topic detection, revision planner, explain-like-15 (v1.19; AI generation live when the owner adds the Gemini key, manual/rule-based paths work now) | Voice learning |
| 3 | Focus & Productivity | shipped | Habit tracker, in-app smart reminder center, daily/weekly planner, distraction journal, 7/14/30-day personal + circle challenges, accountability partners, focus analytics, gentle burnout signals, daily question + today's challenge (v1.20, docs/FOCUS.md); daily goals + Pomodoro timer + streaks in My Day | Email/push reminder delivery (preferences saved, email-ready structure documented, not sending yet), calendar sync |
| 4 | People & Community | shipped | Circles + class activity feed, study buddies + healthy chat, study rooms, help board, kudos, campus events with RSVP, peer mentorship matching with goals/check-ins, studying-now presence, subject Q&A with accepted answers (v1.21, docs/COMMUNITY.md) | Subject communities at scale, group messaging |
| 5 | Tutors & Mentors | shipped | Tutor directory, weekly availability + exceptions, slot booking with confirm/decline, meeting link or campus place, cancel/reschedule rules, group tutoring with DB capacity, session history + notes + rating prompts, credential verification with owner review, bundle packages, commission ledger, peer mentorship, Ask a Senior (v1.22, docs/TUTORS.md) | Payments live (Stripe gate), built-in video (tutor pastes their own https link today), background checks |
| 6 | College Discovery | shipped | 154 US colleges, aliases/autocomplete, compare, save list, freshness labels, corrections; eligibility assessment (reach/target/likely, honest uncertainty), journey-profile recommendations with reasons, official/virtual-tour link-outs (moderated + labeled), verified enrolled-student reviews (teaching/campus/support, moderated), moderated accommodation/campus-life info (v1.29, docs/INTELLIGENCE.md) | Live College Scorecard API data (link-out + importer ready, key pending), institution-verified accommodation data |
| 7 | Admissions & Scholarships | shipped | Guided apply journey, checklists, deadlines, essay coach, money/aid, document vault, scholarship search + eligibility matching with deadline tracker, tuition/net-price calculator with saved-college comparison, interview prep (question bank, timed practice, self-review, AI feedback), resume builder with print/PDF, recommendation tracker, financial-aid offer comparison (v1.23, docs/ADMISSIONS.md) | Live scholarship deadline feed, institution-verified aid data (estimates and student-entered offers today) |
| 8 | Course & Career Discovery | shipped | Interest/skills assessment (RIASEC-style, guidance not destiny, saved + retake), degree-to-career mapping explorer with major comparison (workload/math/outcomes labeled), career roadmaps HS to first job with saved checklist, approximate salary bands + growth-outlook labels sourced to BLS OOH, certification discovery (IT/health/business/trades, typical cost ranges, official links), course discovery upgrade (prerequisite chains, major/minor comparison, open online courses) (v1.24, docs/DISCOVERY.md) | Live labor-market feed, institution-specific program outcomes (curated typical labels today) |
| 9 | Books & Resources | shipped | Textbook search by title/author/ISBN (Open Library, cached with freshness, marketplace + library + open-edition options), required reading lists per course/college with owned/needed marks, curated open educational resources library (OpenStax, MIT OCW, Khan and more, license-labeled), personal shelf (want/reading/done, progress, notes, wishlist), shared original notes with attribution, helpful/save signals and report/takedown, shelf-checked book reviews, past questions bank, pass-it-on (v1.25, docs/BOOKS.md) | Live library availability, e-book lending (links out to library/Open Library today; never unauthorized copies) |
| 10 | Career & Future | shipped | Portfolio builder (public/private, share link, print), internship program discovery (official links, typical windows) + student-added tracker pipeline with reminders, mock interview practice by field (behavioral/technical, timed, self-review, AI feedback), LinkedIn guidance checklist + templates, alumni mentor role + opt-in directory + give-back, career progress dashboard with certifications tracked (v1.26, docs/CAREER.md); professions explorer, resume builder (v1.23), roadmaps (v1.24) | Live job/internship listing feed, employer partnerships (curated program types + official links today; never fake listings or referrals) |
| 11 | Student Marketplace | shipped | Learn/Services/Stuff/Wanted, storefronts, favorites, commission ledger, integrity exclusions; rentals with deposit labels + return confirmation, adults-only roommate discovery and accommodation (coarse area only, scam-safety, report auto-hide), curated student deals (official links, verify on provider, sponsored-label framework, none sponsored), Pro seller analytics from real events, points-based featured listings (v1.27) | Payments live (Stripe gate) — no money moves today, deposits handled between students |
| 12 | Wellbeing & Support | shipped | Daily mood/energy/stress check-in with private history + gentle trends, private journal (prompts/search/export/delete), guided breathing (box/4-7-8/calm) + mindfulness library + break reminders, sleep log + consistency chart + wind-down checklist, moderated campus counseling directory with curated national crisis resources (988, Crisis Text Line, SAMHSA) always visible, exam-stress toolkit, pseudonym peer-support circles with extra moderation + minors gates (v1.28, docs/WELLBEING.md); help board, kudos, AI self-harm safe completion. Never diagnoses, never paywalled | Institution-verified counseling listings (student-added, owner-moderated today), wearable sleep import |

Score at adoption: **2 shipped · 9 partial · 1 missing.**
At v1.19.0 (AI Study Buddy complete): **4 shipped · 7 partial ·
1 missing.**
At v1.20.0 (Focus & Productivity complete): **5 shipped ·
6 partial · 1 missing.**
At v1.21.0 (People & Community extras): **5 shipped ·
6 partial · 1 missing** (pillar 4 deepened, not newly shipped).
At v1.22.0 (Tutors & Mentors complete): **6 shipped ·
5 partial · 1 missing.**
At v1.23.0 (Admissions extras complete): **7 shipped ·
4 partial · 1 missing.**
At v1.24.0 (Course & Career Discovery complete): **8 shipped ·
3 partial · 1 missing.**
At v1.25.0 (Books & Resources complete): **9 shipped ·
2 partial · 1 missing.**
At v1.26.0 (Career & Future complete): **10 shipped ·
1 partial · 1 missing.**
At v1.27.0 (Marketplace extras complete): **10 shipped ·
1 partial · 1 missing** (pillar 11 deepened, not newly shipped).
At v1.28.0 (Wellbeing & Support complete): **11 shipped ·
1 partial · 0 missing** — every pillar built; college
discovery stays partial until live Scorecard data lands.
At v1.29.0 (Intelligence layer + College Discovery
complete): **12 shipped · 0 partial · 0 missing** — journey
profile with per-type consent (default off), rule-based
recommendations with reasons on My Day, weekly progress
coach, eligibility bands, verified-enrolled reviews,
moderated campus info and official/tour links. Remaining
honest gaps are named per pillar above (live Scorecard API,
payments, voice, feeds) — no pillar is called shipped for
a stub.
AI is the intelligence layer across all twelve, not a 13th feature:
advisor, academic planner, subject tutor, college/career advisor,
scholarship finder, exam/writing/focus coach, resource finder,
matchmaker, progress coach — personalized from the student's real
profile, applications, exams and semester, with consent controls,
context on/off, and correct/delete rights. AI teaches how to solve;
it is never an answer generator or ghostwriter.

## Navigation: five doors (shipped v1.16.0)

Not 12 pillars in the nav — five doors by everyday behavior:

- **Home** — My Day: next step, coming up, today's goals, focus
  timer, streak, Ask Class Circle. Persona-specific (a college
  student never sees essay deadlines; a high schooler never sees
  seller earnings).
- **Learn** — AI Study Buddy, semester, exams, past questions,
  courses, tutors & mentors, lecturers.
- **Circle** — circles, Study With Me rooms, buddies, help board,
  Community (feed, events, mentors, studying now, Q&A), Ask a Senior.
- **Explore** — colleges, apply, majors, careers, marketplace,
  sell & earn.
- **Profile** — journey, goals, membership, settings, privacy.

Every existing route lives under exactly one door
(`DOOR_ROUTES` in logic.js); mobile bottom bar is the five doors;
sidebar is grouped by door; persona rules still filter contents.

## Journey: one account, carried forward

High school (discover) → apply → freshman (settle in) → sophomore
(build) → junior (advance) → senior (launch) → after graduation
(stay connected, mentor the next circle). Interests, achievements,
learning preferences and goals carry forward with consent and
control — the student never starts from scratch. Persona system
(v1.14) is the mechanism today; the alumni role shipped v1.26
(role `alumni`, opt-in directory, give-back mentoring).

## Membership: Free / Pro / Pro Plus

Blueprint anchors: Pro $7.99/mo, Pro Plus $14.99/mo. **Decision:
keep founding Pro at $4.99/mo or $39/yr** — below every mainstream
student subscription except Khanmigo, self-funding for earners, and
already promised to the founding list; raising it now would break
trust for margin we do not yet need. **Pro Plus ($14.99/mo planned)
is designed and shown on the pricing page as a future tier** —
honest not-yet-available, no checkout, ships only when its features
are real (highest AI allowance, personalized advisor, admission +
scholarship planning, interview simulations, career roadmaps,
knowledge library, premium mentors). Free stays genuinely useful;
Pro sells outcomes and depth, never rescue from a crippled free
tier. Revenue beyond subscriptions: tutor/marketplace commission
(10%/5%), future institution tier (aggregate-only), employer
partnerships — sponsored items always labeled, and **no college,
tutor or employer can buy a better rating or ranking**. Full model:
docs/PRICING.md.

## Trust, safety, renunciations (unchanged, hard)

Verified profiles where institution verification exists; verified
tutor credentials (owner-reviewed flow shipped v1.22, badge only
after approval); reviews only from genuine
completed experiences; lecturer reviews structured, professional,
anti-harassment; report/block/moderation; anti-bullying controls;
privacy controls; **no unsolicited adult-to-minor messaging** —
guardian-consent + verified-counterpart gates in the database;
age-appropriate experience; secure document storage; clear AI
consent; **no sale of student data, no lead-gen, no pay-to-rank, no
retroactive paywall, no anonymous person-ratings, no fake
functionality**; sponsored colleges/courses/tutors clearly
disclosed; academic-integrity safeguards (no completed assignments,
exam answers, ghostwriting, unauthorized textbook distribution).
Wellbeing never diagnoses; distress routes to qualified
professionals and crisis support.

## Phased roadmap (daily release train picks from here)

The daily train ships one verified slice per day; phases order the
queue, they do not block it.

- **Phase 1 — student essentials (largely shipped):** accounts +
  personalized profiles, My Day, semester/exam planning, AI Study
  Buddy, focus timer + goals, circles/buddies/rooms, college +
  course discovery, Free/Pro infrastructure, assignment tracker +
  timetable + grades/attendance/topics (v1.18).
- **Phase 2 — ecosystem:** tutor booking + verification, advanced
  AI (quiz/flashcards, document tutor), books/resources library,
  scholarships, GPA/grade tracker, Pro Plus when real.
- **Phase 3 — opportunity:** career navigator (resume, internships
  tracker, mock interviews), alumni communities, wellbeing pillar,
  college/tutor partnerships.
- **Phase 4 — scale:** institution dashboards (aggregate-only),
  advanced AI personalization, international college database,
  employer partnerships, expanded marketplace (rentals, housing).

Ranked gap queue for the train (next first): scholarship search →
wellbeing check-ins + support
directory → resume builder → internship tracker → tutor
verification flow → document tutor → alumni mentor role → books
library (ISBN/OER). (Assignment tracker, grade/GPA and timetable
shipped v1.18.)

## Metrics that matter

Daily/weekly active students, tasks completed, study sessions, AI
learning sessions, buddy connections, tutoring bookings, college
shortlists, scholarship applications, free→Pro conversion, Pro
retention, student satisfaction — and above all **meaningful
student progress**: are students actually advancing toward their
academic, personal and career goals because of ClassCircle?
