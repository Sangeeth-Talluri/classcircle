// v1.33.1 first-impression fixes: cold-load flash, hero pill overlap,
// unreadable Pricing link on the dark CTA band.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const index = read("index.html"), app = read("assets/js/app.js"),
      css = read("assets/css/app.css");

test("cold load: shell hidden until app renders, with failsafes", () => {
  assert.ok(index.includes("body:not(.cc-ready) #app { visibility: hidden; }"));
  assert.ok(index.includes("<noscript>"), "no-JS must still show the page");
  assert.ok(index.includes("4000"), "4s failsafe if boot stalls");
  assert.ok(app.includes('document.body.classList.add("cc-ready")'));
});

test("pricing link is white and underlined on the dark band", () => {
  const m = css.match(/\.cta-band \.quiet-link \{([^}]*)\}/);
  assert.ok(m, "rule exists");
  assert.ok(m[1].includes("color: #ffffff"));
  assert.ok(m[1].includes("text-decoration: underline"));
  assert.ok(m[1].includes("z-index: 1"), "above decorative rings");
});

test("matched pill hangs below the preview, never over its title bar", () => {
  const tail = css.slice(css.indexOf("v1.33.1 first-impression"));
  assert.ok(tail.includes(".preview-float { top: auto; bottom: -1rem;"));
  assert.ok(tail.includes(".preview { margin-bottom: 1.25rem; }"));
});

test("version moved everywhere it is stamped", () => {
  assert.ok(index.includes('<meta name="version" content="1.42.0">'));
  assert.ok(!index.includes("v=1.33.0"));
});
