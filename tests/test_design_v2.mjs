// Design theme v2 tests (specs/design-theme-v2.md).
// Run: node --test tests/test_design_v2.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../assets/css/app.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../assets/js/app.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");

const NEW_TOKENS = [
  "--glass", "--glass-border", "--glow-violet", "--glow-pink",
  "--glow-amber", "--glow-cyan", "--shadow-xl", "--radius-2xl", "--grad-mesh",
  "--grad-text", "--ink-deep",
];

test("design v2 tokens exist in both themes", () => {
  const darkAt = css.indexOf('[data-theme="dark"]');
  assert.ok(darkAt > 0, "dark theme block exists");
  const light = css.slice(0, darkAt);
  const dark = css.slice(darkAt, css.indexOf("/* ---------- Base", darkAt));
  for (const token of NEW_TOKENS) {
    assert.ok(light.includes(token + ":"), `light defines ${token}`);
    // --radius-2xl is shape, not color: theme-independent by design.
    if (token !== "--radius-2xl") {
      assert.ok(dark.includes(token + ":"), `dark defines ${token}`);
    }
  }
});

test("landing component classes are implemented in CSS", () => {
  for (const cls of [
    ".hero--v2", ".preview", ".preview-bar", ".preview-body",
    ".preview-row", ".preview-float", ".bento", ".bento-card",
    ".bento-card--wide", ".bento-card--tall", ".voices", ".voice-card",
    ".voice-label", ".faq-item", ".earn-visual", ".earn-split",
    ".final-cta", ".footer-grid", ".trust-row", ".reveal",
    ".avatar-ring", ".btn--glow", ".section-eyebrow",
  ]) {
    assert.ok(css.includes(cls), `CSS implements ${cls}`);
  }
});

test("landing markup: preview, bento, earn visual, final CTA", () => {
  for (const marker of [
    "hero--v2", "preview", "bento", "earn-visual", "earn-split",
    "final-cta",
  ]) {
    assert.ok(app.includes(marker), `app.js landing uses ${marker}`);
  }
});

test("student voices are labeled illustrative, never fake testimonials", () => {
  assert.ok(/illustrative/i.test(app), "illustrative label present");
  assert.ok(app.includes("voice-card"), "voice cards rendered");
  // No star-rating markup attached to voices.
  const voicesAt = app.indexOf("voice-card");
  const slice = app.slice(Math.max(0, voicesAt - 2000), voicesAt + 2000);
  assert.ok(!/★|stars/.test(slice), "no fake star ratings near voices");
});

test("FAQ uses native details with honest answers", () => {
  assert.ok(app.includes("<details"), "details element used");
  assert.ok(app.includes("faq-item"), "faq-item class used");
  assert.ok(/guardian consent/i.test(app), "minors safety answer present");
  assert.ok(/payments? (are )?not live|not live yet/i.test(app),
    "payments-not-live honesty present");
});

test("polished footer grid in index.html keeps mode hook", () => {
  assert.ok(index.includes("footer-grid"), "footer grid present");
  assert.ok(index.includes('id="cc-mode"'), "cc-mode hook preserved");
});

test("reduced motion covers new animations", () => {
  const rm = css.slice(css.indexOf("prefers-reduced-motion"));
  assert.ok(rm.length > 0, "reduced-motion block exists");
  assert.ok(/animation/.test(rm), "animations tamed under reduced motion");
});

test("decluttered landing (v1.2.2): no duplicated trust/stat/honesty blocks", () => {
  assert.ok(!app.includes("trust-row"), "trust rows cut (badge carries it)");
  assert.ok(!app.includes("Honest by design"), "honesty grid cut (FAQ covers it)");
  assert.ok(!app.includes("section-eyebrow"), "section eyebrows cut");
  assert.equal((app.match(/preview-float--/g) || []).length, 1, "one floating chip");
  // Sample honesty stays in context where sample cards render.
  assert.ok(app.includes("badge--sample"), "in-context sample labels kept");
});
