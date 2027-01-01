// v1.52 Accessibility Support Planner: plan
// support requests from my own entered facts. Up
// to 8 plans, checklist readiness, review-date
// math, flags, ordered next steps, and an
// accessibility-office or instructor script from
// entered facts only. No diagnosis or medical
// detail is ever asked for, stored, or needed.
// Secret/PII guard refuses password / API key /
// SSN shapes and never stores them; no invented
// office rules, deadlines, or requirements; the
// accessibility office decides; nothing sent.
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
const base = { support: "Extra time in exams",
  course: "Biology 101", term: "Fall term",
  kind: "exam", status: "exploring",
  reviewDate: "2027-03-01",
  checks: { "read-office-page": true }, note: "" };
function planned() {
  const r = L.accessPlanAdd(null, base, { id: "a" });
  assert.equal(r.ok, true);
  return r.state;
}
function add(state, input, id) {
  const r = L.accessPlanAdd(state, input, { id });
  assert.equal(r.ok, true, JSON.stringify(input));
  return r.state;
}

test("catalogues: kinds, statuses, checks, bounds", () => {
  assert.deepEqual(L.ACCESS_PLAN_KINDS,
    ["exam", "classroom", "materials", "technology",
     "housing", "transport", "other"]);
  assert.deepEqual(L.ACCESS_PLAN_STATUSES,
    ["exploring", "asking", "approved-in-place",
     "needs-renewal", "not-needed"]);
  assert.deepEqual(L.ACCESS_PLAN_CHECKS,
    ["read-office-page", "checked-office-asks",
     "documents-ready", "asked-office",
     "told-instructor", "checked-works"]);
  assert.equal(L.ACCESS_PLAN_MAX_PLANS, 8);
  assert.equal(L.ACCESS_PLAN_MAX_SUPPORT, 80);
  assert.equal(L.ACCESS_PLAN_MAX_COURSE, 80);
  assert.equal(L.ACCESS_PLAN_MAX_TERM, 40);
  assert.equal(L.ACCESS_PLAN_MAX_NOTE, 280);
  for (const k of L.ACCESS_PLAN_KINDS)
    assert.ok(L.ACCESS_PLAN_KIND_LABELS[k], k);
  for (const s of L.ACCESS_PLAN_STATUSES)
    assert.ok(L.ACCESS_PLAN_STATUS_LABELS[s], s);
  for (const c of L.ACCESS_PLAN_CHECKS)
    assert.ok(L.ACCESS_PLAN_CHECK_LABELS[c], c);
});

test("add lands in planner; edit, toggle, delete work",
  () => {
    let state = planned();
    assert.equal(state.plans.length, 1);
    assert.equal(state.plans[0].support,
      "Extra time in exams");
    let r = L.accessPlanEdit(state, "a",
      { ...base, status: "asking",
        note: "Ask the office." });
    assert.equal(r.ok, true);
    state = r.state;
    assert.equal(state.plans[0].status, "asking");
    r = L.accessPlanToggleCheck(state, "a",
      "checked-office-asks");
    assert.equal(r.ok, true);
    assert.equal(r.done, true);
    state = r.state;
    assert.equal(state.plans[0]
      .checks["checked-office-asks"], true);
    assert.equal(L.accessPlanToggleCheck(
      state, "a", "upload-document").ok, false);
    r = L.accessPlanDelete(state, "a");
    assert.equal(r.ok, true);
    assert.equal(r.state.plans.length, 0);
    assert.equal(L.accessPlanDelete(state, "nope").ok,
      false);
    assert.equal(L.accessPlanEdit(state, "nope", base).ok,
      false);
  });

test("validation: support, kind, status, date", () => {
  for (const bad of [
    { support: "   " }, { support: "x".repeat(81) },
    { course: "x".repeat(81) },
    { term: "x".repeat(41) },
    { kind: "medical" }, { status: "approved" },
    { reviewDate: "2027-02-30" },
    { reviewDate: "soon" },
    { checks: ["upload-document"] },
    { checks: { "upload-document": true } },
    { note: "x".repeat(281) }
  ]) {
    const r = L.accessPlanAdd(null,
      { ...base, ...bad }, { id: "b" });
    assert.equal(r.ok, false, JSON.stringify(bad));
    assert.ok(r.reason, JSON.stringify(bad));
    assert.equal(r.state.plans.length, 0);
  }
  const ok = L.accessPlanAdd(null,
    { support: "Captioned videos", course: "",
      term: "", kind: "materials",
      status: "exploring", reviewDate: "",
      checks: [], note: "" },
    { id: "c" });
  assert.equal(ok.ok, true);
  assert.equal(ok.plan.reviewDate, "");
  // No diagnosis / medical fields exist on a plan.
  assert.deepEqual(Object.keys(ok.plan).sort(),
    ["checks", "course", "id", "kind", "note",
     "reviewDate", "status", "support", "term"]);
});

