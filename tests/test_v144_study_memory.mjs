// v1.44 Study Memory Inbox: capture quick notes,
// weekly review promotes durable items and archives
// done ones with a simple log — local-only page.
// Secret/PII guard refuses password / API key / SSN
// shapes and never stores them; nothing is sent.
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
const at = "2026-12-23T12:00:00.000Z";
const note = { category: "class",
  text: "Quiz moved to Friday", course: "Bio 101" };
function captured() {
  const r = L.studyMemoryCapture(null, note,
    { id: "a", at });
  assert.equal(r.ok, true);
  return r.state;
}

test("catalogues: categories, statuses, bounds", () => {
  assert.deepEqual(L.STUDY_MEMORY_CATEGORIES,
    ["class", "deadline", "idea", "question"]);
  assert.deepEqual(L.STUDY_MEMORY_STATUSES,
    ["inbox", "active", "archived"]);
  assert.equal(L.STUDY_MEMORY_MAX_ITEMS, 50);
  assert.equal(L.STUDY_MEMORY_MAX_TEXT, 280);
  for (const c of L.STUDY_MEMORY_CATEGORIES)
    assert.ok(L.STUDY_MEMORY_CATEGORY_LABELS[c], c);
});

test("capture lands in inbox with a log entry", () => {
  const state = captured();
  assert.equal(state.items.length, 1);
  assert.equal(state.items[0].status, "inbox");
  assert.equal(state.items[0].course, "Bio 101");
  assert.deepEqual(state.log,
    [{ action: "capture", category: "class", at }]);
  assert.deepEqual(L.studyMemoryCounts(state),
    { inbox: 1, active: 0, archived: 0, total: 1,
      byCategory: { class: 1, deadline: 0, idea: 0,
        question: 0 } });
});

test("weekly review: promote, archive, restore, delete",
  () => {
    let state = captured();
    let r = L.studyMemoryReview(state, "a", "promote",
      { at });
    assert.equal(r.ok, true);
    state = r.state;
    assert.equal(state.items[0].status, "active");
    r = L.studyMemoryReview(state, "a", "archive",
      { at });
    state = r.state;
    assert.equal(state.items[0].status, "archived");
    r = L.studyMemoryReview(state, "a", "restore",
      { at });
    state = r.state;
    assert.equal(state.items[0].status, "inbox");
    assert.deepEqual(state.log.map((e) => e.action),
      ["capture", "promote", "archive", "restore"]);
    r = L.studyMemoryReview(state, "a", "delete",
      { at });
    assert.equal(r.state.items.length, 0);
    assert.equal(r.state.log.at(-1).action, "delete");
  });

test("invalid moves and unknown ids are refused", () => {
  const state = captured();
  assert.equal(L.studyMemoryReview(state, "a",
    "restore", { at }).ok, false);
  assert.equal(L.studyMemoryReview(state, "nope",
    "promote", { at }).ok, false);
  assert.equal(L.studyMemoryReview(state, "a",
    "send", { at }).ok, false);
});

test("edit updates text and category, keeps status",
  () => {
    let state = captured();
    state = L.studyMemoryReview(state, "a", "promote",
      { at }).state;
    const r = L.studyMemoryEdit(state, "a",
      { category: "deadline",
        text: "Quiz Friday 9am, chapters 3-4",
        course: "Bio 101" }, { at });
    assert.equal(r.ok, true);
    assert.equal(r.item.status, "active");
    assert.equal(r.item.category, "deadline");
    assert.equal(r.state.log.at(-1).action, "edit");
  });

test("validation: category, empty and long text, course",
  () => {
    for (const bad of [
      { category: "secret" }, { text: "   " },
      { text: "x".repeat(281) },
      { course: "x".repeat(81) }
    ]) {
      const r = L.studyMemoryCapture(null,
        { ...note, ...bad }, { id: "b", at });
      assert.equal(r.ok, false, JSON.stringify(bad));
      assert.ok(r.reason);
      assert.equal(r.state.items.length, 0);
    }
  });

test("guard refuses secrets and never stores them", () => {
  const secrets = [
    "my password is hunter2xyz",
    "password: correcthorsebatterystaple",
    "api_key = abcdef1234567890",
    "key sk-1234567890abcdefghij",
    "token ghp_1234567890abcdefghij1234",
    "Authorization bearer abcdef1234567890xyz",
    "ssn 123-45-6789",
    "-".repeat(5) + "BEGIN PRIVATE KEY" +
      "-".repeat(5) + " abc"
  ];
  for (const text of secrets) {
    const r = L.studyMemoryCapture(null,
      { category: "idea", text, course: "" },
      { id: "s", at });
    assert.equal(r.ok, false, text);
    assert.ok(r.reason.includes("will not store it"),
      text);
    assert.equal(r.state.items.length, 0, text);
    assert.ok(!JSON.stringify(r.state).includes(
      text.split(" ").at(-1)), text);
    assert.ok(L.studyMemorySecretRisk(text), text);
  }
});

