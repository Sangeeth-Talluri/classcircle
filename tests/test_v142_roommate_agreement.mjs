// v1.42 Roommate Agreement Planner: exact cost split
// with the rounding remainder named, chore rotation,
// clauses, talk-first flags, copyable conversation
// script — local-only page. Thinking aid, not a legal
// lease; housing rules are questions to verify;
// nothing sent, no roommate matching.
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
const base = { people: 3, totalRentMonthly: 1500,
  splitMethod: "equal",
  chores: ["kitchen", "bathroom", "trash-recycling"],
  quietHours: "set-hours", guestPolicy: "ask-first",
  concerns: ["noise"], conflictAlready: false };
const flagIds = (r) => r.flags.map((f) => f.id);
const sumCents = (r) =>
  r.shares.reduce((a, s) => a + s.cents, 0);

test("catalogues: chores, quiet, guests, concerns", () => {
  assert.deepEqual(L.ROOMMATE_SPLIT_METHODS,
    ["equal", "custom"]);
  assert.deepEqual(L.ROOMMATE_CHORES,
    ["kitchen", "bathroom", "floors", "trash-recycling",
     "dishes", "common-areas", "shared-supplies"]);
  assert.deepEqual(L.ROOMMATE_QUIET_HOURS,
    ["set-hours", "weeknights-only", "exam-weeks",
     "none", "undecided"]);
  assert.deepEqual(L.ROOMMATE_GUEST_POLICIES,
    ["ask-first", "advance-notice", "limited-nights",
     "unlimited", "undecided"]);
  assert.deepEqual(L.ROOMMATE_READINESS,
    ["ready-to-discuss", "fill-the-gaps", "talk-first"]);
  for (const c of L.ROOMMATE_CHORES)
    assert.ok(L.ROOMMATE_CHORE_LABELS[c], c);
  for (const c of L.ROOMMATE_CONCERNS)
    assert.ok(L.ROOMMATE_CONCERN_LABELS[c], c);
});

test("equal split: exact cents, remainder named", () => {
  const r = L.roommateAgreementPlan(base);
  assert.equal(r.ok, true);
  assert.equal(r.totalMonthly, 1500);
  assert.deepEqual(r.shares.map((s) => s.cents),
    [50000, 50000, 50000]);
  assert.equal(sumCents(r), 150000);
  assert.equal(r.roundingRemainder.cents, 0);
  assert.ok(r.roundingRemainder.note.includes(
    "no rounding remainder"));
  const odd = L.roommateAgreementPlan(
    { ...base, totalRentMonthly: 1000 });
  assert.deepEqual(odd.shares.map((s) => s.cents),
    [33334, 33333, 33333]);
  assert.equal(sumCents(odd), 100000,
    "shares sum to the exact total");
  assert.equal(odd.roundingRemainder.cents, 1);
  assert.deepEqual(odd.roundingRemainder.carriedBy,
    ["Person 1"]);
  assert.ok(odd.roundingRemainder.note.includes(
    "Person 1"));
  assert.ok(odd.headline.includes("3 people"));
  assert.ok(odd.headline.includes(
    "thinking aid, not a legal lease"));
});

test("other shared costs join the split total", () => {
  const r = L.roommateAgreementPlan(
    { ...base, otherSharedMonthly: 300 });
  assert.equal(r.totalMonthly, 1800);
  assert.deepEqual(r.shares.map((s) => s.amount),
    [600, 600, 600]);
  assert.ok(allText(r.clauses).includes("other shared"));
});

test("custom percents: exact, unequal and zero flags", () => {
  const r = L.roommateAgreementPlan({ ...base,
    splitMethod: "custom",
    customPercents: [50, 30, 20] });
  assert.deepEqual(r.shares.map((s) => s.amount),
    [750, 450, 300]);
  assert.equal(sumCents(r), 150000);
  assert.equal(r.unequalBurden, true);
  assert.ok(flagIds(r).includes("unequal-burden"));
  assert.ok(allText(r.flags).includes(
    "say the reason out loud"));
  assert.equal(r.readiness, "talk-first");
  const zero = L.roommateAgreementPlan({ ...base,
    splitMethod: "custom",
    customPercents: [60, 40, 0] });
  assert.equal(zero.zeroShare, true);
  assert.ok(flagIds(zero).includes("zero-share"));
  const fair = L.roommateAgreementPlan({ ...base,
    people: 2, splitMethod: "custom",
    customPercents: [55, 45] });
  assert.equal(fair.unequalBurden, false);
});

