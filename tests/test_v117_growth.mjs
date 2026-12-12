// v1.31.0 growth engine: strategy doc, Invite Your Class,
// referral attribution + activation points, ambassadors,
// founder metrics, SEO guides. Ads policy is a hard rule.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const app = read("assets/js/app.js");
const api = read("assets/js/api.js");
const index = read("index.html");
const strategy = read("docs/STRATEGY.md");
const migration = read(
  "supabase/migrations/20261211000017_growth_engine.sql");

test("version 1.31.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.31.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.31.0"),
    refs.join(","));
  assert.ok(app.includes("v1.31.0"));
});

test("points reward activation only, never raw signups or cash", () => {
  assert.equal(L.referralPoints(0, false), 0);
  assert.equal(L.referralPoints(3, false), 30);
  assert.equal(L.referralPoints(3, true), 80);
  assert.equal(L.referralPoints(-5, false), 0);
  assert.ok(L.GROWTH.activationDefinition.includes("first real action"));
  assert.ok(strategy.includes("Never cash"));
});

test("retention pct honest when cohort too young", () => {
  assert.equal(L.retentionPct(0, 0), null);
  assert.equal(L.retentionPct(5, 20), 25);
  assert.equal(L.retentionPct(1, 3), 33.3);
});

test("Invite Your Class link carries community + inviter", () => {
  assert.equal(L.classInvitePath("cabc123", "xyz"), "class/cabc123/xyz");
  assert.equal(L.classInvitePath("cabc123"), "class/cabc123");
  assert.equal(L.classInvitePath(""), "pilot");
  assert.ok(app.includes("vClassInvite"));
  assert.ok(app.includes("cc-class-invite"),
    "pending invite survives signup/onboarding");
  assert.ok(app.includes("Invite your class"));
});

test("ambassador eligibility: adults only, no double badge", () => {
  assert.equal(L.ambassadorEligible(null).ok, false);
  assert.equal(L.ambassadorEligible({ is_minor: true }).ok, false);
  assert.equal(L.ambassadorEligible({ is_ambassador: true }).ok, false);
  assert.equal(L.ambassadorEligible({}).ok, true);
  const bad = L.validateAmbassadorApplication(
    { campus: "GSU", pitch: "hi" });
  assert.equal(bad.ok, false);
  const contact = L.validateAmbassadorApplication(
    { campus: "GSU", pitch: "Email me at a@b.com to join my plan ok" });
  assert.equal(contact.ok, false, "no contact details in pitch");
  const good = L.validateAmbassadorApplication(
    { campus: "Georgia State University",
      pitch: "I will start our class circle and host weekly study rooms." });
  assert.equal(good.ok, true);
});

test("growth routes live under doors and in persona nav", () => {
  assert.equal(L.doorForRoute("invite"), "circle");
  assert.equal(L.doorForRoute("class"), "circle");
  assert.equal(L.doorForRoute("ambassador"), "profile");
  for (const persona of [null,
      { role: "student", level: "high_school" },
      { role: "student", level: "college" },
      { role: "tutor", level: "college" }]) {
    const nav = L.navForPersona(persona);
    assert.ok(nav.includes("invite") && nav.includes("ambassador"));
  }
  assert.ok(app.includes("invite: vInvite"));
  assert.ok(app.includes("ambassador: vAmbassador"));
});

test("migration: RLS, owner-only metrics, no client point minting", () => {
  for (const table of ["referrals", "points_ledger",
                       "ambassador_applications"])
    assert.ok(migration.includes(
      `alter table public.${table} enable row level security`), table);
  assert.ok(migration.includes("founder_metrics"));
  assert.ok(migration.includes("if not private.is_owner()"),
    "founder metrics owner-only");
  assert.ok(!/grant insert[^;]*points_ledger/.test(migration),
    "clients cannot insert points");
  assert.ok(!/grant (insert|update) \(is_ambassador\)/.test(migration),
    "ambassador flag not user-writable");
  assert.ok(migration.includes("plan = 'founding'"),
    "approval grants free founding Pro");
  assert.ok(migration.includes("resolve_circle_invite"));
  assert.ok(migration.includes("p.is_minor then null"),
    "minor inviter name never exposed");
  assert.ok(api.includes("founderMetrics"));
  assert.ok(api.includes("recordReferral"));
  assert.ok(app.includes("Founder metrics"));
  assert.ok(app.includes("Include demo members"));
});

test("ads policy: contextual, labeled, minors never profiled", () => {
  const s = strategy.toLowerCase();
  assert.ok(s.includes("contextual only"));
  assert.ok(s.includes("minors: no behavioral"));
  assert.ok(s.includes("no pay-to-rank"));
  assert.ok(s.includes("never in"));
  assert.ok(s.includes("counsel review before launch"));
  assert.ok(L.GROWTH.adsPolicy.includes("Minors"));
  assert.ok(!app.includes("No ads,"),
    "copy must not promise no-ads forever");
});

test("strategy doc: flywheel, channels, three businesses, D30", () => {
  for (const needle of ["flywheel", "Invite Your Class",
      "Campus Ambassadors", "ClassCircle Student",
      "ClassCircle Marketplace", "ClassCircle Campus",
      "D30", "90-day", "Renunciations"])
    assert.ok(strategy.includes(needle), needle);
});

test("SEO guides: real pages, meta/OG, link into product", () => {
  const guides = [
    "guides/best-colleges-computer-science-georgia.html",
    "guides/how-to-choose-a-college.html",
    "guides/scholarship-guide.html"];
  for (const g of guides) {
    assert.ok(existsSync(new URL("../" + g, import.meta.url)), g);
    const html = read(g);
    assert.ok(html.includes('property="og:title"'), g);
    assert.ok(html.includes('name="description"'), g);
    assert.ok(html.includes('rel="canonical"'), g);
    assert.ok(html.includes("#/signup") || html.includes("#/colleges") ||
              html.includes("#/apply"), g + " links into product");
    assert.ok(index.includes(g), g + " linked from footer");
  }
  const cs = read(guides[0]);
  for (const name of ["Georgia Institute of Technology",
      "Georgia State University", "Kennesaw State University"])
    assert.ok(cs.includes(name), name);
  assert.ok(cs.includes("verify"), "freshness honesty on guide");
});
