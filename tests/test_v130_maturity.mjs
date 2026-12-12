// v1.30 maturity pass: brand assets, social meta, guest marketing
// chrome, pricing checklist discipline, community files.
// Run: node --test tests/test_v130_maturity.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const index = read("index.html");
const css = read("assets/css/app.css");
const app = read("assets/js/app.js");

test("brand assets exist and are real files", () => {
  for (const p of ["assets/brand/logo.svg", "assets/brand/favicon.svg",
                   "assets/brand/og-image.png", "assets/brand/apple-touch-icon.png",
                   "docs/assets/home.png", "docs/assets/pricing.png",
                   "docs/assets/marketplace.png"]) {
    assert.ok(existsSync(new URL(p, root)), p + " exists");
    assert.ok(statSync(new URL(p, root)).size > 400, p + " non-trivial");
  }
});

test("social + icon meta wired", () => {
  assert.ok(index.includes('property="og:image"'), "og:image");
  assert.ok(index.includes("summary_large_image"), "twitter large card");
  assert.ok(index.includes('rel="apple-touch-icon"'), "apple touch icon");
  assert.ok(index.includes("assets/brand/favicon.svg"), "svg favicon");
  assert.ok(index.includes("Your entire student life. One circle."), "positioning line");
  assert.ok(!index.includes("logo-mark"), "CSS-circle logo retired");
});

test("guests get marketing chrome, members keep app chrome", () => {
  assert.ok(app.includes('classList.toggle("guest"'), "guest body class");
  assert.ok(app.includes('classList.toggle("marketing"'), "marketing body class");
  assert.ok(css.includes("body.marketing .sidebar { display: none; }"), "no sidebar on landing");
  assert.ok(css.includes('body.guest .topnav a[data-route="profile"]'), "no Profile for guests");
});

test("hero two-column with trust row, no illustration label", () => {
  assert.ok(app.includes("hero-trust"), "trust row");
  assert.ok(app.includes("Product preview"), "honest preview label");
  assert.ok(!app.includes(">Illustration<"), "illustration label gone");
  assert.ok(css.includes(".hero-trust li::before"), "trust markers");
});

test("pricing checklist cannot justify word gaps", () => {
  assert.ok(css.includes(".pricing-card .checklist li {"), "pricing checklist rule");
  assert.ok(css.includes("display: block; position: relative;"), "block list items");
});

test("footer complete and well-formed", () => {
  for (const s of ["Open source on GitHub", "SECURITY.md", "CONTRIBUTING.md",
                   "MIT License", "No targeted ads"]) {
    assert.ok(index.includes(s), "footer: " + s);
  }
  assert.ok(!index.includes("Application center"), "stale footer label gone");
});

test("open-source community files present", () => {
  for (const p of ["CONTRIBUTING.md", "CODE_OF_CONDUCT.md", "SECURITY.md",
                   "docs/BRAND.md", ".github/PULL_REQUEST_TEMPLATE.md",
                   ".github/ISSUE_TEMPLATE/bug_report.md",
                   ".github/ISSUE_TEMPLATE/feature_request.md"]) {
    assert.ok(existsSync(new URL(p, root)), p);
  }
});

test("accessibility care: focus visible + reduced motion", () => {
  assert.ok(css.includes(":focus-visible"), "focus ring");
  assert.ok(css.includes("prefers-reduced-motion"), "reduced motion");
});