test("chore rotation is deterministic and complete", () => {
  const r = L.roommateAgreementPlan(base);
  assert.equal(r.choreRotation.length, 3);
  assert.equal(r.choreRotation[0].startsWith, "Person 1");
  assert.equal(r.choreRotation[1].startsWith, "Person 2");
  assert.equal(r.choreRotation[2].startsWith, "Person 3");
  for (const rot of r.choreRotation) {
    for (const p of ["Person 1", "Person 2", "Person 3"])
      assert.ok(rot.rotation.includes(p), rot.rotation);
    assert.ok(rot.rotation.includes("repeat weekly"));
  }
  const again = L.roommateAgreementPlan(base);
  assert.deepEqual(again.choreRotation, r.choreRotation);
  const none = L.roommateAgreementPlan(
    { ...base, chores: [] });
  assert.deepEqual(none.choreRotation, []);
  assert.ok(flagIds(none).includes("no-chores-chosen"));
  assert.equal(none.readiness, "fill-the-gaps");
});

test("clauses generated from quiet and guest choices", () => {
  const r = L.roommateAgreementPlan(base);
  assert.ok(allText(r.clauses).includes("[day of month]"));
  assert.ok(allText(r.clauses).includes("quiet"));
  assert.ok(allText(r.clauses).includes(
    "ask everyone first"));
  assert.ok(allText(r.clauses).includes("noise"));
  assert.ok(allText(r.clauses).includes("[review date]"));
  const exam = L.roommateAgreementPlan({ ...base,
    quietHours: "exam-weeks",
    guestPolicy: "limited-nights" });
  assert.ok(allText(exam.clauses).includes("exam weeks"));
  assert.ok(allText(exam.clauses).includes(
    "night(s) a week"));
});

test("talk-first flags: quiet, guests, undecided, many", () => {
  const r = L.roommateAgreementPlan({ ...base,
    quietHours: "none", guestPolicy: "unlimited" });
  assert.ok(flagIds(r).includes("no-quiet-hours"));
  assert.ok(flagIds(r).includes("guests-unlimited"));
  assert.equal(r.readiness, "talk-first");
  const und = L.roommateAgreementPlan({ ...base,
    quietHours: "undecided", guestPolicy: "undecided" });
  assert.ok(flagIds(und).includes("quiet-undecided"));
  assert.ok(flagIds(und).includes("guests-undecided"));
  assert.equal(und.readiness, "fill-the-gaps");
  const many = L.roommateAgreementPlan({ ...base,
    concerns: ["noise", "cleanliness", "guests",
               "privacy"] });
  assert.ok(flagIds(many).includes("many-concerns"));
  assert.ok(flagIds(many).includes(
    "verify-housing-rules"),
    "housing rules always verified, never assumed");
  assert.equal(L.roommateAgreementPlan(base).readiness,
    "ready-to-discuss");
});

test("conflict already: repair-first script and steps", () => {
  const r = L.roommateAgreementPlan(
    { ...base, conflictAlready: true });
  assert.ok(flagIds(r).includes("conflict-already"));
  assert.equal(r.readiness, "talk-first");
  assert.ok(r.conversationScript.includes(
    "hear your side fully"));
  assert.ok(r.nextSteps[0].startsWith("First, repair:"));
  const calm = L.roommateAgreementPlan(base);
  assert.ok(calm.conversationScript.includes("[names]"));
  assert.ok(calm.conversationScript.includes(
    "[day of month]"));
  assert.ok(calm.conversationScript.includes(
    "What would you change?"));
  assert.ok(allText(calm.nextSteps).includes(
    "classcircle sends nothing"));
});

test("questions verify housing rules, never state them", () => {
  const r = L.roommateAgreementPlan(base);
  assert.equal(r.questions.length, 5);
  for (const q of r.questions) assert.ok(q.endsWith("?"), q);
  assert.ok(allText(r.questions).includes("mediation"));
  assert.ok(r.note.includes("thinking aid, not a legal"));
  assert.ok(r.note.includes("vary by school"));
  assert.ok(r.note.includes("sends nothing"));
  assert.ok(r.note.includes("finds no roommates"));
  assert.ok(r.note.includes(
    "Saved plans stay on this device"));
  for (const banned of ["legally binding",
                        "we sent", "guaranteed",
                        "sample data", "your landlord must"])
    assert.ok(!allText(r).includes(banned), banned);
});

