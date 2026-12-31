// v1.51 Graduate School Application Planner: track
// programs from my own entered facts. Up to 8
// programs, remaining yearly cost from entered cost
// minus entered funding only, checklist readiness,
// flags, ordered next steps, and an advisor or
// recommender script from entered facts only.
// Secret/PII guard refuses password / API key / SSN
// shapes and never stores them; no invented
// programs, deadlines, requirements, or funding;
// the program decides; nothing sent.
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
const base = { name: "MS in Computer Science",
  school: "Example University", term: "Fall term",
  kind: "masters", status: "exploring",
  fundingType: "fellowship", deadline: "2027-03-01",
  estimatedYearlyCost: 40000, fundingAmount: 10000,
  checks: { "read-program-page": true }, note: "" };
function planned() {
  const r = L.gradSchoolAdd(null, base, { id: "a" });
  assert.equal(r.ok, true);
  return r.state;
}
function add(state, input, id) {
  const r = L.gradSchoolAdd(state, input, { id });
  assert.equal(r.ok, true, JSON.stringify(input));
  return r.state;
}

test("catalogues: kinds, statuses, funding, bounds", () => {
  assert.deepEqual(L.GRAD_SCHOOL_KINDS,
    ["masters", "phd", "professional", "certificate",
     "other"]);
  assert.deepEqual(L.GRAD_SCHOOL_STATUSES,
    ["exploring", "application-started", "submitted",
     "interview", "accepted", "waitlisted", "declined",
     "not-going"]);
  assert.deepEqual(L.GRAD_SCHOOL_FUNDING_TYPES,
    ["unknown", "fellowship", "assistantship",
     "employer", "self-funded", "other"]);
  assert.deepEqual(L.GRAD_SCHOOL_CHECKS,
    ["read-program-page", "eligibility-checked",
     "transcripts-ready", "letters-requested",
     "statement-draft-ready", "funding-checked"]);
  assert.equal(L.GRAD_SCHOOL_MAX_PROGRAMS, 8);
  assert.equal(L.GRAD_SCHOOL_MAX_NAME, 80);
  assert.equal(L.GRAD_SCHOOL_MAX_SCHOOL, 80);
  assert.equal(L.GRAD_SCHOOL_MAX_TERM, 40);
  assert.equal(L.GRAD_SCHOOL_MAX_NOTE, 280);
  for (const k of L.GRAD_SCHOOL_KINDS)
    assert.ok(L.GRAD_SCHOOL_KIND_LABELS[k], k);
  for (const s of L.GRAD_SCHOOL_STATUSES)
    assert.ok(L.GRAD_SCHOOL_STATUS_LABELS[s], s);
  for (const f of L.GRAD_SCHOOL_FUNDING_TYPES)
    assert.ok(L.GRAD_SCHOOL_FUNDING_LABELS[f], f);
  for (const c of L.GRAD_SCHOOL_CHECKS)
    assert.ok(L.GRAD_SCHOOL_CHECK_LABELS[c], c);
});

test("add lands in planner; edit, toggle, delete work",
  () => {
    let state = planned();
    assert.equal(state.programs.length, 1);
    assert.equal(state.programs[0].name,
      "MS in Computer Science");
    let r = L.gradSchoolEdit(state, "a",
      { ...base, status: "application-started",
        fundingAmount: "12000", note: "Ask advisor." });
    assert.equal(r.ok, true);
    state = r.state;
    assert.equal(state.programs[0].fundingAmount, 12000);
    r = L.gradSchoolToggleCheck(state, "a",
      "eligibility-checked");
    assert.equal(r.ok, true);
    assert.equal(r.done, true);
    state = r.state;
    assert.equal(state.programs[0]
      .checks["eligibility-checked"], true);
    assert.equal(L.gradSchoolToggleCheck(
      state, "a", "upload-transcript").ok, false);
    r = L.gradSchoolDelete(state, "a");
    assert.equal(r.ok, true);
    assert.equal(r.state.programs.length, 0);
    assert.equal(L.gradSchoolDelete(state, "nope").ok,
      false);
    assert.equal(L.gradSchoolEdit(state, "nope", base).ok,
      false);
  });

