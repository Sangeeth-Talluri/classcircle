// v1.35 Summer Bridge: deposit-to-move-in checklist, local-only page.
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

const base = { college: "State University", weeksLeft: 10,
  aidStatus: "unsure" };
const ids = (r) => r.phases.flatMap((p) => p.items.map((i) => i.id));
const allText = (r) => JSON.stringify(r).toLowerCase();

test("phases in order, core steps present, why + done-when each", () => {
  const r = L.summerBridgePlan(base);
  assert.equal(r.ok, true);
  assert.deepEqual(r.phases.map((p) => p.id),
    ["now", "next", "before-move-in", "first-week"]);
  assert.deepEqual(r.phases.map((p) => p.label),
    ["Now", "Next", "Before move-in", "First week"]);
  for (const id of ["portal-email", "aid-verification", "holds",
                    "housing", "orientation", "placement-advising",
                    "health-records", "final-transcript", "billing",
                    "move-in-slot", "id-card", "pre-arrival-circle",
                    "one-circle", "recheck-money"])
    assert.ok(ids(r).includes(id), id);
  for (const phase of r.phases)
    for (const item of phase.items) {
      assert.ok(item.title.length > 5, item.id);
      assert.ok(item.why.length > 20, item.id + " why");
      assert.ok(item.doneWhen.length > 15, item.id + " doneWhen");
    }
  assert.ok(r.headline.includes("State University"));
  assert.ok(r.headline.includes("10 weeks"));
});

test("nudges change with weeks-to-start, boundaries included", () => {
  const at = (w) => L.summerBridgePlan({ ...base, weeksLeft: w });
  assert.equal(at(20).urgency, "early");
  assert.equal(at(8).urgency, "early");
  assert.equal(at(7).urgency, "steady");
  assert.equal(at(4).urgency, "steady");
  assert.equal(at(3).urgency, "close");
  assert.equal(at(1).urgency, "close");
  assert.ok(at(2).nudge.includes("holds, aid, and billing first"));
  assert.equal(at(2).focusPhaseId, "before-move-in");
  const now = at(0);
  assert.equal(now.urgency, "move_in");
  assert.equal(now.focusPhaseId, "first-week");
  assert.ok(now.headline.includes("Starting at"));
  assert.equal(at(10).focusPhaseId, "now");
  assert.ok(at(10).checklist.length >= 3);
});

test("start date math with fixed today; date beats weeks", () => {
  const r = L.summerBridgePlan(
    { college: "State University", startDate: "2026-08-24",
      weeksLeft: 99 }, "2026-06-15");
  assert.equal(r.ok, true);
  assert.equal(r.daysLeft, 70);
  assert.equal(r.weeksLeft, 10);
  assert.equal(r.startDate, "2026-08-24");
  const today = L.summerBridgePlan(
    { college: "State University", startDate: "2026-06-15" },
    "2026-06-15");
  assert.equal(today.weeksLeft, 0);
  assert.equal(today.urgency, "move_in");
});

test("flags change the list: home, international, first-gen", () => {
  const home = L.summerBridgePlan({ ...base, livingAtHome: true });
  assert.ok(ids(home).includes("commute-plan"));
  assert.ok(ids(home).includes("commute-trial"));
  assert.ok(!ids(home).includes("housing"));
  assert.ok(!ids(home).includes("move-in-slot"));
  assert.equal(home.phases[2].label, "Before classes start");

  const intl = L.summerBridgePlan({ ...base, international: true });
  assert.ok(ids(intl).includes("visa-documents"));
  assert.ok(ids(intl).includes("arrival-plan"));
  assert.ok(!ids(L.summerBridgePlan(base)).includes("visa-documents"));

  const firstGen = L.summerBridgePlan({ ...base, firstGen: true });
  assert.ok(ids(firstGen).includes("support-office"));
  assert.ok(!ids(L.summerBridgePlan(base)).includes("support-office"));
});

test("every aid status worded honestly; default is unsure", () => {
  const aid = (s) => L.summerBridgePlan({ ...base, aidStatus: s })
    .phases[0].items.find((i) => i.id === "aid-verification");
  assert.ok(aid("pending").title.includes("pending"));
  assert.ok(aid("verified").title.includes("final aid letter"));
  assert.ok(aid("not_started").why.includes("verification"));
  assert.ok(aid("unsure").why.includes("portal knows"));
  assert.equal(L.summerBridgePlan(
    { college: "X", weeksLeft: 5 }).aidStatus, "unsure");
  assert.equal(L.summerBridgePlan(
    { ...base, aidStatus: "Not Started" }).aidStatus, "not_started");
  assert.deepEqual(L.SUMMER_BRIDGE_AID_STATUSES,
    ["not_started", "pending", "verified", "unsure"]);
});

