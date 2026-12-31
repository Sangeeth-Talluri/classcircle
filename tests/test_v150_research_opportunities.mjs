// v1.50 Research Opportunity Planner: track labs and
// programs from my own entered facts. Up to 8
// opportunities, weekly load from entered accepted
// hours only, checklist readiness, flags, ordered
// next steps, and an introduction script from entered
// facts only. Secret/PII guard refuses password / API
// key / SSN shapes and never stores them; no invented
// labs, deadlines, eligibility rules, or pay terms;
// lab, program, and college decide; nothing sent.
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
const base = { title: "Water quality lab role",
  lab: "Example department lab", term: "Spring term",
  kind: "faculty-lab", status: "exploring",
  compensation: "unknown", deadline: "2027-03-01",
  hoursPerWeek: 8,
  checks: { "read-posting": true }, note: "" };
function planned() {
  const r = L.researchOpportunityAdd(null, base,
    { id: "a" });
  assert.equal(r.ok, true);
  return r.state;
}
function add(state, input, id) {
  const r = L.researchOpportunityAdd(state, input,
    { id });
  assert.equal(r.ok, true, JSON.stringify(input));
  return r.state;
}

test("catalogues: kinds, statuses, checks, bounds", () => {
  assert.deepEqual(L.RESEARCH_OPP_KINDS,
    ["faculty-lab", "summer-program", "course-based",
     "independent", "other"]);
  assert.deepEqual(L.RESEARCH_OPP_STATUSES,
    ["exploring", "reading", "reaching-out",
     "application-started", "submitted", "accepted",
     "not-going"]);
  assert.deepEqual(L.RESEARCH_OPP_COMPENSATION,
    ["unknown", "paid", "stipend", "course-credit",
     "unpaid", "other"]);
  assert.equal(L.RESEARCH_OPP_CHECKS.length, 6);
  assert.equal(L.RESEARCH_OPP_MAX_OPPORTUNITIES, 8);
  assert.equal(L.RESEARCH_OPP_MAX_TITLE, 80);
  assert.equal(L.RESEARCH_OPP_MAX_LAB, 80);
  assert.equal(L.RESEARCH_OPP_MAX_TERM, 40);
  assert.equal(L.RESEARCH_OPP_MAX_NOTE, 280);
  assert.equal(L.RESEARCH_OPP_MAX_HOURS, 40);
  for (const k of L.RESEARCH_OPP_KINDS)
    assert.ok(L.RESEARCH_OPP_KIND_LABELS[k], k);
  for (const s of L.RESEARCH_OPP_STATUSES)
    assert.ok(L.RESEARCH_OPP_STATUS_LABELS[s], s);
  for (const c of L.RESEARCH_OPP_COMPENSATION)
    assert.ok(L.RESEARCH_OPP_COMPENSATION_LABELS[c], c);
  for (const c of L.RESEARCH_OPP_CHECKS)
    assert.ok(L.RESEARCH_OPP_CHECK_LABELS[c], c);
});

test("add lands in planner; edit, toggle, delete work",
  () => {
    let state = planned();
    assert.equal(state.opportunities.length, 1);
    assert.equal(state.opportunities[0].title,
      "Water quality lab role");
    let r = L.researchOpportunityEdit(state, "a",
      { ...base, status: "application-started",
        hoursPerWeek: "10", note: "Ask mentor." });
    assert.equal(r.ok, true);
    state = r.state;
    assert.equal(state.opportunities[0].hoursPerWeek,
      10);
    r = L.researchOpportunityToggleCheck(state, "a",
      "eligibility-checked");
    assert.equal(r.ok, true);
    assert.equal(r.done, true);
    state = r.state;
    assert.equal(state.opportunities[0]
      .checks["eligibility-checked"], true);
    assert.equal(L.researchOpportunityToggleCheck(
      state, "a", "upload-cv").ok, false);
    r = L.researchOpportunityDelete(state, "a");
    assert.equal(r.ok, true);
    assert.equal(r.state.opportunities.length, 0);
    assert.equal(L.researchOpportunityDelete(state,
      "nope").ok, false);
    assert.equal(L.researchOpportunityEdit(state,
      "nope", base).ok, false);
  });

test("validation: title, kind, status, hours, date",
  () => {
    for (const bad of [
      { title: "   " }, { title: "x".repeat(81) },
      { lab: "x".repeat(81) },
      { term: "x".repeat(41) },
      { kind: "lab" }, { status: "applied" },
      { compensation: "salary" },
      { deadline: "2027-02-30" },
      { deadline: "soon" },
      { hoursPerWeek: 41 }, { hoursPerWeek: -1 },
      { hoursPerWeek: "abc" },
      { checks: ["upload-cv"] },
      { checks: { "upload-cv": true } },
      { note: "x".repeat(281) }
    ]) {
      const r = L.researchOpportunityAdd(null,
        { ...base, ...bad }, { id: "b" });
      assert.equal(r.ok, false, JSON.stringify(bad));
      assert.ok(r.reason, JSON.stringify(bad));
      assert.equal(r.state.opportunities.length, 0);
    }
    const ok = L.researchOpportunityAdd(null,
      { title: "Summer program", lab: "", term: "",
        kind: "summer-program", status: "exploring",
        compensation: "unknown", deadline: "",
        hoursPerWeek: "", checks: [], note: "" },
      { id: "c" });
    assert.equal(ok.ok, true);
    assert.equal(ok.opportunity.hoursPerWeek, null);
  });

