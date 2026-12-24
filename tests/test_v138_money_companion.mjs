// v1.38 Money Companion: weekly safe-to-spend, cushion, meal-plan
// and loan estimates from the student's own numbers, local-only page.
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

const base = { monthsLeft: 4, jobMonthly: 800, familyMonthly: 200,
  aidRefundPerTerm: 1200, rentMonthly: 600, phoneMonthly: 50,
  transportMonthly: 80, subscriptionsMonthly: 20,
  groceriesMonthly: 240, eatingOutMonthly: 80, funMonthly: 60,
  otherVariableMonthly: 20, currentSavings: 150 };
const allText = (r) => JSON.stringify(r).toLowerCase();

test("weekly safe-to-spend, surplus, end-of-term from own numbers", () => {
  const r = L.moneyCompanionPlan(base);
  assert.equal(r.ok, true);
  assert.equal(r.weeksLeft, 17, "weeks estimated from months");
  assert.equal(r.income.aidMonthly, 300, "aid refund spread");
  assert.equal(r.income.totalMonthly, 1300);
  assert.equal(r.fixedMonthly, 750);
  assert.equal(r.variableMonthly, 400);
  assert.equal(r.spendingMonthly, 1150);
  assert.equal(r.monthlySurplus, 150);
  assert.equal(r.weeklySafeToSpend, 126.92);
  assert.equal(r.weeklyPlannedFlexible, 92.31);
  assert.equal(r.weeklyLeftover, 34.62);
  assert.equal(r.endOfTermProjection, 750);
  assert.equal(r.runwayMonths, null);
  assert.deepEqual(r.warnings, []);
  assert.ok(r.headline.includes("$126.92 a week"));
  const explicit = L.moneyCompanionPlan({ ...base, weeksLeft: 16 });
  assert.equal(explicit.weeksLeft, 16, "entered weeks win");
});

test("deficit: warnings and concrete levers, never shame", () => {
  const r = L.moneyCompanionPlan({ monthsLeft: 4,
    jobMonthly: 500, rentMonthly: 600, groceriesMonthly: 300,
    eatingOutMonthly: 100, currentSavings: 200 });
  assert.equal(r.monthlySurplus, -500);
  assert.equal(r.weeklySafeToSpend, 0, "never negative");
  assert.equal(r.endOfTermProjection, -1800);
  assert.equal(r.runwayMonths, 0.4);
  assert.ok(r.warnings.some((w) =>
    w.includes("Fixed costs alone are more")));
  assert.ok(r.warnings.some((w) => w.includes("$500 a month more")));
  assert.ok(r.levers.some((l) =>
    l.includes("Cut flexible spending by $500")));
  assert.ok(r.levers.some((l) =>
    l.includes("biggest flexible category is groceries")));
  assert.ok(r.levers.some((l) => l.includes("add about $500")));
  for (const banned of ["irresponsible", "you should be ashamed",
                        "wasteful", "bad with money", "lazy"])
    assert.ok(!allText(r).includes(banned), banned);
  const noIncome = L.moneyCompanionPlan({ monthsLeft: 4,
    rentMonthly: 600 });
  assert.ok(noIncome.warnings.some((w) =>
    w.includes("No money in is entered")));
});

test("cushion: $500 starter goal, honest progress", () => {
  assert.equal(L.MONEY_CUSHION_GOAL, 500);
  const r = L.moneyCompanionPlan(base);
  assert.equal(r.cushion.percent, 30);
  assert.equal(r.cushion.remaining, 350);
  assert.equal(r.cushion.monthsToGoal, 3);
  assert.ok(r.cushion.detail.includes("not a judgment"));
  const done = L.moneyCompanionPlan({ ...base,
    currentSavings: 750 });
  assert.equal(done.cushion.percent, 100, "percent capped");
  assert.equal(done.cushion.remaining, 0);
  assert.equal(done.cushion.monthsToGoal, 0);
  const stuck = L.moneyCompanionPlan({ monthsLeft: 4,
    jobMonthly: 500, rentMonthly: 600, currentSavings: 100 });
  assert.equal(stuck.cushion.monthsToGoal, null,
    "no fake date when the month runs short");
});

