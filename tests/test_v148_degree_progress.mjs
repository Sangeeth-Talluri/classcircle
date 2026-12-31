// v1.48 Degree Progress Planner: am I on track, from
// my own degree-audit numbers. Up to 16 requirement
// categories, remaining/percent arithmetic on entered
// numbers only, flags, ordered next steps, and an
// advisor script from entered facts only. Secret/PII
// guard refuses password / API key / SSN shapes and
// never stores them; no invented requirements or
// graduation guarantees; degree audit and advisor are
// the source of truth; nothing sent.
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
const base = { name: "Major core courses",
  kind: "major", creditsRequired: 60, creditsDone: 42,
  creditsInProgress: 9,
  note: "Capstone planned for spring." };
function planned() {
  const r = L.degreeProgressAdd(null, base, { id: "a" });
  assert.equal(r.ok, true);
  return r.state;
}
function add(state, input, id) {
  const r = L.degreeProgressAdd(state, input, { id });
  assert.equal(r.ok, true, JSON.stringify(input));
  return r.state;
}

test("catalogues: kinds and bounds", () => {
  assert.deepEqual(L.DEGREE_PROGRESS_KINDS,
    ["general-education", "major", "minor",
     "elective", "other"]);
  assert.equal(L.DEGREE_PROGRESS_MAX_CATEGORIES, 16);
  assert.equal(L.DEGREE_PROGRESS_MAX_NAME, 80);
  assert.equal(L.DEGREE_PROGRESS_MAX_NOTE, 280);
  assert.equal(L.DEGREE_PROGRESS_MAX_CREDITS, 200);
  for (const k of L.DEGREE_PROGRESS_KINDS)
    assert.ok(L.DEGREE_PROGRESS_KIND_LABELS[k], k);
});

test("add lands in the planner; edit and delete work",
  () => {
    let state = planned();
    assert.equal(state.categories.length, 1);
    assert.equal(state.categories[0].name,
      "Major core courses");
    let r = L.degreeProgressEdit(state, "a",
      { ...base, creditsDone: "51",
        creditsInProgress: 9, note: "" });
    assert.equal(r.ok, true);
    state = r.state;
    assert.equal(state.categories[0].creditsDone, 51);
    r = L.degreeProgressDelete(state, "a");
    assert.equal(r.ok, true);
    assert.equal(r.state.categories.length, 0);
    assert.equal(L.degreeProgressDelete(state, "nope")
      .ok, false);
    assert.equal(L.degreeProgressEdit(state, "nope",
      base).ok, false);
  });

test("validation: name, kind, credits, note", () => {
  for (const bad of [
    { name: "   " }, { name: "x".repeat(81) },
    { kind: "core" }, { kind: "" },
    { creditsRequired: -1 }, { creditsRequired: 201 },
    { creditsDone: "abc" }, { creditsDone: "" },
    { creditsInProgress: null },
    { creditsInProgress: {} },
    { note: "x".repeat(281) }
  ]) {
    const r = L.degreeProgressAdd(null,
      { ...base, ...bad }, { id: "b" });
    assert.equal(r.ok, false, JSON.stringify(bad));
    assert.ok(r.reason, JSON.stringify(bad));
    assert.equal(r.state.categories.length, 0);
  }
  const ok = L.degreeProgressAdd(null,
    { name: "Electives", kind: "elective",
      creditsRequired: 0, creditsDone: 0,
      creditsInProgress: 0, note: "" }, { id: "c" });
  assert.equal(ok.ok, true);
});

test("bounded list refuses the 17th category", () => {
  let state = null;
  for (let i = 0; i < 16; i++)
    state = add(state, { ...base, name: "Cat " + i },
      "c" + i);
  const r = L.degreeProgressAdd(state, base,
    { id: "extra" });
  assert.equal(r.ok, false);
  assert.ok(r.reason.includes("16"));
  assert.equal(r.state.categories.length, 16);
});

