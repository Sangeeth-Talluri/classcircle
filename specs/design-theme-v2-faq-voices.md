---
id: design-theme-v2-faq-voices
title: Landing FAQ and illustrative student voices section
areas:
  - assets/js/app.js
  - assets/css/app.css
  - tests/
acceptance: "node --test tests/test_design_v2.mjs"
test_paths:
  - tests/
max_attempts: 2
same_failure_limit: 2
---

# Landing FAQ and illustrative student voices section

Part of specs/design-theme-v2.md. Bounded factory item.

## What the change does

In `vHome()` in `assets/js/app.js`, after the "Honest by design"
section and before the closing `</div>` of the page, add two sections:

1. **Student voices** — heading "What students tell us they need" (or
   similar), a small honest label that these are illustrative examples
   of the problems students describe, NOT real testimonials (e.g. a
   badge or muted note "Illustrative — from student research themes").
   Three cards using the existing `.testimonial-card` class, each with
   a role-style attribution like "First-year, biology" — no invented
   person names presented as real users, no fake star ratings.
2. **FAQ** — heading "Questions, answered", 5 questions using native
   `<details>`/`<summary>` elements with class `faq-item`: Is it
   really free? How does tutor earning work (90% kept, 10% published
   fee, payments not live yet — say so honestly)? Is it safe for
   under-18 students (guardian consent, never public)? Do you sell my
   data / show ads (no)? Which colleges are supported (pilot first,
   any student can join)?

Add CSS for `.faq-item` (and any small helpers) in
`assets/css/app.css` using existing design tokens only
(`var(--surface)`, `var(--border)`, `var(--radius-lg)`, spacing
tokens, dark mode via tokens — no hard-coded light-only colors).

Add `tests/test_design_v2.mjs` (node:test, like the other
`tests/test_*.mjs` files — read one first for style) asserting:
the FAQ questions exist in app.js, `<details` with `faq-item` is
used, the illustrative label text exists, `.faq-item` CSS exists,
and no fake testimonial star rating markup was added.

## How we will know it works

`node --test tests/test_design_v2.mjs` passes, and the full suite
(`node --test tests/` and `python3 -m unittest discover tests`)
stays green. The revert test must show the new test failing without
the change.

## What it must not break

- No routing, auth, API, or data-flow changes. Markup + CSS + test
  only.
- Honesty: voices labeled illustrative; payments stated not live.
- Minors-safety copy must stay accurate (guardian consent, profiles
  never public).
- Keep the existing string-concatenation style of app.js; escape
  nothing new (all copy is static).
