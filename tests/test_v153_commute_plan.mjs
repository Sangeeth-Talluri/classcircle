// v1.53 Commuter Student Planner: plan my
// commute from my own entered facts. Up to 8
// plans, weekly minutes and monthly cost total
// from entered facts only, checklist readiness,
// review-date math, flags, ordered next steps,
// and a transit or parking office script from
// entered facts only. No live transit data,
// schedule, price, or pass rule is ever fetched
// or invented; unknown stays unknown. Secret/PII
// guard refuses password / API key / SSN shapes
// and never stores them; nothing sent.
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
const base = { routeName: "Bus to campus",
  mode: "bus", status: "testing",
  oneWayMinutes: 35, daysPerWeek: 4,
  monthlyCost: 50, reviewDate: "2027-03-01",
  checks: { "checked-schedule": true }, note: "" };
function planned() {
  const r = L.commutePlanAdd(null, base, { id: "a" });
  assert.equal(r.ok, true);
  return r.state;
}
function add(state, input, id) {
  const r = L.commutePlanAdd(state, input, { id });
  assert.equal(r.ok, true, JSON.stringify(input));
  return r.state;
}

test("catalogues: modes, statuses, checks, bounds", () => {
  assert.deepEqual(L.COMMUTE_PLAN_MODES,
    ["drive", "bus", "train", "walk", "bike",
     "mixed", "other"]);
  assert.deepEqual(L.COMMUTE_PLAN_STATUSES,
    ["planning", "testing", "settled",
     "needs-change"]);
  assert.deepEqual(L.COMMUTE_PLAN_CHECKS,
    ["checked-schedule", "backup-route",
     "pass-sorted", "leave-by-time",
     "weather-plan", "tried-route"]);
  assert.equal(L.COMMUTE_PLAN_MAX_PLANS, 8);
  assert.equal(L.COMMUTE_PLAN_MAX_ROUTE_NAME, 80);
  assert.equal(L.COMMUTE_PLAN_MAX_NOTE, 280);
  assert.equal(L.COMMUTE_PLAN_LONG_ONE_WAY_MINUTES,
    60);
  for (const m of L.COMMUTE_PLAN_MODES)
    assert.ok(L.COMMUTE_PLAN_MODE_LABELS[m], m);
  for (const s of L.COMMUTE_PLAN_STATUSES)
    assert.ok(L.COMMUTE_PLAN_STATUS_LABELS[s], s);
  for (const c of L.COMMUTE_PLAN_CHECKS)
    assert.ok(L.COMMUTE_PLAN_CHECK_LABELS[c], c);
});

test("add lands in planner; edit, toggle, delete work",
  () => {
    let state = planned();
    assert.equal(state.plans.length, 1);
    assert.equal(state.plans[0].routeName,
      "Bus to campus");
    let r = L.commutePlanEdit(state, "a",
      { ...base, status: "settled",
        note: "Works on class days." });
    assert.equal(r.ok, true);
    state = r.state;
    assert.equal(state.plans[0].status, "settled");
    r = L.commutePlanToggleCheck(state, "a",
      "backup-route");
    assert.equal(r.ok, true);
    assert.equal(r.done, true);
    state = r.state;
    assert.equal(state.plans[0]
      .checks["backup-route"], true);
    assert.equal(L.commutePlanToggleCheck(
      state, "a", "upload-pass").ok, false);
    r = L.commutePlanDelete(state, "a");
    assert.equal(r.ok, true);
    assert.equal(r.state.plans.length, 0);
    assert.equal(L.commutePlanDelete(state, "nope").ok,
      false);
    assert.equal(L.commutePlanEdit(state, "nope", base).ok,
      false);
  });

