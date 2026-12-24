// v1.36 Major Fit Validator: switch-cost math + fit signals, local-only page.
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

const base = { currentMajor: "Biology",
  alternativeMajor: "Computer Science", creditsCompleted: 60,
  creditsCounting: 45, creditsPerSemester: 15, semestersLeft: 4,
  interestCurrent: 2, energyCurrent: 2, interestAlternative: 5,
  energyAlternative: 4, likedCoreCourses: "no",
  wouldTakeMore: "no", curiousAlternative: "yes" };
const allText = (r) => JSON.stringify(r).toLowerCase();

test("switch-cost math: lost credits, extra semesters, pace range", () => {
  const r = L.majorFitPlan(base);
  assert.equal(r.ok, true);
  assert.equal(r.switchCost.creditsLost, 15);
  assert.equal(r.switchCost.extraSemesters, 1);
  assert.deepEqual(r.switchCost.extraRange, { low: 1, high: 2 });
  assert.equal(r.switchCost.extendsBeyondTarget, false);
  assert.ok(r.switchCost.summary.includes("15 of your 60"));
  assert.ok(r.switchCost.summary.includes("source of truth"));

  const none = L.majorFitPlan({ ...base, creditsCounting: 60 });
  assert.equal(none.switchCost.creditsLost, 0);
  assert.equal(none.switchCost.extraSemesters, 0);
  assert.deepEqual(none.switchCost.extraRange, { low: 0, high: 0 });

  const all = L.majorFitPlan({ ...base, creditsCounting: 0 });
  assert.equal(all.switchCost.creditsLost, 60);
  assert.equal(all.switchCost.extraSemesters, 4);
  assert.equal(all.switchCost.extendsBeyondTarget, false);
  const tight = L.majorFitPlan({ ...base, creditsCounting: 0,
    semestersLeft: 3 });
  assert.equal(tight.switchCost.extendsBeyondTarget, true);

  const start = L.majorFitPlan({ ...base, creditsCompleted: 0,
    creditsCounting: 0 });
  assert.equal(start.switchCost.creditsLost, 0);
  assert.equal(start.switchCost.extraSemesters, 0);
});

test("unknown counting credits stay unknown — range, never a guess", () => {
  const r = L.majorFitPlan({ ...base, creditsCounting: null });
  assert.equal(r.ok, true);
  assert.equal(r.switchCost.creditsLost, null);
  assert.equal(r.switchCost.extraSemesters, null);
  assert.equal(r.switchCost.extraRange, null);
  assert.equal(r.switchCost.extendsBeyondTarget, null);
  assert.ok(r.switchCost.summary.includes("unknown"));
  assert.ok(r.switchCost.summary.includes("0 to 60"));
  // unknown cost blocks the strongest verdict
  assert.equal(r.verdict.id, "test_before_switching");
});

test("verdict bands: all four, and what moves between them", () => {
  assert.deepEqual(L.MAJOR_FIT_VERDICTS,
    ["stay_and_deepen", "test_before_switching",
     "switch_looks_worth_it", "not_enough_signal"]);
  assert.equal(L.majorFitPlan(base).verdict.id,
    "switch_looks_worth_it");

  const stay = L.majorFitPlan({ ...base, interestCurrent: 5,
    interestAlternative: 3, likedCoreCourses: "yes",
    wouldTakeMore: "yes" });
  assert.equal(stay.verdict.id, "stay_and_deepen");
  assert.equal(stay.verdict.label, "Stay and deepen");

  // strong pull but expensive switch -> test first
  const pricey = L.majorFitPlan({ ...base, creditsCounting: 0 });
  assert.equal(pricey.verdict.id, "test_before_switching");
  // strong pull, cheap, but taste unsettled -> test first
  const unsettled = L.majorFitPlan({ ...base,
    likedCoreCourses: "unsure", wouldTakeMore: "unsure" });
  assert.equal(unsettled.verdict.id, "test_before_switching");
  // small pull -> test first
  const small = L.majorFitPlan({ ...base, interestCurrent: 3,
    interestAlternative: 4 });
  assert.equal(small.verdict.id, "test_before_switching");

  const noAlt = L.majorFitPlan({ ...base, alternativeMajor: "" });
  assert.equal(noAlt.verdict.id, "not_enough_signal");
  assert.equal(noAlt.alternativeMajor, null);
  const noRatings = L.majorFitPlan({ ...base,
    interestCurrent: null, interestAlternative: null });
  assert.equal(noRatings.verdict.id, "not_enough_signal");
  assert.equal(noRatings.interestGap, null);
  for (const r of [stay, pricey, noAlt])
    assert.ok(r.verdict.note.includes("thinking aid"));
});

