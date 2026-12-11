import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import L from "../assets/js/logic.js";

const app = readFileSync(new URL("../assets/js/app.js", import.meta.url), "utf8");
const mig = readFileSync(new URL(
  "../supabase/migrations/20261210000011_freemium_plans.sql", import.meta.url), "utf8");
const pricing = readFileSync(new URL("../docs/PRICING.md", import.meta.url), "utf8");

test("plan limits: free vs pro", () => {
  assert.equal(L.planLimits(null).aiDaily, 10);
  assert.equal(L.planLimits({ plan: "free" }).applications, 5);
  assert.equal(L.planLimits({ plan: "pro" }).aiDaily, 100);
  assert.equal(L.planLimits({ plan: "founding" }).applications, Infinity);
  assert.equal(L.normalizePlan("bogus"), "free");
});

test("expired pro falls back to free", () => {
  const past = { plan: "pro", plan_expires: "2020-01-01T00:00:00Z" };
  assert.equal(L.isProPlan(past), false);
  assert.equal(L.planLimits(past).aiDaily, 10);
  const future = { plan: "pro", plan_expires: "2999-01-01T00:00:00Z" };
  assert.equal(L.isProPlan(future), true);
});

test("application cap gate", () => {
  assert.equal(L.canAddApplication(4, { plan: "free" }), true);
  assert.equal(L.canAddApplication(5, { plan: "free" }), false);
  assert.equal(L.canAddApplication(50, { plan: "pro" }), true);
});

test("seller fee by plan: 10% free, 5% pro", () => {
  assert.deepEqual(L.commissionSplit(10000, { plan: "free" }),
    { gross: 10000, platform: 1000, seller: 9000 });
  assert.deepEqual(L.commissionSplit(10000, { plan: "pro" }),
    { gross: 10000, platform: 500, seller: 9500 });
  const earn = L.sessionEarnings(
    [{ status: "completed", rate_cents: 2500, duration_min: 60 }], { plan: "pro" });
  assert.equal(earn.feeCents, 125);
  assert.equal(earn.netCents, 2375);
});

test("signup wall gates features, public routes stay public", () => {
  assert.ok(app.includes("PUBLIC_ROUTES"));
  assert.ok(app.includes("vGate(name, params)"));
  for (const r of ["home", "pilot", "pricing", "signup", "login"])
    assert.ok(app.includes(r + ": 1") || app.includes('"' + r + '": 1'), r);
  assert.ok(app.includes("cc-next"), "destination preserved");
});

test("pricing page: honest, no fake checkout", () => {
  assert.ok(app.includes("$4.99"));
  assert.ok(app.includes("$39"));
  assert.ok(app.includes("joinProWaitlist") || app.includes("pro-waitlist"));
  assert.ok(/no checkout|nothing charged/i.test(app));
  assert.ok(!/stripe\.com\/|checkout\.stripe/i.test(app), "no fake checkout link");
});

test("migration 11: plan not user-writable, RLS, caps", () => {
  assert.ok(mig.includes("add column if not exists plan"));
  assert.ok(!/grant (insert|update)[^;]*on public\.profiles/.test(mig.replace(/^--.*$/gm, "")),
    "plan must not be user-writable");
  assert.ok(mig.includes("alter table public.pro_waitlist enable row level security"));
  assert.ok(mig.includes("free_plan_application_limit"));
  assert.ok(mig.includes("then 10 else 100"), "AI cap by plan");
  assert.ok(mig.includes("then 0.05 else 0.10"), "fee by plan");
});

test("pricing doc: anchors, renunciations, minors", () => {
  for (const needle of ["$4.99", "$39", "Spotify", "Quizlet", "Chegg",
                        "never paywalled", "never sold directly to minors",
                        "Stripe"])
    assert.ok(pricing.includes(needle), needle);
});