test("bounded list refuses the 9th plan", () => {
  let state = null;
  for (let i = 0; i < 8; i++)
    state = add(state, { ...base, support: "S " + i },
      "p" + i);
  const r = L.accessPlanAdd(state, base, { id: "extra" });
  assert.equal(r.ok, false);
  assert.ok(r.reason.includes("8"));
  assert.equal(r.state.plans.length, 8);
});

test("readiness is only the checklist count", () => {
  const r = L.accessPlanReadiness(base);
  assert.equal(r.readyCount, 1);
  assert.equal(r.total, 6);
  assert.ok(r.missing.includes("checked-office-asks"));
  assert.ok(r.note.includes("only your checklist"));
  assert.ok(r.note.includes("does not mean the"));
  const none = L.accessPlanReadiness(
    { ...base, checks: {} });
  assert.equal(none.readyCount, 0);
  assert.ok(none.label.includes("No checks"));
});

test("review-date math only from entered date", () => {
  assert.equal(L.accessPlanDaysToReview(
    base, "2027-02-01"), 28);
  assert.equal(L.accessPlanDaysToReview(
    base, "2027-03-02"), -1);
  assert.equal(L.accessPlanDaysToReview(
    { ...base, reviewDate: "" }, "2027-02-01"), null);
  assert.equal(L.accessPlanDaysToReview(
    { ...base, reviewDate: "junk" }, "2027-02-01"),
    null);
});

test("flags: review passed, asking, in place", () => {
  const passed = L.accessPlanFlags(
    { ...base, status: "approved-in-place",
      checks: { "told-instructor": true,
        "checked-works": true } },
    "2027-03-02");
  assert.deepEqual(passed.map((f) => f.id),
    ["review-date-passed"]);
  const passedAsking = L.accessPlanFlags(
    { ...base, status: "asking",
      checks: { "read-office-page": true,
        "checked-office-asks": true } },
    "2027-03-02");
  assert.deepEqual(passedAsking.map((f) => f.id),
    ["review-date-passed"]);
  // Passed date alone does not flag other statuses.
  assert.deepEqual(L.accessPlanFlags(
    base, "2027-03-02"), []);
  const asking = L.accessPlanFlags(
    { ...base, status: "asking", checks: {} },
    "2027-02-01");
  assert.deepEqual(asking.map((f) => f.id),
    ["asking-not-read-office-page",
     "asking-not-checked-office-asks"]);
  const inPlace = L.accessPlanFlags(
    { ...base, status: "approved-in-place",
      checks: {} },
    "2027-02-01");
  assert.deepEqual(inPlace.map((f) => f.id),
    ["in-place-not-told-instructor",
     "in-place-not-checked-works"]);
  assert.deepEqual(L.accessPlanFlags(
    { ...base, status: "approved-in-place",
      checks: { "told-instructor": true,
        "checked-works": true } },
    "2027-02-01"), []);
});

test("next steps are ordered and honest", () => {
  const exploring = L.accessPlanNextSteps(base,
    "2027-02-01");
  assert.ok(exploring[0].includes(
    "Work backwards from the review"));
  assert.ok(exploring.at(-1).includes(
    "no outcome is promised"));
  assert.ok(exploring.at(-1).includes(
    "never a diagnosis"));
  const passed = L.accessPlanNextSteps(
    { ...base, status: "approved-in-place",
      checks: { "told-instructor": true,
        "checked-works": true } },
    "2027-03-02");
  assert.ok(passed[0].includes("has passed"));
  const asking = L.accessPlanNextSteps(
    { ...base, status: "asking", checks: {} },
    "2027-02-01");
  assert.ok(asking.some((s) =>
    s.includes("Read the accessibility office")));
  const inPlace = L.accessPlanNextSteps(
    { ...base, status: "approved-in-place",
      checks: {} },
    "2027-02-01");
  assert.ok(inPlace.some((s) =>
    s.includes("Tell the instructor")));
  assert.ok(inPlace.some((s) =>
    s.includes("works in the real room")));
  const noDate = L.accessPlanNextSteps(
    { ...base, reviewDate: "" }, "2027-02-01");
  assert.ok(noDate.some((s) =>
    s.includes("will not invent one")));
  const notNeeded = L.accessPlanNextSteps(
    { ...base, status: "not-needed" }, "2027-02-01");
  assert.equal(notNeeded.length, 1);
});

test("office/instructor script from entered facts only",
  () => {
    const script = L.accessPlanScript(base);
    assert.ok(script.includes("Extra time in exams"));
    assert.ok(script.includes("Biology 101"));
    assert.ok(script.includes("2027-03-01"));
    assert.ok(script.includes(
      "[Accessibility office or instructor name]"));
    assert.ok(script.includes("[Your full name]"));
    assert.ok(script.includes(
      "not included any diagnosis"));
    assert.ok(script.includes("only if the office"));
    const empty = L.accessPlanScript({});
    assert.ok(empty.includes("[support you need]"));
    assert.ok(empty.includes("[course or setting]"));
    assert.ok(empty.includes("[Add the date only"));
    assert.ok(!empty.includes("Biology"));
  });

