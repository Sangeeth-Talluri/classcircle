# ClassCircle design system — v1.12.0

Owner critique that drove this overhaul: emoji icons looked silly for a
production commercial product, the UI was clumsy/boxy, and the color
theme was not great. This document is the contract that keeps it fixed.

## Icons — one SVG system, no emoji as UI

- Every UI icon is an inline SVG from the `icon(name, size, cls)` helper
  in `assets/js/app.js` (58 icons in `ICON_PATHS`): Lucide-style stroke
  paths on a 24×24 grid, `stroke-width: 1.75`, round caps/joins,
  `currentColor`, `aria-hidden="true"`, `focusable="false"`.
- `iconLabel(name, label, size)` pairs an icon with a text label for
  badges, chips, and buttons. Icon-only buttons (favorite heart, theme
  toggle, chip remove) carry their own `aria-label`.
- Static chrome in `index.html` (top nav, sidebar, bottom nav, feedback
  button) uses the same stroke style inline.
- Data carries icon *names*, never glyphs: `personaDoors()` in
  `logic.js`, marketplace type/category maps, and circle/post kind maps
  in `app.js` all reference `ICON_PATHS` keys. A test asserts every
  referenced name exists and that no emoji remain in
  `app.js`/`logic.js`/`index.html`/`app.css`.
- Toasts, banners, ratings (star), saved/favorite (heart), checkmarks,
  and arrows are SVG too. Celebration copy is plain text; the toast
  icon carries the tone. Add new icons to `ICON_PATHS` only — never
  inline ad-hoc paths in views, never emoji.

## Color — mature indigo/violet, sparing amber, neutrals

Deep indigo/violet is the primary family; warm amber is a sparing
accent (eyebrow rule, star ratings, logo dot, gradient tail). Surfaces
are neutral. The gradient is an accent — hero headline word, primary
buttons, logo ring, Pro badge, deep CTA bands — never wallpaper: the
page ground is a flat neutral, and the soft mesh lives in the hero
only. Dark mode is the same family on near-black violet; there is no
separate neon identity. Legacy token names `--cyan*`/`--glow-pink`
remain for compatibility but now hold teal/indigo values.

### Tokens (light / dark)

| Token | Light | Dark |
|---|---|---|
| `--bg` | #f8f8fa | #0f0e17 |
| `--surface` | #ffffff | #1a1926 |
| `--surface-2` | #f3f2f8 | #222133 |
| `--ink` | #191726 | #f4f3fa |
| `--ink-2` | #35324a | #d9d7e8 |
| `--muted` | #54516b | #b3b0c6 |
| `--faint` | #66637a | #a09cb4 |
| `--border` | #e3e1ec | #2a283e |
| `--accent` (primary text) | #4338ca | #a5b4fc |
| `--accent-bright` | #4f46e5 | #818cf8 |
| `--accent-soft` | #e9e7fd | #26224a |
| `--violet` | #5b21b6 | #c4b5fd |
| `--amber` (text) | #92400e | #fbbf24 |
| `--amber-bright` (decorative) | #d97706 | #f59e0b |
| `--teal` | #0f766e | #5eead4 |
| `--danger` | #b42318 | #fda4af |
| `--success` | #067647 | #6ee7b7 |

Gradients: `--grad-btn` indigo→violet (both themes, white text),
`--grad-text` indigo→violet→amber tail (hero headline),
`--grad-deep` indigo-950→indigo-800→violet-800 (CTA/earnings/side
bands), `--grad-brand` for the logo ring and match ring.

### Contrast — measured, WCAG AA

