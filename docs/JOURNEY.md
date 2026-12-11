# The Student Journey — ClassCircle escort map

ClassCircle's wedge (see [RESEARCH-GAPS.md](RESEARCH-GAPS.md)): one trusted circle escorting a student from high school to profession, because every incumbent owns one episode and discards the relationship at each transition. This map is the product contract: every stage, its real problems, and the feature that answers — existing, new in v1.3, or roadmap.

## Stages

| Stage | Problems students actually face | ClassCircle answer | State |
|---|---|---|---|
| **HS explore** (grades 9–11) | No idea what majors/professions exist; advice is generic; college feels abstract and expensive | Majors guide, **Professions explorer** (day-in-life, skills, approximate salary bands), college explorer with honest cost framing | Existing + v1.3 |
| **Apply** (grade 12) | Deadline chaos, essay panic, aid forms, 73% high application stress | Application command center: 160-college inventory, balanced curation, component workspaces, private documents, deadline calendar, cost snapshot | v1.4; reminders + scholarships roadmap |
| **Decide** | Comparing offers on sticker price, debt fear (#1 worry), lead-gen "matches" | Saved-college compare, net-cost honesty, no lead-gen ever (renunciation) | Existing; net-cost calculator roadmap |
| **Enroll / transition** | Summer melt, belonging anxiety, finding people before day one | College circle: same-college buddies first, invite links, pilot landing per college | Existing |
| **Each semester — courses & lecturers** | Choosing lecturers blind or via toxic anonymous ratings; workload surprises | Lecturer guides + **structured verified-student ratings** (clarity/fairness/support/workload, ≥3 threshold, no anonymous free-text) | v1.3 |
| **Each semester — study** | Loneliness (52% high), studying alone, expensive tutoring (18–33% marketplace cuts) | Buddy matching with explainable scores, **Study Rooms by course + exam date** (v1.15, member-only, on circles), tutors at a published 10% fee, session booking + ratings after completion | Existing + v1.15 |
| **Each semester — exams** | No practice material, paywalled past papers, panic | Exam planner + **Past Questions bank** (rights-attested, moderated, timed practice, takedown path) | Existing + v1.3 |
| **Each semester — progress** | Degree audit tools are registrar-facing; students can't see "am I on track?" | **Semester planner**: courses, credits, GPA goal, milestones, progress ring on dashboard | v1.3 |
| **Each semester — money** | 59% food/housing insecurity; earning is taxed by platforms | Earn as tutor/mentor (90% kept), earnings dashboard; basic-needs resources roadmap | Existing; resources roadmap |
| **Each semester — wellbeing** | Loneliness, belonging, advisor caseloads 296:1 | Circle/belonging mechanics, feedback channel, verified peer identity (pseudonymous-but-accountable) | Existing; wellbeing check-ins roadmap |
| **Internships / career prep** | Handshake/LinkedIn feel corporate and cold; no warm path | Professions explorer + mentor CTA; alumni mentor matching roadmap | v1.3 + roadmap |
| **Graduate → profession** | Relationship discarded at graduation everywhere else | Alumni stay as mentors/tutors — earning continues, circle persists | Roadmap (alumni role) |

## What a college gets (partnership angle)

Colleges care about retention, belonging, and support capacity they cannot staff. ClassCircle offers, with **privacy-safe aggregates only** (no individual surveillance, no data sale — ever):

- **Belonging infrastructure**: same-college circles and buddy matching before and after enrollment (summer-melt and first-semester retention).
- **Tutoring capacity**: verified student tutors at a fair fee, supplementing writing/math centers.
- **Early signals, aggregate only**: anonymized counts (e.g. deadline crunch weeks, subject demand spikes) a college can use to time support — never per-student tracking sold or shared.
- **A pilot that proves itself**: 100 students, activation = profile + first request, retention = week-2 return (see [PILOT.md](PILOT.md)).

## Roadmap queue (specs in `specs/`, osf format, scale notes per [SCALE.md](SCALE.md))

Next: `scholarship-finder`, `essay-deadline-reminders`, `tutor-verification-flow` (unlocks lecturer rating + tutor trust), `google-oauth-verification`, `session-reminders`, `college-dataset-v2`, `buddy-matching-v2`. New from this map: net-cost calculator, basic-needs resources, wellbeing check-ins, alumni mentor role, moderation admin UI (questions/comments approval without table-editor), payments (Stripe Connect + Vercel Pro gate).

## Renunciations (what we will never do)

No lead-gen or student-data sale. No retroactive paywall on free features. No anonymous person-ratings. No unpermissioned content library. No stacked hidden fees. No exam-cheating positioning. These are the moat: incumbents cannot copy them without breaking their models.
