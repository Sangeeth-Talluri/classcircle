// v1.33.0 Academic Hub complete (pillar 1): assignments/homework/
// projects, timetable, grades/GPA + forecast, attendance, syllabus
// topics, progress report, My Day integration. Owner-only tables.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const app = read("assets/js/app.js");
const api = read("assets/js/api.js");
const index = read("index.html");
const migration = read(
  "supabase/migrations/20261211000018_academic_hub.sql");
const HS = { role: "student", level: "high_school" };
const COLLEGE = { role: "student", level: "college" };
const NOW = new Date("2026-12-11T12:00:00");

test("version 1.33.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.33.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.33.0"),
    refs.join(","));
  assert.ok(app.includes("v1.33.0"));
});

test("persona labels: HS homework/subject/teacher, college assignments", () => {
  const hs = L.academicLabels(HS), col = L.academicLabels(COLLEGE);
  assert.equal(hs.work, "Homework");
  assert.equal(hs.subject, "Subject");
  assert.equal(hs.teacher, "Teacher");
  assert.equal(col.work, "Assignments");
  assert.equal(col.subject, "Course");
  assert.equal(col.teacher, "Instructor");
  for (const p of [null, HS, COLLEGE,
      { role: "tutor", level: "college" },
      { role: "mentor", level: "college" }])
    assert.ok(L.navForPersona(p).includes("academic"),
      "academic in every persona nav");
  assert.equal(L.doorForRoute("academic"), "learn");
  assert.ok(L.doorItems(HS, "learn").some((i) => i.route === "academic"));
  assert.ok(L.doorItems(COLLEGE, "learn")
    .some((i) => i.route === "academic"));
  assert.ok(app.includes("academic: vAcademic"));
  assert.ok(index.includes('data-route="academic"'));
});

test("assignment grouping: overdue/today/week/later/done + priority", () => {
  const mk = (title, due, status, priority) => ({
    title, due_at: due, status: status || "not_started",
    priority: priority || "normal", subject: "CS" });
  const g = L.groupAssignments([
    mk("late", "2026-12-10T09:00:00"),
    mk("today", "2026-12-11T18:00:00"),
    mk("week", "2026-12-15T09:00:00"),
    mk("later", "2027-01-20T09:00:00"),
    mk("done-late", "2026-12-01T09:00:00", "submitted"),
    mk("graded", "2026-12-02T09:00:00", "graded"),
    mk("week-low", "2026-12-15T09:00:00", "not_started", "low"),
    mk("week-high", "2026-12-15T09:00:00", "not_started", "high")
  ], NOW);
  assert.deepEqual(g.overdue.map((a) => a.title), ["late"]);
  assert.deepEqual(g.today.map((a) => a.title), ["today"]);
  assert.deepEqual(g.week.map((a) => a.title),
    ["week-high", "week", "week-low"]);
  assert.deepEqual(g.later.map((a) => a.title), ["later"]);
  assert.equal(g.done.length, 2);
  const stats = L.assignmentStats([
    mk("a", "2026-12-10T09:00:00"), mk("b", "2026-12-11T18:00:00"),
    mk("c", "2026-12-01T09:00:00", "graded"),
    mk("d", "2026-12-01T09:00:00", "submitted")], NOW);
  assert.equal(stats.overdue, 1);
  assert.equal(stats.dueToday, 1);
  assert.equal(stats.completionPct, 50);
  assert.equal(L.assignmentStats([]).completionPct, null);
});

test("assignment validation + subtask milestones", () => {
  assert.equal(L.validateAssignment({
    subject: "CS", title: "HW", due_at: "2026-12-12T09:00:00Z",
    kind: "homework", status: "not_started", priority: "high"
  }).ok, true);
  assert.equal(L.validateAssignment({ subject: "", title: "x" }).ok, false);
  assert.equal(L.validateAssignment({
    subject: "CS", title: "HW", due_at: "2026-12-12T09:00:00Z",
    group_members: "mail me at a@b.com" }).ok, false,
    "no contact details in group members");
  const prog = L.subtaskProgress([
    { label: "Research", done: true }, { label: "Draft", done: false },
    { label: "  ", done: true }]);
  assert.deepEqual(prog, { done: 1, total: 2, pct: 50 });
  assert.equal(L.subtaskProgress([]).pct, null);
});