test("remaining and percent from entered numbers only",
  () => {
    const calc = L.degreeProgressCategory(base);
    assert.equal(calc.remainingCredits, 18);
    assert.equal(calc.remainingAfterInProgress, 9);
    assert.equal(calc.percentDone, 70);
    assert.equal(calc.status, "remaining");
    const covered = L.degreeProgressCategory(
      { ...base, creditsDone: 51 });
    assert.equal(covered.status,
      "covered-by-in-progress");
    assert.equal(covered.remainingAfterInProgress, 0);
    const complete = L.degreeProgressCategory(
      { ...base, creditsDone: 60,
        creditsInProgress: 0 });
    assert.equal(complete.status, "complete");
    assert.equal(complete.percentDone, 100);
    const zero = L.degreeProgressCategory(
      { ...base, creditsRequired: 0, creditsDone: 0,
        creditsInProgress: 0 });
    assert.equal(zero.status, "no-requirement-entered");
    assert.equal(zero.percentDone, null);
    assert.ok(zero.label.includes("unknown"));
    // Over-complete never goes negative.
    const over = L.degreeProgressCategory(
      { ...base, creditsDone: 66,
        creditsInProgress: 0 });
    assert.equal(over.remainingCredits, 0);
    assert.equal(over.percentDone, 110);
  });

test("totals sum entered numbers, labelled not an audit",
  () => {
    let state = planned();
    state = add(state, { name: "General education",
      kind: "general-education", creditsRequired: 42,
      creditsDone: 42, creditsInProgress: 0,
      note: "" }, "b");
    const totals = L.degreeProgressTotals(state);
    assert.equal(totals.creditsRequired, 102);
    assert.equal(totals.creditsDone, 84);
    assert.equal(totals.creditsInProgress, 9);
    assert.equal(totals.remainingAfterInProgress, 9);
    assert.equal(totals.percentDone, 82);
    assert.ok(totals.label.includes(
      "not an official audit"));
    assert.ok(L.degreeProgressTotals(null).label
      .includes("Nothing here yet"));
  });

test("flags: over-complete, excess in progress, no note",
  () => {
    const over = L.degreeProgressFlags(
      { ...base, creditsDone: 66,
        creditsInProgress: 0 });
    assert.deepEqual(over.map((f) => f.id),
      ["done-above-required"]);
    const excess = L.degreeProgressFlags(
      { ...base, creditsDone: 57 });
    assert.deepEqual(excess.map((f) => f.id),
      ["done-plus-in-progress-above"]);
    const noNote = L.degreeProgressFlags(
      { ...base, note: "" });
    assert.deepEqual(noNote.map((f) => f.id),
      ["remaining-no-note"]);
    assert.deepEqual(L.degreeProgressFlags(base), []);
  });

test("next steps are ordered and honest", () => {
  const remaining = L.degreeProgressNextSteps(
    { ...base, note: "" });
  assert.ok(remaining[0].includes("Write the plan"));
  assert.ok(remaining.at(-1).includes(
    "no outcome is promised"));
  const covered = L.degreeProgressNextSteps(
    { ...base, creditsDone: 51 });
  assert.ok(covered[0].includes("Finish"));
  const complete = L.degreeProgressNextSteps(
    { ...base, creditsDone: 60,
      creditsInProgress: 0 });
  assert.ok(complete[0].includes(
    "official degree audit"));
  const zero = L.degreeProgressNextSteps(
    { ...base, creditsRequired: 0, creditsDone: 0,
      creditsInProgress: 0 });
  assert.ok(zero[0].includes("will not invent"));
});

test("advisor script from entered facts only", () => {
  const script = L.degreeProgressScript(planned());
  assert.ok(script.includes(
    "Major core courses (major): 42 of 60"));
  assert.ok(script.includes("9 remaining"));
  assert.ok(script.includes("[Your full name]"));
  assert.ok(script.includes("only if the college asks"));
  const empty = L.degreeProgressScript(null);
  assert.ok(empty.includes("[copy each category"));
  assert.ok(!empty.includes("Major core"));
});

