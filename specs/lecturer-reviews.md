---
id: lecturer-reviews
title: Lecturer review submission with verification and moderation design
areas: [lecturers, trust-safety]
acceptance: "docs/LECTURER-REVIEWS.md specifies verified-enrollment submission, structured fields (style/workload/grading/support - no free-text pile-ons), moderation queue, lecturer right of reply, and anti-bias checks; a local-only draft form in the app validates the structured fields without publishing anything."
---

# Lecturer review submission with verification and moderation design

## What the change does
Anonymous rating sites are biased and unverified. Design the trustworthy
version before building it: only verified enrolled students review, fields
are structured, every review is moderated, lecturers can reply, and
aggregate displays require a minimum count. v0.1 of this spec ships the
design doc plus a local draft form that publishes nothing.

## How we will know it works
Design doc covers verification, moderation, reply, bias audits, and minors
safety; draft form validates structured input in tests.