test("invalid input: per-field errors, never a plan", () => {
  const empty = L.roommateAgreementPlan({});
  assert.equal(empty.ok, false);
  assert.ok(empty.errors.people);
  assert.ok(L.roommateAgreementPlan({ ...base, people: 1 })
    .errors.people);
  assert.ok(L.roommateAgreementPlan({ ...base, people: 9 })
    .errors.people);
  assert.ok(L.roommateAgreementPlan(
    { ...base, totalRentMonthly: 0 })
    .errors.totalRentMonthly);
  assert.ok(L.roommateAgreementPlan(
    { ...base, otherSharedMonthly: -5 })
    .errors.otherSharedMonthly);
  assert.ok(L.roommateAgreementPlan(
    { ...base, splitMethod: "random" })
    .errors.splitMethod);
  assert.ok(L.roommateAgreementPlan({ ...base,
    splitMethod: "custom", customPercents: [50, 50] })
    .errors.customPercents, "one percent per person");
  const badSum = L.roommateAgreementPlan({ ...base,
    splitMethod: "custom",
    customPercents: [50, 30, 10] });
  assert.ok(badSum.errors.customPercents.includes(
    "add to exactly 100"));
  assert.ok(L.roommateAgreementPlan(
    { ...base, chores: ["windows"] }).errors.chores);
  assert.ok(L.roommateAgreementPlan(
    { ...base, quietHours: "whenever" })
    .errors.quietHours);
  assert.ok(L.roommateAgreementPlan(
    { ...base, guestPolicy: "sometimes" })
    .errors.guestPolicy);
  assert.ok(L.roommateAgreementPlan(
    { ...base, concerns: ["vibes"] }).errors.concerns);
  assert.ok(L.roommateAgreementPlan(
    { ...base, conflictAlready: "yes" })
    .errors.conflictAlready);
  assert.deepEqual(L.validateRoommateAgreementInput(
    { ...base, otherSharedMonthly: 120,
      splitMethod: "custom",
      customPercents: [40, 35, 25] }), {});
});

test("routing: Circle door behind disclosure, Ask", () => {
  assert.equal(L.doorForRoute("roommate-agreement"),
    "circle");
  const profiles = [null,
    { role: "student", level: "high_school" },
    { role: "student", level: "college" }];
  for (const profile of profiles) {
    assert.ok(L.navShows(profile, "roommate-agreement"));
    const items = L.doorItems(profile, "circle");
    const idx = items.findIndex(
      (i) => i.route === "roommate-agreement");
    assert.ok(idx >= 6,
      "behind the <=6 curated disclosure, idx " + idx);
    assert.equal(items[idx].icon, "users");
  }
  for (const q of ["roommate agreement",
                   "help with chores",
                   "quiet hours in our home",
                   "roommate conflict",
                   "split rent with roommates",
                   "split bills with roommates",
                   "roommate guests staying over"])
    assert.equal(L.askRoute(q, null).route,
      "roommate-agreement", q);
  // neighbours not stolen
  assert.equal(L.askRoute("roommate lease scam", null)
    .route, "housing-safety");
  assert.equal(L.askRoute("landlord and my lease", null)
    .route, "housing-safety");
  assert.equal(L.askRoute("find a roommate", null)
    .route, "marketplace-extras");
  assert.equal(L.askRoute("looking for roommates", null)
    .route, "marketplace-extras");
  assert.equal(L.askRoute(
    "budget to split rent with roommates", null)
    .route, "money-companion");
  assert.equal(L.askRoute(
    "roommate conflict makes me anxious, counseling",
    null).route, "wellbeing");
  assert.equal(L.askRoute("crisis line 988", null)
    .route, "wellbeing");
});

test("page: local-only saved plans bounded 20, version", () => {
  assert.ok(app.includes(
    '"roommate-agreement": vRoommateAgreement'));
  assert.ok(app.includes("cc-roommate-agreement-plans"));
  const view = app.slice(
    app.indexOf("function vRoommateAgreement"),
    app.indexOf("var ROUTES"));
  assert.ok(view.includes("slice(0, 20)"),
    "saved list bounded");
  assert.ok(view.includes("data-ra-del"), "deletable");
  assert.ok(view.includes("data-ra-copy"),
    "copyable script");
  assert.ok(view.includes("L.roommateAgreementPlan"));
  assert.ok(view.includes(
    "thinking aid, not a legal lease"),
    "honest thinking-aid note on the page");
  assert.ok(view.includes("nothing is sent"),
    "nothing-sent note on the page");
  assert.ok(!/API\.(create|update|delete|insert|upsert)/
    .test(view), "no backend writes from this page");
  assert.ok(index.includes('content="1.45.0"'));
  assert.ok(index.includes("?v=1.45.0"));
  assert.ok(!index.includes("1.41.0"));
});