test("validation: name, kind, status, amounts, date",
  () => {
    for (const bad of [
      { name: "   " }, { name: "x".repeat(81) },
      { school: "x".repeat(81) },
      { term: "x".repeat(41) },
      { kind: "ms" }, { status: "applied" },
      { fundingType: "grant" },
      { deadline: "2027-02-30" },
      { deadline: "soon" },
      { estimatedYearlyCost: -1 },
      { estimatedYearlyCost: "abc" },
      { fundingAmount: -5 },
      { fundingAmount: "lots" },
      { checks: ["upload-transcript"] },
      { checks: { "upload-transcript": true } },
      { note: "x".repeat(281) }
    ]) {
      const r = L.gradSchoolAdd(null,
        { ...base, ...bad }, { id: "b" });
      assert.equal(r.ok, false, JSON.stringify(bad));
      assert.ok(r.reason, JSON.stringify(bad));
      assert.equal(r.state.programs.length, 0);
    }
    const ok = L.gradSchoolAdd(null,
      { name: "PhD program", school: "", term: "",
        kind: "phd", status: "exploring",
        fundingType: "unknown", deadline: "",
        estimatedYearlyCost: "", fundingAmount: "",
        checks: [], note: "" },
      { id: "c" });
    assert.equal(ok.ok, true);
    assert.equal(ok.program.estimatedYearlyCost, null);
    assert.equal(ok.program.fundingAmount, null);
  });

test("bounded list refuses the 9th program", () => {
  let state = null;
  for (let i = 0; i < 8; i++)
    state = add(state, { ...base, name: "P " + i },
      "p" + i);
  const r = L.gradSchoolAdd(state, base, { id: "extra" });
  assert.equal(r.ok, false);
  assert.ok(r.reason.includes("8"));
  assert.equal(r.state.programs.length, 8);
});

test("remaining cost only when both amounts entered",
  () => {
    const known = L.gradSchoolRemainingCost(base);
    assert.equal(known.known, true);
    assert.equal(known.remainingCost, 30000);
    assert.ok(known.label.includes("$30,000"));
    for (const entry of [
      { ...base, estimatedYearlyCost: null },
      { ...base, fundingAmount: null },
      { ...base, estimatedYearlyCost: "",
        fundingAmount: "" },
      {}
    ]) {
      const r = L.gradSchoolRemainingCost(entry);
      assert.equal(r.known, false);
      assert.equal(r.remainingCost, null);
      assert.ok(r.label.includes("Unknown stays"));
    }
    const zero = L.gradSchoolRemainingCost(
      { ...base, fundingAmount: 40000 });
    assert.equal(zero.known, true);
    assert.equal(zero.remainingCost, 0);
  });

test("readiness is only the checklist count", () => {
  const r = L.gradSchoolReadiness(base);
  assert.equal(r.readyCount, 1);
  assert.equal(r.total, 6);
  assert.ok(r.missing.includes("eligibility-checked"));
  assert.ok(r.note.includes("only your checklist"));
  assert.ok(r.note.includes("does not mean a program"));
  const none = L.gradSchoolReadiness(
    { ...base, checks: {} });
  assert.equal(none.readyCount, 0);
  assert.ok(none.label.includes("No checks"));
});

test("deadline math only from entered date", () => {
  assert.equal(L.gradSchoolDaysToDeadline(
    base, "2027-02-01"), 28);
  assert.equal(L.gradSchoolDaysToDeadline(
    base, "2027-03-02"), -1);
  assert.equal(L.gradSchoolDaysToDeadline(
    { ...base, deadline: "" }, "2027-02-01"), null);
  assert.equal(L.gradSchoolDaysToDeadline(
    { ...base, deadline: "junk" }, "2027-02-01"),
    null);
});