test("bounded list refuses the 9th opportunity", () => {
  let state = null;
  for (let i = 0; i < 8; i++)
    state = add(state, { ...base, title: "R " + i },
      "r" + i);
  const r = L.researchOpportunityAdd(state, base,
    { id: "extra" });
  assert.equal(r.ok, false);
  assert.ok(r.reason.includes("8"));
  assert.equal(r.state.opportunities.length, 8);
});

test("weekly load from entered accepted hours only",
  () => {
    let state = planned();
    let load = L.researchOpportunityWeeklyLoad(state);
    assert.equal(load.acceptedCount, 0);
    assert.equal(load.knownHours, 0);
    assert.ok(load.label.includes("Nothing is " +
      "estimated"));
    state = add(state,
      { ...base, title: "Accepted lab",
        status: "accepted", hoursPerWeek: 6 }, "b");
    state = add(state,
      { ...base, title: "Accepted program",
        status: "accepted", hoursPerWeek: "" }, "c");
    load = L.researchOpportunityWeeklyLoad(state);
    assert.equal(load.acceptedCount, 2);
    assert.equal(load.knownHours, 6);
    assert.equal(load.unknownCount, 1);
    assert.ok(load.label.includes("6 hours"));
    assert.ok(load.label.includes("Unknown stays"));
  });

test("readiness is only the checklist count", () => {
  const r = L.researchOpportunityReadiness(base);
  assert.equal(r.readyCount, 1);
  assert.equal(r.total, 6);
  assert.ok(r.missing.includes("eligibility-checked"));
  assert.ok(r.note.includes("only your checklist"));
  const none = L.researchOpportunityReadiness(
    { ...base, checks: {} });
  assert.equal(none.readyCount, 0);
  assert.ok(none.label.includes("No checks"));
});

test("deadline math only from entered date", () => {
  assert.equal(L.researchOpportunityDaysToDeadline(
    base, "2027-02-01"), 28);
  assert.equal(L.researchOpportunityDaysToDeadline(
    base, "2027-03-02"), -1);
  assert.equal(L.researchOpportunityDaysToDeadline(
    { ...base, deadline: "" }, "2027-02-01"), null);
  assert.equal(L.researchOpportunityDaysToDeadline(
    { ...base, deadline: "junk" }, "2027-02-01"),
    null);
});

test("flags: deadline, posting, eligibility, terms",
  () => {
    const passed = L.researchOpportunityFlags(base,
      "2027-03-02");
    assert.deepEqual(passed.map((f) => f.id),
      ["deadline-passed"]);
    const unread = L.researchOpportunityFlags(
      { ...base, status: "reaching-out", checks: {} },
      "2027-02-01");
    assert.deepEqual(unread.map((f) => f.id),
      ["not-read-posting"]);
    const submitted = L.researchOpportunityFlags(
      { ...base, status: "submitted" }, "2027-02-01");
    assert.deepEqual(submitted.map((f) => f.id),
      ["no-eligibility-check"]);
    const accepted = L.researchOpportunityFlags(
      { ...base, status: "accepted",
        checks: { "read-posting": true,
          "eligibility-checked": true } },
      "2027-02-01");
    assert.deepEqual(accepted.map((f) => f.id),
      ["accepted-terms-unknown"]);
    assert.deepEqual(L.researchOpportunityFlags(
      { ...base, status: "accepted",
        compensation: "stipend",
        checks: { "read-posting": true,
          "eligibility-checked": true } },
      "2027-02-01"), []);
  });

test("next steps are ordered and honest", () => {
  const exploring = L.researchOpportunityNextSteps(
    base, "2027-02-01");
  assert.ok(exploring[0].includes(
    "Work backwards from the deadline"));
  assert.ok(exploring.at(-1).includes(
    "no outcome is promised"));
  const passed = L.researchOpportunityNextSteps(base,
    "2027-03-02");
  assert.ok(passed[0].includes("has passed"));
  const submitted = L.researchOpportunityNextSteps(
    { ...base, status: "submitted" }, "2027-02-01");
  assert.ok(submitted[0].includes("requirements"));
  assert.ok(submitted.at(-1).includes("nothing here"));
  const accepted = L.researchOpportunityNextSteps(
    { ...base, status: "accepted",
      checks: { "read-posting": true,
        "eligibility-checked": true } },
    "2027-02-01");
  assert.ok(accepted.some((s) =>
    s.includes("Confirm hours per week")));
  assert.ok(accepted.at(-1).includes("Thank anyone"));
  const notGoing = L.researchOpportunityNextSteps(
    { ...base, status: "not-going" }, "2027-02-01");
  assert.equal(notGoing.length, 1);
});

