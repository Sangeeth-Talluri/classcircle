# Personas — relevance by who you are (v1.14.0, alumni v1.26.0)

Owner point, Dec 11 2026: *applications are for high schoolers.
People already in college — does an applications section in their
profile make any sense?* It does not. One persona model now drives
nav, home doors, dashboard widgets, profile sections and page
guards, so every surface agrees. The model lives in
`assets/js/logic.js` (`personaOf`, `PERSONA_NAV`,
`dashboardWidgets`, `dashboardNextStep`, `profileSections`) and is
tested in `tests/test_v114_personas.mjs`.

## Who you are

Onboarding asks clearly, with four persona cards:

| Persona | Stored as | Their journey |
|---|---|---|
| High school student | `role=student, level=high_school` | Find colleges → list → essays → deadlines → money → decide |
| College student | `role=student, level=college` | Subjects/tutors, buddies, circles, semester, sell & earn, career |
| Tutor | `role=tutor, level=college` | Requests, listings, earnings front and center |
| Mentor | `role=mentor, level=college` | Requests and guidance front and center |
| Alumni | `role=alumni, level=college` | Give back: alumni directory, office hours, mentoring, career guidance |

Guests see the full discovery product behind the signup wall;
signed-in members see only what applies to them. Persona can be
switched in profile settings ("I am a…") — nothing is deleted.

## The application rule

- **High schoolers** get the full Apply journey in nav, home
  doors, dashboard (next deadline + next step) and profile.
- **College students, tutors and mentors** have **no** Apply or
  Colleges in nav, no essay-deadline dashboard widget, and no
  application section in their profile — by default.
- They can **opt in** to the paths that do apply to them, in
  onboarding or profile settings: **Transfer**, **Graduate
  school**, **Scholarships** (`profiles.application_paths`,
  migration 16, off by default, private — never publicly
  selectable). Opting in brings Apply + Colleges back, labeled by
  path ("Transfer", "Grad school", "Scholarships").
- A direct link to `#/apply` without a path explains the rule and
  offers one-tap opt-in — never a confusing tracker, never a dead
  end.

## Visibility matrix (signed in)

| Surface | HS | College | Tutor | Mentor |
|---|---|---|---|---|
| Colleges / Apply / Admissions extras (scholarships, cost, interview, resume, recommenders, aid) | ✓ | opt-in only | opt-in only | opt-in only |
| Circles, help board, buddies | ✓ | ✓ | ✓ | ✓ |
| Community (feed, events, mentors, studying now, Q&A) | ✓ | ✓ | ✓ | ✓ |
| Wellbeing & support (check-in, journal, breathing, sleep, counseling directory, peer circles) | ✓ private tools + directory; peer circles need guardian consent | ✓ | ✓ | ✓ |
| Tutors | ✓ book + group seats | ✓ book + group seats | ✓ book + availability/groups/packages/verification on Earn | ✓ book; mentor matching in Community |
| Marketplace | buy / wanted / pass-it-on | buy + sell | buy + sell | buy + sell |
| Marketplace extras (rentals, roommates, deals, accommodation, analytics) | rentals + deals; roommate/accommodation adults-only (locked panel) | full (roommate/accommodation 18+) | full | full |
| Earn & listings | — | ✓ | ✓ front | ✓ front |
| Semester plan | — | ✓ | ✓ | — |
| Courses / lecturers | — | ✓ | ✓ | — |
| Past questions | ✓ | ✓ | ✓ | ✓ |
| Books & resources (ISBN search, reading lists, open resources, shelf, shared notes, reviews) | ✓ | ✓ | ✓ | ✓ |
| Career & Future (portfolio, internship tracker, mock interviews, LinkedIn, alumni mentors, dashboard) | ✓ exploration light | ✓ launch | ✓ guide + own growth | ✓ guide + own growth; alumni persona: give back (directory listing, office hours, mentoring) |
| Exams | SAT/ACT/AP windows | midterm/final windows | midterm/final | midterm/final |
| Majors / professions / discovery (quiz, mapping, roadmaps, certifications, courses preview) | ✓ | ✓ | ✓ | ✓ |
| Study Buddy | quizzes/flashcards/practice, weak topics | same, course-framed | same | same |
| Focus & Productivity | habits/planner/reminders, HS daily questions, deadline reminders | same, college daily questions, no application reminders unless opted in | same, own study/teaching week | same |
| Circle AI | college-fit + essay | study + week plan | session prep | guidance |
| Dashboard lead | next step + deadline | next step + semester | earnings + requests | earnings + requests |
| Journey & consent (profile, recommendations, coach, export) | ✓ | ✓ | ✓ | ✓ |
| Profile extras | college list link | major + application paths | major + earning + paths | major + earning + paths |

Direct links to pages outside your matrix (HS → semester/earn/
lecturers/courses) land on a plain-language explainer with the
right door, not the page itself.

## Audit notes (v1.14)

Fixed nonsense found across pages:

- Dashboard showed **Next deadline / All applications** and
  **Tutor earnings** to everyone → persona widgets now.
- Home showed both persona door groups, the earn section and
  lecturer/college cards to signed-in members → own journey only.
- Exams page quoted SAT/ACT/AP windows to college students →
  persona windows (`examWindowsFor`).
- Marketplace prompted high schoolers to sell → buy/wanted/
  pass-it-on framing; selling opens in college (minors still
  cannot sell at all, enforced in the database).
- Colleges page offered Save/Start-application to college
  students → only when Apply applies to you; Compare stays.
- Profile showed Major to high schoolers and plan copy about
  tracked colleges + seller fees to everyone → persona sections
  and copy.
- Sidebar promo pushed "Earn as a tutor" at everyone → persona
  promo (college list / earnings / invite).
- Mobile bottom bar is six persona-prioritized doors (HS gets
  Apply; college/tutor/mentor get Marketplace).

Demo community reflects this: Maya (HS senior) sees Apply;
Jordan (GSU freshman) does not — verified by the persona tests
using demo-shaped profiles. See docs/DEMO.md.
