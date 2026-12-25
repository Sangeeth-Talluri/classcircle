// v1.46 Financial Aid Appeal Planner: ask a college
// to look again, with your own facts in order. Up to
// 6 appeals, remaining gap, document readiness by name
// only, entered-deadline math, flags, ordered next
// steps, and a letter script from entered facts only.
// Secret/PII guard refuses password / API key / SSN
// shapes and never stores them; no invented deadlines,
// policies, amounts, or success rates; nothing sent.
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
const base = { college: "State University",
  type: "changed-circumstances", netCost: 20000,
  requestedAid: 5000, deadline: "2027-04-15",
  status: "drafting",
  docs: { "tax-return": true, "job-loss-proof": true },
  note: "A parent lost a job in January." };
function planned() {
  const r = L.aidAppealAdd(null, base, { id: "a" });
  assert.equal(r.ok, true);
  return r.state;
}
function add(state, input, id) {
  const r = L.aidAppealAdd(state, input, { id });
  assert.equal(r.ok, true, JSON.stringify(input));
  return r.state;
}

test("catalogues: types, statuses, docs, bounds", () => {
  assert.deepEqual(L.AID_APPEAL_TYPES,
    ["changed-circumstances", "competing-offer",
     "error-correction", "special-circumstance"]);
  assert.deepEqual(L.AID_APPEAL_STATUSES,
    ["drafting", "gathering-documents", "submitted",
     "waiting", "decision-received"]);
  assert.deepEqual(L.AID_APPEAL_DOCS,
    ["tax-return", "pay-stubs", "medical-bills",
     "job-loss-proof", "other-offer-letter",
     "household-change-proof"]);
  assert.equal(L.AID_APPEAL_MAX_APPEALS, 6);
  assert.equal(L.AID_APPEAL_MAX_COLLEGE, 80);
  assert.equal(L.AID_APPEAL_MAX_NOTE, 280);
  for (const t of L.AID_APPEAL_TYPES)
    assert.ok(L.AID_APPEAL_TYPE_LABELS[t], t);
  for (const s of L.AID_APPEAL_STATUSES)
    assert.ok(L.AID_APPEAL_STATUS_LABELS[s], s);
  for (const d of L.AID_APPEAL_DOCS)
    assert.ok(L.AID_APPEAL_DOC_LABELS[d], d);
});

test("add lands in the planner; edit and delete work",
  () => {
    let state = planned();
    assert.equal(state.appeals.length, 1);
    assert.equal(state.appeals[0].college,
      "State University");
    assert.equal(state.appeals[0].docs["tax-return"],
      true);
    assert.equal(state.appeals[0].docs["pay-stubs"],
      false);
    let r = L.aidAppealEdit(state, "a",
      { ...base, college: "City College",
        status: "submitted", netCost: "",
        requestedAid: null, deadline: "" });
    assert.equal(r.ok, true);
    state = r.state;
    assert.equal(state.appeals[0].college,
      "City College");
    assert.equal(state.appeals[0].netCost, null);
    assert.equal(state.appeals[0].deadline, "");
    r = L.aidAppealDelete(state, "a");
    assert.equal(r.ok, true);
    assert.equal(r.state.appeals.length, 0);
    assert.equal(L.aidAppealDelete(state, "nope").ok,
      false);
    assert.equal(L.aidAppealEdit(state, "nope", base)
      .ok, false);
  });

test("validation: college, enums, amounts, date, note",
  () => {
    for (const bad of [
      { college: "   " }, { college: "x".repeat(81) },
      { type: "please" }, { status: "sent" },
      { netCost: -1 }, { requestedAid: -5 },
      { netCost: "abc" }, { requestedAid: {} },
      { deadline: "April 15" },
      { deadline: "2027-02-30" },
      { deadline: "2027-13-01" },
      { docs: { passport: true } },
      { docs: ["passport"] },
      { note: "x".repeat(281) }
    ]) {
      const r = L.aidAppealAdd(null,
        { ...base, ...bad }, { id: "b" });
      assert.equal(r.ok, false, JSON.stringify(bad));
      assert.ok(r.reason, JSON.stringify(bad));
      assert.equal(r.state.appeals.length, 0);
    }
    // Optional amounts/deadline/note may stay blank.
    const ok = L.aidAppealAdd(null,
      { college: "City College", type: "error-correction",
        status: "drafting", netCost: "",
        requestedAid: "", deadline: "", note: "" },
      { id: "c" });
    assert.equal(ok.ok, true);
    assert.equal(ok.appeal.netCost, null);
    // Form strings and zero are accepted amounts.
    assert.equal(L.aidAppealAdd(null,
      { ...base, netCost: "20000", requestedAid: 0 },
      { id: "d" }).appeal.netCost, 20000);
    // Docs as an array are accepted too.
    assert.equal(L.aidAppealAdd(null,
      { ...base, docs: ["pay-stubs"] }, { id: "e" })
      .appeal.docs["pay-stubs"], true);
  });

