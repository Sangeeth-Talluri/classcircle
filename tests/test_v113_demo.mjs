// v1.29.0 living demo community: demo members badged everywhere,
// public tour, is_demo not user-writable, seed/proof tooling honest.
// Run: node --test tests/test_v113_demo.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const app = read("assets/js/app.js");
const api = read("assets/js/api.js");
const index = read("index.html");
const mig = read("supabase/migrations/20261210000015_demo_community.sql");
const demo = read("docs/DEMO.md");
const seed = read("tools/seed-demo-community.py");
const proof = read("tools/e2e-demo-proof.py");

test("version 1.29.0 everywhere", () => {
  assert.ok(index.includes('content="1.29.0"'));
  assert.ok(app.includes("v1.29.0"));
});

test("is_demo: readable for badging, never user-writable", () => {
  assert.ok(mig.includes("add column if not exists is_demo"));
  assert.ok(mig.includes("grant select (is_demo)"));
  assert.ok(!/grant (insert|update)[^;]*is_demo/.test(mig));
  assert.ok(api.includes("is_demo"));
});

test("demo badge on buddies, tutors, marketplace, circles, help, seller", () => {
  assert.ok(app.includes('badge badge--demo'));
  assert.ok(app.includes("Demo member"));
  for (const hook of ["demoBadge(p.id)", "demoBadge(t.profile_id)",
                      "demoBadge(l.seller_id)", "demoBadge(p.author_id)",
                      "demoBadge(h.profile_id)", "demoBadge(params.id)"]) {
    assert.ok(app.includes(hook), `missing ${hook}`);
  }
});

test("public tour explains demo honestly with live stats", () => {
  assert.ok(app.includes("function vTour()"));
  assert.ok(app.includes("tour: 1"));
  assert.ok(app.includes("never presented as real students"));
  assert.ok(api.includes("demo_community_stats"));
  assert.ok(mig.includes("demo_community_stats"));
});

test("seed + proof tooling: labeled domain, no passwords in repo", () => {
  assert.ok(seed.includes("@classcircle.example"));
  assert.ok(!/password\s*=\s*["'][^"']+["']/.test(seed));
  assert.ok(proof.includes("E2E"));
  assert.ok(demo.includes("delete from auth.users"));
  assert.ok(demo.includes("demo+%@classcircle.example"));
});
