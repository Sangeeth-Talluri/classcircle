// v1.3.0: past questions, lecturer ratings, professions, semester.
// Run: node --test tests/test_v13.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const mig6 = read("supabase/migrations/20261210000006_v13_questions_lecturers_semester.sql");
const api = read("assets/js/api.js");
const app = read("assets/js/app.js");
const index = read("index.html");

const SAMPLE_Q = [
  { id: "a", subject: "Biology", course: "Intro Biology", examType: "quiz",
    year: 2025, title: "Cells", body: "What is a cell?", answer: "Unit of life", isSample: true },
  { id: "b", subject: "Mathematics", course: "Calculus I", exam_type: "midterm",
    year: 2024, title: "Limits", body: "Define a limit", answer: null, is_sample: false },
];

test("filterPastQuestions: subject/type/year/query, both row shapes", () => {
  assert.equal(L.filterPastQuestions(SAMPLE_Q, {}).length, 2);
  assert.equal(L.filterPastQuestions(SAMPLE_Q, { subject: "biology" })[0].id, "a");
  assert.equal(L.filterPastQuestions(SAMPLE_Q, { examType: "midterm" })[0].id, "b");
  assert.equal(L.filterPastQuestions(SAMPLE_Q, { year: "2025" })[0].id, "a");
  assert.equal(L.filterPastQuestions(SAMPLE_Q, { query: "calculus" })[0].id, "b");
  assert.equal(L.filterPastQuestions(SAMPLE_Q, { course: "intro" })[0].id, "a");
  assert.equal(L.filterPastQuestions(SAMPLE_Q, { subject: "History" }).length, 0);
});

test("validatePastQuestion: attestation required, contact info rejected", () => {
  const good = { subject: "Biology", course: "Intro", examType: "quiz", year: 2025,
                 title: "Cells", body: "What is a cell?", answer: "", rightsAttested: true };
  assert.equal(L.validatePastQuestion(good).ok, true);
  assert.equal(L.validatePastQuestion({ ...good, rightsAttested: false }).ok, false);
  assert.equal(L.validatePastQuestion({ ...good, body: "mail me at a@b.com" }).ok, false);
  assert.equal(L.validatePastQuestion({ ...good, examType: "leaked-final" }).ok, false);
  assert.equal(L.validatePastQuestion({ ...good, year: 1800 }).ok, false);
  assert.ok(L.containsContactInfo("x@y.edu"));
  assert.ok(!L.containsContactInfo("2x + 3 = 7"));
});

test("practiceScore: self-check counts only marked questions", () => {
  const s = L.practiceScore(SAMPLE_Q, { a: true, b: false });
  assert.deepEqual(s, { total: 2, answered: 2, correct: 1, percent: 50 });
  assert.equal(L.practiceScore(SAMPLE_Q, {}).percent, 0);
});

test("validateLecturerRating: scores, guided tags, comment rules", () => {
  const good = { lecturerName: "Prof. A", course: "Bio", term: "Fall 2026",
                 clarity: 5, fairness: 4, support: 4, workload: 3,
                 tags: ["worked examples"], comment: "Great." };
  assert.equal(L.validateLecturerRating(good).ok, true);
  assert.equal(L.validateLecturerRating({ ...good, clarity: 6 }).ok, false);
  assert.equal(L.validateLecturerRating({ ...good, clarity: 0 }).ok, false);
  assert.equal(L.validateLecturerRating({ ...good, tags: ["evil"] }).ok, false);
  assert.equal(L.validateLecturerRating(
    { ...good, tags: L.LECTURER_TAGS.slice(0, 6) }).ok, false);
  assert.equal(L.validateLecturerRating({ ...good, comment: "a@b.com" }).ok, false);
  assert.equal(L.validateLecturerRating({ ...good, term: "" }).ok, false);
});

test("aggregateLecturerRatings: nothing publishes below threshold 3", () => {
  const row = { clarity: 5, fairness: 5, support: 5, workload: 1, tags: ["approachable"] };
  const under = L.aggregateLecturerRatings([row, row]);
  assert.equal(under.enough, false);
  assert.equal(under.clarity, null);
  assert.deepEqual(under.topTags, []);
  const over = L.aggregateLecturerRatings([row, row,
    { clarity: 2, fairness: 2, support: 2, workload: 4, tags: ["approachable", "fast pace"] }]);
  assert.equal(over.enough, true);
  assert.equal(over.clarity, 4);
  assert.equal(over.topTags[0].tag, "approachable");
  assert.equal(over.topTags[0].count, 3);
});

test("filterProfessions: major + query", () => {
  const profs = JSON.parse(read("data/professions.json")).professions;
  assert.ok(profs.length >= 10);
  assert.ok(L.filterProfessions(profs, { majorId: "computer-science" })
    .some((p) => p.id === "software-engineer"));
  assert.ok(L.filterProfessions(profs, { query: "nurse" })
    .some((p) => p.id === "registered-nurse"));
  assert.equal(L.filterProfessions(profs, { majorId: "nope" }).length, 0);
});