test("bound: 6 appeals max, add then refuses", () => {
  let state = null;
  for (let i = 0; i < 6; i++)
    state = add(state,
      { ...base, college: "College " + i }, "n" + i);
  const over = L.aidAppealAdd(state,
    { ...base, college: "One too many" },
    { id: "over" });
  assert.equal(over.ok, false);
  assert.ok(over.reason.includes("6"));
  assert.equal(over.state.appeals.length, 6);
});

test("gap: net minus requested, unknown stays unknown",
  () => {
    const state = planned();
    const gap = L.aidAppealGap(state.appeals[0]);
    assert.equal(gap.known, true);
    assert.equal(gap.remainingGap, 15000);
    assert.ok(gap.label.includes("$15,000"));
    assert.ok(gap.label.includes("college decides"));
    for (const partial of [
      { ...base, netCost: null },
      { ...base, requestedAid: "" },
      { ...base, netCost: null, requestedAid: null }
    ]) {
      const g = L.aidAppealGap(partial);
      assert.equal(g.known, false);
      assert.equal(g.remainingGap, null);
      assert.ok(g.label.includes("unknown"));
    }
    const over = L.aidAppealGap(
      { ...base, netCost: 4000, requestedAid: 5000 });
    assert.equal(over.remainingGap, -1000);
  });

test("readiness: checklist count, toggle on and off",
  () => {
    let state = planned();
    let ready = L.aidAppealReadiness(state.appeals[0]);
    assert.equal(ready.readyCount, 2);
    assert.equal(ready.total, 6);
    assert.ok(ready.missing.includes("pay-stubs"));
    assert.ok(ready.note.includes(
      "check the college's own instructions"));
    let r = L.aidAppealToggleDoc(state, "a",
      "pay-stubs");
    assert.equal(r.ok, true);
    assert.equal(r.done, true);
    state = r.state;
    assert.equal(
      L.aidAppealReadiness(state.appeals[0])
        .readyCount, 3);
    r = L.aidAppealToggleDoc(state, "a", "pay-stubs");
    assert.equal(r.done, false);
    assert.equal(L.aidAppealToggleDoc(state, "a",
      "passport").ok, false);
    assert.equal(L.aidAppealToggleDoc(state, "nope",
      "pay-stubs").ok, false);
    assert.equal(L.aidAppealReadiness(
      { docs: {} }).label,
      "No documents marked ready yet");
  });

test("deadline: days only from the entered date", () => {
  const appeal = planned().appeals[0];
  assert.equal(
    L.aidAppealDaysToDeadline(appeal, "2027-04-15"),
    0);
  assert.equal(
    L.aidAppealDaysToDeadline(appeal, "2027-04-01"),
    14);
  assert.equal(
    L.aidAppealDaysToDeadline(appeal, "2027-04-20"),
    -5);
  assert.equal(L.aidAppealDaysToDeadline(
    { ...base, deadline: "" }, "2027-04-01"), null);
});

