// v1.34 Grade Rescue Plan: honest math, calm plan, local-only page.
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

const base = { course: "BIO 101", earned: 210, possible: 300,
  remainingPoints: 200, targetPercent: 80, daysLeft: 21,
  weakTopics: ["Mitosis", "Genetics", "Cells"] };

test("reachable: needed average matches gradeForecast exactly", () => {
  const r = L.gradeRescuePlan(base);
  const f = L.gradeForecast(210, 300, 200, 80);
  assert.equal(r.ok, true);
  assert.equal(r.state, "reachable");
  assert.equal(r.neededPercent, f.neededPercent); // 95
  assert.equal(r.currentPercent, 70);
  assert.equal(r.bestReachablePercent, 82);
  assert.ok(r.headline.includes("95%"));
  assert.ok(r.checklist.some((c) => c.includes("95%")));
});

test("secured: target already banked, remaining only adds", () => {
  const r = L.gradeRescuePlan({ ...base, earned: 290,
    remainingPoints: 100, targetPercent: 70 });
  assert.equal(r.state, "secured");
  assert.equal(r.neededPercent, 0);
  assert.ok(r.headline.includes("already secured"));
  assert.ok(r.reframe.join(" ").includes("other courses"));
});

test("out of reach: plain reframe, best reachable, talk to instructor", () => {
  const r = L.gradeRescuePlan({ ...base, earned: 100,
    remainingPoints: 100, targetPercent: 90 });
  assert.equal(r.state, "out_of_reach");
  assert.ok(r.neededPercent > 100);
  assert.equal(r.bestReachablePercent, 50);
  const all = r.headline + r.reframe.join(" ");
  assert.ok(all.includes("out of reach"));
  assert.ok(all.includes("50%"), "best reachable named");
  assert.ok(all.includes("Protect your other courses"));
  assert.ok(all.includes("instructor or advisor"));
  assert.equal(r.links[0].route, "office-hours");
});

test("zero remaining: secured and missed are both honest, no plan", () => {
  const won = L.gradeRescuePlan({ ...base, earned: 270,
    remainingPoints: 0, targetPercent: 80 });
  assert.equal(won.state, "secured");
  assert.equal(won.finalPercent, 90);
  const lost = L.gradeRescuePlan({ ...base, earned: 150,
    remainingPoints: 0, targetPercent: 80 });
  assert.equal(lost.state, "missed");
  assert.equal(lost.finalPercent, 50);
  assert.equal(lost.weeks.length, 0);
  assert.ok(lost.reframe.join(" ").includes("advisor"));
});

test("invalid input: per-field errors, never a sheet", () => {
  const r = L.gradeRescuePlan({});
  assert.equal(r.ok, false);
  for (const k of ["course", "standing", "remaining", "target", "time"])
    assert.ok(r.errors[k], k);
  assert.equal(L.gradeRescuePlan({ ...base, targetPercent: 0 }).ok, false);
  assert.equal(L.gradeRescuePlan({ ...base, targetPercent: 101 }).ok, false);
  assert.equal(L.gradeRescuePlan({ ...base, earned: 999 }).ok, false);
  assert.equal(L.gradeRescuePlan({ ...base, daysLeft: 0 }).ok, false);
  assert.deepEqual(L.validateGradeRescueInput(base), {});
});

test("plan: weakest first, interleaved, light final week, bounded", () => {
  const r = L.gradeRescuePlan(base); // 21 days = 3 weeks
  assert.equal(r.weeks.length, 3);
  assert.equal(r.weeks[0].focus, "Mitosis", "weakest topic first");
  assert.equal(r.weeks[1].focus, "Genetics", "interleaved rotation");
  assert.ok(r.weeks[0].sessions.join(" ").includes("Genetics"),
    "second topic kept warm in week 1");
  assert.ok(r.weeks[1].sessions.join(" ").includes("Mitosis"),
    "weakest revisited every week");
  const last = r.weeks[2];
  assert.equal(last.light, true);
  assert.ok(last.sessions.join(" ").includes("No new topics"));
  assert.ok(last.sessions.join(" ").toLowerCase().includes("sleep"));
  // bounds: days clamp to 84 (12 weeks), weeksLeft accepted too
  assert.equal(L.gradeRescuePlan({ ...base, daysLeft: 999 }).weeks.length, 12);
  assert.equal(L.gradeRescuePlan({ ...base, daysLeft: null,
    weeksLeft: 2 }).weeks.length, 2);
  assert.equal(L.gradeRescuePlan({ ...base, daysLeft: 3 }).weeks.length, 1);
});