test("semesterProgress + projectedGpa + validation", () => {
  const plan = { termLabel: "Fall 2026", creditsTarget: 15, gpaGoal: 3.5,
    courses: [{ name: "Bio", credits: 4, expectedGrade: "A" },
              { name: "Calc", credits: 4, expectedGrade: "B" }],
    milestones: [{ label: "a", done: true }, { label: "b", done: false }] };
  const p = L.semesterProgress(plan);
  assert.equal(p.milestonesDone, 1);
  assert.equal(p.creditsPlanned, 8);
  assert.equal(p.projectedGpa, 3.5);
  // 50% milestones * .7 + 53% credits * .3 = 51
  assert.equal(p.percent, 51);
  assert.equal(L.semesterProgress({}).percent, 0);
  assert.equal(L.projectedGpa([{ name: "X", credits: 3 }]), null);
  assert.equal(L.validateSemesterPlan(plan).ok, true);
  assert.equal(L.validateSemesterPlan({ ...plan, gpaGoal: 9 }).ok, false);
  assert.equal(L.validateSemesterPlan({ termLabel: "" }).ok, false);
  assert.ok(L.defaultMilestones().length >= 4);
});

test("migration 6: tables, RLS, attestation, threshold, owner-only plans", () => {
  for (const t of ["past_questions", "past_question_reports",
                   "lecturer_ratings", "semester_plans"])
    assert.ok(mig6.includes(`create table public.${t}`), t);
  assert.equal((mig6.match(/enable row level security/g) || []).length, 4);
  assert.ok(mig6.includes("rights_attested boolean not null check (rights_attested)"));
  assert.ok(mig6.includes("status = 'approved' and report_count < 3"),
    "public read approved-only, auto-hide at 3 reports");
  assert.ok(mig6.includes("report_past_question"), "report/takedown RPC");
  assert.ok(mig6.includes("my_past_questions"), "own submissions RPC");
  assert.ok(mig6.includes("unique (rater_id, lecturer_key, course_key, term_key)"),
    "one rating per user per lecturer/course/term");
  assert.ok(mig6.includes("f.verified_student"), "verified-student-only ratings");
  assert.ok(mig6.includes("not f.is_minor or f.guardian_consent"),
    "minor rater needs guardian consent");
  assert.ok(mig6.includes("coalesce(a.n, 0) >= 3"), "aggregate threshold 3");
  assert.ok(mig6.includes("lecturer_aggregates"));
  assert.ok(mig6.includes('"semester_plans: owner only"'));
  assert.ok(mig6.includes("(select auth.uid())"), "RLS initplan form");
  // No client-writable moderation/sample/report columns.
  assert.ok(!/grant (insert|update) \([^)]*(status|report_count|is_sample|moderation_state)/.test(mig6),
    "moderation columns never client-writable");
  // No public select policy on lecturer_ratings, no anon grant on it.
  assert.ok(!/lecturer_ratings[^;]*for select to anon/.test(mig6));
  assert.ok(!/grant [^;]*on public\.lecturer_ratings to anon/.test(mig6));
  // Contributor identity is not in the public column grant.
  const grant = mig6.match(/grant select \(([^)]*)\)\s+on public\.past_questions to anon/);
  assert.ok(grant && !grant[1].includes("contributor_id"),
    "contributor_id never publicly selectable");
  // Indexes ship with the tables (SCALE.md).
  for (const idx of ["past_questions_public_idx", "lecturer_ratings_lecturer_idx",
                     "semester_plans_profile_idx"])
    assert.ok(mig6.includes(idx), idx);
  assert.ok(mig6.includes("is_sample"), "labeled sample seed");
});

test("api + app wiring for v1.3, honesty labels in UI", () => {
  for (const s of ["listPastQuestions", "createPastQuestion", "reportPastQuestion",
                   "lecturerAggregates", "submitLecturerRating",
                   "mySemesterPlans", "saveSemesterPlan"])
    assert.ok(api.includes(s), s);
  for (const s of ["vQuestions", "vProfessions", "vSemester",
                   "Not enough ratings yet", "rights",
                   "moderated before", "Sample aggregate",
                   "Start timed practice", "Semester journey"])
    assert.ok(app.includes(s), s);
  for (const r of ["questions", "professions", "semester"])
    assert.ok(index.includes(`data-route="${r}"`), r);
  assert.ok(!/cheat(ing)? (answers|sheet)/i.test(app), "no exam-cheating positioning");
});

test("version 1.12.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.12.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 5 && refs.every((r) => r === "?v=1.12.0"), refs.join(","));
});
