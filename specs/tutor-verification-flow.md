---
id: tutor-verification-flow
title: Tutor verification flow (verified_student)
areas: [tutors, trust-safety, earning]
acceptance: "A tutor can submit verification evidence; owner/admin can approve; verified_student flips only via service role; verified badge shows in directory; minors can never be verified as tutors; every step audited."
---

# Tutor verification flow (verified_student)

Verification is the gate between discoverable and trusted, and before payments. Design submission (school email domain check first, document upload later), review queue in admin, rejection reasons, re-apply cooldown. Safety flags stay service-role-only.

## Scale note (100k test, docs/SCALE.md)

One verification row per tutor + audit rows; review queue paginated; storage for documents needs Supabase Storage quotas + retention policy at 100k.