test("validation: route, mode, status, numbers, date",
  () => {
    for (const bad of [
      { routeName: "   " },
      { routeName: "x".repeat(81) },
      { mode: "teleport" }, { status: "done" },
      { oneWayMinutes: 0 }, { oneWayMinutes: -5 },
      { oneWayMinutes: 721 },
      { oneWayMinutes: "soon" },
      { daysPerWeek: 0 }, { daysPerWeek: 8 },
      { daysPerWeek: 2.5 },
      { monthlyCost: -1 },
      { monthlyCost: "free?" },
      { reviewDate: "2027-02-30" },
      { reviewDate: "soon" },
      { checks: ["upload-pass"] },
      { checks: { "upload-pass": true } },
      { note: "x".repeat(281) }
    ]) {
      const r = L.commutePlanAdd(null,
        { ...base, ...bad }, { id: "b" });
      assert.equal(r.ok, false, JSON.stringify(bad));
      assert.ok(r.reason, JSON.stringify(bad));
      assert.equal(r.state.plans.length, 0);
    }
    const ok = L.commutePlanAdd(null,
      { routeName: "Walk from home", mode: "walk",
        status: "planning", oneWayMinutes: "",
        daysPerWeek: "", monthlyCost: "",
        reviewDate: "", checks: [], note: "" },
      { id: "c" });
    assert.equal(ok.ok, true);
    assert.equal(ok.plan.oneWayMinutes, null);
    assert.equal(ok.plan.daysPerWeek, null);
    assert.equal(ok.plan.monthlyCost, null);
    assert.equal(ok.plan.reviewDate, "");
    assert.deepEqual(Object.keys(ok.plan).sort(),
      ["checks", "daysPerWeek", "id", "mode",
       "monthlyCost", "note", "oneWayMinutes",
       "reviewDate", "routeName", "status"]);
  });

test("bounded list refuses the 9th plan", () => {
  let state = null;
  for (let i = 0; i < 8; i++)
    state = add(state, { ...base, routeName: "R " + i },
      "p" + i);
  const r = L.commutePlanAdd(state, base, { id: "extra" });
  assert.equal(r.ok, false);
  assert.ok(r.reason.includes("8"));
  assert.equal(r.state.plans.length, 8);
});

test("weekly minutes and totals: entered facts only",
  () => {
    assert.equal(L.commutePlanWeeklyMinutes(base),
      280);
    assert.equal(L.commutePlanWeeklyMinutes(
      { ...base, oneWayMinutes: null }), null);
    assert.equal(L.commutePlanWeeklyMinutes(
      { ...base, daysPerWeek: null }), null);
    let state = planned();
    state = add(state,
      { routeName: "Drive Fridays", mode: "drive",
        status: "planning", oneWayMinutes: 25,
        daysPerWeek: 1, monthlyCost: 20.5,
        reviewDate: "", checks: [], note: "" },
      "d");
    state = add(state,
      { routeName: "Maybe bike", mode: "bike",
        status: "planning", oneWayMinutes: "",
        daysPerWeek: "", monthlyCost: "",
        reviewDate: "", checks: [], note: "" },
      "e");
    const totals = L.commutePlanTotals(state);
    assert.equal(totals.planCount, 3);
    assert.equal(totals.weeklyMinutes, 330);
    assert.equal(totals.weeklyMinutesKnown, 2);
    assert.equal(totals.monthlyCostTotal, 70.5);
    assert.equal(totals.monthlyCostKnown, 2);
    const empty = L.commutePlanTotals(null);
    assert.equal(empty.weeklyMinutes, null);
    assert.equal(empty.monthlyCostTotal, null);
  });

test("readiness is only the checklist count", () => {
  const r = L.commutePlanReadiness(base);
  assert.equal(r.readyCount, 1);
  assert.equal(r.total, 6);
  assert.ok(r.missing.includes("backup-route"));
  assert.ok(r.note.includes("only your checklist"));
  assert.ok(r.note.includes("does not mean the"));
  const none = L.commutePlanReadiness(
    { ...base, checks: {} });
  assert.equal(none.readyCount, 0);
  assert.ok(none.label.includes("No checks"));
});

test("review-date math only from entered date", () => {
  assert.equal(L.commutePlanDaysToReview(
    base, "2027-02-01"), 28);
  assert.equal(L.commutePlanDaysToReview(
    base, "2027-03-02"), -1);
  assert.equal(L.commutePlanDaysToReview(
    { ...base, reviewDate: "" }, "2027-02-01"), null);
  assert.equal(L.commutePlanDaysToReview(
    { ...base, reviewDate: "junk" }, "2027-02-01"),
    null);
});

