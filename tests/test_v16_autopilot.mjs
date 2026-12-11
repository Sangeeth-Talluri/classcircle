// v1.6 Semester Autopilot: syllabus parser, weekly plan, grade
// simulator, persistence merge, and UI markers (incl. honest AI note).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const app = read("assets/js/app.js");
const css = read("assets/css/app.css");

const SYLLABUS = `
CS 101 — Introduction to Computer Science
Fall 2026
Instructor: Dr. Jane Smith, jane@university.edu
Office hours: Tuesdays 2-4pm

Grading breakdown
Assignments 25%
Quizzes: 15%
Midterm 20%
Final Exam: 30%
Participation — 10% of grade

Grade scale: A = 90-100%, B = 80-89%, C = 70-79%
Late work loses a 10% penalty per day.

Schedule
Week 1 | Sep 2 | Reading: Chapter 1
Homework 1 due September 15th
Quiz 1 — 9/22
Midterm Exam — October 14 (20%)
Project proposal due 2026-10-28
Lab 3 due Nov 4
Paper 1 due 18 November
Final Exam: December 16, 2026
Assignment 9: Trees (date TBA)
`;

test("parser: course, instructor, grading weights", () => {
  const p = L.parseSyllabus(SYLLABUS, { year: 2026 });
  assert.match(p.courseName, /^CS 101/);
  assert.match(p.courseName, /Introduction to Computer Science/);
  assert.equal(p.instructor, "Dr. Jane Smith");
  assert.deepEqual(
    Object.fromEntries(p.grading.map(g => [g.label, g.weightPct])),
    { Assignments: 25, Quizzes: 15, Midterm: 20, "Final Exam": 30,
      Participation: 10 });
  // Grade-scale and late-penalty lines are not components.
  assert.ok(!p.grading.some(g => /penalty|^A$|^B$/.test(g.label)));
});

test("parser: dated items, types, all date formats", () => {
  const p = L.parseSyllabus(SYLLABUS, { year: 2026 });
  const byTitle = Object.fromEntries(p.items.map(i => [i.title, i]));
  assert.equal(byTitle["Reading: Chapter 1"].dueDate, "2026-09-02");
  assert.equal(byTitle["Reading: Chapter 1"].type, "reading");
  assert.equal(byTitle["Homework 1"].dueDate, "2026-09-15"); // September 15th
  assert.equal(byTitle["Homework 1"].type, "assignment");
  assert.equal(byTitle["Quiz 1"].dueDate, "2026-09-22");     // 9/22
  assert.equal(byTitle["Quiz 1"].type, "quiz");
  assert.equal(byTitle["Midterm Exam"].dueDate, "2026-10-14");
  assert.equal(byTitle["Midterm Exam"].type, "exam");
  assert.equal(byTitle["Midterm Exam"].weightPct, 20);
  assert.equal(byTitle["Project proposal"].dueDate, "2026-10-28"); // ISO
  assert.equal(byTitle["Project proposal"].type, "project");
  assert.equal(byTitle["Lab 3"].dueDate, "2026-11-04");
  assert.equal(byTitle["Paper 1"].dueDate, "2026-11-18");    // 18 November
  assert.equal(byTitle["Final Exam"].dueDate, "2026-12-16"); // explicit year
  assert.equal(byTitle["Final Exam"].type, "exam");
  // Chronological, undated last.
  const dates = p.items.map(i => i.dueDate);
  assert.deepEqual(dates.slice(0, -1), [...dates.slice(0, -1)].sort());
  assert.equal(dates[dates.length - 1], null);
});

test("parser: never invents dates; warns instead", () => {
  const p = L.parseSyllabus(SYLLABUS, { year: 2026 });
  const tba = p.items.find(i => /Assignment 9/.test(i.title));
  assert.equal(tba.dueDate, null);
  assert.ok(p.warnings.some(w => /no date/.test(w)));

  const empty = L.parseSyllabus("Welcome to the course. Be kind.", { year: 2026 });
  assert.equal(empty.items.length, 0);
  assert.equal(empty.grading.length, 0);
  assert.equal(empty.courseName, null);
  assert.ok(empty.warnings.length >= 2);

  // Feb 30 is not a real date and must not become one.
  const bad = L.parseSyllabus("Quiz 1 due Feb 30", { year: 2026 });
  assert.ok(!bad.items.some(i => i.dueDate === "2026-02-30"));
  assert.ok(bad.warnings.some(w => /not real calendar dates/.test(w)));
});

