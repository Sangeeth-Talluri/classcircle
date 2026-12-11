---
id: v13-questions-lecturers-professions-semester
title: Past questions bank, safe lecturer ratings, professions explorer, semester journey
areas: [questions, lecturers, majors, dashboard, trust-safety]
acceptance: "Past questions browse/search/filter + timed practice + moderated share flow with rights attestation and report/takedown; lecturer ratings verified-student-only, structured, aggregate-only above 3; professions explorer with labeled approximate salary bands; semester planner with progress ring persisted owner-only with guest local fallback; migration 6 with RLS + indexes; full suite green; version 1.3.0."
---

# v1.3.0 — four features, no bloat

## What the change does

1. **Past questions bank** (`#/questions`): browse/search/filter by
   subject, course, exam type, year over labeled original sample
   questions plus moderator-approved student submissions. Timed
   practice mode with reveal + self-check marking. Share flow for
   signed-in users: rights attestation required in UI and by DB
   check, submissions start `pending`, contributor identity is never
   in the public column grant, no contact info allowed. Report
   action (signed-in, one per user per question); 3 distinct reports
   auto-hide a question pending review — the copyright takedown path.
   Positioned as practice material, never exam cheating.
2. **Lecturer selection & rating** (`#/lecturers`): guides plus
   fictional example cards with labeled sample aggregates (one below
   threshold). Real ratings: verified students only (verified minors
   also need guardian consent), structured clarity/fairness/support/
   workload 1–5, guided tags, optional moderated comment, one per
   user per lecturer/course/term. Raw rows are never publicly
   readable; `lecturer_aggregates()` returns averages only at 3+
   ratings, else count + "not enough ratings yet".
3. **Professions explorer** (`#/professions`, alias `#/careers`):
   majors → professions with day-in-life, skills, entry path, mentor
   CTA to tutors, and approximate US salary bands labeled with the
   BLS Occupational Outlook Handbook source note.
4. **Semester journey** (`#/semester` + dashboard widget): courses,
   credits, GPA goal, milestones checklist, progress ring
   (milestones 70% + credits-vs-target 30%), projected GPA from
   expected grades. Persisted in `semester_plans` (owner-only RLS);
   guests and sync failures fall back to localStorage, honestly
   labeled.

Migration 6 (`20261210000006_v13_questions_lecturers_semester.sql`)
creates `past_questions`, `past_question_reports`,
`lecturer_ratings`, `semester_plans` with RLS, column grants,
rate caps, indexes, thresholded aggregate RPC, and labeled sample
seed rows. The frontend degrades honestly before the migration is
applied live: samples still show, community/aggregate/sync areas
say they are unavailable instead of faking data.

## Scale note (100k test, docs/SCALE.md)

- Rows/user: questions shared ≤20/day (DB cap), ratings ≤20/day and
  unique per lecturer/course/term, semester plans 1 per term,
  reports 1 per question.
- Queries/screen: questions 1 bounded page (≤50) + own-submissions
  RPC; lecturers 1 aggregate RPC (≤50 names) per lookup; professions
  static JSON; semester 1 owner query; dashboard +1 owner query.
- Realtime: none added.
- Cost at 100k: public question browse served by partial index;
  aggregates are indexed group-bys over small rows; static datasets
  CDN-cached. Moderation queues have partial indexes.

## How we will know it works

`tests/test_v13.mjs` (logic, migration safety strings, wiring,
version) + dataset honesty tests in `tests/test_data.py`; full
suite green. Live verification after migration apply: share →
pending (invisible publicly) → approve → visible; report ×3 →
hidden; rate as unverified (blocked) and verified (counts);
aggregate below/above 3; semester plan round-trip.
