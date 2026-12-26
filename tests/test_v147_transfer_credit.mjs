// v1.47 Transfer Credit Planner: track courses you
// hope will transfer, with your own facts in order.
// Up to 20 courses, credit totals by status, document
// readiness by name only, flags, ordered next steps,
// and a registrar/advisor script from entered facts
// only. Secret/PII guard refuses password / API key /
// SSN shapes and never stores them; no invented
// transfer policies, deadlines, or guarantees; the
// receiving college decides; nothing sent.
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
const base = { course: "BIO 101 General Biology",
  whereTaken: "City College", credits: 4, grade: "A",
  targetRequirement: "Natural science requirement",
  status: "under-review",
  docs: { "official-transcript": true,
    "course-syllabus": true },
  note: "Sent the syllabus in November." };
function planned() {
  const r = L.transferCreditAdd(null, base, { id: "a" });
  assert.equal(r.ok, true);
  return r.state;
}
function add(state, input, id) {
  const r = L.transferCreditAdd(state, input, { id });
  assert.equal(r.ok, true, JSON.stringify(input));
  return r.state;
}

test("catalogues: grades, statuses, docs, bounds", () => {
  assert.deepEqual(L.TRANSFER_CREDIT_GRADES,
    ["A", "B", "C", "D", "F", "pass-fail",
     "in-progress", "not-yet"]);
  assert.deepEqual(L.TRANSFER_CREDIT_STATUSES,
    ["planned", "taken", "transcript-sent",
     "under-review", "accepted-as-elective",
     "accepted-for-requirement", "not-accepted"]);
  assert.deepEqual(L.TRANSFER_CREDIT_DOCS,
    ["official-transcript", "course-syllabus",
     "course-description", "catalog-page"]);
  assert.equal(L.TRANSFER_CREDIT_MAX_COURSES, 20);
  assert.equal(L.TRANSFER_CREDIT_MAX_COURSE, 80);
  assert.equal(L.TRANSFER_CREDIT_MAX_WHERE, 80);
  assert.equal(L.TRANSFER_CREDIT_MAX_TARGET, 80);
  assert.equal(L.TRANSFER_CREDIT_MAX_NOTE, 280);
  assert.equal(L.TRANSFER_CREDIT_MAX_CREDITS, 6);
  for (const g of L.TRANSFER_CREDIT_GRADES)
    assert.ok(L.TRANSFER_CREDIT_GRADE_LABELS[g], g);
  for (const s of L.TRANSFER_CREDIT_STATUSES)
    assert.ok(L.TRANSFER_CREDIT_STATUS_LABELS[s], s);
  for (const d of L.TRANSFER_CREDIT_DOCS)
    assert.ok(L.TRANSFER_CREDIT_DOC_LABELS[d], d);
});

test("add lands in the planner; edit and delete work",
  () => {
    let state = planned();
    assert.equal(state.courses.length, 1);
    assert.equal(state.courses[0].course,
      "BIO 101 General Biology");
    assert.equal(state.courses[0]
      .docs["official-transcript"], true);
    assert.equal(state.courses[0]
      .docs["catalog-page"], false);
    let r = L.transferCreditEdit(state, "a",
      { ...base, course: "CHEM 101",
        status: "accepted-as-elective", credits: "3",
        targetRequirement: "", note: "" });
    assert.equal(r.ok, true);
    state = r.state;
    assert.equal(state.courses[0].course, "CHEM 101");
    assert.equal(state.courses[0].credits, 3);
    assert.equal(state.courses[0].targetRequirement,
      "");
    r = L.transferCreditDelete(state, "a");
    assert.equal(r.ok, true);
    assert.equal(r.state.courses.length, 0);
    assert.equal(L.transferCreditDelete(state, "nope")
      .ok, false);
    assert.equal(L.transferCreditEdit(state, "nope",
      base).ok, false);
  });

