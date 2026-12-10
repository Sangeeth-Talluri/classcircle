// v1.0.0 backend wiring tests. Run: node --test tests/test_backend.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const api = read("assets/js/api.js");
const app = read("assets/js/app.js");
const mig3 = read("supabase/migrations/20261210000003_product_flows.sql");

test("auth wired: email, google, reset, session persistence", () => {
  for (const s of ["signUp", "signInWithPassword", "signInWithOAuth",
                   "resetPasswordForEmail", "persistSession", "onAuthStateChange"])
    assert.ok(api.includes(s), s);
  assert.ok(api.includes('provider: "google"'));
});

test("real flows wired to tables", () => {
  for (const t of ["profiles", "buddy_requests", "tutor_listings",
                   "session_requests", "session_ratings", "applications",
                   "exam_plans", "feedback"])
    assert.ok(api.includes(`"${t}"`), t);
  for (const rpc of ["my_profile", "resolve_invite", "invite_count", "admin_stats"])
    assert.ok(api.includes(rpc), rpc);
});

test("migration 3: RLS + minors gates + pilot tables", () => {
  for (const s of ["session_requests", "session_ratings", "feedback",
                   "enable row level security", "private.profile_flags",
                   "invite_code", "admin_stats", "is_minor"])
    assert.ok(mig3.includes(s), s);
  assert.ok(!/grant select on public\.feedback/.test(mig3),
    "feedback must not be publicly readable");
});

test("no fake payment claims in UI", () => {
  assert.ok(app.includes("no money has moved yet"));
  assert.ok(app.includes("keep 90%") || app.includes("Keep 90%"));
  assert.ok(!app.includes("Pay now"));
});

test("design system tokens present", () => {
  const css = read("assets/css/app.css");
  for (const s of ["--", '[data-theme="dark"]', ".hero", ".bottom-nav",
                   ".skeleton", ".empty-state", "prefers-reduced-motion"])
    assert.ok(css.includes(s), s);
});