test("flags: deadline, submitted, funding, overfunded",
  () => {
    const passed = L.gradSchoolFlags(base, "2027-03-02");
    assert.deepEqual(passed.map((f) => f.id),
      ["deadline-passed"]);
    const submitted = L.gradSchoolFlags(
      { ...base, status: "submitted", checks: {} },
      "2027-02-01");
    assert.deepEqual(submitted.map((f) => f.id),
      ["not-read-program-page", "no-eligibility-check"]);
    const accepted = L.gradSchoolFlags(
      { ...base, status: "accepted",
        fundingType: "unknown", fundingAmount: null },
      "2027-02-01");
    assert.deepEqual(accepted.map((f) => f.id),
      ["accepted-funding-unknown"]);
    const over = L.gradSchoolFlags(
      { ...base, fundingAmount: 45000 }, "2027-02-01");
    assert.deepEqual(over.map((f) => f.id),
      ["funding-above-cost"]);
    assert.deepEqual(L.gradSchoolFlags(
      { ...base, status: "accepted" }, "2027-02-01"), []);
    assert.deepEqual(L.gradSchoolFlags(
      { ...base, status: "submitted",
        checks: { "read-program-page": true,
          "eligibility-checked": true } },
      "2027-02-01"), []);
  });

test("next steps are ordered and honest", () => {
  const exploring = L.gradSchoolNextSteps(base,
    "2027-02-01");
  assert.ok(exploring[0].includes(
    "Work backwards from the deadline"));
  assert.ok(exploring.at(-1).includes(
    "no outcome is promised"));
  const passed = L.gradSchoolNextSteps(base,
    "2027-03-02");
  assert.ok(passed[0].includes("has passed"));
  const submitted = L.gradSchoolNextSteps(
    { ...base, status: "submitted", checks: {} },
    "2027-02-01");
  assert.ok(submitted[0].includes("Read the program"));
  assert.ok(submitted.at(-1).includes("nothing here"));
  const accepted = L.gradSchoolNextSteps(
    { ...base, status: "accepted",
      fundingType: "unknown", fundingAmount: null },
    "2027-02-01");
  assert.ok(accepted.some((s) =>
    s.includes("Confirm the funding")));
  assert.ok(accepted.at(-1).includes("Thank anyone"));
  const interview = L.gradSchoolNextSteps(
    { ...base, status: "interview" }, "2027-02-01");
  assert.ok(interview[0].includes("will not invent"));
  const waitlisted = L.gradSchoolNextSteps(
    { ...base, status: "waitlisted" }, "2027-02-01");
  assert.equal(waitlisted.length, 1);
  const notGoing = L.gradSchoolNextSteps(
    { ...base, status: "not-going" }, "2027-02-01");
  assert.equal(notGoing.length, 1);
});

test("advisor script from entered facts only", () => {
  const script = L.gradSchoolScript(base);
  assert.ok(script.includes("MS in Computer Science"));
  assert.ok(script.includes("Example University"));
  assert.ok(script.includes("$30,000"));
  assert.ok(script.includes(
    "[Advisor or recommender name]"));
  assert.ok(script.includes("[Your full name]"));
  assert.ok(script.includes("only if the program"));
  const empty = L.gradSchoolScript({});
  assert.ok(empty.includes("[program name]"));
  assert.ok(empty.includes("[Add the amounts only"));
  assert.ok(!empty.includes("Computer Science"));
});

test("secret/PII guard refuses and never stores", () => {
  for (const text of [
    "my password is hunter2xyz",
    "ssn 123-45-6789"
  ]) {
    const r = L.gradSchoolAdd(null,
      { ...base, note: text }, { id: "s" });
    assert.equal(r.ok, false, text);
    assert.ok(r.reason.includes("will not store it"),
      text);
    assert.ok(!JSON.stringify(r.state)
      .includes(text.split(" ").at(-1)), text);
    const edited = L.gradSchoolEdit(
      planned(), "a", { ...base, name: text });
    assert.equal(edited.ok, false, text);
    assert.equal(edited.state.programs[0].name,
      base.name);
    assert.ok(L.gradSchoolSecretRisk(text), text);
  }
  assert.equal(L.gradSchoolSecretRisk(
    "MS in Computer Science"), null);
});