test("validation: course, where, credits, enums, note",
  () => {
    for (const bad of [
      { course: "   " }, { course: "x".repeat(81) },
      { whereTaken: "   " },
      { whereTaken: "x".repeat(81) },
      { credits: -1 }, { credits: 7 },
      { credits: "abc" }, { credits: "" },
      { credits: null }, { credits: {} },
      { grade: "A+" }, { grade: "" },
      { status: "accepted" }, { status: "" },
      { targetRequirement: "x".repeat(81) },
      { docs: { passport: true } },
      { docs: ["passport"] },
      { note: "x".repeat(281) }
    ]) {
      const r = L.transferCreditAdd(null,
        { ...base, ...bad }, { id: "b" });
      assert.equal(r.ok, false, JSON.stringify(bad));
      assert.ok(r.reason, JSON.stringify(bad));
      assert.equal(r.state.courses.length, 0);
    }
    // Target requirement and note may stay blank;
    // 0 and 6 credits and form strings are accepted.
    const ok = L.transferCreditAdd(null,
      { course: "HIST 101", whereTaken: "City College",
        credits: 0, grade: "not-yet", status: "planned",
        targetRequirement: "", note: "" },
      { id: "c" });
    assert.equal(ok.ok, true);
    assert.equal(ok.course.credits, 0);
    assert.equal(L.transferCreditAdd(null,
      { ...base, credits: "6" }, { id: "d" })
      .course.credits, 6);
    // Docs as an array are accepted too.
    assert.equal(L.transferCreditAdd(null,
      { ...base, docs: ["catalog-page"] }, { id: "e" })
      .course.docs["catalog-page"], true);
  });

test("bound: 20 courses max, add then refuses", () => {
  let state = null;
  for (let i = 0; i < 20; i++)
    state = add(state,
      { ...base, course: "Course " + i }, "n" + i);
  const over = L.transferCreditAdd(state,
    { ...base, course: "One too many" },
    { id: "over" });
  assert.equal(over.ok, false);
  assert.ok(over.reason.includes("20"));
  assert.equal(over.state.courses.length, 20);
});

test("totals: credits by status, accepted combined",
  () => {
    let state = planned(); // 4 under review
    state = add(state, { ...base, course: "ENG 101",
      credits: 3, status: "accepted-as-elective" },
      "b");
    state = add(state, { ...base, course: "MATH 151",
      credits: 4,
      status: "accepted-for-requirement" }, "c");
    state = add(state, { ...base, course: "PE 100",
      credits: 1, status: "not-accepted",
      note: "College said no." }, "d");
    state = add(state, { ...base, course: "ART 101",
      credits: 2.5, status: "planned",
      grade: "not-yet" }, "e");
    const t = L.transferCreditTotals(state);
    assert.equal(t.acceptedCredits, 7);
    assert.equal(t.acceptedElectiveCredits, 3);
    assert.equal(t.acceptedRequirementCredits, 4);
    assert.equal(t.underReviewCredits, 4);
    assert.equal(t.notAcceptedCredits, 1);
    assert.equal(t.byStatus.planned, 2.5);
    assert.equal(t.totalCredits, 14.5);
    assert.equal(t.courseCount, 5);
    assert.ok(t.label.includes("7 credits"));
    assert.ok(t.label.includes(
      "receiving college decides"));
    assert.ok(t.label.includes("not a prediction"));
    const empty = L.transferCreditTotals(null);
    assert.equal(empty.acceptedCredits, 0);
    assert.equal(empty.totalCredits, 0);
  });

test("readiness: checklist count, toggle on and off",
  () => {
    let state = planned();
    let ready = L.transferCreditReadiness(
      state.courses[0]);
    assert.equal(ready.readyCount, 2);
    assert.equal(ready.total, 4);
    assert.ok(ready.missing.includes("catalog-page"));
    assert.ok(ready.note.includes(
      "receiving college's own instructions"));
    let r = L.transferCreditToggleDoc(state, "a",
      "catalog-page");
    assert.equal(r.ok, true);
    assert.equal(r.done, true);
    state = r.state;
    assert.equal(
      L.transferCreditReadiness(state.courses[0])
        .readyCount, 3);
    r = L.transferCreditToggleDoc(state, "a",
      "catalog-page");
    assert.equal(r.done, false);
    assert.equal(L.transferCreditToggleDoc(state, "a",
      "passport").ok, false);
    assert.equal(L.transferCreditToggleDoc(state,
      "nope", "catalog-page").ok, false);
    assert.equal(L.transferCreditReadiness(
      { docs: {} }).label,
      "No documents marked ready yet");
  });