test("parser: one-line grading, %-first, fall-term year rollover", () => {
  const p = L.parseSyllabus(
    "MATH 220 Linear Algebra\nFall 2026\n" +
    "Grading: Homework 30%, 20% — Quizzes, Final Exam 50%\n" +
    "Homework 1 due Sep 10\nFinal Exam due Jan 12");
  assert.deepEqual(
    Object.fromEntries(p.grading.map(g => [g.label, g.weightPct])),
    { Homework: 30, Quizzes: 20, "Final Exam": 50 });
  const dates = Object.fromEntries(p.items.map(i => [i.title, i.dueDate]));
  assert.equal(dates["Homework 1"], "2026-09-10");
  assert.equal(dates["Final Exam"], "2027-01-12"); // Jan in a Fall term
});

test("parser: weights not summing to 100 warn", () => {
  const p = L.parseSyllabus("Midterm 20%\nFinal Exam 30%", { year: 2026 });
  assert.ok(p.warnings.some(w => /add to 50%/.test(w)));
});

test("weeklyPlan: overdue, 7 day buckets, upcoming/undated counts", () => {
  const items = [
    { title: "old", dueDate: "2026-09-10" },
    { title: "today", dueDate: "2026-09-15" },
    { title: "fri", dueDate: "2026-09-18" },
    { title: "edge", dueDate: "2026-09-21" },   // today + 6: inside
    { title: "later", dueDate: "2026-09-22" },  // today + 7: outside
    { title: "nodate", dueDate: null },
  ];
  const wp = L.weeklyPlan(items, "2026-09-15");
  assert.equal(wp.today, "2026-09-15");
  assert.equal(wp.weekEnd, "2026-09-21");
  assert.deepEqual(wp.overdue.map(i => i.title), ["old"]);
  assert.equal(wp.days.length, 7);
  assert.deepEqual(wp.days[0].items.map(i => i.title), ["today"]);
  assert.deepEqual(wp.days[3].items.map(i => i.title), ["fri"]);
  assert.deepEqual(wp.thisWeek.map(i => i.title), ["today", "fri", "edge"]);
  assert.equal(wp.upcomingCount, 1);
  assert.equal(wp.undatedCount, 1);
});

test("gradeSimulator: needed average math", () => {
  const grading = [
    { label: "Assignments", weightPct: 25 },
    { label: "Midterm", weightPct: 25 },
    { label: "Final Exam", weightPct: 50 },
  ];
  // Banked 80*.25 + 90*.25 = 42.5; need (90-42.5)/50 = 95% on final.
  const r = L.gradeSimulator(grading,
    { Assignments: 80, midterm: 90 }, 90); // label match is case-insensitive
  assert.equal(r.currentPct, 85);
  assert.equal(r.earnedPct, 42.5);
  assert.equal(r.remainingWeight, 50);
  assert.equal(r.neededAvgPct, 95);
  assert.equal(r.feasibility, "challenging");
  assert.equal(r.normalized, false);

  const easy = L.gradeSimulator(grading, { Assignments: 100, Midterm: 100 }, 80);
  assert.equal(easy.neededAvgPct, 60);
  assert.equal(easy.feasibility, "comfortable");
});

test("gradeSimulator: infeasible, secured, complete, no scores", () => {
  const grading = [{ label: "Midterm", weightPct: 50 },
                   { label: "Final", weightPct: 50 }];
  const no = L.gradeSimulator(grading, { Midterm: 40 }, 90);
  assert.equal(no.neededAvgPct, 140);
  assert.equal(no.feasibility, "infeasible");
  assert.match(no.feasibilityLabel, /tops out at 70%/);

  const secured = L.gradeSimulator(grading, { Midterm: 100 }, 50);
  assert.equal(secured.feasibility, "already-secured");

  const done = L.gradeSimulator(grading, { Midterm: 90, Final: 80 }, 90);
  assert.equal(done.feasibility, "complete-missed");
  assert.equal(done.neededAvgPct, null);
  assert.equal(done.remainingWeight, 0);

  const fresh = L.gradeSimulator(grading, {}, 90);
  assert.equal(fresh.currentPct, null);
  assert.equal(fresh.neededAvgPct, 90);
});

