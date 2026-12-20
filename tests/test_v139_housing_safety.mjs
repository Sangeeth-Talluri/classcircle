// v1.39 Housing & Lease Safety Planner: true cost per person,
// move-in cash, red-flag checklist from the student's own
// numbers, local-only page. No listings, no matching, not
// legal advice.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const app = read("assets/js/app.js");
const index = read("index.html");

const checked = { leaseInWriting: true, depositReceipt: true,
  conditionPhotos: true, guarantorClear: true,
  earlyTermination: true, subletRule: true,
  repairContact: true, rentersInsurance: true };
const base = { rentMonthly: 1800, deposit: 1800,
  oneTimeFees: 150, utilitiesMonthly: 240, leaseMonths: 12,
  peopleSharing: 3, daysUntilMoveIn: 20, ...checked };
const allText = (r) => JSON.stringify(r).toLowerCase();

test("true monthly cost, move-in cash, whole lease", () => {
  const r = L.housingSafetyPlan(base);
  assert.equal(r.ok, true);
  assert.equal(r.monthlyTotal, 2040);
  assert.equal(r.monthlyPerPerson, 680);
  assert.equal(r.rentPerPerson, 600);
  assert.equal(r.utilitiesPerPerson, 80);
  assert.equal(r.moveInCashTotal, 3750,
    "first month + deposit + fees");
  assert.equal(r.moveInCashPerPerson, 1250);
  assert.ok(r.moveInAssumption.includes("first month"));
  assert.equal(r.totalLeaseCost, 24630,
    "deposit kept separate from lease cost");
  assert.equal(r.totalLeaseCostPerPerson, 8210);
  assert.equal(r.totalCashOutWithDeposit, 26430);
  assert.equal(r.depositMonthsOfRent, 1);
  assert.ok(r.headline.includes("$680 per person"));
  assert.ok(r.headline.includes("$1250 per person"));
});

test("solo, defaults: one person, no sharing flag", () => {
  const r = L.housingSafetyPlan({ rentMonthly: 900,
    deposit: 900, utilitiesMonthly: 120, leaseMonths: 9,
    ...checked });
  assert.equal(r.peopleSharing, 1, "blank means just you");
  assert.equal(r.monthlyPerPerson, 1020);
  assert.equal(r.moveInCashTotal, 1800);
  assert.equal(r.daysUntilMoveIn, null);
  assert.equal(r.timing, null);
  assert.deepEqual(r.redFlags, [],
    "all checked, solo, utilities entered: no flags");
  assert.equal(r.readiness.band, "basics-covered");
  assert.equal(r.readiness.percent, 100);
});

test("unchecked checklist: every item flags with next step + ask", () => {
  const r = L.housingSafetyPlan({ rentMonthly: 1200,
    deposit: 1200, utilitiesMonthly: 150, leaseMonths: 12 });
  assert.deepEqual(r.redFlags.map((f) => f.id),
    L.HOUSING_CHECKLIST.map((i) => i.id));
  assert.equal(r.readiness.checkedCount, 0);
  assert.equal(r.readiness.band, "several-gaps");
  for (const f of r.redFlags) {
    assert.ok(f.detail.length > 40, f.id);
    assert.ok(f.nextStep.length > 20, f.id);
    assert.ok(f.ask.startsWith("Ask:"), f.id);
  }
  assert.deepEqual(r.questionsToAsk,
    r.redFlags.map((f) => f.ask));
  const few = L.housingSafetyPlan({ ...base,
    conditionPhotos: false, rentersInsurance: false });
  assert.equal(few.readiness.band, "a-few-gaps");
  assert.deepEqual(few.redFlags.map((f) => f.id),
    ["conditionPhotos", "rentersInsurance", "shared-lease"]);
});

test("numeric flags: big deposit, no utilities, sharing", () => {
  const big = L.housingSafetyPlan({ ...base, deposit: 3600 });
  assert.equal(big.depositMonthsOfRent, 2);
  assert.ok(big.redFlags.some((f) => f.id === "deposit-size"));
  const noUtil = L.housingSafetyPlan({ ...base,
    utilitiesMonthly: 0 });
  assert.ok(noUtil.redFlags.some(
    (f) => f.id === "utilities-missing"));
  assert.equal(noUtil.monthlyPerPerson, 600,
    "rent only, and the flag says so");
  const shared = L.housingSafetyPlan(base);
  assert.deepEqual(shared.redFlags.map((f) => f.id),
    ["shared-lease"],
    "all checked but sharing still asks who owes what");
  assert.ok(shared.redFlags[0].ask.includes("responsible"));
});

test("move-in timing nudges", () => {
  const soon = L.housingSafetyPlan({ ...base,
    daysUntilMoveIn: 3 });
  assert.ok(soon.timing.detail.includes("within a week"));
  const month = L.housingSafetyPlan({ ...base,
    daysUntilMoveIn: 20 });
  assert.ok(month.timing.detail.includes("within a month"));
  const far = L.housingSafetyPlan({ ...base,
    daysUntilMoveIn: 90 });
  assert.ok(far.timing.detail.includes("more than a month"));
});

