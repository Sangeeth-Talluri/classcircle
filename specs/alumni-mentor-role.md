---
id: alumni-mentor-role
title: Alumni mentor role
areas: [mentors, professions]
acceptance: "Graduates keep accounts as alumni mentors, discoverable by profession/major, session requests reuse existing flow; tests cover role gating."
---

# Spec: alumni-mentor-role

Status: shipped v1.26.0 (Career & Future, docs/CAREER.md) — alumni role, opt-in directory, office hours, referral guidance (never promised referrals); mentoring requests reuse the mentorship flow and its gates.
Scale note: follow docs/SCALE.md 100k rules — bounded queries, indexes on policy columns, per-user realtime only, aggregate-only college reporting.
Safety: minors gates unchanged; no anonymous person-ratings; sample/approximate data labeled.
Acceptance: defined at build time through osf gate; feature ships only with tests + live boundary verification.
