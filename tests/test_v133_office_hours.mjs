// v1.33 Office-Hours Prep: pure logic, routing, local-only page.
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

test("every purpose builds a complete prep sheet", () => {
  assert.equal(L.OFFICE_HOURS_PURPOSES.length, 6);
  for (const p of L.OFFICE_HOURS_PURPOSES) {
    const r = L.officeHoursPrep({ purpose: p.id, course: "BIO 101",
      teacher: "Dr. Lee", stuck: "mitosis", tried: "the worksheet" });
    assert.equal(r.purpose, p.id);
    assert.ok(r.opener.length > 40, p.id + " opener");
    assert.equal(r.questions.length, 3, p.id + " questions");
    assert.equal(r.bring.length, 3, p.id + " bring");
    assert.ok(r.etiquette.length >= 4, p.id + " etiquette");
    assert.equal(r.checklist.length, 5, p.id + " checklist");
    assert.ok(r.followUp.includes("Thank you"), p.id + " follow-up");
  }
});

test("opener uses the student's own course, teacher and stuck point", () => {
  const r = L.officeHoursPrep({ purpose: "stuck", course: "BIO 101",
    teacher: "Dr. Lee", stuck: "mitosis phases", tried: "the worksheet" });
  assert.ok(r.opener.includes("BIO 101"));
  assert.ok(r.opener.includes("mitosis phases"));
  assert.ok(r.opener.includes("the worksheet"));
  assert.ok(r.followUp.includes("Dr. Lee"));
});

test("unknown purpose falls back to stuck; inputs are capped", () => {
  const r = L.officeHoursPrep({ purpose: "nope",
    course: "x".repeat(500), stuck: "y".repeat(900) });
  assert.equal(r.purpose, "stuck");
  assert.equal(r.course.length, 80);
  assert.ok(!r.opener.includes("y".repeat(301)));
});

test("validation needs a course or a teacher, not both", () => {
  assert.ok(L.validateOfficeHoursInput({}).course);
  assert.deepEqual(L.validateOfficeHoursInput({ course: "BIO 101" }), {});
  assert.deepEqual(L.validateOfficeHoursInput({ teacher: "Dr. Lee" }), {});
});

test("etiquette never teaches asking for marks or answers", () => {
  const r = L.officeHoursPrep({ purpose: "grade", course: "HIST 210" });
  const all = r.etiquette.join(" ") + r.opener;
  assert.ok(all.includes("Never ask for marks"));
});

test("routing: Learn door, persona nav, Ask", () => {
  assert.equal(L.doorForRoute("office-hours"), "learn");
  for (const profile of [null, { persona: "high_school" },
                         { persona: "college" }]) {
    assert.ok(L.navShows(profile, "office-hours"));
    assert.ok(L.doorItems(profile, "learn")
      .some((i) => i.route === "office-hours"));
  }
  assert.equal(
    L.askRoute("how do I talk to my professor in office hours", null).route,
    "office-hours");
});

test("page is local-only and bounded; route registered; version moves", () => {
  assert.ok(app.includes('"office-hours": vOfficeHours'));
  assert.ok(app.includes("cc-office-hours-preps"));
  assert.ok(app.includes("slice(0, 20)"), "saved list bounded");
  const view = app.slice(app.indexOf("function vOfficeHours"),
                         app.indexOf("function vGradeRescue"));
  assert.ok(!view.includes("API."), "no backend calls from this page");
  assert.ok(index.includes('content="1.37.0"'));
  assert.ok(index.includes("?v=1.37.0"));
  assert.ok(!index.includes("1.32.0"));
});