test("flags: backup, long commute, review, leave-by",
  () => {
    const testing = L.commutePlanFlags(base,
      "2027-02-01");
    assert.deepEqual(testing.map((f) => f.id),
      ["no-backup-route"]);
    const settled = L.commutePlanFlags(
      { ...base, status: "settled", checks: {} },
      "2027-02-01");
    assert.deepEqual(settled.map((f) => f.id),
      ["no-backup-route", "settled-no-leave-by"]);
    const long = L.commutePlanFlags(
      { ...base, status: "planning",
        oneWayMinutes: 75,
        checks: { "backup-route": true } },
      "2027-02-01");
    assert.deepEqual(long.map((f) => f.id),
      ["long-commute"]);
    assert.ok(long[0].label.includes("60"));
    // Exactly at the threshold is not over it.
    assert.deepEqual(L.commutePlanFlags(
      { ...base, status: "planning",
        oneWayMinutes: 60,
        checks: { "backup-route": true } },
      "2027-02-01"), []);
    const passed = L.commutePlanFlags(
      { ...base, status: "settled",
        checks: { "backup-route": true,
          "leave-by-time": true } },
      "2027-03-02");
    assert.deepEqual(passed.map((f) => f.id),
      ["review-date-passed"]);
    assert.deepEqual(L.commutePlanFlags(
      { ...base, status: "settled",
        checks: { "backup-route": true,
          "leave-by-time": true } },
      "2027-02-01"), []);
  });

test("next steps are ordered and honest", () => {
  const testing = L.commutePlanNextSteps(base,
    "2027-02-01");
  assert.ok(testing[0].includes(
    "Work backwards from the review"));
  assert.ok(testing.some((s) =>
    s.includes("backup route")));
  assert.ok(testing.at(-1).includes("thinking aid"));
  assert.ok(testing.at(-1).includes(
    "no schedule, price, or"));
  const passed = L.commutePlanNextSteps(
    { ...base, status: "settled",
      checks: { "backup-route": true,
        "leave-by-time": true,
        "checked-schedule": true } },
    "2027-03-02");
  assert.ok(passed[0].includes("has passed"));
  const unknown = L.commutePlanNextSteps(
    { ...base, status: "planning",
      oneWayMinutes: null, daysPerWeek: null,
      reviewDate: "", checks: {} },
    "2027-02-01");
  assert.ok(unknown.some((s) =>
    s.includes("will not invent one")));
  assert.ok(unknown.some((s) =>
    s.includes("no live transit data")));
  const needsChange = L.commutePlanNextSteps(
    { ...base, status: "needs-change" },
    "2027-02-01");
  assert.ok(needsChange.some((s) =>
    s.includes("what must change")));
});

test("office script from entered facts only", () => {
  const script = L.commutePlanScript(base);
  assert.ok(script.includes("Bus to campus"));
  assert.ok(script.includes("35 minutes one way"));
  assert.ok(script.includes("$50.00"));
  assert.ok(script.includes(
    "[Transit or parking office name]"));
  assert.ok(script.includes("[Your full name]"));
  assert.ok(script.includes(
    "only if the office asks for it"));
  const empty = L.commutePlanScript({});
  assert.ok(empty.includes(
    "[your route, in your own words]"));
  assert.ok(empty.includes(
    "[Add them only when you know them"));
  assert.ok(empty.includes(
    "[Add the amount only when you know"));
  assert.ok(!empty.includes("Bus to campus"));
  assert.ok(!empty.includes("$"));
});

test("secret/PII guard refuses and never stores", () => {
  for (const text of [
    "my password is hunter2xyz",
    "ssn 123-45-6789",
    "api_key is abcdef123456"
  ]) {
    const r = L.commutePlanAdd(null,
      { ...base, note: text }, { id: "s" });
    assert.equal(r.ok, false, text);
    assert.ok(r.reason.includes("will not store it"),
      text);
    assert.ok(!JSON.stringify(r.state)
      .includes(text.split(" ").at(-1)), text);
    const edited = L.commutePlanEdit(
      planned(), "a", { ...base, routeName: text });
    assert.equal(edited.ok, false, text);
    assert.equal(edited.state.plans[0].routeName,
      base.routeName);
    assert.ok(L.commutePlanSecretRisk(text), text);
  }
  assert.equal(L.commutePlanSecretRisk(
    "Bus to campus"), null);
});