test("stored state is sanitised on re-read", () => {
  const dirty = { programs: [
    { id: "ok", ...base },
    { id: "bad", ...base,
      note: "password is hunter2xyz" },
    { id: "ok", ...base, name: "duplicate" },
    { id: "junk", ...base, status: "applied" },
    { id: "junk2", ...base, fundingAmount: -1 }
  ] };
  const clean = L.gradSchoolState(dirty);
  assert.deepEqual(clean.programs.map((p) => p.id),
    ["ok"]);
  assert.ok(!JSON.stringify(clean).includes("hunter2"));
  assert.deepEqual(L.gradSchoolState(null),
    { programs: [] });
});

test("summary and note: honest, local, program decides",
  () => {
    const summary = L.gradSchoolSummary(planned(),
      "2027-02-01");
    assert.ok(summary.includes(
      "MS in Computer Science — Example"));
    assert.ok(summary.includes("$30,000"));
    assert.ok(summary.includes("on this device only"));
    const empty = L.gradSchoolSummary(null);
    assert.ok(empty.includes("Nothing here yet"));
    const n = L.gradSchoolNote();
    assert.ok(n.includes("thinking aid"));
    assert.ok(n.includes("The program decides"));
    assert.ok(n.includes("no outcome is promised"));
    assert.ok(n.includes("nothing is sent"));
    assert.ok(n.includes("never paywalled"));
    assert.ok(n.includes("deletable"));
  });

test("routing: explore door, personas, ask, no stealing",
  () => {
    assert.equal(L.doorForRoute("grad-school"),
      "explore");
    const guestItems = L.doorItems(null, "explore");
    assert.ok(guestItems.some(
      (i) => i.route === "grad-school"));
    assert.ok(L.navForPersona(null)
      .includes("grad-school"));
    assert.ok(L.navForPersona(
      { role: "student", level: "college" })
      .includes("grad-school"));
    assert.ok(!L.navForPersona(
      { role: "student", level: "high_school" })
      .includes("grad-school"));
    assert.ok(!L.doorItems(
      { role: "student", level: "high_school" },
      "explore").some((i) => i.route === "grad-school"));
    for (const q of [
      "grad school",
      "graduate school",
      "graduate program",
      "phd program",
      "masters program",
      "apply to grad school"
    ])
      assert.equal(L.askRoute(q).route, "grad-school", q);
    assert.equal(L.askRoute("scholarship").route,
      "admissions");
    assert.equal(L.askRoute("apply to college").route,
      "colleges");
    assert.equal(L.askRoute("college admission").route,
      "colleges");
    assert.equal(L.askRoute("internship").route,
      "career");
    assert.equal(L.askRoute("undergraduate research")
      .route, "research-opportunities");
    assert.equal(L.askRoute("research opportunity")
      .route, "research-opportunities");
    assert.equal(L.askRoute("am i on track to graduate")
      .route, "degree-progress");
  });

test("page wired: route, local state, guard, no sending",
  () => {
    assert.ok(app.includes("vGradSchool"));
    assert.ok(app.includes(
      '"grad-school": vGradSchool'));
    assert.ok(app.includes("cc-grad-school"));
    assert.ok(app.includes(
      "Graduate School Application Planner"));
    assert.ok(app.includes("will not store it"));
    assert.ok(app.includes("data-gs-action"));
    assert.ok(app.includes("The program decides") ||
      app.includes("the program decides"));
    assert.ok(app.includes("nothing is sent"));
    assert.ok(!app.includes("cc-grad-school-send"));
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
