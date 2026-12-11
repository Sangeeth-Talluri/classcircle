---
id: circle-ai
title: Circle AI advisor and coaches
areas: [ai, advisor, essay-coach, study-coach, matching, deadlines]
acceptance:
  - authenticated Vercel Function only; Gemini key only in Vercel env
  - honest not-configured state; no fake AI answers
  - advisor grounded in profile/journey context with consent toggle
  - essay coach feedback only; never ghostwriting
  - study coach Socratic hints and labeled AI-generated practice
  - match explanations with deterministic fallback
  - deadline assistant from real applications/components/exams
  - per-user burst + database daily rate limits
  - minors, PII, prompt-injection, wellbeing guardrails
---

# Circle AI

Intelligent AI woven through ClassCircle: advisor, essay coach,
study/exam coach, smart match explanations, and deadline assistant.
Architecture and guardrails: `docs/AI.md`. Owner key setup:
`DEPLOY.md`.

Scale note: one serverless request per AI action; signed-in only;
6/minute burst and 30/day/user database cap; bounded input,
history, context, and output tokens. `ai_usage` is one small row
per user/day/feature with RLS and indexes; no prompt storage.
At 100k users AI spend is controlled by caps and model routing
(Hydrogen default, Flash-Lite for short explanations), with billing
and lower caps as quota triggers — see `docs/AI.md`.