Computed from the CSS tokens with the WCAG relative-luminance formula
(script-verified; `tests/test_v112_design.mjs` recomputes and fails
below 4.5:1). Every text/background pair passes AA in both themes.
`--amber-bright` (#d97706 on white = 3.19:1) is
decorative/large only — never body text; amber text uses `--amber`.

Light:

| Foreground | Background | Ratio | Level |
|---|---|---|---|
| `--ink` #191726 | `--bg` #f8f8fa | 16.61:1 | AA |
| `--ink` #191726 | `--surface` #ffffff | 17.62:1 | AA |
| `--ink-2` #35324a | `--bg` #f8f8fa | 11.60:1 | AA |
| `--muted` #54516b | `--bg` #f8f8fa | 7.16:1 | AA |
| `--muted` #54516b | `--surface` #ffffff | 7.59:1 | AA |
| `--muted` #54516b | `--surface-2` #f3f2f8 | 6.82:1 | AA |
| `--faint` #66637a | `--bg` #f8f8fa | 5.45:1 | AA |
| `--faint` #66637a | `--surface` #ffffff | 5.78:1 | AA |
| `--accent` #4338ca | `--bg` #f8f8fa | 7.45:1 | AA |
| `--accent` #4338ca | `--surface` #ffffff | 7.90:1 | AA |
| `--accent` #4338ca | `--accent-soft` #e9e7fd | 6.52:1 | AA |
| `--violet` #5b21b6 | `--surface` #ffffff | 8.98:1 | AA |
| `--violet` #5b21b6 | `--violet-soft` #ede9fe | 7.57:1 | AA |
| `--amber` #92400e | `--surface` #ffffff | 7.09:1 | AA |
| `--amber` #92400e | `--amber-soft` #fef3c7 | 6.37:1 | AA |
| `--teal` #0f766e | `--surface` #ffffff | 5.47:1 | AA |
| `--teal` #0f766e | `--teal-soft` #ccfbf1 | 4.86:1 | AA |
| `--danger` #b42318 | `--surface` #ffffff | 6.57:1 | AA |
| `--danger` #b42318 | `--danger-soft` #fee4e2 | 5.45:1 | AA |
| `--success` #067647 | `--surface` #ffffff | 5.69:1 | AA |
| `--success` #067647 | `--success-soft` #d1fadf | 5.00:1 | AA |

Dark:

| Foreground | Background | Ratio | Level |
|---|---|---|---|
| `--ink` #f4f3fa | `--bg` #0f0e17 | 17.39:1 | AA |
| `--ink` #f4f3fa | `--surface` #1a1926 | 15.73:1 | AA |
| `--ink-2` #d9d7e8 | `--bg` #0f0e17 | 13.54:1 | AA |
| `--muted` #b3b0c6 | `--bg` #0f0e17 | 9.08:1 | AA |
| `--muted` #b3b0c6 | `--surface` #1a1926 | 8.21:1 | AA |
| `--muted` #b3b0c6 | `--surface-2` #222133 | 7.46:1 | AA |
| `--faint` #a09cb4 | `--bg` #0f0e17 | 7.22:1 | AA |
| `--faint` #a09cb4 | `--surface` #1a1926 | 6.53:1 | AA |
| `--accent` #a5b4fc | `--bg` #0f0e17 | 9.62:1 | AA |
| `--accent` #a5b4fc | `--surface` #1a1926 | 8.70:1 | AA |
| `--accent` #a5b4fc | `--accent-soft` #26224a | 7.47:1 | AA |
| `--violet` #c4b5fd | `--surface` #1a1926 | 9.39:1 | AA |
| `--violet` #c4b5fd | `--violet-soft` #2a1f4d | 8.12:1 | AA |
| `--amber` #fbbf24 | `--surface` #1a1926 | 10.39:1 | AA |
| `--amber` #fbbf24 | `--amber-soft` #3a2c10 | 8.13:1 | AA |
| `--teal` #5eead4 | `--surface` #1a1926 | 11.72:1 | AA |
| `--teal` #5eead4 | `--teal-soft` #123332 | 9.19:1 | AA |
| `--danger` #fda4af | `--surface` #1a1926 | 9.17:1 | AA |
| `--danger` #fda4af | `--danger-soft` #3f1220 | 8.42:1 | AA |
| `--success` #6ee7b7 | `--surface` #1a1926 | 11.38:1 | AA |
| `--success` #6ee7b7 | `--success-soft` #0a2e22 | 9.66:1 | AA |

Filled surfaces:

| Foreground | Background | Ratio | Level |
|---|---|---|---|
| white text #ffffff | indigo-700 (gradient start) #4338ca | 7.90:1 | AA |
| white text #ffffff | violet-700 (gradient end, light) #6d28d9 | 7.10:1 | AA |
| white text #ffffff | indigo-600 (gradient start, dark) #4f46e5 | 6.29:1 | AA |
| white text #ffffff | violet-600 (gradient end, dark) #7c3aed | 5.70:1 | AA |
| #e9e7fd text #e9e7fd | indigo-900 (deep band) #312e81 | 9.42:1 | AA |
| accent-ink #17142e | dark accent fill #a5b4fc | 8.96:1 | AA |

## Layout — editorial, de-boxed

The v1.12 refinement layer at the end of `assets/css/app.css`
intentionally overrides the earlier vibrant/boxy component rules:

- Whitespace over borders: generous page/section rhythm, section heads
  with a hairline rule, larger hero padding.
- Elevation only where it means something: cards are flat hairlines at
  rest, lift with a soft shadow on hover; modals/toasts/menus elevate.
- List rows, not boxed mini-cards: list/request/deadline/document rows
  are hairline-separated rows; stats and steps are ruled editorial
  blocks; FAQ is a ruled list.
- Softer radii (cards 20px, hero/modal 28px, inputs 12px, buttons
  14px, chips/badges pill), one consistent language for
  buttons/chips/inputs/segmented controls/modals/toasts/skeletons,
  visible focus ring (`--accent-bright` outline + `--accent-soft` halo).
- Icon tiles (bento/feature/door) are soft tints — indigo, violet,
  amber rotating — with the SVG icon in the matching deep tone.
- Chrome is quiet: hairline topbar/sidebar, active nav is a soft
  indigo tint (no gradient pills, no glow), deep bands keep the one
  rich gradient moment with white buttons.
- Declutter rule stands: nothing was re-added; mobile keeps the same
  hierarchy with tighter padding and wrapping rows.

## Rules for future work

1. No emoji as UI — use `icon()` / `iconLabel()`, add paths to
   `ICON_PATHS` in the same stroke style.
2. New colors go through tokens; text pairs must measure ≥4.5:1 in
   both themes (extend the contrast test pairs).
3. Gradient only as accent; page ground stays flat neutral.
4. Prefer whitespace and hairlines over new boxed cards; elevation
   must mean hover/modal/toast.
