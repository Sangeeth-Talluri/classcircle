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

const mig4 = read("supabase/migrations/20261210000004_scale_readiness.sql");

test("migration 4: scale indexes + feedback cap", () => {
  for (const s of ["buddy_requests_to_status_idx",
                   "applications_profile_deadline_idx",
                   "exam_plans_profile_date_idx",
                   "session_requests_tutor_status_idx",
                   "tutor_listings_public_idx",
                   "profiles_subjects_gin_idx",
                   "feedback_rate_guard"])
    assert.ok(mig4.includes(s), s);
});

test("migration 4: minors gate preserved without per-row function", () => {
  assert.ok(mig4.includes("owner_adult boolean not null default false"),
    "fail-safe default: listings hidden until proven adult");
  assert.ok(mig4.includes("using (active and owner_adult)"));
  assert.ok(mig4.includes("propagate_minor_flag"),
    "minor-flag changes must propagate to listings");
  assert.ok(!/grant (insert|update) \([^)]*owner_adult/.test(mig4),
    "clients must never write owner_adult");
  assert.ok(mig4.includes("(select auth.uid())"),
    "RLS initplan form");
});

test("frontend: bounded queries + per-user realtime filters", () => {
  for (const s of ['filter: "to_profile=eq."', 'filter: "tutor_id=eq."',
                   ".range(", ".overlaps("])
    assert.ok(api.includes(s), s);
  assert.ok(!api.includes('table: "buddy_requests" }, cb)'),
    "no table-wide realtime subscription");
});

const mig5 = read("supabase/migrations/20261210000005_owner_email.sql");

test("migration 5: single owner email gates admin", () => {
  assert.ok(mig5.includes("tallurisangeeth38@gmail.com"));
  assert.ok(!mig5.includes("cloudbytes37@gmail.com'") ||
            mig5.includes("replaces"), "old owners removed from gate");
  assert.ok(app.includes('OWNER_EMAILS = ["tallurisangeeth38@gmail.com"]'),
    "UI admin gate matches DB gate");
  assert.ok(!app.includes("cloudbytes37@gmail.com"),
    "old owner email gone from UI");
});