test("topics: capped at 5, deduped, objects accepted, none invented", () => {
  const r = L.gradeRescuePlan({ ...base, weakTopics: [
    { topic: "Mitosis" }, "mitosis", "A", "B", "C", "D", "E"] });
  assert.deepEqual(r.topics, ["Mitosis", "A", "B", "C", "D"]);
  const none = L.gradeRescuePlan({ ...base, weakTopics: [] });
  assert.deepEqual(none.topics, []);
  assert.ok(none.weeks[0].sessions.join(" ").includes("marked work"),
    "no topics named -> work from marked work, invent nothing");
});

test("no grade-promise wording in any state", () => {
  const sheets = [
    L.gradeRescuePlan(base),
    L.gradeRescuePlan({ ...base, earned: 290, targetPercent: 70 }),
    L.gradeRescuePlan({ ...base, earned: 100, targetPercent: 95 }),
    L.gradeRescuePlan({ ...base, earned: 150, remainingPoints: 0 }),
  ];
  for (const r of sheets) {
    const all = JSON.stringify(r).toLowerCase();
    for (const banned of ["guarantee", "you will get", "you will pass",
                          "you will achieve", "ensures you", "promise you"])
      assert.ok(!all.includes(banned), r.state + ": " + banned);
    assert.ok(r.note.includes("No plan decides a grade"));
  }
});

test("links only to existing help surfaces", () => {
  const allowed = ["rooms", "tutors", "office-hours", "questions", "focus"];
  for (const over of [{}, { earned: 290, targetPercent: 70 },
                      { earned: 100, targetPercent: 95 },
                      { earned: 150, remainingPoints: 0 }]) {
    const r = L.gradeRescuePlan({ ...base, ...over });
    assert.ok(r.links.length >= 2);
    for (const l of r.links) assert.ok(allowed.includes(l.route), l.route);
  }
});

test("routing: Learn door behind disclosure, persona nav, Ask", () => {
  assert.equal(L.doorForRoute("grade-rescue"), "learn");
  for (const profile of [null, { persona: "high_school" },
                         { persona: "college" }]) {
    assert.ok(L.navShows(profile, "grade-rescue"));
    const items = L.doorItems(profile, "learn");
    const idx = items.findIndex((i) => i.route === "grade-rescue");
    assert.ok(idx >= 6, "behind the <=6 curated disclosure, idx " + idx);
  }
  for (const q of ["I am failing chemistry", "how do I raise my grade",
                   "what do I need to pass this class",
                   "grade rescue plan please"])
    assert.equal(L.askRoute(q, null).route, "grade-rescue", q);
  // neighbours not stolen
  assert.equal(L.askRoute("office hours with my professor", null).route,
    "office-hours");
});

test("page: local-only saved sheets bounded 20, route, hub link", () => {
  assert.ok(app.includes('"grade-rescue": vGradeRescue'));
  assert.ok(app.includes("cc-grade-rescue-plans"));
  const view = app.slice(app.indexOf("function vGradeRescue"),
                         app.indexOf("var ROUTES"));
  assert.ok(view.includes("slice(0, 20)"), "saved list bounded");
  assert.ok(view.includes("data-gr-del"), "deletable");
  assert.ok(view.includes("L.weakTopics"), "weak-topic prefill");
  assert.ok(!/API\.(create|update|delete|insert|upsert)/.test(view),
    "no backend writes from this page");
  assert.ok(app.includes('href="#/grade-rescue"'),
    "Academic Hub grades link");
  assert.ok(index.includes('content="1.35.0"'));
  assert.ok(index.includes("?v=1.35.0"));
  assert.ok(!index.includes("1.33.1"));
});
