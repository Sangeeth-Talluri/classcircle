// Pure-logic tests. Run: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const colleges = JSON.parse(fs.readFileSync(new URL("../data/colleges.json", import.meta.url))).colleges;
const buddies = JSON.parse(fs.readFileSync(new URL("../data/buddies.json", import.meta.url))).buddies;
const tutors = JSON.parse(fs.readFileSync(new URL("../data/tutors.json", import.meta.url))).tutors;

test("filterColleges: no filters returns all", () => {
  assert.equal(L.filterColleges(colleges, {}).length, colleges.length);
});

test("filterColleges: major + cost band", () => {
  const r = L.filterColleges(colleges, { major: "Computer Science", costBand: "$" });
  assert.ok(r.length >= 1);
  assert.ok(r.every(c => c.costBand === "$" && c.strengths.includes("Computer Science")));
});

test("filterColleges: query matches city and strengths", () => {
  assert.ok(L.filterColleges(colleges, { query: "atlanta" }).length >= 3);
  assert.equal(L.filterColleges(colleges, { query: "zzzznope" }).length, 0);
});

test("matchScore: full overlap scores high with reasons", () => {
  const me = { level: "College freshman", subjects: ["Calculus", "Physics"],
    goals: ["Pass first semester"], style: "Problem sets together",
    timezone: "UTC-6 (Central)", languages: ["English"] };
  const marcus = buddies.find(b => b.id === "sample-marcus");
  const m = L.matchScore(me, marcus);
  assert.ok(m.score >= 85, `score ${m.score}`);
  assert.ok(m.reasons.some(r => r.includes("Calculus")));
});

test("matchScore: no overlap scores zero, no reasons", () => {
  const m = L.matchScore({ subjects: ["Latin"], goals: [], languages: [] },
                         buddies[0]);
  assert.equal(m.score, 0);
  assert.deepEqual(m.reasons, []);
});

test("rankBuddies: sorted descending", () => {
  const ranked = L.rankBuddies({ subjects: ["Biology"], goals: ["College applications"],
    languages: ["English"] }, buddies);
  for (let i = 1; i < ranked.length; i++)
    assert.ok(ranked[i - 1].score >= ranked[i].score);
  assert.ok(ranked[0].score > 0);
});

test("filterTutors: rate band cap and subject", () => {
  const cheap = L.filterTutors(tutors, { maxRateBand: "$" });
  assert.ok(cheap.length >= 1 && cheap.every(t => t.rateBand === "$"));
  const bio = L.filterTutors(tutors, { subject: "Biology" });
  assert.ok(bio.every(t => t.subjects.includes("Biology")));
});

test("daysUntil: future, today, past", () => {
  const today = new Date("2026-12-10T12:00:00Z");
  assert.equal(L.daysUntil("2026-12-25", today), 15);
  assert.equal(L.daysUntil("2026-12-10", today), 0);
  assert.equal(L.daysUntil("2026-12-01", today), -9);
});

test("examPlan: imminent exam means daily past papers", () => {
  const plan = L.examPlan({ subject: "Bio", date: "2026-12-12", confidence: 2 },
                          new Date("2026-12-10T12:00:00Z"));
  assert.equal(plan.daysLeft, 2);
  assert.equal(plan.sessionsPerWeek, 7);
  assert.match(plan.focus, /Past papers/);
});

test("examPlan: far exam, high confidence means light review", () => {
  const plan = L.examPlan({ subject: "Bio", date: "2027-03-01", confidence: 5 },
                          new Date("2026-12-10T12:00:00Z"));
  assert.equal(plan.sessionsPerWeek, 2);
  assert.ok(plan.milestones.length >= 3);
});

test("examPlan: past exam is honest", () => {
  const plan = L.examPlan({ subject: "Bio", date: "2026-12-01", confidence: 3 },
                          new Date("2026-12-10T12:00:00Z"));
  assert.equal(plan.sessionsPerWeek, 0);
  assert.match(plan.focus, /passed/);
});

test("applicationProgress: steps to percent", () => {
  assert.equal(L.applicationProgress({ steps: {} }), 0);
  assert.equal(L.applicationProgress({ steps: { essays: true, submitted: true } }), 40);
  assert.equal(L.applicationProgress({ steps: { essays: true, recommendations: true,
    scores: true, aidForms: true, submitted: true } }), 100);
});

test("introMessage: strips sample label, includes goal", () => {
  const msg = L.introMessage(
    { level: "High school senior", subjects: ["Biology"], goals: ["College applications"] },
    buddies[0], "buddy");
  assert.ok(!msg.includes("(sample)"));
  assert.match(msg, /College applications/);
});
