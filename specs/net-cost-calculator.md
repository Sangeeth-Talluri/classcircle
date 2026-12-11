---
id: net-cost-calculator
title: Net-cost calculator for college offers
areas: [colleges, money]
acceptance: "Student enters aid offer figures and sees estimated net cost per year and 4-year total with assumptions labeled approximate; no lead-gen; tests cover math."
---

# Spec: net-cost-calculator

Status: queued (roadmap from docs/JOURNEY.md, v1.3)
Scale note: follow docs/SCALE.md 100k rules — bounded queries, indexes on policy columns, per-user realtime only, aggregate-only college reporting.
Safety: minors gates unchanged; no anonymous person-ratings; sample/approximate data labeled.
Acceptance: defined at build time through osf gate; feature ships only with tests + live boundary verification.