test("flags: competing offer, passed, submitted bare",
  () => {
    const competing = { ...base,
      type: "competing-offer",
      docs: { "tax-return": true } };
    let ids = L.aidAppealFlags(competing, "2027-04-01")
      .map((f) => f.id);
    assert.deepEqual(ids,
      ["competing-offer-missing-letter"]);
    ids = L.aidAppealFlags(
      { ...competing,
        docs: { "other-offer-letter": true } },
      "2027-04-01").map((f) => f.id);
    assert.deepEqual(ids, []);
    ids = L.aidAppealFlags(base, "2027-05-01")
      .map((f) => f.id);
    assert.deepEqual(ids, ["deadline-passed"]);
    // A received decision is not chased for deadline.
    ids = L.aidAppealFlags(
      { ...base, status: "decision-received" },
      "2027-05-01").map((f) => f.id);
    assert.deepEqual(ids, []);
    ids = L.aidAppealFlags(
      { ...base, status: "submitted", docs: {} },
      "2027-04-01").map((f) => f.id);
    assert.deepEqual(ids, ["submitted-no-documents"]);
    ids = L.aidAppealFlags(
      { ...base, netCost: 4000, requestedAid: 5000 },
      "2027-04-01").map((f) => f.id);
    assert.deepEqual(ids,
      ["requested-exceeds-net-cost"]);
  });

test("next steps: ordered from the appeal's own state",
  () => {
    const steps = L.aidAppealNextSteps(
      { ...base, type: "competing-offer", docs: {},
        deadline: "2027-04-15" }, "2027-04-01");
    assert.ok(steps[0].includes("deadline you entered"));
    assert.ok(steps[0].includes("14 days"));
    assert.ok(steps[1].includes("offer letter"));
    assert.ok(steps.at(-1).includes(
      "college's own channel yourself"));
    assert.ok(steps.at(-1).includes(
      "no outcome is promised"));
    const bare = L.aidAppealNextSteps(
      { ...base, netCost: null, requestedAid: null,
        deadline: "", docs: {} }, "2027-04-01");
    assert.ok(bare.some((s) =>
      s.includes("remaining gap is a real number")));
    assert.ok(bare.some((s) =>
      s.includes("will not invent one")));
    const waiting = L.aidAppealNextSteps(
      { ...base, status: "waiting" }, "2027-04-01");
    assert.ok(waiting.at(-1).includes(
      "nothing here was sent by ClassCircle"));
    const decided = L.aidAppealNextSteps(
      { ...base, status: "decision-received" },
      "2027-04-01");
    assert.ok(decided[0].includes("Record what"));
  });

test("script: only entered facts plus placeholders",
  () => {
    const script = L.aidAppealScript(
      planned().appeals[0]);
    assert.ok(script.includes(
      "Dear Financial Aid Office at State University"));
    assert.ok(script.includes(
      "A parent lost a job in January."));
    assert.ok(script.includes("$20,000 per year"));
    assert.ok(script.includes("$5,000 per year"));
    assert.ok(script.includes("tax return"));
    assert.ok(script.includes("job-loss proof"));
    assert.ok(script.includes("[Your full name]"));
    assert.ok(!script.includes("pay stubs"));
    const bare = L.aidAppealScript(
      { college: "City College",
        type: "special-circumstance", netCost: null,
        requestedAid: null, deadline: "",
        status: "drafting", docs: {}, note: "" });
    assert.ok(bare.includes(
      "[Describe what changed"));
    assert.ok(bare.includes("[amount] per year"));
    assert.ok(bare.includes(
      "[list the documents you can send]"));
    assert.ok(!/\$\d/.test(bare));
    assert.ok(!bare.toLowerCase().includes("guarantee"));
    assert.ok(!bare.toLowerCase().includes("%"));
  });

test("guard refuses secrets on add and edit, never stores",
  () => {
    const secrets = [
      "my password is hunter2xyz",
      "api_key = abcdef1234567890",
      "ssn 123-45-6789",
      "Authorization bearer abcdefghijklmnop1234"
    ];
    for (const text of secrets) {
      for (const input of [
        { ...base, college: text },
        { ...base, note: text }
      ]) {
        const r = L.aidAppealAdd(null, input,
          { id: "s" });
        assert.equal(r.ok, false, text);
        assert.ok(r.reason.includes("will not store it"),
          text);
        assert.equal(r.state.appeals.length, 0, text);
        assert.ok(!JSON.stringify(r.state).includes(
          text.split(" ").at(-1)), text);
      }
      const state = planned();
      const edited = L.aidAppealEdit(state, "a",
        { ...base, note: text });
      assert.equal(edited.ok, false, text);
      assert.ok(!JSON.stringify(edited.state)
        .includes(text.split(" ").at(-1)), text);
      assert.equal(edited.state.appeals[0].note,
        base.note);
      assert.ok(L.aidAppealSecretRisk(text), text);
    }
    // Ordinary appeal entries pass.
    assert.equal(L.aidAppealSecretRisk(
      "A parent lost a job in January."), null);
    assert.equal(L.aidAppealSecretRisk(
      "State University"), null);
  });