test("fit signals carry the numbers behind them", () => {
  const r = L.majorFitPlan(base);
  assert.equal(r.interestGap, 3);
  assert.equal(r.energyGap, 2);
  const ids = r.signals.map((s) => s.id);
  for (const id of ["interest-gap", "energy-gap", "course-taste",
                    "would-take-more", "curious-alternative"])
    assert.ok(ids.includes(id), id);
  assert.ok(r.signals[0].detail.includes("2/5"));
  assert.ok(r.signals[0].detail.includes("+3"));
  const bare = L.majorFitPlan({ currentMajor: "History",
    creditsCompleted: 30, creditsPerSemester: 12 });
  assert.deepEqual(bare.signals, []);
});

test("salary: student-entered only, labelled, never drives verdict", () => {
  const rich = L.majorFitPlan({ ...base, interestCurrent: 5,
    interestAlternative: 3, likedCoreCourses: "yes",
    wouldTakeMore: "yes", salaryCurrent: 40000,
    salaryAlternative: 200000 });
  assert.equal(rich.verdict.id, "stay_and_deepen",
    "salary gap alone cannot flip the verdict");
  assert.equal(rich.salary.difference, 160000);
  assert.ok(rich.salary.label.includes("entered by you"));
  assert.ok(rich.salary.label.includes("Verify the source"));
  const none = L.majorFitPlan(base);
  assert.equal(none.salary, null);
  const one = L.majorFitPlan({ ...base, salaryAlternative: 90000 });
  assert.equal(one.salary.current, null);
  assert.equal(one.salary.difference, null);
});

test("checklist and advisor questions are concrete and safe", () => {
  const r = L.majorFitPlan(base);
  const ids = r.checklist.map((i) => i.id);
  for (const id of ["degree-audit", "one-course", "advisor-talk",
                    "talk-to-students", "minor-path",
                    "timeline-money"])
    assert.ok(ids.includes(id), id);
  const talk = r.checklist.find((i) => i.id === "talk-to-students");
  assert.ok(talk.why.includes("existing circles and buddies"));
  assert.ok(talk.why.includes("no new way to contact anyone"));
  assert.ok(r.advisorQuestions.length >= 5);
  assert.ok(r.advisorQuestions[0].includes("degree audit"));
  assert.ok(allText(r).includes("computer science"));
});

test("invalid input: per-field errors, never a plan", () => {
  const empty = L.majorFitPlan({});
  assert.equal(empty.ok, false);
  assert.ok(empty.errors.currentMajor);
  assert.ok(empty.errors.creditsCompleted);
  assert.ok(empty.errors.creditsPerSemester);
  assert.ok(L.majorFitPlan({ ...base, creditsCompleted: -1 })
    .errors.creditsCompleted);
  assert.ok(L.majorFitPlan({ ...base, creditsCompleted: 500 })
    .errors.creditsCompleted);
  assert.ok(L.majorFitPlan({ ...base, creditsCounting: 61 })
    .errors.creditsCounting, "counting more than completed");
  assert.ok(L.majorFitPlan({ ...base, creditsCounting: -5 })
    .errors.creditsCounting);
  assert.ok(L.majorFitPlan({ ...base, creditsPerSemester: 0 })
    .errors.creditsPerSemester, "pace of zero");
  assert.ok(L.majorFitPlan({ ...base, creditsPerSemester: 40 })
    .errors.creditsPerSemester);
  assert.ok(L.majorFitPlan({ ...base, semestersLeft: -1 })
    .errors.semestersLeft);
  assert.ok(L.majorFitPlan({ ...base, interestCurrent: 6 })
    .errors.interestCurrent);
  assert.ok(L.majorFitPlan({ ...base, energyAlternative: 0 })
    .errors.energyAlternative);
  assert.ok(L.majorFitPlan({ ...base, likedCoreCourses: "maybe" })
    .errors.likedCoreCourses);
  assert.ok(L.majorFitPlan({ ...base, salaryCurrent: -1 })
    .errors.salaryCurrent);
  const same = L.majorFitPlan({ ...base,
    alternativeMajor: " biology " });
  assert.equal(same.ok, false);
  assert.ok(same.errors.alternativeMajor.includes("same major"));
  assert.deepEqual(L.validateMajorFitInput(base), {});
});

