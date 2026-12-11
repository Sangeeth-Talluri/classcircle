// v1.10.0: guided Apply journey — persona doors, one next step,
// plain-language copy (no workspace/tracker/inventory in UI).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const app = fs.readFileSync(new URL("../assets/js/app.js", import.meta.url), "utf8");
const index = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("plain status labels humans understand", () => {
  assert.equal(L.applicationStatusLabel("researching"), "Not started");
  assert.equal(L.applicationStatusLabel("drafting"), "In progress");
  assert.equal(L.applicationStatusLabel("ready"), "Ready to submit");
  assert.equal(L.applicationStatusLabel("submitted"), "Submitted");
  assert.equal(L.applicationStatusLabel("decision"), "Decision in");
  assert.equal(L.componentStatusLabel("todo"), "Not started");
  assert.equal(L.componentStatusLabel("waived"), "Not needed");
  assert.equal(L.plainRound("ea"), "Early Action");
  assert.equal(L.plainRound("rolling"), "Rolling admissions");
});

test("journey stages list -> essays -> submitted -> decisions", () => {
  assert.equal(L.applicationJourney([], []).percent, 0);
  const j = L.applicationJourney(
    [{ college_name: "GSU", status: "drafting",
       components: [{ kind: "essay", title: "Main essay", status: "ready" }] }], []);
  assert.deepEqual(j.stages.map(s => s.done), [true, true, false, false]);
  assert.equal(j.percent, 50);
  assert.equal(j.current, "submitted");
});

test("one next step: empty, component, submit, decide", () => {
  assert.equal(L.nextApplicationStep([], []).title, "Build your college list");
  const step = L.nextApplicationStep(
    [{ college_name: "Georgia State University", status: "drafting", deadline: "2027-01-15",
       components: [{ kind: "essay", title: "Main essay draft", status: "todo", due_date: "2026-12-22" }] }],
    [], "2026-12-10");
  assert.match(step.title, /Main essay draft — Georgia State University/);
  assert.match(step.detail, /Due in 12 day/);
  const submit = L.nextApplicationStep(
    [{ college_name: "GSU", status: "ready", deadline: "2026-12-20", components: [] }], [], "2026-12-10");
  assert.match(submit.title, /Send your GSU application/);
  const decide = L.nextApplicationStep(
    [{ college_name: "GSU", status: "submitted", components: [] }], [], "2026-12-10");
  assert.match(decide.title, /Decisions are coming/);
});

test("deadlines grouped this week / this month / later", () => {
  const g = L.groupDeadlines(
    [{ date: "2026-12-08" }, { date: "2026-12-12" }, { date: "2027-01-05" }, { date: "2027-03-01" }],
    "2026-12-10");
  assert.equal(g.overdue.length, 1);
  assert.equal(g.thisWeek.length, 1);
  assert.equal(g.thisMonth.length, 1);
  assert.equal(g.later.length, 1);
});

test("persona doors cover HS and college painful problems", () => {
  const hs = L.personaDoors("highschool").map(d => d.title);
  for (const t of ["Find colleges", "Build my list", "Essays", "Deadlines", "Money & aid"])
    assert.ok(hs.includes(t), t);
  const col = L.personaDoors("college").map(d => d.title);
  for (const t of ["Help with a subject", "Study together", "Sell & earn", "My semester", "Career next"])
    assert.ok(col.includes(t), t);
});

test("UI copy: guided journey, banned jargon gone from Apply surface", () => {
  for (const s of ["Your next step", "Build my list", "My colleges", "Money &amp; aid",
    "What you will study", "in high school", "in college",
    "This week", "This month", "applicationStatusLabel", "personaDoors"])
    assert.ok(app.includes(s), s);
  for (const banned of ["application workspaces", "Add workspace", "Save workspace",
    "Add to tracker", "Deadline calendar", "Course inventory",
    "Application command center", "One-shot balanced list"])
    assert.ok(!app.includes(banned), banned);
});

test("version 1.16.0 in meta and asset refs", () => {
  assert.ok(index.includes('<meta name="version" content="1.16.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 5 && refs.every(r => r === "?v=1.16.0"), refs.join(","));
});
