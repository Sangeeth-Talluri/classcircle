// v1.41 Course Drop Decision Planner: before you drop or
// withdraw. Student-typed facts, honest verdict band,
// consequence flags, alternatives, questions, copyable
// advisor script — local-only page. No invented school
// rules, nothing sent, no enrollment changed.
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
const base = { courseName: "Chem 101", courseCredits: 4,
  totalCredits: 16, reason: "overload" };
const flagIds = (r) => r.flags.map((f) => f.id);

test("catalogues: reasons, outlooks, checks, verdicts", () => {
  assert.deepEqual(L.COURSE_DROP_REASONS,
    ["grade-risk", "overload", "wrong-fit",
     "schedule-conflict", "health-life", "other"]);
  assert.deepEqual(L.COURSE_DROP_OUTLOOKS,
    ["passing", "borderline", "failing", "unknown"]);
  assert.deepEqual(L.COURSE_DROP_CHECKS,
    ["talked-instructor", "talked-advisor",
     "checked-aid", "checked-prereqs"]);
  assert.deepEqual(L.COURSE_DROP_VERDICTS,
    ["check-first", "deadline-first", "drop-may-protect",
     "stay-and-rescue", "talk-before-deciding"]);
});

test("credit math: remaining, load change, headline", () => {
  const r = L.courseDropPlan(base);
  assert.equal(r.ok, true);
  assert.equal(r.creditsAfter, 12);
  assert.equal(r.loadDropPct, 25);
  assert.ok(r.headline.includes("Chem 101"));
  assert.ok(r.headline.includes("12 of 16 credits"));
  assert.ok(r.headline.includes("thinking aid, not a decision"));
  const frac = L.courseDropPlan({ courseCredits: 0.5,
    totalCredits: 15.5, reason: "other" });
  assert.equal(frac.creditsAfter, 15);
  assert.ok(frac.headline.includes("this course"));
});

test("unknown minimum stays unknown, never invented", () => {
  const r = L.courseDropPlan(base);
  assert.equal(r.minCredits, null);
  assert.equal(r.belowMinimum, null);
  assert.ok(flagIds(r).includes("minimum-unknown"));
  assert.ok(allText(r.flags).includes("do not guess it"));
  // no invented full-time threshold presented as fact
  assert.ok(!allText(r).includes("full-time is 12"));
  assert.ok(!allText(r).includes("you must keep 12"));
  assert.equal(r.verdict, "check-first");
});

test("entered minimum: below and at-or-above both honest", () => {
  const below = L.courseDropPlan({ ...base, minCredits: 13,
    checks: ["checked-aid", "checked-prereqs"] });
  assert.equal(below.belowMinimum, true);
  assert.ok(flagIds(below).includes("below-minimum"));
  assert.equal(below.verdict, "check-first");
  const okMin = L.courseDropPlan({ ...base, minCredits: 12,
    gradeOutlook: "borderline",
    checks: ["checked-aid", "checked-prereqs"] });
  assert.equal(okMin.belowMinimum, false);
  assert.ok(flagIds(okMin).includes("minimum-ok"));
  assert.ok(allText(okMin.flags).includes(
    "other minimums may apply"));
});

test("unchecked aid/prereqs/people become flags", () => {
  const r = L.courseDropPlan(base);
  for (const id of ["aid-unchecked", "prereqs-unchecked",
                    "instructor-not-asked",
                    "advisor-not-asked",
                    "transcript-refund",
                    "status-eligibility",
                    "deadline-unknown",
                    "required-unknown"])
    assert.ok(flagIds(r).includes(id), id);
  const done = L.courseDropPlan({ ...base, minCredits: 12,
    requiredForDegree: "no",
    checks: L.COURSE_DROP_CHECKS });
  for (const id of ["aid-unchecked", "prereqs-unchecked",
                    "instructor-not-asked",
                    "advisor-not-asked", "required-unknown"])
    assert.ok(!flagIds(done).includes(id), id);
  assert.ok(flagIds(done).includes("transcript-refund"),
    "transcript/refund always verified, never assumed");
});