test("flags: accepted bare, in-progress, no-note", () => {
  let ids = L.transferCreditFlags(
    { ...base, status: "accepted-as-elective",
      docs: { "course-syllabus": true } })
    .map((f) => f.id);
  assert.deepEqual(ids, ["accepted-no-transcript"]);
  ids = L.transferCreditFlags(
    { ...base,
      status: "accepted-for-requirement" })
    .map((f) => f.id);
  assert.deepEqual(ids, []);
  ids = L.transferCreditFlags(
    { ...base, grade: "in-progress",
      status: "accepted-for-requirement" })
    .map((f) => f.id);
  assert.deepEqual(ids, ["in-progress-accepted"]);
  ids = L.transferCreditFlags(
    { ...base, status: "not-accepted", note: "" })
    .map((f) => f.id);
  assert.deepEqual(ids, ["not-accepted-no-note"]);
  ids = L.transferCreditFlags(
    { ...base, status: "not-accepted",
      note: "Registrar said it does not count." })
    .map((f) => f.id);
  assert.deepEqual(ids, []);
  // Both accepted flags can fire together, in order.
  ids = L.transferCreditFlags(
    { ...base, grade: "in-progress",
      status: "accepted-as-elective", docs: {} })
    .map((f) => f.id);
  assert.deepEqual(ids,
    ["accepted-no-transcript", "in-progress-accepted"]);
});

test("next steps: ordered from the course's own state",
  () => {
    const steps = L.transferCreditNextSteps(
      { ...base, grade: "not-yet", status: "planned",
        docs: {} });
    assert.ok(steps[0].includes(
      "Before you rely on"));
    assert.ok(steps[0].includes(
      "Natural science requirement"));
    assert.ok(steps.at(-1).includes(
      "receiving college decides"));
    assert.ok(steps.at(-1).includes(
      "no outcome is promised"));
    const waiting = L.transferCreditNextSteps(base);
    assert.ok(waiting.at(-1).includes(
      "nothing here was sent by ClassCircle"));
    const accepted = L.transferCreditNextSteps(
      { ...base, status: "accepted-as-elective",
        docs: {} });
    assert.ok(accepted[0].includes(
      "official transcript"));
    assert.ok(accepted.at(-1).includes(
      "where the accepted credit landed"));
    const refused = L.transferCreditNextSteps(
      { ...base, status: "not-accepted", note: "" });
    assert.ok(refused[0].includes(
      "Record what the receiving college decided"));
    assert.ok(refused.some((s) =>
      s.includes("Ask your advisor")));
    const bare = L.transferCreditNextSteps(
      { ...base, targetRequirement: "",
        status: "taken", docs: {} });
    assert.ok(bare.some((s) =>
      s.includes("unknown stays unknown")));
    assert.ok(bare.some((s) =>
      s.includes("Order an official transcript")));
  });

test("script: only entered facts plus placeholders",
  () => {
    const script = L.transferCreditScript(
      planned().courses[0]);
    assert.ok(script.includes(
      "BIO 101 General Biology"));
    assert.ok(script.includes("at City College"));
    assert.ok(script.includes("4 credits"));
    assert.ok(script.includes("grade: A"));
    assert.ok(script.includes(
      "Natural science requirement"));
    assert.ok(script.includes("official transcript"));
    assert.ok(script.includes("course syllabus"));
    assert.ok(script.includes("[Your full name]"));
    assert.ok(!script.includes("catalog page"));
    const bare = L.transferCreditScript(
      { course: "HIST 101", whereTaken: "",
        credits: null, grade: "not-yet",
        targetRequirement: "", status: "planned",
        docs: {}, note: "" });
    assert.ok(bare.includes("[where you took it]"));
    assert.ok(bare.includes("[number] credits"));
    assert.ok(bare.includes(
      "[list the documents you can send]"));
    assert.ok(!bare.toLowerCase().includes("guarantee"));
    assert.ok(!bare.toLowerCase().includes("%"));
  });

