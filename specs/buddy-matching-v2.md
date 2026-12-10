---
id: buddy-matching-v2
title: Buddy matching v2 - schedule overlap and circles
areas: [buddies, logic]
acceptance: "Profiles gain weekly availability slots; matchScore adds schedule-overlap points with reasons shown; students can form a named circle (local list) from matches; logic tests cover overlap math and ranking; sample profiles updated with availability."
---

# Buddy matching v2 - schedule overlap and circles

## What the change does
Matching today uses subjects/goals/style. Add availability (day + time
blocks) so matches can actually meet, explain the overlap in reasons, and
let a student save matches into a local circle list. Still no messaging -
intro messages remain copyable until Layer 3 accounts exist.

## How we will know it works
Node logic tests pin overlap scoring; UI shows overlap reasons; circle
list persists in localStorage.