test("secret/PII guard refuses and never stores", () => {
  for (const text of [
    "my password is hunter2xyz",
    "ssn 123-45-6789"
  ]) {
    const r = L.degreeProgressAdd(null,
      { ...base, note: text }, { id: "s" });
    assert.equal(r.ok, false, text);
    assert.ok(r.reason.includes("will not store it"),
      text);
    assert.ok(!JSON.stringify(r.state)
      .includes(text.split(" ").at(-1)), text);
    const edited = L.degreeProgressEdit(planned(), "a",
      { ...base, name: text });
    assert.equal(edited.ok, false, text);
    assert.equal(edited.state.categories[0].name,
      base.name);
    assert.ok(L.degreeProgressSecretRisk(text), text);
  }
  assert.equal(L.degreeProgressSecretRisk(
    "Major core courses"), null);
});

test("stored state is sanitised on re-read", () => {
  const dirty = { categories: [
    { id: "ok", ...base },
    { id: "bad", ...base,
      note: "password is hunter2xyz" },
    { id: "ok", ...base, name: "duplicate" },
    { id: "junk", ...base, kind: "core" },
    { id: "junk2", ...base, creditsDone: 999 }
  ] };
  const clean = L.degreeProgressState(dirty);
  assert.deepEqual(clean.categories.map((c) => c.id),
    ["ok"]);
  assert.ok(!JSON.stringify(clean).includes("hunter2"));
  assert.deepEqual(L.degreeProgressState(null),
    { categories: [] });
});

test("summary and note: honest, local, audit decides",
  () => {
    const summary = L.degreeProgressSummary(planned());
    assert.ok(summary.includes(
      "Major core courses — Major"));
    assert.ok(summary.includes("9 credits remaining"));
    assert.ok(summary.includes("on this device only"));
    const empty = L.degreeProgressSummary(null);
    assert.ok(empty.includes("Nothing here yet"));
    const n = L.degreeProgressNote();
    assert.ok(n.includes("thinking aid"));
    assert.ok(n.includes("source of truth"));
    assert.ok(n.includes("no graduation outcome"));
    assert.ok(n.includes("nothing is sent"));
    assert.ok(n.includes("never invents"));
    assert.ok(n.includes("never paywalled"));
    assert.ok(n.includes("deletable"));
  });

test("routing: learn door, nav, ask without stealing",
  () => {
    assert.equal(L.doorForRoute("degree-progress"),
      "learn");
    const items = L.doorItems(null, "learn");
    assert.ok(items.some(
      (i) => i.route === "degree-progress"));
    for (const q of [
      "degree progress",
      "am i on track to graduate",
      "how many credits do i have left",
      "credits remaining",
      "graduation requirements",
      "remaining requirements"
    ])
      assert.equal(L.askRoute(q).route,
        "degree-progress", q);
    assert.equal(L.askRoute("should i switch majors")
      .route, "major-fit");
    assert.equal(L.askRoute("register for classes")
      .route, "registration");
    assert.equal(L.askRoute("transfer credit")
      .route, "transfer-credit");
    assert.equal(L.askRoute("appeal my financial aid")
      .route, "aid-appeal");
  });

test("page wired: route, local state, guard, no sending",
  () => {
    assert.ok(app.includes("vDegreeProgress"));
    assert.ok(app.includes(
      '"degree-progress": vDegreeProgress'));
    assert.ok(app.includes("cc-degree-progress"));
    assert.ok(app.includes("Degree Progress Planner"));
    assert.ok(app.includes("will not store it"));
    assert.ok(app.includes("data-dp-action"));
    assert.ok(app.includes("source of truth"));
    assert.ok(app.includes("nothing is sent"));
    assert.ok(!app.includes("cc-degree-progress-send"));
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
