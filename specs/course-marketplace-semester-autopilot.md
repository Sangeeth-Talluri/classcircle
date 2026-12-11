---
id: course-marketplace-semester-autopilot
title: Same-college course marketplace and Semester Autopilot
areas: [marketplace, earning, semester, autopilot, calendar, grades]
acceptance:
  - listings tied to course + college, same-college first, course search
  - adult students sell tutoring/notes/study guides/project help; minors cannot sell
  - own-work and integrity attestations enforced in UI and DB checks
  - no completed assignments or exam answers; report auto-hides at 3 reporters
  - request/accept/complete/rate flow mirrors session minors gates
  - commission published 10% platform / 90% seller; ledger only, no money moves until Stripe Connect + Vercel Pro
  - syllabus paste parses dates/types/grading weights without inventing dates
  - unified calendar, weekly plan, grade simulator persisted to semester plan
  - AI parse assist only when Circle AI configured; honest parser fallback
---

# Course Marketplace + Semester Autopilot

Owner directive (Dec 10, 2026): scholars sell help for subjects/courses
registered at their own college; the scholar benefits and the platform
gains commission. Roadmap v1.6 core: Semester Autopilot.

Scale note (100k): partial public-browse indexes, bounded list queries,
per-user realtime filters, report/creation caps; earnings are an RPC
aggregate, never a client-side scan.