test("meal plan vs groceries from entered numbers only", () => {
  const groc = L.moneyCompanionPlan({ ...base, weeksLeft: 16,
    mealPlanCostPerTerm: 1800, groceriesPerWeek: 90 });
  assert.equal(groc.mealPlan.groceriesPerTerm, 1440);
  assert.equal(groc.mealPlan.cheaper, "groceries");
  assert.equal(groc.mealPlan.differencePerTerm, 360);
  const meal = L.moneyCompanionPlan({ ...base, weeksLeft: 16,
    mealPlanCostPerTerm: 1200, groceriesPerWeek: 90 });
  assert.equal(meal.mealPlan.cheaper, "meal-plan");
  assert.equal(meal.mealPlan.differencePerTerm, 240);
  const tie = L.moneyCompanionPlan({ ...base, weeksLeft: 16,
    mealPlanCostPerTerm: 1440, groceriesPerWeek: 90 });
  assert.equal(tie.mealPlan.cheaper, "tie");
  assert.equal(L.moneyCompanionPlan(base).mealPlan, null,
    "absent unless entered");
});

test("loan payoff: amortization, zero interest, never pays off", () => {
  const zero = L.moneyCompanionPlan({ ...base,
    loanBalance: 1200, loanAprPercent: 0,
    loanMonthlyPayment: 100 }).loan;
  assert.equal(zero.months, 12);
  assert.equal(zero.totalInterest, 0);
  assert.equal(zero.totalPaid, 1200);
  const withRate = L.moneyCompanionPlan({ ...base,
    loanBalance: 1000, loanAprPercent: 12,
    loanMonthlyPayment: 100 }).loan;
  assert.equal(withRate.neverPaysOff, false);
  assert.equal(withRate.months, 11);
  assert.equal(withRate.totalInterest, 58.98);
  assert.equal(withRate.totalPaid, 1058.98);
  assert.ok(withRate.detail.includes("not financial advice"));
  for (const payment of [90, 100]) {
    const stuck = L.moneyCompanionPlan({ ...base,
      loanBalance: 10000, loanAprPercent: 12,
      loanMonthlyPayment: payment }).loan;
    assert.equal(stuck.neverPaysOff, true, "payment " + payment);
    assert.equal(stuck.months, null);
    assert.equal(stuck.minimumToCoverInterest, 100);
    assert.ok(stuck.detail.includes("balance never falls"));
  }
  assert.equal(L.moneyCompanionPlan(base).loan, null,
    "absent unless entered");
});

test("basic-needs help: guidance and questions, no fake directory", () => {
  const r = L.moneyCompanionPlan(base);
  assert.deepEqual(r.basicNeeds.map((b) => b.id),
    ["food-pantry", "emergency-grant", "aid-office",
     "ask-early"]);
  const text = allText(r.basicNeeds);
  assert.ok(text.includes("food pantry"));
  assert.ok(text.includes("emergency"));
  assert.ok(text.includes("financial aid office"));
  assert.ok(text.includes("ask:"));
  for (const banned of ["directory of", "near you",
                        "verified resources", "http",
                        "we found", "locations include"])
    assert.ok(!text.includes(banned), banned);
  assert.ok(r.note.includes("keeps no directory"));
  assert.ok(r.note.includes("invents none"));
});

test("honesty: own numbers, estimate, no products recommended", () => {
  for (const over of [{}, { jobMonthly: 0 },
                      { loanBalance: 5000, loanAprPercent: 5,
                        loanMonthlyPayment: 80 }]) {
    const r = L.moneyCompanionPlan({ ...base, ...over });
    assert.ok(r.note.includes("typed by you"));
    assert.ok(r.note.includes("sent nowhere"));
    assert.ok(r.note.includes("not financial advice"));
    assert.ok(r.note.includes(
      "nothing here recommends a product"));
    for (const banned of ["we recommend", "best credit card",
                          "affiliate", "guaranteed return",
                          "sample data", "sign up for",
                          "limited-time offer"])
      assert.ok(!allText(r).includes(banned), banned);
  }
});