test("gradeSimulator: weights != 100 are normalized and noted", () => {
  // Total 75: midterm 80 on 20/75 of grade; target 90 needs 93.6 avg.
  const r = L.gradeSimulator(
    [{ label: "Midterm", weightPct: 20 }, { label: "Final", weightPct: 30 },
     { label: "Assignments", weightPct: 25 }],
    { Midterm: 80 }, 90);
  assert.equal(r.totalWeight, 75);
  assert.equal(r.normalized, true);
  assert.match(r.note, /normalized to 100%/);
  assert.equal(r.neededAvgPct, 93.6);
  assert.equal(L.gradeSimulator([], {}, 90).feasibility, "no-grading");
});

test("mergeAutopilot: appends, matches by code, replaces on re-parse", () => {
  const parsed = L.parseSyllabus(SYLLABUS, { year: 2026 });
  const plan = { termLabel: "Fall 2026", courses: [
    { name: "HIST 210", credits: 3, expectedGrade: "A" }], milestones: [] };
  const merged = L.mergeAutopilot(plan, parsed);
  assert.equal(merged.courses.length, 2);
  assert.equal(plan.courses.length, 1); // input untouched
  const cs = merged.courses.find(c => /CS 101/.test(c.name));
  assert.equal(cs.credits, 3);
  assert.ok(cs.autopilot.items.length >= 8);
  assert.equal(cs.autopilot.grading.length, 5);
  assert.equal(cs.autopilot.instructor, "Dr. Jane Smith");
  // The extended shape still passes plan validation.
  assert.equal(L.validateSemesterPlan(
    { ...merged, creditsTarget: 15 }).ok, true);

  // Re-parse with a shorter label matches by course code, keeps credits.
  merged.courses[1].credits = 4;
  const again = L.mergeAutopilot(merged,
    { courseName: "CS 101", items: [], grading: [{ label: "Final", weightPct: 100 }] });
  assert.equal(again.courses.length, 2);
  assert.equal(again.courses[1].credits, 4);
  assert.equal(again.courses[1].autopilot.grading[0].label, "Final");

  // Flattened calendar view is chronological and course-tagged.
  const flat = L.autopilotItems(merged);
  assert.ok(flat.every(i => /CS 101/.test(i.course)));
  assert.equal(flat[0].dueDate, "2026-09-02");
});

test("cleanAutopilot: drops junk shapes, caps sizes", () => {
  assert.equal(L.cleanAutopilot(null), null);
  assert.equal(L.cleanAutopilot({ items: "nope" }), null);
  const clean = L.cleanAutopilot({
    items: [{ title: "Quiz", type: "bogus", dueDate: "not-a-date", weightPct: 500 },
            { title: "", type: "exam" }],
    grading: [{ label: "Final", weightPct: 40 }, { label: "Bad", weightPct: -1 }],
  });
  assert.deepEqual(clean.items,
    [{ title: "Quiz", type: "other", dueDate: null, weightPct: null }]);
  assert.deepEqual(clean.grading, [{ label: "Final", weightPct: 40 }]);
});

test("UI markers: autopilot section, preview editing, honest AI note", () => {
  for (const marker of [
    "Semester Autopilot", 'id="ap-text"', 'id="ap-course"',
    'id="ap-parse"', "Parse syllabus", 'id="ap-ai"',
    "Enhance with Circle AI",
    "AI parse unlocks when Circle AI is configured — smart parser used",
    "Save to semester plan", "This week", "Grade simulator",
    "Autopilot calendar", "data-ap-del", "ap-p-date",
    "L.parseSyllabus", "L.weeklyPlan", "L.gradeSimulator",
    "L.mergeAutopilot", "API.aiStatus", "API.aiAsk",
  ]) assert.ok(app.includes(marker), `app.js missing: ${marker}`);
  // Persistence reuses the existing semester_plans save (courses jsonb).
  assert.ok(app.includes("API.saveSemesterPlan"));
  assert.ok(app.includes('localSet("cc-semester-plan", plan)'));
  // User text is escaped in autopilot rendering.
  assert.ok(app.includes("esc(x.title)"));
  assert.ok(app.includes("esc(g.label)"));
  for (const marker of [".autopilot", ".ap-badge--exam", ".ap-preview-row",
                        ".ap-sim-result"])
    assert.ok(css.includes(marker), `app.css missing: ${marker}`);
});
