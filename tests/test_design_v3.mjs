// Design theme tests. v3 direction A+C was superseded in v1.12.0
// (owner critique: emoji icons, boxy UI, color theme) by the mature
// indigo/violet + sparing amber system in docs/DESIGN.md.
// Run: node --test tests/test_design_v3.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../assets/css/app.css", import.meta.url), "utf8");
const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");

const darkAt = css.indexOf('[data-theme="dark"]');
const light = css.slice(0, darkAt);
const dark = css.slice(darkAt, css.indexOf("/* ---------- Base", darkAt));

test("light theme v1.12: deep indigo/violet, sparing amber, neutrals", () => {
  for (const hex of ["#4338ca", "#5b21b6", "#92400e"]) {
    assert.ok(light.includes(hex), `light palette has ${hex}`);
  }
  assert.ok(light.includes("--grad-brand:"), "brand gradient token");
  assert.ok(light.includes("--grad-btn:"), "AA button gradient token");
  assert.ok(/--bg:\s*#f8f8fa/.test(light), "neutral light ground");
  assert.ok(/--surface:\s*#ffffff/.test(light), "white surfaces");
  assert.ok(!light.includes("#db2777"), "old brand pink retired");
});

test("dark theme v1.12: near-black violet, indigo/violet family", () => {
  assert.ok(/--bg:\s*#0f0e17/.test(dark), "near-black violet base");
  assert.ok(dark.includes("#a5b4fc"), "indigo-300 accent text");
  assert.ok(/--surface:\s*#1a1926/.test(dark), "dark neutral-violet cards");
  assert.ok(!dark.includes("#22d3ee") && !dark.includes("#db2777"),
    "cyan neon and brand pink retired in dark");
  assert.ok(dark.includes("#f59e0b"), "sparing amber retained in dark");
});

test("no leftover plum/coral/cream palette or Fraunces", () => {
  const all = css + index;
  for (const old of [
    "#fbf2e1", "#ff6b4a", "#24122e", "#f5a623", "#4c1d63",
    "--grad-plum", "--plum", "--glow-coral", "Fraunces",
  ]) {
    assert.ok(!all.includes(old), `old marker ${old} is gone`);
  }
  assert.ok(!/plum|coral|cream/i.test(css), "no old palette names in CSS");
});

test("bold geometric sans display, single family, display=swap", () => {
  assert.ok(css.includes('--font-display: "Plus Jakarta Sans"'),
    "display font is Plus Jakarta Sans");
  assert.ok(index.includes("Plus+Jakarta+Sans"), "font loaded");
  assert.ok(index.includes("display=swap"), "font display=swap (100k rules)");
  assert.ok(!index.includes("Fraunces"), "Fraunces retired");
});

test("primary buttons: indigo-violet gradient in both themes", () => {
  assert.ok(/\.btn--primary \{ background: var\(--grad-btn\)/.test(css),
    "light primary is gradient");
  assert.ok(css.includes('[data-theme="dark"] .btn--primary') &&
    /\[data-theme="dark"\] \.btn--primary \{[^}]*background: var\(--grad-btn\)/.test(css),
    "dark primary uses the same gradient, no cyan neon");
  assert.ok(index.includes('content="#4338ca"'),
    "theme-color is deep indigo");
});

test("version marker is meta, footer stays clean (v1.2.2)", () => {
  assert.match(index, /<meta name="version" content="\d+\.\d+\.\d+">/, "meta version");
  const footer = index.slice(index.indexOf("<footer"), index.indexOf("</footer>"));
  assert.ok(!/v\d+\.\d+\.\d+/.test(footer), "no version number in footer");
  assert.ok(!/sample data/i.test(footer), "no sample-data boilerplate in footer");
});