test("timetable: validation, Mon-first week, today view", () => {
  assert.equal(L.validateClassSlot({ course: "CS", day_of_week: 1,
    start_time: "09:30", end_time: "10:45" }).ok, true);
  assert.equal(L.validateClassSlot({ course: "CS", day_of_week: 1,
    start_time: "10:45", end_time: "09:30" }).ok, false);
  assert.equal(L.validateClassSlot({ course: "CS", day_of_week: 7,
    start_time: "09:30", end_time: "10:45" }).ok, false);
  const classes = [
    { course: "Math", day_of_week: 5, start_time: "13:00", end_time: "14:00" },
    { course: "CS", day_of_week: 5, start_time: "09:30", end_time: "10:45" },
    { course: "English", day_of_week: 1, start_time: "11:00", end_time: "12:00" }];
  const week = L.timetableByDay(classes);
  assert.equal(week[0].name, "Monday");
  assert.deepEqual(week[4].slots.map((c) => c.course), ["CS", "Math"]);
  // 2026-12-11 is a Friday (day 5)
  assert.deepEqual(
    L.classesToday(classes, new Date("2026-12-11T12:00:00"))
      .map((c) => c.course), ["CS", "Math"]);
});

test("grades: percent from points/percent/letter, letter bands", () => {
  assert.equal(L.gradePercent({ points_earned: 44, points_possible: 50 }), 88);
  assert.equal(L.gradePercent({ percent: 91.5 }), 91.5);
  assert.equal(L.gradePercent({ letter: "B" }), 85);
  assert.equal(L.gradePercent({}), null);
  assert.equal(L.letterForPercent(97), "A+");
  assert.equal(L.letterForPercent(93), "A");
  assert.equal(L.letterForPercent(90), "A-");
  assert.equal(L.letterForPercent(83), "B");
  assert.equal(L.letterForPercent(60), "D-");
  assert.equal(L.letterForPercent(59), "F");
  assert.equal(L.validateGrade({ course: "CS", percent: 88 }).ok, true);
  assert.equal(L.validateGrade({ course: "CS" }).ok, false);
  assert.equal(L.validateGrade({ course: "CS", percent: 200 }).ok, false);
});

test("GPA: credit-weighted 4.0, points-weighted courses, honest null", () => {
  const grades = [
    { course: "CS 1301", points_earned: 18, points_possible: 20, credits: 4 },
    { course: "CS 1301", points_earned: 82, points_possible: 100, credits: 4 },
    { course: "MATH", percent: 85, credits: 3 },
    { course: "ENGL", letter: "A", credits: 3 }];
  const courses = L.courseGrades(grades);
  const cs = courses.find((c) => c.course === "CS 1301");
  assert.equal(cs.percent, 83.3); // 100/120 points-weighted
  assert.equal(cs.letter, "B");
  assert.equal(cs.credits, 4);
  const g = L.gpa(grades);
  // B=3.0*4 + B(85)=3.0*3 + A=4.0*3 = 33/10
  assert.equal(g.gpa, 3.3);
  assert.equal(g.credits, 10);
  assert.equal(L.gpa([]), null);
});

test("forecast: reachable, secured, out of reach, missed", () => {
  const r = L.gradeForecast(80, 100, 100, 90);
  assert.equal(r.state, "reachable");
  assert.equal(r.neededPercent, 100);
  assert.equal(r.currentPercent, 80);
  assert.equal(L.gradeForecast(95, 100, 5, 90).state, "secured");
  const o = L.gradeForecast(50, 100, 10, 90);
  assert.equal(o.state, "out_of_reach");
  assert.ok(o.neededPercent > 100);
  assert.equal(L.gradeForecast(80, 100, 0, 90).state, "missed");
  assert.equal(L.gradeForecast(95, 100, 0, 90).state, "secured");
  assert.equal(L.gradeForecast(0, 0, 0, 90).ok, false);
});

test("attendance: pct, late counts, shortage warning + recovery", () => {
  const rows = [
    { course: "CS", status: "present" }, { course: "CS", status: "late" },
    { course: "CS", status: "present" }, { course: "CS", status: "absent" },
    { course: "Math", status: "present" }, { course: "Math", status: "absent" }];
  const att = L.attendanceSummary(rows);
  const cs = att.courses.find((c) => c.course === "CS");
  assert.equal(cs.pct, 75);
  assert.equal(cs.warning, false);
  const math = att.courses.find((c) => c.course === "Math");
  assert.equal(math.pct, 50);
  assert.equal(math.warning, true);
  assert.equal(math.classesToRecover, 2); // 3/4 = 75%
  assert.deepEqual(att.warnings, ["Math"]);
  assert.equal(att.overallPct, 66.7);
  assert.equal(L.attendanceSummary([]).overallPct, null);
});

test("topics: confidence progress per subject and overall", () => {
  const prog = L.topicProgress([
    { subject: "CS", topic: "Loops", confidence: "confident" },
    { subject: "CS", topic: "Functions", confidence: "learning" },
    { subject: "CS", topic: "Files", confidence: "not_started" },
    { subject: "Math", topic: "Unit circle", confidence: "confident" }]);
  const cs = prog.subjects.find((s) => s.subject === "CS");
  assert.equal(cs.pct, 50); // (1 + 0.5) / 3
  assert.equal(prog.overallPct, 63); // 2.5 / 4
  assert.equal(L.topicProgress([]).overallPct, null);
});