test("guard refuses secrets on add and edit, never stores",
  () => {
    const secrets = [
      "my password is hunter2xyz",
      "api_key = abcdef1234567890",
      "ssn 123-45-6789",
      "Authorization bearer abcdef1234567890xyz"
    ];
    for (const text of secrets) {
      for (const input of [
        { ...base, course: text },
        { ...base, whereTaken: text },
        { ...base, targetRequirement: text },
        { ...base, note: text }
      ]) {
        const r = L.transferCreditAdd(null, input,
          { id: "s" });
        assert.equal(r.ok, false, text);
        assert.ok(r.reason.includes("will not store it"),
          text);
        assert.equal(r.state.courses.length, 0, text);
        assert.ok(!JSON.stringify(r.state).includes(
          text.split(" ").at(-1)), text);
      }
      const state = planned();
      const edited = L.transferCreditEdit(state, "a",
        { ...base, note: text });
      assert.equal(edited.ok, false, text);
      assert.ok(!JSON.stringify(edited.state)
        .includes(text.split(" ").at(-1)), text);
      assert.equal(edited.state.courses[0].note,
        base.note);
      assert.ok(L.transferCreditSecretRisk(text), text);
    }
    // Ordinary course entries pass.
    assert.equal(L.transferCreditSecretRisk(
      "BIO 101 General Biology"), null);
    assert.equal(L.transferCreditSecretRisk(
      "City College"), null);
  });

test("stored state is sanitised on re-read", () => {
  const dirty = { courses: [
    { id: "ok", ...base },
    { id: "bad", ...base,
      note: "password is hunter2xyz" },
    { id: "ok", ...base, course: "duplicate" },
    { id: "junk", ...base, grade: "A+" },
    { id: "junk2", ...base, credits: 9 }
  ] };
  const clean = L.transferCreditState(dirty);
  assert.deepEqual(clean.courses.map((c) => c.id),
    ["ok"]);
  assert.ok(!JSON.stringify(clean).includes("hunter2"));
  assert.deepEqual(L.transferCreditState(null),
    { courses: [] });
});

test("summary and note: honest, local, college decides",
  () => {
    const summary = L.transferCreditSummary(planned());
    assert.ok(summary.includes(
      "BIO 101 General Biology — 4 credits at " +
      "City College"));
    assert.ok(summary.includes("Under review: 4"));
    assert.ok(summary.includes(
      "Documents marked ready: 2 of 4"));
    assert.ok(summary.includes("on this device only"));
    const empty = L.transferCreditSummary(null);
    assert.ok(empty.includes("Nothing here yet"));
    const n = L.transferCreditNote();
    assert.ok(n.includes("thinking aid"));
    assert.ok(n.includes("receiving college decides"));
    assert.ok(n.includes("no outcome is promised"));
    assert.ok(n.includes("nothing is sent"));
    assert.ok(n.includes("no uploads"));
    assert.ok(n.includes("never invents"));
    assert.ok(n.includes("never paywalled"));
    assert.ok(n.includes("deletable"));
  });

test("routing: explore door, nav, ask without stealing",
  () => {
    assert.equal(L.doorForRoute("transfer-credit"),
      "explore");
    const items = L.doorItems(null, "explore");
    assert.ok(items.some(
      (i) => i.route === "transfer-credit"));
    for (const q of [
      "transfer credit",
      "will my credits transfer",
      "transfer courses from another college",
      "credit evaluation",
      "will this course transfer",
      "how do I transfer my credits"
    ])
      assert.equal(L.askRoute(q).route,
        "transfer-credit", q);
    assert.equal(L.askRoute("register for classes")
      .route, "registration");
    assert.equal(L.askRoute("registration planner")
      .route, "registration");
    assert.equal(L.askRoute("scholarship search")
      .route, "admissions");
    assert.equal(L.askRoute("financial aid comparison")
      .route, "admissions");
    assert.equal(L.askRoute("appeal my financial aid")
      .route, "aid-appeal");
    assert.equal(L.askRoute("competing offer")
      .route, "aid-appeal");
  });

test("page wired: route, local state, guard, no sending",
  () => {
    assert.ok(app.includes("vTransferCredit"));
    assert.ok(app.includes(
      '"transfer-credit": vTransferCredit'));
    assert.ok(app.includes("cc-transfer-credit"));
    assert.ok(app.includes("Transfer Credit Planner"));
    assert.ok(app.includes("will not store it"));
    assert.ok(app.includes("data-tc-doc"));
    assert.ok(app.includes("data-tc-form-doc"));
    assert.ok(app.includes(
      "the receiving college decides"));
    assert.ok(app.includes("nothing is sent"));
    assert.ok(app.includes("no uploads"));
    assert.ok(!app.includes("cc-transfer-credit-send"));
  });

test("version 1.47.0 in meta and asset refs", () => {
  assert.ok(index.includes(
    '<meta name="version" content="1.47.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 &&
    refs.every((r) => r === "?v=1.47.0"),
    refs.join(","));
  assert.ok(app.includes("v1.47.0"));
});
