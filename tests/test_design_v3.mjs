// Design theme v3 tests (specs/design-theme-v3-genz.md).
// Owner-picked direction A (vibrant gradient) + C (bold dark).
// Run: node --test tests/test_design_v3.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../assets/css/app.css", import.meta.url), "utf8");
const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");

const darkAt = css.indexOf('[data-theme="dark"]');
const light = css.slice(0, darkAt);
const dark = css.slice(darkAt, css.indexOf("/* ---------- Base", darkAt));

test("light theme is direction A: violet→pink→amber gradient identity", () => {
  for (const hex of ["#6d28d9", "#db2777", "#f59e0b"]) {
    assert.ok(light.includes(hex), `light palette has brand ${hex}`);
  }
  assert.ok(light.includes("--grad-brand:"), "brand gradient token");
  assert.ok(light.includes("--grad-btn:"), "AA button gradient token");
  assert.ok(/--bg:\s*#faf9ff/.test(light), "white/light ground");
  assert.ok(/--surface:\s*#ffffff/.test(light), "white surfaces");
});

test("dark theme is direction C: near-black blue + cyan glow", () => {
  assert.ok(/--bg:\s*#070b14/.test(dark), "near-black blue base");
  assert.ok(dark.includes("#22d3ee"), "cyan glow accent");
  assert.ok(/--surface:\s*#0f172a/.test(dark), "dark slate cards");
  assert.ok(dark.includes("--glow-cyan:"), "cyan glow token in dark");
  // Gradient identity retained in dark.
  assert.ok(dark.includes("#db2777") && dark.includes("#f59e0b"),
    "brand gradient retained in dark");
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

test("primary buttons: gradient light, cyan neon dark", () => {
  assert.ok(/\.btn--primary \{ background: var\(--grad-btn\)/.test(css),
    "light primary is gradient");
  assert.ok(/\[data-theme="dark"\] \.btn--primary \{ background: var\(--cyan-bright\)/.test(css),
    "dark primary is cyan neon");
  assert.ok(css.includes('content="#6d28d9"') || index.includes('content="#6d28d9"'),
    "theme-color is brand violet");
});

test("version marker is meta, footer stays clean (v1.2.2)", () => {
  assert.match(index, /<meta name="version" content="\d+\.\d+\.\d+">/, "meta version");
  const footer = index.slice(index.indexOf("<footer"), index.indexOf("</footer>"));
  assert.ok(!/v\d+\.\d+\.\d+/.test(footer), "no version number in footer");
  assert.ok(!/sample data/i.test(footer), "no sample-data boilerplate in footer");
});