test("honesty: no guarantee, audit/advisor source of truth", () => {
  for (const over of [{}, { alternativeMajor: "" },
                      { creditsCounting: null },
                      { salaryCurrent: 1, salaryAlternative: 2 }]) {
    const r = L.majorFitPlan({ ...base, ...over });
    assert.ok(r.note.includes("no guarantee"));
    assert.ok(r.note.includes("degree audit"));
    assert.ok(r.note.includes("source of truth"));
    assert.ok(r.note.includes("entered by you"));
    assert.ok(r.note.includes("Nothing here is sent anywhere"));
    const all = allText(r);
    for (const banned of ["you will earn", "guaranteed salary",
                          "guaranteed admission", "we will contact",
                          "message strangers", "sample data",
                          "you should switch"])
      assert.ok(!all.includes(banned), banned);
  }
});

test("links only to existing surfaces", () => {
  const allowed = ["majors", "professions", "career",
                   "office-hours", "academic"];
  const r = L.majorFitPlan(base);
  assert.deepEqual(r.links.map((l) => l.route), allowed);
});

test("routing: Explore door behind disclosure, persona nav, Ask", () => {
  assert.equal(L.doorForRoute("major-fit"), "explore");
  const profiles = [null,
    { role: "student", level: "high_school" },
    { role: "student", level: "college" }];
  for (const profile of profiles) {
    assert.ok(L.navShows(profile, "major-fit"));
    const items = L.doorItems(profile, "explore");
    const idx = items.findIndex((i) => i.route === "major-fit");
    assert.ok(idx >= 6, "behind the <=6 curated disclosure, idx " + idx);
  }
  for (const q of ["major fit check",
                   "should I switch majors",
                   "I want to change my major",
                   "I picked the wrong major",
                   "major regret, what do I do",
                   "I hate my major"])
    assert.equal(L.askRoute(q, null).route, "major-fit", q);
  // neighbours not stolen
  assert.equal(L.askRoute("what major should I pick", null).route,
    "discover");
  assert.equal(L.askRoute("office hours with my professor", null).route,
    "office-hours");
  assert.equal(L.askRoute("summer bridge checklist", null).route,
    "summer-bridge");
  assert.equal(L.askRoute("find me a study buddy", null).route,
    "buddies");
});

test("page: local-only saved plans bounded 20, route, version", () => {
  assert.ok(app.includes('"major-fit": vMajorFit'));
  assert.ok(app.includes("cc-major-fit-plans"));
  const view = app.slice(app.indexOf("function vMajorFit"),
                         app.indexOf("var ROUTES"));
  assert.ok(view.includes("slice(0, 20)"), "saved list bounded");
  assert.ok(view.includes("data-mf-del"), "deletable");
  assert.ok(view.includes("L.majorFitPlan"));
  assert.ok(view.includes("entered by you"),
    "salary inputs labelled student-entered");
  assert.ok(!/API\.(create|update|delete|insert|upsert)/.test(view),
    "no backend writes from this page");
  assert.ok(index.includes('content="1.44.0"'));
  assert.ok(index.includes("?v=1.44.0"));
  assert.ok(!index.includes("1.36.0"));
});
