// v1.49 Study Abroad Planner: compare programs from
// my own entered facts. Up to 6 programs, remaining
// cost from entered amounts only, checklist readiness,
// flags, ordered next steps, and an advisor script
// from entered facts only. Secret/PII guard refuses
// password / API key / SSN shapes and never stores
// them; no invented programs, deadlines, costs, or
// credit rules; college and program decide; nothing
// sent.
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
const base = { program: "Spring exchange program",
  place: "Example City", term: "Spring term",
  kind: "semester", status: "exploring",
  deadline: "2027-03-01", estimatedCost: 12000,
  aidAmount: 3000, credits: 12,
  checks: { "advisor-meeting": true }, note: "" };
function planned() {
  const r = L.studyAbroadAdd(null, base, { id: "a" });
  assert.equal(r.ok, true);
  return r.state;
}
function add(state, input, id) {
  const r = L.studyAbroadAdd(state, input, { id });
  assert.equal(r.ok, true, JSON.stringify(input));
  return r.state;
}

test("catalogues: kinds, statuses, checks, bounds", () => {
  assert.deepEqual(L.STUDY_ABROAD_KINDS,
    ["semester", "summer", "year", "short-term",
     "other"]);
  assert.deepEqual(L.STUDY_ABROAD_STATUSES,
    ["exploring", "advisor-meeting",
     "application-started", "submitted", "accepted",
     "not-going"]);
  assert.equal(L.STUDY_ABROAD_CHECKS.length, 6);
  assert.equal(L.STUDY_ABROAD_MAX_PROGRAMS, 6);
  assert.equal(L.STUDY_ABROAD_MAX_PROGRAM, 80);
  assert.equal(L.STUDY_ABROAD_MAX_PLACE, 80);
  assert.equal(L.STUDY_ABROAD_MAX_TERM, 40);
  assert.equal(L.STUDY_ABROAD_MAX_NOTE, 280);
  assert.equal(L.STUDY_ABROAD_MAX_CREDITS, 30);
  for (const k of L.STUDY_ABROAD_KINDS)
    assert.ok(L.STUDY_ABROAD_KIND_LABELS[k], k);
  for (const s of L.STUDY_ABROAD_STATUSES)
    assert.ok(L.STUDY_ABROAD_STATUS_LABELS[s], s);
  for (const c of L.STUDY_ABROAD_CHECKS)
    assert.ok(L.STUDY_ABROAD_CHECK_LABELS[c], c);
});

test("add lands in planner; edit, toggle, delete work",
  () => {
    let state = planned();
    assert.equal(state.programs.length, 1);
    assert.equal(state.programs[0].program,
      "Spring exchange program");
    let r = L.studyAbroadEdit(state, "a",
      { ...base, status: "application-started",
        estimatedCost: "12500", note: "Ask advisor." });
    assert.equal(r.ok, true);
    state = r.state;
    assert.equal(state.programs[0].estimatedCost, 12500);
    r = L.studyAbroadToggleCheck(state, "a",
      "course-approval");
    assert.equal(r.ok, true);
    assert.equal(r.done, true);
    state = r.state;
    assert.equal(
      state.programs[0].checks["course-approval"], true);
    assert.equal(L.studyAbroadToggleCheck(state, "a",
      "upload-passport").ok, false);
    r = L.studyAbroadDelete(state, "a");
    assert.equal(r.ok, true);
    assert.equal(r.state.programs.length, 0);
    assert.equal(L.studyAbroadDelete(state, "nope")
      .ok, false);
    assert.equal(L.studyAbroadEdit(state, "nope", base)
      .ok, false);
  });

test("validation: program, kind, status, amounts, date",
  () => {
    for (const bad of [
      { program: "   " }, { program: "x".repeat(81) },
      { place: "x".repeat(81) },
      { term: "x".repeat(41) },
      { kind: "term" }, { status: "applied" },
      { deadline: "2027-02-30" },
      { deadline: "soon" },
      { estimatedCost: -1 }, { aidAmount: "abc" },
      { credits: 31 }, { credits: -1 },
      { checks: ["upload-passport"] },
      { checks: { "upload-passport": true } },
      { note: "x".repeat(281) }
    ]) {
      const r = L.studyAbroadAdd(null,
        { ...base, ...bad }, { id: "b" });
      assert.equal(r.ok, false, JSON.stringify(bad));
      assert.ok(r.reason, JSON.stringify(bad));
      assert.equal(r.state.programs.length, 0);
    }
    const ok = L.studyAbroadAdd(null,
      { program: "Summer program", place: "", term: "",
        kind: "summer", status: "exploring",
        deadline: "", estimatedCost: "",
        aidAmount: null, credits: "", checks: [],
        note: "" }, { id: "c" });
    assert.equal(ok.ok, true);
    assert.equal(ok.program.estimatedCost, null);
    assert.equal(ok.program.credits, null);
  });

