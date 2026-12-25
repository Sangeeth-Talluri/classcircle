// v1.43 Textbook Cost Saver (roadmap #5): cheapest
// legitimate copy from student-entered prices,
// access-code trap flagged — local-only page.
// Thinking aid, not a purchase; no invented prices,
// never unauthorized copies, nothing bought or sent.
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
const allText = (r) => JSON.stringify(r).toLowerCase();
const base = { courseName: "Bio 101",
  requirement: "required", accessCode: "not-needed",
  library: "not-available", olderEdition: "allowed",
  weeksLeft: 10, newPrice: 180, usedPrice: 60,
  rentalPrice: 45, ebookPrice: 90, checks: [] };
const flagIds = (r) => r.flags.map((f) => f.id);

test("catalogues: requirements, access, verdicts", () => {
  assert.deepEqual(L.TEXTBOOK_REQUIREMENTS,
    ["required", "recommended", "optional", "unknown"]);
  assert.deepEqual(L.TEXTBOOK_ACCESS,
    ["required-for-grades", "not-needed", "unknown"]);
  assert.deepEqual(L.TEXTBOOK_VERDICTS,
    ["free-first", "cheapest-clear", "verify-first",
     "wait-and-see"]);
  for (const c of L.TEXTBOOK_CHECKS)
    assert.ok(L.TEXTBOOK_CHECK_LABELS[c], c);
});

test("ranking: exact totals, savings, per-week", () => {
  const r = L.textbookSaverPlan(base);
  assert.equal(r.ok, true);
  assert.deepEqual(r.options.map((o) => o.id),
    ["rental", "used", "ebook", "new"]);
  assert.equal(r.cheapest.cents, 4500);
  assert.equal(r.cheapest.savingsVsNewCents, 13500);
  assert.equal(r.cheapest.perWeekCents, 450);
  assert.equal(r.verdict, "cheapest-clear");
  assert.ok(r.headline.includes("Bio 101"));
  assert.ok(r.headline.includes(
    "thinking aid, not a purchase"));
});

test("no new price: savings stay unknown, not invented", () => {
  const r = L.textbookSaverPlan(
    { ...base, newPrice: null, weeksLeft: null });
  assert.equal(r.cheapest.savingsVsNewCents, null);
  assert.equal(r.cheapest.perWeekCents, null);
});

test("library reserve: $0 option only when available", () => {
  const r = L.textbookSaverPlan(
    { ...base, library: "reserve-available" });
  assert.equal(r.cheapest.id, "library-reserve");
  assert.equal(r.cheapest.cents, 0);
  assert.equal(r.verdict, "free-first");
  const no = L.textbookSaverPlan(base);
  assert.ok(!no.options.some(
    (o) => o.id === "library-reserve"));
});

test("optional book: wait-and-see, never push buying", () => {
  const r = L.textbookSaverPlan(
    { ...base, requirement: "optional" });
  assert.equal(r.verdict, "wait-and-see");
  assert.ok(allText(r.nextSteps).includes("wait"));
});

test("unknowns force verify-first and are named", () => {
  const r = L.textbookSaverPlan({ ...base,
    requirement: "unknown", accessCode: "unknown",
    library: "unknown" });
  assert.equal(r.verdict, "verify-first");
  assert.equal(r.unknowns.length, 3);
  assert.ok(r.verdictWhy.includes("Still unknown"));
});

test("no prices entered: verify-first, nothing ranked", () => {
  const r = L.textbookSaverPlan({ ...base,
    newPrice: null, usedPrice: null,
    rentalPrice: null, ebookPrice: null });
  assert.deepEqual(r.options, []);
  assert.equal(r.cheapest, null);
  assert.equal(r.verdict, "verify-first");
});

test("access-code trap flagged on cheap print copies", () => {
  const r = L.textbookSaverPlan({ ...base,
    accessCode: "required-for-grades" });
  assert.ok(flagIds(r).includes("access-code-trap"));
  assert.ok(flagIds(r).includes("code-single-use"));
  assert.ok(allText(r.flags).includes("separate"));
});

test("older edition not allowed is flagged", () => {
  const r = L.textbookSaverPlan({ ...base,
    olderEdition: "not-allowed",
    olderEditionPrice: 20 });
  assert.ok(flagIds(r).includes("older-not-allowed"));
});

test("short time left and recommended flags", () => {
  const r = L.textbookSaverPlan({ ...base,
    weeksLeft: 2, requirement: "recommended" });
  assert.ok(flagIds(r).includes("short-time-left"));
  assert.ok(flagIds(r).includes(
    "recommended-not-required"));
});

test("validation: enums, prices, weeks, checks", () => {
  for (const bad of [
    { requirement: "maybe" }, { accessCode: "free" },
    { library: "somewhere" }, { olderEdition: "sure" },
    { weeksLeft: 0 }, { weeksLeft: 2.5 },
    { newPrice: -5 }, { usedPrice: 99999 },
    { checks: ["paid"] }, { courseName: "x".repeat(81) }
  ]) {
    const r = L.textbookSaverPlan({ ...base, ...bad });
    assert.equal(r.ok, false, JSON.stringify(bad));
    assert.ok(r.reason);
  }
});

test("honest note and professor script placeholders", () => {
  const r = L.textbookSaverPlan(base);
  assert.ok(r.note.includes("never"));
  assert.ok(r.note.includes("unauthorized"));
  assert.ok(r.note.includes("nothing is bought"));
  assert.ok(r.professorScript.includes("[Name]"));
  assert.ok(r.professorScript.includes("Bio 101"));
  assert.ok(r.questions.length >= 5);
});

test("routing: door, nav, ask without stealing", () => {
  assert.equal(L.doorForRoute("textbook-saver"), "learn");
  const items = L.doorItems(null, "learn");
  assert.ok(items.some(
    (i) => i.route === "textbook-saver"));
  assert.equal(
    L.askRoute("textbook cost is too high").route,
    "textbook-saver");
  assert.equal(
    L.askRoute("do I need an access code").route,
    "textbook-saver");
  assert.equal(
    L.askRoute("find my textbook by isbn").route,
    "books");
  assert.equal(
    L.askRoute("help me budget").route,
    "money-companion");
  assert.equal(
    L.askRoute("I feel anxious").route, "wellbeing");
});

test("page wired: route, local bounded saved list", () => {
  assert.ok(app.includes("vTextbookSaver"));
  assert.ok(app.includes(
    '"textbook-saver": vTextbookSaver'));
  assert.ok(app.includes("cc-textbook-saver-plans"));
  assert.ok(app.includes("slice(0, 20)"));
  assert.ok(app.includes("Textbook Cost Saver"));
});

test("version 1.46.0 in meta and asset refs", () => {
  assert.ok(index.includes(
    '<meta name="version" content="1.46.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 &&
    refs.every((r) => r === "?v=1.46.0"),
    refs.join(","));
});
