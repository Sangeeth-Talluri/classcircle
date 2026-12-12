## What this changes

<!-- One change per PR. What does a student see or get that they did
     not before? Link the issue it closes, if any: Closes # -->

## Pillar / area

<!-- Which of the 12 pillars (docs/VISION.md), or docs / data / infra. -->

## How I verified it

- [ ] `python3 -m unittest discover tests` passes
- [ ] `node --test tests/*.mjs` passes
- [ ] New behavior has a test; a bug fix has a regression test
- [ ] I tried it in the browser as the relevant persona
      (high school / college / alumni / tutor)
- [ ] If I touched a migration: I verified the RLS behavior, not just
      the UI, and described how below

<!-- Notes on verification: -->

## Safety and honesty checklist

- [ ] Minors gates hold in SQL, not only in the UI (guardian consent,
      verified counterpart, adults-only surfaces)
- [ ] Safety and belonging stay free; nothing here paywalls reporting,
      blocking, moderation, or wellbeing support
- [ ] No fake functionality: demo content is labeled, estimates are
      labeled, not-yet-live features say so in the product
- [ ] No academic-dishonesty surface (completed assignments, exam
      answers, ghostwriting, unauthorized textbook copies)
- [ ] No secrets committed or pasted (the Supabase anon key is public
      by design; `service_role` and `GEMINI_API_KEY` never appear)
- [ ] Data changes cite an official source, and I ran
      `python3 tools/sync-data.py` if I edited `data/*.json`

## Docs

- [ ] I updated the relevant doc in `docs/` (or this PR needs no doc
      change, because: ___)
- [ ] User-visible change noted for the changelog

## Screenshots

<!-- Before/after for UI changes, with labeled demo data only.
     Crop out anything private. -->