test("bounded list refuses the 7th program", () => {
  let state = null;
  for (let i = 0; i < 6; i++)
    state = add(state, { ...base, program: "P " + i },
      "p" + i);
  const r = L.studyAbroadAdd(state, base,
    { id: "extra" });
  assert.equal(r.ok, false);
  assert.ok(r.reason.includes("6"));
  assert.equal(r.state.programs.length, 6);
});

test("remaining cost from entered amounts only", () => {
  const known = L.studyAbroadRemainingCost(base);
  assert.equal(known.known, true);
  assert.equal(known.remainingCost, 9000);
  assert.ok(known.label.includes("$9,000"));
  assert.ok(known.label.includes("no outcome"));
  for (const partial of [
    { ...base, estimatedCost: null },
    { ...base, aidAmount: "" },
    { ...base, estimatedCost: null, aidAmount: null }
  ]) {
    const r = L.studyAbroadRemainingCost(partial);
    assert.equal(r.known, false);
    assert.equal(r.remainingCost, null);
    assert.ok(r.label.includes("unknown"));
  }
  const over = L.studyAbroadRemainingCost(
    { ...base, aidAmount: 13000 });
  assert.equal(over.remainingCost, -1000);
});

test("readiness is only the checklist count", () => {
  const r = L.studyAbroadReadiness(base);
  assert.equal(r.readyCount, 1);
  assert.equal(r.total, 6);
  assert.ok(r.missing.includes("course-approval"));
  assert.ok(r.note.includes("only your checklist"));
  const none = L.studyAbroadReadiness(
    { ...base, checks: {} });
  assert.equal(none.readyCount, 0);
  assert.ok(none.label.includes("No checks"));
});

test("deadline math only from entered date", () => {
  assert.equal(L.studyAbroadDaysToDeadline(base,
    "2027-02-01"), 28);
  assert.equal(L.studyAbroadDaysToDeadline(base,
    "2027-03-02"), -1);
  assert.equal(L.studyAbroadDaysToDeadline(
    { ...base, deadline: "" }, "2027-02-01"), null);
  assert.equal(L.studyAbroadDaysToDeadline(
    { ...base, deadline: "junk" }, "2027-02-01"), null);
});

test("flags: deadline, approval, aid, accepted money",
  () => {
    const passed = L.studyAbroadFlags(base,
      "2027-03-02");
    assert.deepEqual(passed.map((f) => f.id),
      ["deadline-passed"]);
    const submitted = L.studyAbroadFlags(
      { ...base, status: "submitted" }, "2027-02-01");
    assert.deepEqual(submitted.map((f) => f.id),
      ["no-course-approval"]);
    const over = L.studyAbroadFlags(
      { ...base, aidAmount: 13000 }, "2027-02-01");
    assert.deepEqual(over.map((f) => f.id),
      ["aid-above-cost"]);
    const accepted = L.studyAbroadFlags(
      { ...base, status: "accepted",
        checks: { "course-approval": true } },
      "2027-02-01");
    assert.deepEqual(accepted.map((f) => f.id),
      ["accepted-money-unchecked"]);
    assert.deepEqual(L.studyAbroadFlags(
      { ...base, status: "accepted",
        checks: { "course-approval": true,
          "budget-reviewed": true,
          "aid-checked": true } }, "2027-02-01"), []);
  });

test("next steps are ordered and honest", () => {
  const exploring = L.studyAbroadNextSteps(base,
    "2027-02-01");
  assert.ok(exploring[0].includes(
    "Work backwards from the deadline"));
  assert.ok(exploring.at(-1).includes(
    "no outcome is promised"));
  const passed = L.studyAbroadNextSteps(base,
    "2027-03-02");
  assert.ok(passed[0].includes("has passed"));
  const submitted = L.studyAbroadNextSteps(
    { ...base, status: "submitted" }, "2027-02-01");
  assert.ok(submitted[0].includes("course approval"));
  assert.ok(submitted.at(-1).includes("nothing here"));
  const accepted = L.studyAbroadNextSteps(
    { ...base, status: "accepted",
      checks: { "course-approval": true } },
    "2027-02-01");
  assert.ok(accepted.some((s) =>
    s.includes("Review the budget")));
  assert.ok(accepted.at(-1).includes("Thank anyone"));
  const notGoing = L.studyAbroadNextSteps(
    { ...base, status: "not-going" }, "2027-02-01");
  assert.equal(notGoing.length, 1);
});