test("guard accepts ordinary study notes", () => {
  const fine = [
    "Quiz moved to Friday 12-25, chapters 3-4",
    "Password expires Friday, reset it in the portal",
    "Ask about the access code policy in lab",
    "Room 123, section 45, bring calculator",
    "Deadline: essay draft due 2027-01-15"
  ];
  for (const text of fine)
    assert.equal(L.studyMemorySecretRisk(text), null,
      text);
});

test("stored state is sanitised on re-read", () => {
  const dirty = { items: [
    { id: "ok", category: "idea", text: "Study group?",
      course: "", status: "inbox",
      createdAt: at, updatedAt: at },
    { id: "bad", category: "idea",
      text: "password is hunter2xyz", course: "",
      status: "inbox", createdAt: at, updatedAt: at },
    { id: "ok", category: "idea", text: "duplicate",
      course: "", status: "inbox",
      createdAt: at, updatedAt: at },
    { id: "junk", category: "nope", text: "x",
      course: "", status: "inbox" }
  ], log: [{ action: "promote", category: "idea", at },
    { action: "exfiltrate", category: "idea", at }] };
  const clean = L.studyMemoryState(dirty);
  assert.deepEqual(clean.items.map((i) => i.id),
    ["ok"]);
  assert.equal(clean.log.length, 1);
  assert.ok(!JSON.stringify(clean).includes("hunter2"));
});

test("bound: 50 items max, capture then refuses", () => {
  let state = null;
  for (let i = 0; i < 50; i++) {
    const r = L.studyMemoryCapture(state,
      { category: "idea", text: "note " + i,
        course: "" }, { id: "n" + i, at });
    assert.equal(r.ok, true);
    state = r.state;
  }
  const over = L.studyMemoryCapture(state,
    { category: "idea", text: "one too many",
      course: "" }, { id: "over", at });
  assert.equal(over.ok, false);
  assert.ok(over.reason.includes("50"));
  assert.equal(over.state.items.length, 50);
  assert.ok(state.log.length <=
    L.STUDY_MEMORY_MAX_LOG);
});

test("clear archived removes only archived, logs once",
  () => {
    let state = captured();
    state = L.studyMemoryCapture(state,
      { category: "idea", text: "keep me", course: "" },
      { id: "b", at }).state;
    state = L.studyMemoryReview(state, "a", "archive",
      { at }).state;
    const r = L.studyMemoryClearArchived(state, { at });
    assert.equal(r.removed, 1);
    assert.deepEqual(r.state.items.map((i) => i.id),
      ["b"]);
    assert.equal(r.state.log.at(-1).action,
      "clear-archived");
  });

test("weekly summary: only the student's own items",
  () => {
    let state = captured();
    state = L.studyMemoryReview(state, "a", "promote",
      { at }).state;
    const summary = L.studyMemoryWeeklySummary(state);
    assert.ok(summary.includes("Inbox: 0"));
    assert.ok(summary.includes("Active: 1"));
    assert.ok(summary.includes(
      "[Class] Quiz moved to Friday (Bio 101)"));
    assert.ok(summary.includes("promoted a class note"));
    assert.ok(summary.includes("on this device only"));
    const empty = L.studyMemoryWeeklySummary(null);
    assert.ok(empty.includes("Nothing active yet"));
    assert.ok(empty.includes("Inbox clear"));
  });

test("honest note: local-only, guard is a safety net",
  () => {
    const n = L.studyMemoryNote();
    assert.ok(n.includes("on this device only"));
    assert.ok(n.includes("nothing is sent"));
    assert.ok(n.includes("safety net"));
    assert.ok(n.includes("deletable"));
  });

test("routing: door, nav, ask without stealing", () => {
  assert.equal(L.doorForRoute("study-memory"), "learn");
  const items = L.doorItems(null, "learn");
  assert.ok(items.some(
    (i) => i.route === "study-memory"));
  assert.equal(
    L.askRoute("open my study memory inbox").route,
    "study-memory");
  assert.equal(
    L.askRoute("weekly review of my notes").route,
    "study-memory");
  assert.equal(
    L.askRoute("help me organize my notes").route,
    "study-memory");
  assert.equal(
    L.askRoute("write in my journal").route,
    "wellbeing");
  assert.equal(
    L.askRoute("weekly planner for focus").route,
    "focus");
  assert.equal(
    L.askRoute("shared notes for bio").route, "books");
  assert.equal(
    L.askRoute("weekly summary of my journey").route,
    "journey");
  assert.equal(
    L.askRoute("textbook cost is too high").route,
    "textbook-saver");
});

test("page wired: route, local bounded state, guard UI",
  () => {
    assert.ok(app.includes("vStudyMemory"));
    assert.ok(app.includes(
      '"study-memory": vStudyMemory'));
    assert.ok(app.includes("cc-study-memory"));
    assert.ok(app.includes("Study Memory Inbox"));
    assert.ok(app.includes("will not store it"));
    assert.ok(app.includes("data-sm-clear"));
  });

test("version 1.45.0 in meta and asset refs", () => {
  assert.ok(index.includes(
    '<meta name="version" content="1.45.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 &&
    refs.every((r) => r === "?v=1.45.0"),
    refs.join(","));
});