test("verdict bands: protect, rescue, talk", () => {
  const protect = L.courseDropPlan({ ...base,
    minCredits: 12, gradeOutlook: "failing",
    checks: L.COURSE_DROP_CHECKS });
  assert.equal(protect.verdict, "drop-may-protect");
  assert.ok(protect.verdictWhy.includes("without shame"));
  const rescue = L.courseDropPlan({ ...base,
    reason: "wrong-fit", minCredits: 12,
    gradeOutlook: "borderline",
    checks: ["checked-aid", "checked-prereqs"] });
  assert.equal(rescue.verdict, "stay-and-rescue");
  const talk = L.courseDropPlan({ ...base,
    reason: "schedule-conflict", minCredits: 12,
    gradeOutlook: "unknown",
    checks: ["checked-aid", "checked-prereqs"] });
  assert.equal(talk.verdict, "talk-before-deciding");
});

test("deadline urgency and passed deadline come first", () => {
  const urgent = L.courseDropPlan({ ...base,
    daysUntilDeadline: 1, minCredits: 12,
    checks: L.COURSE_DROP_CHECKS });
  assert.equal(urgent.deadlineState, "urgent");
  assert.equal(urgent.verdict, "deadline-first");
  assert.ok(urgent.nextSteps[0].startsWith("Today:"));
  assert.ok(urgent.nextSteps[0].includes(
    "not email alone"));
  const passed = L.courseDropPlan({ ...base,
    daysUntilDeadline: -3 });
  assert.equal(passed.deadlineState, "passed");
  assert.equal(passed.verdict, "deadline-first");
  assert.ok(flagIds(passed).includes("deadline-passed"));
  assert.ok(allText(passed.flags).includes(
    "only the registrar can say"));
  const soon = L.courseDropPlan({ ...base,
    daysUntilDeadline: 10 });
  assert.equal(soon.deadlineState, "soon");
  const open = L.courseDropPlan({ ...base,
    daysUntilDeadline: 40 });
  assert.equal(open.deadlineState, "open");
  assert.ok(open.nextSteps[0].includes("40 day(s) away"));
});

test("alternatives, questions, advisor script", () => {
  const r = L.courseDropPlan(base);
  assert.equal(r.alternatives.length, 5);
  assert.ok(allText(r.alternatives).includes("#/office-hours"));
  assert.ok(allText(r.alternatives).includes("#/grade-rescue"));
  assert.ok(allText(r.alternatives).includes(
    "only your school can say"));
  assert.equal(r.questions.length, 5);
  for (const q of r.questions) assert.ok(q.endsWith("?"), q);
  assert.ok(r.questions[1].includes("12 credits"));
  assert.ok(r.emailSubject.includes("Chem 101"));
  assert.ok(r.emailScript.includes("[Your full name]"));
  assert.ok(r.emailScript.includes("[Student ID]"));
  assert.ok(r.emailScript.includes("[Advisor name]"));
  assert.ok(r.emailScript.includes("leave me at 12"));
  assert.ok(allText(r.nextSteps).includes(
    "classcircle sends nothing"));
});

test("health/life: kind wording, Wellbeing pointer only", () => {
  const r = L.courseDropPlan({ ...base,
    reason: "health-life" });
  assert.equal(r.wellbeingPointer, true);
  assert.ok(r.safetyNote.includes("not a failure"));
  assert.ok(r.safetyNote.includes("never diagnoses"));
  assert.ok(r.safetyNote.includes("Wellbeing page"));
  assert.ok(!allText(r).includes("988"),
    "no duplicated crisis directory");
  const other = L.courseDropPlan(base);
  assert.equal(other.safetyNote, null);
  assert.equal(other.wellbeingPointer, false);
});

test("honest note: thinking aid, rules vary, nothing sent", () => {
  const r = L.courseDropPlan(base);
  assert.ok(r.note.includes("thinking aid, not a decision"));
  assert.ok(r.note.includes("vary by school"));
  assert.ok(r.note.includes("changes no enrollment"));
  assert.ok(r.note.includes("sends nothing"));
  assert.ok(r.note.includes("Saved plans stay on this device"));
  for (const banned of ["we dropped", "we withdrew",
                        "guaranteed", "you should drop",
                        "you must drop", "sample data"])
    assert.ok(!allText(r).includes(banned), banned);
});