test("advisor script from entered facts only", () => {
  const script = L.studyAbroadScript(base);
  assert.ok(script.includes("Spring exchange program"));
  assert.ok(script.includes("Example City"));
  assert.ok(script.includes("$9,000"));
  assert.ok(script.includes("12 credits"));
  assert.ok(script.includes("[Your full name]"));
  assert.ok(script.includes("only if the college asks"));
  const empty = L.studyAbroadScript({});
  assert.ok(empty.includes("[program name]"));
  assert.ok(empty.includes("[Add the estimated"));
  assert.ok(!empty.includes("Spring exchange"));
});

test("secret/PII guard refuses and never stores", () => {
  for (const text of [
    "my password is hunter2xyz",
    "ssn 123-45-6789"
  ]) {
    const r = L.studyAbroadAdd(null,
      { ...base, note: text }, { id: "s" });
    assert.equal(r.ok, false, text);
    assert.ok(r.reason.includes("will not store it"),
      text);
    assert.ok(!JSON.stringify(r.state)
      .includes(text.split(" ").at(-1)), text);
    const edited = L.studyAbroadEdit(planned(), "a",
      { ...base, program: text });
    assert.equal(edited.ok, false, text);
    assert.equal(edited.state.programs[0].program,
      base.program);
    assert.ok(L.studyAbroadSecretRisk(text), text);
  }
  assert.equal(L.studyAbroadSecretRisk(
    "Spring exchange program"), null);
});

test("stored state is sanitised on re-read", () => {
  const dirty = { programs: [
    { id: "ok", ...base },
    { id: "bad", ...base,
      note: "password is hunter2xyz" },
    { id: "ok", ...base, program: "duplicate" },
    { id: "junk", ...base, status: "applied" },
    { id: "junk2", ...base, credits: 99 }
  ] };
  const clean = L.studyAbroadState(dirty);
  assert.deepEqual(clean.programs.map((p) => p.id),
    ["ok"]);
  assert.ok(!JSON.stringify(clean).includes("hunter2"));
  assert.deepEqual(L.studyAbroadState(null),
    { programs: [] });
});

test("summary and note: honest, local, college decides",
  () => {
    const summary = L.studyAbroadSummary(planned(),
      "2027-02-01");
    assert.ok(summary.includes(
      "Spring exchange program — Example City"));
    assert.ok(summary.includes("$9,000"));
    assert.ok(summary.includes("on this device only"));
    const empty = L.studyAbroadSummary(null);
    assert.ok(empty.includes("Nothing here yet"));
    const n = L.studyAbroadNote();
    assert.ok(n.includes("thinking aid"));
    assert.ok(n.includes("college and"));
    assert.ok(n.includes("no outcome is promised"));
    assert.ok(n.includes("nothing is sent"));
    assert.ok(n.includes("never"));
    assert.ok(n.includes("never paywalled"));
    assert.ok(n.includes("deletable"));
    assert.ok(n.includes("passport number"));
  });

test("routing: explore door, nav, ask without stealing",
  () => {
    assert.equal(L.doorForRoute("study-abroad"),
      "explore");
    const items = L.doorItems(null, "explore");
    assert.ok(items.some(
      (i) => i.route === "study-abroad"));
    for (const q of [
      "study abroad",
      "semester abroad",
      "summer abroad",
      "exchange program",
      "study overseas"
    ])
      assert.equal(L.askRoute(q).route,
        "study-abroad", q);
    assert.equal(L.askRoute("transfer credit").route,
      "transfer-credit");
    assert.equal(L.askRoute("degree progress").route,
      "degree-progress");
    assert.equal(L.askRoute("register for classes")
      .route, "registration");
    assert.equal(L.askRoute("appeal my financial aid")
      .route, "aid-appeal");
  });

test("page wired: route, local state, guard, no sending",
  () => {
    assert.ok(app.includes("vStudyAbroad"));
    assert.ok(app.includes(
      '"study-abroad": vStudyAbroad'));
    assert.ok(app.includes("cc-study-abroad"));
    assert.ok(app.includes("Study Abroad Planner"));
    assert.ok(app.includes("will not store it"));
    assert.ok(app.includes("data-sa-action"));
    assert.ok(app.includes("college and program"));
    assert.ok(app.includes("nothing is sent"));
    assert.ok(!app.includes("cc-study-abroad-send"));
  });

test("version 1.52.0 in meta and asset refs", () => {
  assert.ok(index.includes(
    '<meta name="version" content="1.52.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 &&
    refs.every((r) => r === "?v=1.52.0"),
    refs.join(","));
  assert.ok(app.includes("v1.52.0"));
});
