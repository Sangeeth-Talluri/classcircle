# Circle AI — architecture, guardrails, and scale

ClassCircle v1.5.0 adds intelligent AI as a coach woven through the
student journey, not as a generic chatbot bolted on the side.

## Features

- **Circle AI advisor (`#/ai`)** — college fit, applications, majors,
  careers, campus life, and next steps. With the student's visible
  consent toggle on, the request can include a minimized profile,
  application/deadline summary, exams, and semester plan. A small
  relevant slice of ClassCircle's college/course/profession/major
  datasets grounds the answer.
- **Essay coach** — in each application workspace and in `#/ai`.
  Feedback on structure, clarity, voice, specificity, and prompt
  fit. It never writes, rewrites, completes, or polishes an essay
  for submission.
- **Study & exam coach** — Socratic hints, concept explanations,
  revision plans, and original practice questions labeled
  AI-generated, with answers after a try-first separator.
- **Smart match explanations** — buddy/tutor cards ask AI to explain
  rule-based reasons in plain language. If AI is unconfigured or
  unavailable, the deterministic rule-based explanation is shown.
- **Deadline assistant** — dashboard/application entry points turn
  real applications, open components, exams, and milestones into a
  calm weekly plan.

- **AI Study Buddy (v1.19, `#/study`)** — quiz generator
  (`quiz_gen`, JSON-only output parsed + normalized client-side,
  labeled AI-generated practice), flashcard generator
  (`flashcard_gen`, same JSON discipline), document tutor
  (`document_tutor`, answers only from the pasted/uploaded
  .txt/.md document, 20k-char cap; keyword line search is the
  labeled non-AI fallback; PDF text extraction is not built in —
  paste text), lecture summarizer (`lecture_summary`, structured
  summary/key terms/likely exam points/check questions;
  rule-based outline fallback), explain-like-15 (`explain15`,
  simple words + step-by-step method, refuses copy-ready graded
  work). Manual quiz/deck builders, SM-2-lite spaced review,
  timed practice, weak topics and the revision planner all work
  with no AI key; the page shows the honest not-configured state.

## Secure architecture

```text
Browser (Supabase session JWT only)
  -> POST /api/ai (Vercel Function)
       1. Validate mode, message, history, and context caps
       2. Verify Supabase JWT signature against project JWKS
       3. Burst limit in memory (6/minute/user)
       4. Daily counter in Postgres by plan (Free 10/day, Pro 100/day; migrations 8+11)
       5. Call Gemini with GEMINI_API_KEY from Vercel env
  -> JSON answer + remaining daily count
```

- `GEMINI_API_KEY` exists only in Vercel environment variables. It
  is never in the frontend, repo, response, or logs.
- No Supabase service-role key is used. JWT verification uses the
  public JWKS. The database counter RPC derives the user from
  `auth.uid()` and hard-codes the limit.
- Default model: `gemini-4-hydrogen`, thinking level low for fast,
  inexpensive chat. Short match explanations use
  `gemini-3.5-flash-lite`.
- `GET /api/ai` reports only whether AI is configured. Until the
  owner adds the key, POST returns an honest
  `ai_not_configured` error and the UI shows that state. There are
  no fake AI answers. GitHub Pages has no serverless function, so
  it also shows the not-configured state.
- ClassCircle does not store prompts or responses. `ai_usage`
  stores only user, date, feature, request count, and input size.

## Guardrails

- **Integrity:** essay ghostwriting and copy-ready homework answers
  are refused by system prompt and UI copy. Coaching, questions,
  hints, and checking the student's own work are the product.
- **Grounding:** college figures are approximate bands from
  ClassCircle data. The model must not invent deadlines, fees,
  requirements, scholarships, or decisions; it points students to
  official verification.
- **Prompt injection:** profile fields, drafts, and context are
  treated as untrusted data, not instructions.
- **PII minimization:** sensitive context keys (email, phone, DOB,
  address, tokens, passwords) are stripped client- and server-side;
  the model is told not to solicit sensitive data.
- **Minors:** AI chat is not stranger contact and does not weaken
  guardian-consent gates. Safety prompts apply to every mode.
- **Wellbeing:** self-harm signals receive a deterministic safe
  completion with crisis resources before any provider call.
- **Regulated advice:** medical, legal, immigration, tax, and
  financial-aid answers are general information with official
  sources/professionals named, never definitive personal rulings.

## Cost and 100k scale

Caps are the cost control: signed-in only, 6 requests/minute burst,
30 requests/day/user, bounded message/history/context, and bounded
output tokens by mode. Hydrogen list pricing recorded Dec 2026 is
$1.50 input / $7.50 output per 1M tokens (cached input $0.075);
Flash-Lite is $0.30 / $2.50 (cached $0.03). Thinking tokens bill at
the output rate, hence thinking-low for chat. Re-check Google
pricing before budgeting.

Free-tier quota is the first wall, not the architecture: a
100-student pilot at the daily cap could request 3,000 AI calls/day.
Watch provider quota and `ai_usage`; triggers to act are sustained
429s, pilot activation above ~30 daily AI users, or any move to
charge. Responses then are, in order: enable billing on the Gemini
project, lower the daily cap, cache match explanations, route more
modes to Flash-Lite, and add a queue/edge cache for repeated
grounding. At 100k registered users, AI is a metered product line
with per-plan caps — never an unbounded free-for-all.

Privacy note: Google AI Studio free-tier terms may allow submitted
content to improve Google products. ClassCircle minimizes PII and
stores no prompts, but before a public/minors-heavy launch the
owner should review current Gemini data terms and consider a paid
tier with stronger data controls.

## Intelligence layer (v1.29, docs/INTELLIGENCE.md)

Recommendations are deterministic rules over the student's
own rows and always show their reason — no black box. The
journey profile carries explicit per-type consent toggles
(default off in the database): recommendations master toggle
plus academic/focus/community/career/college signals, and a
separate Circle AI context toggle. AI enrich ("explain my
plan") sends only a minimized journey summary through the
existing `/api/ai` endpoint when that toggle is on, and
shows the honest not-configured state otherwise. Ask
suggestions are journey-aware only under the same consent.
No data sale, no profiling for ads.