test("invalid input: per-field errors, never a plan", () => {
  const empty = L.courseDropPlan({});
  assert.equal(empty.ok, false);
  assert.ok(empty.errors.courseCredits);
  assert.ok(L.courseDropPlan({ ...base, courseCredits: 0 })
    .errors.courseCredits);
  assert.ok(L.courseDropPlan({ ...base, totalCredits: 3 })
    .errors.totalCredits, "total below course credits");
  assert.ok(L.courseDropPlan({ ...base, minCredits: 99 })
    .errors.minCredits);
  assert.ok(L.courseDropPlan({ ...base,
    daysUntilDeadline: 1.5 }).errors.daysUntilDeadline);
  assert.ok(L.courseDropPlan({ ...base, reason: "bored" })
    .errors.reason);
  assert.ok(L.courseDropPlan({ ...base,
    gradeOutlook: "great" }).errors.gradeOutlook);
  assert.ok(L.courseDropPlan({ ...base,
    checks: ["asked-friend"] }).errors.checks);
  assert.ok(L.courseDropPlan({ ...base,
    courseName: "x".repeat(81) }).errors.courseName);
  assert.deepEqual(L.validateCourseDropInput(
    { ...base, minCredits: 12, daysUntilDeadline: 9,
      checks: ["checked-aid"] }), {});
});

test("routing: Learn door behind disclosure, persona nav, Ask", () => {
  assert.equal(L.doorForRoute("course-drop"), "learn");
  const profiles = [null,
    { role: "student", level: "high_school" },
    { role: "student", level: "college" }];
  for (const profile of profiles) {
    assert.ok(L.navShows(profile, "course-drop"));
    const items = L.doorItems(profile, "learn");
    const idx = items.findIndex(
      (i) => i.route === "course-drop");
    assert.ok(idx >= 6,
      "behind the <=6 curated disclosure, idx " + idx);
    assert.equal(items[idx].icon, "clipboard-list");
  }
  for (const q of ["should i drop a class",
                   "drop my course",
                   "dropping a course this term",
                   "withdraw from a course",
                   "course withdrawal deadline",
                   "w on my transcript",
                   "add/drop deadline",
                   "should i drop this course, it is too much"])
    assert.equal(L.askRoute(q, null).route,
      "course-drop", q);
  // neighbours not stolen
  assert.equal(L.askRoute("should i drop my major", null)
    .route, "major-fit");
  assert.equal(L.askRoute("drop my major", null).route,
    "major-fit");
  assert.equal(L.askRoute("i am failing", null).route,
    "grade-rescue");
  assert.equal(L.askRoute("raise my grade", null).route,
    "grade-rescue");
  assert.equal(L.askRoute("office hours with my professor",
    null).route, "office-hours");
  assert.equal(L.askRoute("talk to my professor about " +
    "dropping a class", null).route, "office-hours");
  assert.equal(L.askRoute("registrar transcript question",
    null).route, "campus-offices");
  assert.equal(L.askRoute("budget for the semester", null)
    .route, "money-companion");
  assert.equal(L.askRoute("feeling anxious, counseling",
    null).route, "wellbeing");
  assert.equal(L.askRoute("crisis line 988", null).route,
    "wellbeing");
  assert.equal(L.askRoute("help with my lease, landlord",
    null).route, "housing-safety");
});

test("page: local-only saved plans bounded 20, route, version", () => {
  assert.ok(app.includes('"course-drop": vCourseDrop'));
  assert.ok(app.includes("cc-course-drop-plans"));
  const view = app.slice(app.indexOf("function vCourseDrop"),
                         app.indexOf("var ROUTES"));
  assert.ok(view.includes("slice(0, 20)"), "saved list bounded");
  assert.ok(view.includes("data-cd-del"), "deletable");
  assert.ok(view.includes("data-cd-copy"), "copyable script");
  assert.ok(view.includes("L.courseDropPlan"));
  assert.ok(view.includes("thinking aid, not a decision"),
    "honest thinking-aid note on the page");
  assert.ok(view.includes("nothing is sent"),
    "nothing-sent note on the page");
  assert.ok(view.includes("#/wellbeing"),
    "Wellbeing pointer on the page");
  assert.ok(!/API\.(create|update|delete|insert|upsert)/.test(view),
    "no backend writes from this page");
  assert.ok(index.includes('content="1.46.0"'));
  assert.ok(index.includes("?v=1.46.0"));
  assert.ok(!index.includes("1.40.0"));
});
