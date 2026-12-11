---
id: wellbeing-checkins
title: Wellbeing check-ins
areas: [wellbeing, dashboard]
acceptance: "Optional private weekly check-in (mood, belonging, workload) stored owner-only, trend view, supportive resources surfaced on low scores; minors-safe; tests cover logic and RLS assertions."
---

# Spec: wellbeing-checkins

Status: queued (roadmap from docs/JOURNEY.md, v1.3)
Scale note: follow docs/SCALE.md 100k rules — bounded queries, indexes on policy columns, per-user realtime only, aggregate-only college reporting.
Safety: minors gates unchanged; no anonymous person-ratings; sample/approximate data labeled.
Acceptance: defined at build time through osf gate; feature ships only with tests + live boundary verification.
