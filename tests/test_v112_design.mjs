// v1.23.0 design system overhaul: professional SVG icons (no emoji
// as UI), de-boxed editorial layout, mature indigo/violet + sparing
// amber palette with measured AA contrast. See docs/DESIGN.md.
// Run: node --test tests/test_v112_design.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const app = read("assets/js/app.js");
const logic = read("assets/js/logic.js");
const index = read("index.html");
const css = read("assets/css/app.css");
const design = read("docs/DESIGN.md");

const EMOJI = /[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u2B55]/u;

test("no emoji as UI anywhere in app/logic/index/css", () => {
  for (const [name, src] of [["app.js", app], ["logic.js", logic],
                             ["index.html", index], ["app.css", css]]) {
    const hit = src.split("\n").find((l) => EMOJI.test(l));
    assert.equal(hit, undefined, `${name} has emoji: ${hit}`);
  }
  // Typographic icon glyphs are SVG now too.
  for (const glyph of ["✓", "★", "♥", "♡", "→", "←"]) {
    assert.ok(!app.includes(glyph), `app.js still uses glyph ${glyph}`);
  }
});

test("icon() helper: one consistent stroke system, 40+ icons", () => {
  assert.ok(app.includes("var ICON_PATHS"), "icon registry exists");
  assert.ok(app.includes("function icon(name, size, cls)"), "icon helper");
  assert.ok(app.includes("function iconLabel(name, label, size)"), "iconLabel helper");
  assert.ok(app.includes('stroke-width="1.75"'), "stroke-width 1.75");
  assert.ok(app.includes('stroke="currentColor"'), "currentColor");
  assert.ok(app.includes('stroke-linecap="round"'), "round caps");
  assert.ok(app.includes('aria-hidden="true"'), "decorative icons hidden from AT");
  const names = [...app.matchAll(/^\s+"([a-z-]+)":\s*'</gm)].map((m) => m[1]);
  assert.ok(names.length >= 40, `icon count ${names.length} >= 40`);
  for (const required of ["sparkles", "graduation-cap", "check-circle", "target",
    "shield", "hand", "users", "school", "wallet", "lightbulb", "pen-line",
    "star", "book-open", "flame", "compass", "message", "calendar", "gift",
    "trophy", "backpack", "shopping-bag", "globe", "file-text", "pencil",
    "puzzle", "heart", "check", "search", "home", "arrow-right", "clock",
    "map-pin", "dollar"]) {
    assert.ok(names.includes(required), `icon ${required} defined`);
  }
});

test("every referenced icon name exists in ICON_PATHS", () => {
  const defined = new Set(
    [...app.matchAll(/^\s+"([a-z-]+)":\s*'</gm)].map((m) => m[1]));
  const referenced = new Set();
  for (const m of app.matchAll(/\bicon(?:Label)?\("([a-z-]+)"/g)) referenced.add(m[1]);
  for (const m of app.matchAll(/bentoCard\("([a-z-]+)"/g)) referenced.add(m[1]);
  for (const m of (app + logic).matchAll(/icon: "([a-z-]+)"/g)) referenced.add(m[1]);
  for (const m of app.matchAll(/: "([a-z-]+)",\s*\n?\s*(?:[a-z_]+:|\})/g)) {
    // marketplace/circle icon maps use `key: "icon-name"` values
    if (defined.has(m[1])) referenced.add(m[1]);
  }
  assert.ok(referenced.size >= 30, `referenced icons: ${referenced.size}`);
  for (const name of referenced) {
    assert.ok(defined.has(name), `icon "${name}" referenced but not defined`);
  }
  // Marketplace + circle icon maps resolve to defined icons.
  for (const map of ["MP_TYPE_ICONS", "CIRCLE_KIND_ICONS", "POST_KIND_ICONS"]) {
    const at = app.indexOf("var " + map);
    assert.ok(at > 0, `${map} exists`);
    const slice = app.slice(at, app.indexOf("};", at));
    for (const m of slice.matchAll(/: "([a-z-]+)"/g)) {
      assert.ok(defined.has(m[1]), `${map} -> ${m[1]} defined`);
    }
  }
});

test("version 1.23.0 in meta and every asset ref; indigo theme-color", () => {
  assert.ok(index.includes('<meta name="version" content="1.23.0">'));
  const refs = index.match(/\?v=[\d.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.23.0"), refs.join(","));
  assert.ok(index.includes('<meta name="theme-color" content="#4338ca">'));
});

test("mature palette: indigo/violet primary, sparing amber, no old pink/cyan", () => {
  for (const hex of ["#4338ca", "#5b21b6", "#92400e", "#d97706"]) {
    assert.ok(css.includes(hex), `palette has ${hex}`);
  }
  for (const old of ["#db2777", "#22d3ee", "#e11d63", "#c2185b"]) {
    assert.ok(!css.includes(old), `old color ${old} retired from CSS`);
    assert.ok(!index.includes(old), `old color ${old} retired from index`);
  }
});

function tokens(block) {
  return Object.fromEntries(
    [...block.matchAll(/(--[\w-]+):\s*(#[0-9a-fA-F]{6});/g)].map((m) => [m[1], m[2]]));
}
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test("AA contrast (>=4.5:1) for text pairs in both themes", () => {
  const darkAt = css.indexOf('[data-theme="dark"]');
  const themes = {
    light: tokens(css.slice(0, darkAt)),
    dark: tokens(css.slice(darkAt, css.indexOf("/* ---------- Base", darkAt))),
  };
  const pairs = [["--ink", "--bg"], ["--ink", "--surface"], ["--ink-2", "--bg"],
    ["--muted", "--bg"], ["--muted", "--surface"], ["--muted", "--surface-2"],
    ["--faint", "--bg"], ["--faint", "--surface"], ["--accent", "--bg"],
    ["--accent", "--surface"], ["--accent", "--accent-soft"],
    ["--violet", "--surface"], ["--violet", "--violet-soft"],
    ["--amber", "--surface"], ["--amber", "--amber-soft"],
    ["--teal", "--surface"], ["--teal", "--teal-soft"],
    ["--danger", "--surface"], ["--danger", "--danger-soft"],
    ["--success", "--surface"], ["--success", "--success-soft"]];
  for (const [theme, p] of Object.entries(themes)) {
    for (const [fg, bg] of pairs) {
      assert.ok(p[fg] && p[bg], `${theme} tokens ${fg}/${bg} exist`);
      const r = ratio(p[fg], p[bg]);
      assert.ok(r >= 4.5, `${theme} ${fg} ${p[fg]} on ${bg} ${p[bg]} = ${r.toFixed(2)}:1 < AA`);
    }
  }
  // White text on both primary-gradient ends, both themes.
  for (const end of ["#4338ca", "#6d28d9", "#4f46e5", "#7c3aed"]) {
    assert.ok(ratio("#ffffff", end) >= 4.5, `white on ${end} AA`);
  }
});

test("de-boxed editorial layer present", () => {
  const layer = css.slice(css.indexOf("v1.12 design refinement"));
  assert.ok(layer.length > 1000, "refinement layer exists");
  assert.ok(/body \{ background: var\(--bg\)/.test(layer), "flat neutral ground, no mesh wallpaper");
  assert.ok(/\.list-item[^{]*\{[^}]*border: none/.test(layer), "list rows, not boxed mini-cards");
  assert.ok(/\.card[^{]*\{[^}]*box-shadow: none/.test(layer), "flat cards at rest");
  assert.ok(layer.includes(".icon--filled"), "filled icon variant (heart/star)");
  assert.ok(layer.includes(":focus-visible"), "consistent focus ring");
});

test("docs/DESIGN.md documents icons, tokens, measured contrast", () => {
  assert.ok(design.includes("icon(name, size, cls)"), "icon system documented");
  assert.ok(design.includes("#4338ca"), "tokens documented");
  assert.ok(/16\.61:1|17\.39:1/.test(design), "measured contrast numbers present");
  assert.ok(design.includes("AA"), "AA levels documented");
});
