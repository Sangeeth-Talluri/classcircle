---
id: moderation-admin-ui
title: Moderation admin UI
areas: [admin, safety]
acceptance: "Owner-only queue approving/rejecting pending past questions, reports, and lecturer comments without table editor; actions audited; tests cover gating."
---

# Spec: moderation-admin-ui

Status: queued (roadmap from docs/JOURNEY.md, v1.3)
Scale note: follow docs/SCALE.md 100k rules — bounded queries, indexes on policy columns, per-user realtime only, aggregate-only college reporting.
Safety: minors gates unchanged; no anonymous person-ratings; sample/approximate data labeled.
Acceptance: defined at build time through osf gate; feature ships only with tests + live boundary verification.
