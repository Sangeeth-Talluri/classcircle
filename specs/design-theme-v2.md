---
id: design-theme-v2
title: Design theme v2 — premium product feel
areas: [design, landing, app-shell]
acceptance: "Landing and app screens feel like a funded product: refined color theme with depth, CSS product-preview hero, bento features, earn visual, honest illustrative voices, FAQ, polished footer; dark mode equally polished; AA contrast; full test suite green."
---

# Design theme v2 — premium product feel

Owner directive (Dec 10, 2026): a nice design/color theme that gives
users a great feel; must not look like a dummy homepage — a real
product. Delivered through our own stack (osf spec gate + bounded
build items, oah auto for bounded subtasks) per TESTBED.md; friction
found becomes fixes in oah/osf.

## Goals

- Richer, more confident palette: deep plum/ink base, warm coral
  primary, amber + teal accents with discipline; gradient mesh/glow,
  glass/elevation depth, refined shadows, consistent radius scale.
- Landing: striking hero with a CSS-built product preview (dashboard /
  buddy match / tutor card), trust stats, feature bento grid,
  how-it-works, earn section with tutor-earnings visual, student
  voices clearly labeled illustrative (never fake testimonials), FAQ,
  strong CTA, polished footer.
- App screens: elevated cards, avatar rings, match/progress visuals,
  micro-interactions (hover lift, button states, page transitions),
  skeleton shimmer, empty states with character.
- Dark mode equally polished; AA contrast, focus rings, reduced
  motion respected.

## Acceptance criteria

- Design tokens extended (depth/glass/glow/radius/shadow scale) and
  asserted in tests; both themes define every token.
- Landing contains product-preview mock, bento grid, earn visual,
  labeled illustrative voices, FAQ, final CTA — asserted in tests.
- No fake functionality; sample/illustrative content labeled.
- Full suite green (`python3 -m unittest discover tests`,
  `node --test tests/`); payload growth modest (CSS-first visuals,
  no heavy images, fonts display=swap).

## Scale note (100k test, docs/SCALE.md)

Static CSS/JS only — CDN-cacheable, zero new queries, zero realtime
cost. CSS-first visuals keep per-user bandwidth flat at 100k users;
no image payload growth. Minors-safety gates untouched (no schema,
policy, or contact-flow change in this feature).