test("stored state is sanitised on re-read", () => {
  const dirty = { appeals: [
    { id: "ok", ...base },
    { id: "bad", ...base,
      note: "password is hunter2xyz" },
    { id: "ok", ...base, college: "duplicate" },
    { id: "junk", ...base, type: "please" },
    { id: "junk2", ...base, netCost: -3 }
  ] };
  const clean = L.aidAppealState(dirty);
  assert.deepEqual(clean.appeals.map((a) => a.id),
    ["ok"]);
  assert.ok(!JSON.stringify(clean).includes("hunter2"));
  assert.deepEqual(L.aidAppealState(null),
    { appeals: [] });
});

test("summary and note: honest, local, college decides",
  () => {
    const summary = L.aidAppealSummary(planned(),
      "2027-04-01");
    assert.ok(summary.includes(
      "State University — Changed circumstances"));
    assert.ok(summary.includes("$15,000"));
    assert.ok(summary.includes(
      "Documents marked ready: 2 of 6"));
    assert.ok(summary.includes(
      "Deadline you entered: 2027-04-15 " +
      "(14 days away)"));
    assert.ok(summary.includes("on this device only"));
    const empty = L.aidAppealSummary(null);
    assert.ok(empty.includes("Nothing here yet"));
    const n = L.aidAppealNote();
    assert.ok(n.includes("thinking aid"));
    assert.ok(n.includes("college decides"));
    assert.ok(n.includes("no outcome is promised"));
    assert.ok(n.includes("nothing is sent"));
    assert.ok(n.includes("no uploads"));
    assert.ok(n.includes("never invents"));
    assert.ok(n.includes("never paywalled"));
    assert.ok(n.includes("deletable"));
  });

test("routing: explore door, nav, ask without stealing",
  () => {
    assert.equal(L.doorForRoute("aid-appeal"),
      "explore");
    const items = L.doorItems(null, "explore");
    assert.ok(items.some(
      (i) => i.route === "aid-appeal"));
    for (const q of [
      "financial aid appeal",
      "how do I appeal my financial aid",
      "appeal my aid offer",
      "aid reconsideration",
      "reconsider my aid",
      "competing offer from another college",
      "negotiate financial aid",
      "ask for more aid",
      "help with my appeal letter"
    ])
      assert.equal(L.askRoute(q).route, "aid-appeal",
        q);
    assert.equal(L.askRoute("scholarship search")
      .route, "admissions");
    assert.equal(L.askRoute("financial aid comparison")
      .route, "admissions");
    assert.equal(L.askRoute("aid offer comparison")
      .route, "admissions");
    assert.equal(L.askRoute("help me budget").route,
      "money-companion");
    assert.equal(L.askRoute("safe to spend").route,
      "money-companion");
    assert.equal(L.askRoute("student loan payoff")
      .route, "money-companion");
    assert.equal(L.askRoute("net price calculator")
      .route, "admissions");
  });

test("page wired: route, local state, guard, no sending",
  () => {
    assert.ok(app.includes("vAidAppeal"));
    assert.ok(app.includes(
      '"aid-appeal": vAidAppeal'));
    assert.ok(app.includes("cc-aid-appeal"));
    assert.ok(app.includes(
      "Financial Aid Appeal Planner"));
    assert.ok(app.includes("will not store it"));
    assert.ok(app.includes("data-aid-doc"));
    assert.ok(app.includes("data-aid-form-doc"));
    assert.ok(app.includes("the college decides"));
    assert.ok(app.includes("nothing is sent"));
    assert.ok(app.includes("no uploads"));
    assert.ok(!app.includes("cc-aid-appeal-send"));
  });

test("version 1.46.0 in meta and asset refs", () => {
  assert.ok(index.includes(
    '<meta name="version" content="1.46.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 &&
    refs.every((r) => r === "?v=1.46.0"),
    refs.join(","));
  assert.ok(app.includes("v1.46.0"));
});