test("invalid input: per-field errors, never a plan", () => {
  const r = L.summerBridgePlan({});
  assert.equal(r.ok, false);
  assert.ok(r.errors.college && r.errors.start);
  assert.equal(L.summerBridgePlan(
    { ...base, startDate: "24/08/2026" }).ok, false);
  assert.equal(L.summerBridgePlan(
    { college: "X", startDate: "2026-06-01" }, "2026-06-15").ok,
    false, "past start date");
  assert.equal(L.summerBridgePlan(
    { ...base, weeksLeft: 60 }).ok, false, "over a year");
  assert.equal(L.summerBridgePlan(
    { ...base, weeksLeft: -1 }).ok, false);
  assert.ok(L.summerBridgePlan(
    { ...base, aidStatus: "rich" }).errors.aid);
  assert.deepEqual(L.validateSummerBridgeInput(base), {});
});

test("honesty: no guarantee, college is source of truth, no fake data", () => {
  for (const over of [{}, { weeksLeft: 0 }, { livingAtHome: true },
                      { international: true, firstGen: true }]) {
    const r = L.summerBridgePlan({ ...base, ...over });
    assert.ok(r.note.includes("no guarantee"), r.urgency);
    assert.ok(r.note.includes("source of truth"));
    const all = allText(r);
    for (const banned of ["you will get", "guaranteed admission",
                          "guaranteed aid", "we will contact",
                          "message strangers", "sample data"])
      assert.ok(!all.includes(banned), banned);
  }
});

test("links only to existing surfaces; belonging is buddies/circles", () => {
  const allowed = ["buddies", "circles", "admissions", "apply",
                   "wellbeing"];
  const r = L.summerBridgePlan(base);
  assert.ok(r.links.length >= 3);
  for (const l of r.links) assert.ok(allowed.includes(l.route), l.route);
  assert.deepEqual(r.links.slice(0, 2).map((l) => l.route),
    ["buddies", "circles"]);
  assert.ok(allText(r).includes("no new way to contact anyone"));
});

test("routing: Explore door behind disclosure, persona nav, Ask", () => {
  assert.equal(L.doorForRoute("summer-bridge"), "explore");
  const profiles = [null,
    { role: "student", level: "high_school" },
    { role: "student", level: "college" }];
  for (const profile of profiles) {
    assert.ok(L.navShows(profile, "summer-bridge"));
    const items = L.doorItems(profile, "explore");
    const idx = items.findIndex((i) => i.route === "summer-bridge");
    assert.ok(idx >= 6, "behind the <=6 curated disclosure, idx " + idx);
  }
  for (const q of ["summer bridge checklist",
                   "I deposited at my college, what next",
                   "when is move-in day prep",
                   "how do I not melt away this summer",
                   "paid my deposit, admitted what next"])
    assert.equal(L.askRoute(q, null).route, "summer-bridge", q);
  // neighbours not stolen
  assert.equal(L.askRoute("office hours with my professor", null).route,
    "office-hours");
  assert.equal(L.askRoute("I am failing chemistry", null).route,
    "grade-rescue");
  assert.equal(L.askRoute("find me a study buddy", null).route,
    "buddies");
});

test("page: local-only saved plans bounded 20, route, version", () => {
  assert.ok(app.includes('"summer-bridge": vSummerBridge'));
  assert.ok(app.includes("cc-summer-bridge-plans"));
  const view = app.slice(app.indexOf("function vSummerBridge"),
                         app.indexOf("var ROUTES"));
  assert.ok(view.includes("slice(0, 20)"), "saved list bounded");
  assert.ok(view.includes("data-sb-del"), "deletable");
  assert.ok(view.includes("L.summerBridgePlan"));
  assert.ok(!/API\.(create|update|delete|insert|upsert)/.test(view),
    "no backend writes from this page");
  assert.ok(index.includes('content="1.44.0"'));
  assert.ok(index.includes("?v=1.44.0"));
  assert.ok(!index.includes("1.34.0"));
});