test("introduction script from entered facts only",
  () => {
    const script = L.researchOpportunityScript(base);
    assert.ok(script.includes("Water quality lab"));
    assert.ok(script.includes("Example department"));
    assert.ok(script.includes("8 hours per week"));
    assert.ok(script.includes(
      "[Professor or mentor name]"));
    assert.ok(script.includes("[Your full name]"));
    assert.ok(script.includes("only if the college"));
    const empty = L.researchOpportunityScript({});
    assert.ok(empty.includes("[opportunity title]"));
    assert.ok(empty.includes("[Add the number only"));
    assert.ok(!empty.includes("Water quality"));
  });

test("secret/PII guard refuses and never stores", () => {
  for (const text of [
    "my password is hunter2xyz",
    "ssn 123-45-6789"
  ]) {
    const r = L.researchOpportunityAdd(null,
      { ...base, note: text }, { id: "s" });
    assert.equal(r.ok, false, text);
    assert.ok(r.reason.includes("will not store it"),
      text);
    assert.ok(!JSON.stringify(r.state)
      .includes(text.split(" ").at(-1)), text);
    const edited = L.researchOpportunityEdit(
      planned(), "a", { ...base, title: text });
    assert.equal(edited.ok, false, text);
    assert.equal(edited.state.opportunities[0].title,
      base.title);
    assert.ok(L.researchOpportunitySecretRisk(text),
      text);
  }
  assert.equal(L.researchOpportunitySecretRisk(
    "Water quality lab role"), null);
});

test("stored state is sanitised on re-read", () => {
  const dirty = { opportunities: [
    { id: "ok", ...base },
    { id: "bad", ...base,
      note: "password is hunter2xyz" },
    { id: "ok", ...base, title: "duplicate" },
    { id: "junk", ...base, status: "applied" },
    { id: "junk2", ...base, hoursPerWeek: 99 }
  ] };
  const clean = L.researchOpportunityState(dirty);
  assert.deepEqual(clean.opportunities.map((p) => p.id),
    ["ok"]);
  assert.ok(!JSON.stringify(clean).includes("hunter2"));
  assert.deepEqual(L.researchOpportunityState(null),
    { opportunities: [] });
});

test("summary and note: honest, local, lab decides",
  () => {
    const summary = L.researchOpportunitySummary(
      planned(), "2027-02-01");
    assert.ok(summary.includes(
      "Water quality lab role — Example"));
    assert.ok(summary.includes("8"));
    assert.ok(summary.includes("on this device only"));
    const empty = L.researchOpportunitySummary(null);
    assert.ok(empty.includes("Nothing here yet"));
    const n = L.researchOpportunityNote();
    assert.ok(n.includes("thinking aid"));
    assert.ok(n.includes("lab, program, and"));
    assert.ok(n.includes("no outcome is promised"));
    assert.ok(n.includes("nothing is sent"));
    assert.ok(n.includes("never paywalled"));
    assert.ok(n.includes("deletable"));
  });

test("routing: explore door, nav, ask without stealing",
  () => {
    assert.equal(
      L.doorForRoute("research-opportunities"),
      "explore");
    const items = L.doorItems(null, "explore");
    assert.ok(items.some(
      (i) => i.route === "research-opportunities"));
    for (const q of [
      "research opportunity",
      "undergraduate research",
      "research lab",
      "join a lab",
      "research position"
    ])
      assert.equal(L.askRoute(q).route,
        "research-opportunities", q);
    assert.equal(L.askRoute("research internship")
      .route, "career");
    assert.equal(L.askRoute("internship").route,
      "career");
    assert.equal(L.askRoute("office hours").route,
      "office-hours");
    assert.equal(L.askRoute("study abroad").route,
      "study-abroad");
  });

test("page wired: route, local state, guard, no sending",
  () => {
    assert.ok(app.includes("vResearchOpportunities"));
    assert.ok(app.includes(
      '"research-opportunities": ' +
      "vResearchOpportunities"));
    assert.ok(app.includes("cc-research-opportunities"));
    assert.ok(app.includes(
      "Research Opportunity Planner"));
    assert.ok(app.includes("will not store it"));
    assert.ok(app.includes("data-ro-action"));
    assert.ok(app.includes("lab, program, and college"));
    assert.ok(app.includes("nothing is sent"));
    assert.ok(!app.includes(
      "cc-research-opportunities-send"));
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