test("invalid input: per-field errors, never a plan", () => {
  const empty = L.moneyCompanionPlan({});
  assert.equal(empty.ok, false);
  assert.ok(empty.errors.monthsLeft);
  for (const monthsLeft of [0, 13, 2.5, "many"])
    assert.ok(L.moneyCompanionPlan({ ...base, monthsLeft })
      .errors.monthsLeft, String(monthsLeft));
  assert.ok(L.moneyCompanionPlan({ ...base, weeksLeft: 53 })
    .errors.weeksLeft);
  assert.ok(L.moneyCompanionPlan({ ...base, rentMonthly: -5 })
    .errors.rentMonthly);
  assert.ok(L.moneyCompanionPlan({ ...base, jobMonthly: 100001 })
    .errors.jobMonthly, "amounts bounded");
  assert.ok(L.moneyCompanionPlan({ ...base,
    mealPlanCostPerTerm: 1800 }).errors.mealPlanCostPerTerm,
    "meal comparison needs both numbers");
  assert.ok(L.moneyCompanionPlan({ ...base, loanBalance: 5000 })
    .errors.loanMonthlyPayment);
  assert.ok(L.moneyCompanionPlan({ ...base,
    loanMonthlyPayment: 100 }).errors.loanBalance);
  assert.ok(L.moneyCompanionPlan({ ...base, loanBalance: 5000,
    loanMonthlyPayment: 100, loanAprPercent: 41 })
    .errors.loanAprPercent);
  assert.deepEqual(L.validateMoneyCompanionInput(base), {});
});

test("routing: Learn door behind disclosure, persona nav, Ask", () => {
  assert.equal(L.doorForRoute("money-companion"), "learn");
  const profiles = [null,
    { role: "student", level: "high_school" },
    { role: "student", level: "college" }];
  for (const profile of profiles) {
    assert.ok(L.navShows(profile, "money-companion"));
    const items = L.doorItems(profile, "learn");
    const idx = items.findIndex(
      (i) => i.route === "money-companion");
    assert.ok(idx >= 6,
      "behind the <=6 curated disclosure, idx " + idx);
  }
  for (const q of ["help me budget for the semester",
                   "is the meal plan worth it",
                   "student loan payoff",
                   "how much is safe to spend each week",
                   "I ran out of money",
                   "emergency fund for students",
                   "where is the food pantry"])
    assert.equal(L.askRoute(q, null).route, "money-companion", q);
  // neighbours not stolen
  assert.equal(L.askRoute("scholarship deadlines", null).route,
    "admissions");
  assert.equal(L.askRoute("financial aid comparison", null).route,
    "admissions");
  assert.equal(L.askRoute("find me a study buddy", null).route,
    "buddies");
  assert.equal(L.askRoute("should I switch majors", null).route,
    "major-fit");
  assert.equal(L.askRoute("help with my group project", null).route,
    "group-project");
  assert.equal(L.askRoute("cheap textbook", null).route,
    "marketplace");
});

test("page: local-only saved plans bounded 20, route, version", () => {
  assert.ok(app.includes('"money-companion": vMoneyCompanion'));
  assert.ok(app.includes("cc-money-companion-plans"));
  const view = app.slice(app.indexOf("function vMoneyCompanion"),
                         app.indexOf("var ROUTES"));
  assert.ok(view.includes("slice(0, 20)"), "saved list bounded");
  assert.ok(view.includes("data-mc-del"), "deletable");
  assert.ok(view.includes("L.moneyCompanionPlan"));
  assert.ok(view.includes("No products recommended"),
    "honest no-products note on the page");
  assert.ok(!/API\.(create|update|delete|insert|upsert)/.test(view),
    "no backend writes from this page");
  assert.ok(index.includes('content="1.44.0"'));
  assert.ok(index.includes("?v=1.44.0"));
  assert.ok(!index.includes("1.37.0"));
});
