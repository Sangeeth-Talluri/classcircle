---
id: google-oauth-verification
title: Google sign-in enablement and verification
areas: [auth, onboarding]
acceptance: "Google button completes OAuth against production Supabase, lands on onboarding/dashboard with session persisted; not-enabled state stays graceful until owner credentials land; DEPLOY.md steps verified by a real sign-in."
---

# Google sign-in enablement and verification

Owner creates Google Cloud OAuth client and pastes ID/secret into Supabase Auth providers (5 min, DEPLOY.md). Then verify end-to-end, handle account-linking edge (same email as password account), and record the proof. No code path may pretend Google works before that.

## Scale note (100k test, docs/SCALE.md)

Auth is Supabase-managed; 100k MAU fits Pro tier. No per-user rows beyond profile. Redirect allow-list already set.