test("report + trend: summary signals, no invented numbers", () => {
  const report = L.academicReport({
    assignments: [
      { subject: "CS", title: "a", due_at: "2026-12-10T09:00:00",
        status: "not_started" },
      { subject: "CS", title: "b", due_at: "2026-12-01T09:00:00",
        status: "graded" }],
    grades: [
      { course: "CS", percent: 70, credits: 3, graded_on: "2026-11-01" },
      { course: "CS", percent: 75, credits: 3, graded_on: "2026-11-15" },
      { course: "CS", percent: 90, credits: 3, graded_on: "2026-12-01" },
      { course: "CS", percent: 95, credits: 3, graded_on: "2026-12-08" }],
    attendance: [{ course: "CS", status: "present" }],
    topics: [{ subject: "CS", topic: "Loops", confidence: "confident" }],
    streak: { current: 5 }
  }, NOW);
  assert.equal(report.completionPct, 50);
  assert.equal(report.overdue, 1);
  assert.equal(report.attendancePct, 100);
  assert.equal(report.topicPct, 100);
  assert.equal(report.trend.length, 4);
  assert.equal(report.trendDelta, 20); // 92.5 - 72.5
  assert.equal(report.streak.current, 5);
  const empty = L.academicReport({}, NOW);
  assert.equal(empty.gpa, null);
  assert.equal(empty.completionPct, null);
});

test("My Day: overdue/due items, today's classes, next exam kept", () => {
  const day = L.myDay(COLLEGE, {
    assignments: [
      { subject: "CS", title: "Lab 6", status: "in_progress",
        due_at: "2026-12-10T09:00:00" },
      { subject: "Math", title: "Problem set", status: "not_started",
        due_at: "2026-12-11T23:00:00" },
      { subject: "ENGL", title: "Essay", status: "submitted",
        due_at: "2026-12-10T09:00:00" }],
    classes: [
      { course: "CS 1301", day_of_week: 5, start_time: "09:30",
        end_time: "10:45", location: "Langdale 300" },
      { course: "Math", day_of_week: 1, start_time: "13:00",
        end_time: "14:15" }],
    exams: [{ subject: "CS", exam_date: "2026-12-18" }]
  }, NOW);
  assert.equal(day.overdueCount, 1);
  assert.equal(day.dueTodayCount, 1);
  assert.deepEqual(day.todayClasses.map((c) => c.course), ["CS 1301"]);
  assert.ok(day.items.some((i) => i.kind === "overdue" &&
    i.route === "academic"));
  assert.ok(day.items.some((i) => i.kind === "exam"));
  assert.ok(app.includes("API.myAssignments(uid)"));
  assert.ok(app.includes("No classes today"));
});

test("migration: five owner-only tables, RLS, indexes, no anon", () => {
  for (const table of ["academic_assignments", "academic_classes",
      "academic_grades", "academic_attendance", "academic_topics"]) {
    assert.ok(migration.includes(
      `alter table public.${table} enable row level security`), table);
    assert.ok(migration.includes(
      `revoke all on public.${table} from anon, authenticated`), table);
    assert.ok(migration.includes(
      `create policy "${table}: owner only"`), table);
    assert.ok(!new RegExp(`grant[^;]*on public\\.${table} to anon`)
      .test(migration), table + " no anon grant");
    assert.ok(!new RegExp(`grant update \\(profile_id`)
      .test(migration), "profile_id never updatable");
  }
  assert.ok(migration.includes("profile_id = (select auth.uid())"));
  assert.ok(migration.includes("academic_assignments_profile_due_idx"));
  assert.ok(migration.includes("unique (profile_id, course, day)"));
  assert.ok(migration.includes("check (end_time > start_time)"));
  assert.ok(api.includes("myAssignments") && api.includes("saveGrade") &&
    api.includes("saveAttendance") && api.includes("myTopics"));
  assert.ok(api.includes(".limit(200)"), "bounded lists (100k rule)");
});

test("pillar 1 shipped; own records never paywalled", () => {
  const pillar = L.PILLARS.find((p) => p.id === "academic-hub");
  assert.equal(pillar.status, "shipped");
  assert.ok(pillar.routes.includes("academic"));
  const row = L.FEATURE_MATRIX.find((r) =>
    r.feature.startsWith("Academic Hub"));
  assert.ok(row && row.gate === "none");
  assert.ok(app.includes("never paywalled") ||
    app.includes("Nothing here is ranked, compared or sold"));
  assert.equal(L.askRoute("when is my homework due", HS).route, "academic");
  assert.equal(L.askRoute("what is my gpa", COLLEGE).route, "academic");
});