test("secret/PII guard refuses and never stores", () => {
  for (const text of [
    "my password is hunter2xyz",
    "ssn 123-45-6789"
  ]) {
    const r = L.accessPlanAdd(null,
      { ...base, note: text }, { id: "s" });
    assert.equal(r.ok, false, text);
    assert.ok(r.reason.includes("will not store it"),
      text);
    assert.ok(!JSON.stringify(r.state)
      .includes(text.split(" ").at(-1)), text);
    const edited = L.accessPlanEdit(
      planned(), "a", { ...base, support: text });
    assert.equal(edited.ok, false, text);
    assert.equal(edited.state.plans[0].support,
      base.support);
    assert.ok(L.accessPlanSecretRisk(text), text);
  }
  assert.equal(L.accessPlanSecretRisk(
    "Extra time in exams"), null);
});

test("stored state is sanitised on re-read", () => {
  const dirty = { plans: [
    { id: "ok", ...base },
    { id: "bad", ...base,
      note: "password is hunter2xyz" },
    { id: "ok", ...base, support: "duplicate" },
    { id: "junk", ...base, status: "approved" },
    { id: "junk2", ...base, kind: "medical" }
  ] };
  const clean = L.accessPlanState(dirty);
  assert.deepEqual(clean.plans.map((p) => p.id),
    ["ok"]);
  assert.ok(!JSON.stringify(clean).includes("hunter2"));
  assert.deepEqual(L.accessPlanState(null),
    { plans: [] });
});

test("summary and note: honest, local, office decides",
  () => {
    const summary = L.accessPlanSummary(planned(),
      "2027-02-01");
    assert.ok(summary.includes(
      "Extra time in exams — Biology 101"));
    assert.ok(summary.includes("on this device only"));
    assert.ok(summary.includes("never a diagnosis"));
    const empty = L.accessPlanSummary(null);
    assert.ok(empty.includes("Nothing here yet"));
    const n = L.accessPlanNote();
    assert.ok(n.includes("thinking aid"));
    assert.ok(n.includes(
      "The accessibility office decides"));
    assert.ok(n.includes("no outcome is promised"));
    assert.ok(n.includes("nothing is sent"));
    assert.ok(n.includes("never paywalled"));
    assert.ok(n.includes("deletable"));
    assert.ok(n.includes("never a diagnosis,"));
    assert.ok(n.includes("medical record"));
  });

test("routing: explore door, personas, ask, no stealing",
  () => {
    assert.equal(L.doorForRoute("access-plan"),
      "explore");
    for (const profile of [null,
      { role: "student", level: "high_school" },
      { role: "student", level: "college" }]) {
      assert.ok(L.navForPersona(profile)
        .includes("access-plan"));
      assert.ok(L.doorItems(profile, "explore")
        .some((i) => i.route === "access-plan"));
    }
    for (const q of [
      "accessibility",
      "accessibility support",
      "disability support",
      "disability services",
      "accommodation letter",
      "exam accommodation",
      "accessibility office"
    ])
      assert.equal(L.askRoute(q).route, "access-plan", q);
    // Neighbouring questions are not stolen.
    assert.equal(L.askRoute("housing accommodation")
      .route, "marketplace-extras");
    assert.equal(L.askRoute(
      "housing safety accommodation letter").route,
      "housing-safety");
    assert.equal(L.askRoute("campus offices").route,
      "campus-offices");
    assert.equal(L.askRoute(
      "which office handles accessibility").route,
      "campus-offices");
    assert.equal(L.askRoute("crisis line").route,
      "wellbeing");
    assert.equal(L.askRoute(
      "crisis line accessibility").route,
      "wellbeing");
    assert.equal(L.askRoute("drop a course").route,
      "course-drop");
    assert.equal(L.askRoute(
      "drop a course accessibility").route,
      "course-drop");
  });

test("page wired: route, local state, guard, no sending",
  () => {
    assert.ok(app.includes("vAccessPlan"));
    assert.ok(app.includes(
      '"access-plan": vAccessPlan'));
    assert.ok(app.includes("cc-access-plan"));
    assert.ok(app.includes(
      "Accessibility Support Planner"));
    assert.ok(app.includes("will not store it"));
    assert.ok(app.includes("data-ap-action"));
    assert.ok(app.includes(
      "accessibility office decides"));
    assert.ok(app.includes("nothing is sent"));
    assert.ok(app.includes(
      "never a diagnosis, " +
      "medical record, or document contents"));
    assert.ok(!app.includes("cc-access-plan-send"));
    assert.ok(!app.includes('id="ap-diagnosis"'));
    assert.ok(!app.includes('id="ap-medical"'));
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
