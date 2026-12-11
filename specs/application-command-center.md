---
id: application-command-center
title: College Application Command Center
areas: [colleges, applications, courses, documents]
acceptance:
  - 150+ college inventory with approximate sourced bands
  - 80+ course catalog and 8-semester major maps
  - profile-driven reach/match/safety curation with reasons
  - per-college workspace with generated components and status pipeline
  - private document vault with owner-only storage policies
  - deadline calendar and fee/net-price snapshot
  - official-portal submission honesty in UI
---

# Application Command Center

One student-owned interface across Common App, Coalition, UC,
state and direct portals. ClassCircle curates, prepares and tracks;
students submit on official portals.

Scale note: college/course reference data ships as static JSON;
personal applications/components/documents are owner-only API rows,
bounded lists, indexed FK/policy columns, private storage objects
under `<auth.uid()>/`. At 100k users the static inventory is CDN
traffic; document storage/egress is the metered cost to watch.
