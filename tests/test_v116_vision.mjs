// v1.32.0 vision blueprint: 12 pillars mapped honestly, 5-door
// nav, My Day command center, Ask Class Circle, Ask a Senior,
// focus timer + daily goals, Pro Plus future tier.
// Run: node --test tests/test_v116_vision.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const app = read("assets/js/app.js");
const index = read("index.html");
const vision = read("docs/VISION.md");
const pricing = read("docs/PRICING.md");

const HS = { role: "student", level: "high_school" };
const COLLEGE = { role: "student", level: "college", school: "Georgia State University" };
const TUTOR = { role: "tutor", level: "college", school: "Georgia State University" };

test("version 1.32.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.32.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.32.0"), refs.join(","));
  assert.ok(app.includes("v1.32.0"));
});

test("12 pillars, honest status, every pillar mapped to routes", () => {
  assert.equal(L.PILLARS.length, 12);
  assert.deepEqual(L.PILLARS.map((p) => p.n), [1,2,3,4,5,6,7,8,9,10,11,12]);
  for (const p of L.PILLARS) {
    assert.ok(["shipped", "partial", "missing"].includes(p.status), p.title);
    assert.ok(p.routes.length && p.shipped && p.missing, p.title);
    assert.ok(vision.includes(p.title), "VISION.md missing " + p.title);
  }
  const s = L.pillarSummary();
  assert.equal(s.shipped + s.partial + s.missing, 12);
  assert.equal(s.missing, 0, "wellbeing shipped v1.28; no missing pillars");
});

test("five doors; every route under exactly one door", () => {
  assert.deepEqual(L.DOORS.map((d) => d.id),
    ["home", "learn", "circle", "explore", "profile"]);
  const seen = {};
  for (const [door, routes] of Object.entries(L.DOOR_ROUTES))
    for (const r of routes) {
      assert.ok(!seen[r], r + " in two doors");
      seen[r] = door;
      assert.equal(L.doorForRoute(r), door);
    }
  for (const r of ["colleges", "apply", "marketplace", "circles", "rooms",
                   "buddies", "ai", "semester", "tutors", "profile", "pricing"])
    assert.ok(seen[r], r + " has a door");
});

test("door contents are persona-aware", () => {
  const hsExplore = L.doorItems(HS, "explore").map((i) => i.route);
  assert.ok(hsExplore.includes("apply") && hsExplore.includes("colleges"));
  assert.ok(!hsExplore.includes("earn"), "HS never prompted to earn");
  const colExplore = L.doorItems(COLLEGE, "explore").map((i) => i.route);
  assert.ok(!colExplore.includes("apply") && !colExplore.includes("colleges"));
  assert.ok(colExplore.includes("earn"));
  const circle = L.doorItems(COLLEGE, "circle");
  assert.ok(circle.some((i) => i.title === "Ask a Senior"));
  assert.ok(circle.some((i) => i.title === "Study With Me"));
});

test("Ask Class Circle routes search to inventory, questions to AI", () => {
  assert.equal(L.askRoute("find a calculus tutor", COLLEGE).route, "tutors");
  assert.equal(L.askRoute("study partner for biology", COLLEGE).route, "buddies");
  assert.equal(L.askRoute("cheap used textbook", COLLEGE).route, "marketplace");
  assert.equal(L.askRoute("colleges in Georgia", HS).route, "colleges");
  assert.equal(L.askRoute("which major for data careers", COLLEGE).route, "discover"); // v1.24 mapping explorer
  const plan = L.askRoute("I have three exams next week, plan my week", COLLEGE);
  assert.equal(plan.route, "ai");
  assert.equal(plan.params.mode, "deadline_plan");
  const open = L.askRoute("how do I stop procrastinating", COLLEGE);
  assert.equal(open.route, "ai");
  assert.ok(open.params.prompt.includes("procrastinating"));
  assert.equal(L.askRoute("", COLLEGE).route, "ai", "never a dead end");
});

test("My Day: persona-specific, real dates, no nonsense widgets", () => {
  const today = "2026-12-11";
  const colDay = L.myDay(COLLEGE, {
    exams: [{ subject: "Calculus", exam_date: "2026-12-14" },
            { subject: "History", exam_date: "2027-03-01" }],
    apps: [{ college_name: "X", deadline: "2026-12-20" }],
    sessions: [{ subject: "Chemistry", status: "accepted" }],
    goals: [{ text: "Revise limits", done: true }, { text: "  " }],
  }, today);
  assert.equal(colDay.items[0].kind, "exam");
  assert.ok(!colDay.items.some((i) => i.kind === "deadline"),
    "college student sees no application deadlines");
  assert.equal(colDay.goals.length, 1);
  assert.equal(colDay.goalsDone, 1);
  const hsDay = L.myDay(HS, {
    apps: [{ college_name: "Georgia State University", deadline: "2026-12-20" }],
  }, today);
  assert.ok(hsDay.items.some((i) => i.kind === "deadline"));
  assert.equal(hsDay.nextStep.route, "apply");
});

test("daily goals capped at five; focus plan sane", () => {
  const many = Array.from({ length: 9 }, (_, i) => ({ text: "g" + i }));
  assert.equal(L.normalizeDailyGoals(many).length, 5);
  assert.equal(L.toggleDailyGoal([{ text: "a" }], 0)[0].done, true);
  assert.deepEqual(L.focusPlan(25), { focusMinutes: 25, breakMinutes: 5,
    label: "25 min focus · 5 min break" });
  assert.equal(L.focusPlan(50).breakMinutes, 10);
  assert.equal(L.focusPlan(999).focusMinutes, 120);
});

test("pricing tiers: founding Pro kept, Pro Plus honest future", () => {
  const tiers = Object.fromEntries(L.PRICING_TIERS.map((t) => [t.id, t]));
  assert.equal(tiers.pro.monthly, 4.99);
  assert.equal(tiers.pro.yearly, 39);
  assert.equal(tiers.pro_plus.monthly, 14.99);
  assert.equal(tiers.pro_plus.status, "future");
  assert.ok(app.includes("Pro Plus") && app.includes("Not available yet"));
  assert.ok(pricing.includes("Pro Plus"));
});

test("nav chrome is five doors everywhere", () => {
  const bottom = index.split('id="bottomnav"')[1].split("</nav>")[0];
  assert.equal((bottom.match(/data-route=/g) || []).length, 5);
  for (const label of ["Home", "Learn", "Circle", "Explore", "Profile"])
    assert.ok(bottom.includes(">" + label + "<"), label);
  for (const head of ["Home", "Learn", "Circle", "Explore", "Profile"])
    assert.ok(index.includes('side-nav-head">' + head + "<"), head);
  assert.ok(app.includes("bottomDoors"));
  assert.ok(app.includes("Ask Class Circle"));
  assert.ok(app.includes("Ask a Senior"));
  assert.ok(app.includes("Focus timer"));
  assert.ok(app.includes("myday-slot"));
});