test("move-in documentation checklist always returned", () => {
  const r = L.housingSafetyPlan(base);
  assert.deepEqual(r.moveInChecklist.map((c) => c.id),
    ["dated-photos", "condition-form", "meter-readings",
     "keys", "copies", "repair-contact", "payment-record"]);
  const text = allText(r.moveInChecklist);
  assert.ok(text.includes("meter"));
  assert.ok(text.includes("receipt"));
});

test("honesty: estimate, not legal advice, no listings/matching", () => {
  const r = L.housingSafetyPlan(base);
  assert.ok(r.note.includes("typed by you"));
  assert.ok(r.note.includes("sent nowhere"));
  assert.ok(r.note.includes("estimates"));
  assert.ok(r.note.includes("not legal advice"));
  assert.ok(r.note.includes("general guidance"));
  assert.ok(r.note.includes("no housing listings"));
  assert.ok(r.note.includes("matches no roommates"));
  assert.ok(r.note.includes("invents no campus resources"));
  for (const banned of ["the law requires", "illegal",
                        "you have the right to", "we found",
                        "near you", "verified listings",
                        "sample data", "guaranteed"])
    assert.ok(!allText(r).includes(banned), banned);
});

test("invalid input: per-field errors, never a plan", () => {
  const empty = L.housingSafetyPlan({});
  assert.equal(empty.ok, false);
  assert.ok(empty.errors.rentMonthly);
  assert.ok(empty.errors.leaseMonths);
  assert.ok(L.housingSafetyPlan({ ...base, rentMonthly: 0 })
    .errors.rentMonthly);
  for (const leaseMonths of [0, 37, 2.5, "year"])
    assert.ok(L.housingSafetyPlan({ ...base, leaseMonths })
      .errors.leaseMonths, String(leaseMonths));
  for (const peopleSharing of [0, 11, 1.5])
    assert.ok(L.housingSafetyPlan({ ...base, peopleSharing })
      .errors.peopleSharing, String(peopleSharing));
  assert.ok(L.housingSafetyPlan({ ...base, deposit: -5 })
    .errors.deposit);
  assert.ok(L.housingSafetyPlan({ ...base, deposit: 100001 })
    .errors.deposit, "amounts bounded");
  assert.ok(L.housingSafetyPlan({ ...base,
    daysUntilMoveIn: 731 }).errors.daysUntilMoveIn);
  assert.ok(L.housingSafetyPlan({ ...base,
    leaseInWriting: "yes" }).errors.leaseInWriting);
  assert.deepEqual(L.validateHousingSafetyInput(base), {});
});

test("routing: Learn door behind disclosure, persona nav, Ask", () => {
  assert.equal(L.doorForRoute("housing-safety"), "learn");
  const profiles = [null,
    { role: "student", level: "high_school" },
    { role: "student", level: "college" }];
  for (const profile of profiles) {
    assert.ok(L.navShows(profile, "housing-safety"));
    const items = L.doorItems(profile, "learn");
    const idx = items.findIndex(
      (i) => i.route === "housing-safety");
    assert.ok(idx >= 6,
      "behind the <=6 curated disclosure, idx " + idx);
  }
  for (const q of ["help with my lease",
                   "housing safety planner",
                   "apartment true cost",
                   "security deposit help",
                   "my landlord will not fix the heat",
                   "housing", "deposit",
                   "renters insurance for my apartment"])
    assert.equal(L.askRoute(q, null).route, "housing-safety", q);
  // neighbours not stolen
  assert.equal(L.askRoute("paid my deposit, admitted what next",
    null).route, "summer-bridge");
  assert.equal(L.askRoute("I deposited at my college, what next",
    null).route, "summer-bridge");
  assert.equal(L.askRoute("find a roommate", null).route,
    "marketplace-extras");
  assert.equal(L.askRoute("sublet near campus", null).route,
    "marketplace-extras");
  assert.equal(L.askRoute("housing at State University", null)
    .route, "colleges");
  assert.equal(L.askRoute("help me budget for the semester",
    null).route, "money-companion");
  assert.equal(L.askRoute("help with my group project", null)
    .route, "group-project");
});

test("page: local-only saved plans bounded 20, route, version", () => {
  assert.ok(app.includes('"housing-safety": vHousingSafety'));
  assert.ok(app.includes("cc-housing-safety-plans"));
  const view = app.slice(app.indexOf("function vHousingSafety"),
                         app.indexOf("var ROUTES"));
  assert.ok(view.includes("slice(0, 20)"), "saved list bounded");
  assert.ok(view.includes("data-hs-del"), "deletable");
  assert.ok(view.includes("L.housingSafetyPlan"));
  assert.ok(view.includes("not legal advice"),
    "honest not-legal-advice note on the page");
  assert.ok(view.includes("No listings, no roommate matching"));
  assert.ok(!/API\.(create|update|delete|insert|upsert)/.test(view),
    "no backend writes from this page");
  assert.ok(index.includes('content="1.40.0"'));
  assert.ok(index.includes("?v=1.40.0"));
  assert.ok(!index.includes("1.38.0"));
});
