---
id: design-theme-v3-genz
title: Design theme v3 — vibrant gradient (Gen Z) + bold dark
areas: [design, landing, app-shell]
acceptance: "Entire app rethemed to owner-approved direction A + C-dark: light = vibrant violet→pink→amber gradient identity on white/light surfaces, gradient buttons, colorful cards/chips/avatars, bold geometric sans display; dark = near-black blue #070b14 base, cyan #22d3ee glow accents, neon-glow primary buttons, gradient identity retained. Every screen (landing, pilot, colleges, buddies, tutors, lecturers, majors, exams, applications, dashboard, earn, profile, auth, onboarding, admin) plus shell/cards/modals/toasts/skeletons/empty states/match rings/badges. No leftover plum/coral/cream tokens or Fraunces. AA contrast, focus rings, reduced motion; CSS-first per docs/SCALE.md 100k rules; minors gates, auth, flows, data untouched; full test suite green."
---

# Design theme v3 — vibrant gradient (Gen Z) + bold dark

Owner directive (Dec 10, 2026): v1.1.0's plum/coral theme rejected as
bland/artifact-like. Owner picked from four mockup directions:
**A — vibrant gradient** for light, **C — bold dark** for dark mode.
Gen Z social energy (the apps students live in are bold color,
gradients, dark-by-default), not corporate minimal.

## Theme spec (approved mockups)

- Light (A): brand gradient violet `#6d28d9` → pink `#db2777` →
  amber `#f59e0b`; white/light surfaces, colorful gradient accents,
  gradient primary buttons (white text), gradient hero, colorful
  feature cards/chips/avatars. Bold geometric sans display
  (Plus Jakarta Sans ExtraBold), clean sans body. Fraunces retired.
- Dark (C): near-black blue base `#070b14`, cyan `#22d3ee` glow
  accents with gradient identity retained, neon-glow primary
  buttons, dark cards `#0f172a`-ish with subtle borders. First-class
  dark, not inverted light.
- Every screen + shell + components rethemed; zero plum/coral/cream
  tokens remain.

## Constraints

- AA contrast for text (white-on-gradient checked; amber never used
  for small text on light), focus rings, reduced motion.
- 100k scale (docs/SCALE.md): CSS-first visuals, no heavy images,
  fonts `display=swap`, one font family.
- Minors gates, auth, flows, data untouched. No fake functionality
  or testimonials.
- Through the stack per TESTBED.md: osf spec gate; factory build
  attempted only within Gemini quota (429 = stop model calls,
  hand-build labeled as such, item stays pending); friction logged
  in TESTBED.md and fixed in oah/osf when small and safe.

## What the change does

Replaces the design tokens and hardcoded component colors in
assets/css/app.css with the A-light / C-dark palettes, swaps display
type to bold Plus Jakarta Sans (index.html font link, favicon,
theme-color), updates theme tests, bumps v1.2.0, changelog, push,
Vercel auto-deploy verification. No JS logic, auth, data, or schema
changes.

## How we will know it works

Full test suite green including new theme assertions (new palette
hexes present in both themes; old plum/coral/cream hexes and
Fraunces absent); production URL serves v1.2.0 with new theme
markers and old markers gone; AA contrast spot-checks recorded for
gradient buttons and body text in both themes.

## What it must not break

Minors-safety gates and RLS (untouched), auth/onboarding/flows,
honest labeling (sample/illustrative/payments-not-live), reduced
motion, focus visibility, 100k performance rules, local-mode
fallback footer.