test("stored state is sanitised on re-read", () => {
  const dirty = { plans: [
    { id: "ok", ...base },
    { id: "bad", ...base,
      note: "password is hunter2xyz" },
    { id: "ok", ...base, routeName: "duplicate" },
    { id: "junk", ...base, status: "done" },
    { id: "junk2", ...base, mode: "teleport" },
    { id: "junk3", ...base, daysPerWeek: 9 }
  ] };
  const clean = L.commutePlanState(dirty);
  assert.deepEqual(clean.plans.map((p) => p.id),
    ["ok"]);
  assert.ok(!JSON.stringify(clean).includes("hunter2"));
  assert.deepEqual(L.commutePlanState(null),
    { plans: [] });
});

test("summary and note: honest, local, no live data",
  () => {
    const summary = L.commutePlanSummary(planned(),
      "2027-02-01");
    assert.ok(summary.includes("Bus to campus"));
    assert.ok(summary.includes(
      "Weekly commute minutes from your entries: 280"));
    assert.ok(summary.includes(
      "Monthly cost total across 1 of 1"));
    assert.ok(summary.includes("$50.00"));
    assert.ok(summary.includes("on this device only"));
    assert.ok(summary.includes("no live"));
    const empty = L.commutePlanSummary(null);
    assert.ok(empty.includes("Nothing here yet"));
    const n = L.commutePlanNote();
    assert.ok(n.includes("thinking aid"));
    assert.ok(n.includes("nothing is sent"));
    assert.ok(n.includes("no live"));
    assert.ok(n.includes("never invents schedules"));
    assert.ok(n.includes("never paywalled"));
    assert.ok(n.includes("deletable"));
  });

test("routing: explore door, personas, ask, no stealing",
  () => {
    assert.equal(L.doorForRoute("commute-plan"),
      "explore");
    for (const profile of [null,
      { role: "student", level: "high_school" },
      { role: "student", level: "college" }]) {
      assert.ok(L.navForPersona(profile)
        .includes("commute-plan"));
      assert.ok(L.doorItems(profile, "explore")
        .some((i) => i.route === "commute-plan"));
    }
    for (const q of [
      "commute",
      "commuter student",
      "bus pass",
      "parking pass",
      "transit pass",
      "getting to campus",
      "how do i get to campus"
    ])
      assert.equal(L.askRoute(q).route,
        "commute-plan", q);
    // Neighbouring questions are not stolen.
    assert.equal(L.askRoute("housing safety").route,
      "housing-safety");
    assert.equal(L.askRoute(
      "housing safety parking pass").route,
      "housing-safety");
    assert.equal(L.askRoute("campus offices").route,
      "campus-offices");
    assert.equal(L.askRoute(
      "which office handles parking pass").route,
      "campus-offices");
    assert.equal(L.askRoute(
      "which office handles the bus pass").route,
      "campus-offices");
    assert.equal(L.askRoute("accessibility").route,
      "access-plan");
  });

test("page wired: route, local state, guard, no sending",
  () => {
    assert.ok(app.includes("vCommutePlan"));
    assert.ok(app.includes(
      '"commute-plan": vCommutePlan'));
    assert.ok(app.includes("cc-commute-plan"));
    assert.ok(app.includes(
      "Commuter Student Planner"));
    assert.ok(app.includes("will not store it"));
    assert.ok(app.includes("data-cp-action"));
    assert.ok(app.includes("no live transit data"));
    assert.ok(app.includes("nothing is sent"));
    assert.ok(!app.includes("cc-commute-plan-send"));
    assert.ok(!app.includes('id="cp-password"'));
  });

test("version 1.53.0 in meta and asset refs", () => {
  assert.ok(index.includes(
    '<meta name="version" content="1.53.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 &&
    refs.every((r) => r === "?v=1.53.0"),
    refs.join(","));
  assert.ok(app.includes("v1.53.0"));
});
