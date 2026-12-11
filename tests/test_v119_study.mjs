// v1.29.0 AI Study Buddy complete (pillar 2): quiz generator +
// manual builder, flashcards with SM-2-lite spaced review, timed
// practice tests, document tutor, lecture summarizer, weak
// topics, revision planner, explain-like-15. AI through /api/ai
// new modes; honest not-configured state; no fake AI.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const AI = require("../assets/js/ai.js");
const server = require("../api/ai.js");
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const app = read("assets/js/app.js");
const api = read("assets/js/api.js");
const index = read("index.html");
const migration = read(
  "supabase/migrations/20261211000019_ai_study_buddy.sql");
const HS = { role: "student", level: "high_school" };
const COLLEGE = { role: "student", level: "college" };

test("version 1.29.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.29.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.29.0"),
    refs.join(","));
  assert.ok(app.includes("v1.29.0"));
});

test("study route: every persona, Learn door, sidebar, gate copy", () => {
  for (const p of [null, HS, COLLEGE,
      { role: "tutor", level: "college" },
      { role: "mentor", level: "college" }])
    assert.ok(L.navForPersona(p).includes("study"),
      "study in every persona nav");
  assert.equal(L.doorForRoute("study"), "learn");
  assert.ok(L.doorItems(HS, "learn").some((i) => i.route === "study"));
  assert.ok(L.doorItems(COLLEGE, "learn").some((i) => i.route === "study"));
  assert.ok(app.includes("study: vStudy"));
  assert.ok(index.includes('data-route="study"'));
  assert.ok(app.includes('study: ["Study Buddy"'));
  assert.equal(L.askRoute("make me a quiz on cells", HS).route, "study");
  assert.equal(L.askRoute("flashcards for trig", COLLEGE).route, "study");
});

test("pillar 2 shipped honestly, voice learning named missing", () => {
  const p2 = L.PILLARS.find((p) => p.n === 2);
  assert.equal(p2.status, "shipped");
  assert.ok(p2.routes.includes("study"));
  assert.match(p2.missing, /Voice learning/);
  assert.match(p2.shipped, /Gemini key/);
  assert.deepEqual(L.pillarSummary(),
    { shipped: 12, partial: 0, missing: 0 });
  const row = L.FEATURE_MATRIX.find((r) => /Study Buddy/.test(r.feature));
  assert.ok(row && /AI daily cap/.test(row.gate));
  assert.match(row.free, /manual/);
});

test("quiz normalize + validate: invalid questions dropped, caps", () => {
  const qs = L.normalizeQuizQuestions([
    { kind: "mcq", prompt: "2+2?", choices: ["3", "4"], answerIndex: 1 },
    { kind: "mcq", prompt: "one choice", choices: ["only"] },
    { kind: "short", prompt: "Capital of France?", answerText: "Paris" },
    { kind: "short", prompt: "no answer" },
    { prompt: "" },
    { kind: "mcq", prompt: "clamp", choices: ["a", "b"], answerIndex: 9 }
  ]);
  assert.equal(qs.length, 3);
  assert.equal(qs[2].answerIndex, 1);
  assert.equal(L.validateQuiz({ title: "T", subject: "S",
    questions: qs }).ok, true);
  assert.equal(L.validateQuiz({ title: "", subject: "S",
    questions: qs }).ok, false);
  assert.equal(L.validateQuiz({ title: "T", subject: "S",
    questions: [] }).ok, false);
  const many = Array.from({ length: 40 }, (_, i) => ({
    kind: "short", prompt: "q" + i, answerText: "a" }));
  assert.equal(L.normalizeQuizQuestions(many).length,
    L.QUIZ_MAX_QUESTIONS);
});

test("scoreQuiz: mcq + short, explanations, topic breakdown", () => {
  const qs = [
    { kind: "mcq", prompt: "a", choices: ["x", "y"], answerIndex: 1,
      explanation: "y because", topic: "Cells" },
    { kind: "short", prompt: "b", answerText: "carbon dioxide",
      topic: "Cells" },
    { kind: "mcq", prompt: "c", choices: ["x", "y"], answerIndex: 0,
      topic: "Genetics" }
  ];
  const s = L.scoreQuiz(qs, [1, "Plants take in carbon dioxide!", 1]);
  assert.equal(s.score, 2);
  assert.equal(s.total, 3);
  assert.equal(s.percent, 67);
  assert.equal(s.results[0].explanation, "y because");
  assert.equal(s.results[2].correct, false);
  assert.equal(s.breakdown[0].topic, "Genetics");
  assert.equal(s.breakdown[0].pct, 0);
  assert.equal(L.shortAnswerCorrect("Paris", "paris"), true);
  assert.equal(L.shortAnswerCorrect("London", "Paris"), false);
  assert.equal(L.scoreQuiz([], []).percent, null);
});

test("SM-2-lite: again/hard/good/easy intervals and ease clamps", () => {
  const t = "2026-12-11";
  assert.deepEqual(L.sm2Review({}, "good", t).interval_days, 1);
  assert.equal(L.sm2Review({}, "good", t).due_on, "2026-12-12");
  assert.equal(L.sm2Review({ interval_days: 1, ease: 2.5 },
    "good", t).interval_days, 3);
  assert.equal(L.sm2Review({ interval_days: 3, ease: 2.5 },
    "good", t).interval_days, 8);
  const again = L.sm2Review(
    { interval_days: 20, ease: 2.5, repetitions: 5, lapses: 0 },
    "again", t);
  assert.equal(again.interval_days, 1);
  assert.equal(again.repetitions, 0);
  assert.equal(again.lapses, 1);
  assert.ok(again.ease < 2.5);
  assert.equal(L.sm2Review({}, "easy", t).interval_days, 4);
  assert.ok(L.sm2Review({ interval_days: 10, ease: 2.5 },
    "easy", t).interval_days >
    L.sm2Review({ interval_days: 10, ease: 2.5 },
      "good", t).interval_days);
  assert.ok(L.sm2Review({ interval_days: 10, ease: 1.3 },
    "again", t).ease >= 1.3);
  assert.ok(L.sm2Review({ interval_days: 179, ease: 2.8 },
    "easy", t).interval_days <= 180);
  assert.equal(L.dueCards([
    { due_on: "2026-12-10" }, { due_on: "2026-12-11" },
    { due_on: "2026-12-12" }, {}], t).length, 3);
});

test("deck stats + weak topics from attempts and syllabus", () => {
  const stats = L.deckStats([{ id: "d1" }],
    [{ deck_id: "d1", due_on: "2026-12-11", interval_days: 1 },
     { deck_id: "d1", due_on: "2027-01-01", interval_days: 30 }],
    "2026-12-11");
  assert.deepEqual(
    [stats[0].total, stats[0].due, stats[0].mastered], [2, 1, 1]);
  const weak = L.weakTopics(
    [{ subject: "Biology", topic_breakdown: [
      { topic: "Photosynthesis", correct: 1, total: 4 },
      { topic: "Cells", correct: 4, total: 4 }] }],
    [{ subject: "Biology", topic: "Genetics",
       confidence: "not_started" },
     { subject: "Biology", topic: "Cells", confidence: "confident" }]);
  assert.equal(weak[0].topic, "Photosynthesis");
  assert.equal(weak[0].pct, 25);
  assert.ok(weak.some((w) => w.topic === "Genetics"));
  assert.ok(!weak.some((w) => w.topic === "Cells"));
  assert.ok(weak[0].actions.some((a) => a.route === "tutors"));
  assert.ok(weak[0].actions.some((a) => a.route === "ai" &&
    a.params.mode === "explain15"));
});

test("revision planner: day-by-day, weakest first, light last day", () => {
  const plan = L.revisionPlan({
    examDate: "2026-12-15",
    topics: [{ topic: "Trig", weight: 3 }, { topic: "Functions" }],
    minutesPerDay: 60
  }, "2026-12-11");
  assert.equal(plan.ok, true);
  assert.equal(plan.days.length, 4);
  assert.equal(plan.days[0].date, "2026-12-11");
  assert.ok(plan.days[0].items.some((i) => i.topic === "Trig"));
  assert.match(plan.days[3].label, /Light review/);
  assert.ok(plan.days[3].minutes <= 30);
  assert.equal(L.revisionPlan({ examDate: "2026-12-11",
    topics: ["A"] }, "2026-12-11").ok, false);
  assert.equal(L.revisionPlan({ examDate: "2026-12-20",
    topics: [] }, "2026-12-11").ok, false);
});

test("AI JSON parsing: quiz + cards, fenced/prose-wrapped, garbage", () => {
  const quiz = L.parseAiQuiz("Here you go:\n```json\n" + JSON.stringify([
    { kind: "mcq", prompt: "2+2?", choices: ["3", "4", "5", "6"],
      answerIndex: 1, explanation: "basic", topic: "Add" },
    { question: "Capital?", answer: "Paris" }
  ]) + "\n```");
  assert.equal(quiz.length, 2);
  assert.equal(quiz[1].kind, "short");
  assert.equal(quiz[1].answerText, "Paris");
  assert.deepEqual(L.parseAiQuiz("no json here"), []);
  const cards = L.parseAiCards(JSON.stringify({ cards: [
    { front: "ATP?", back: "Energy carrier" },
    { term: "DNA", definition: "Genetic material" },
    { front: "incomplete" }
  ] }));
  assert.equal(cards.length, 2);
  assert.equal(cards[1].front, "DNA");
  assert.deepEqual(L.parseAiCards(""), []);
});

test("document search + lecture outline: honest non-AI fallbacks", () => {
  const lines = L.documentSearch(
    "Photosynthesis uses sunlight.\nRespiration releases energy.\n" +
    "Chlorophyll captures sunlight for photosynthesis.",
    "sunlight photosynthesis");
  assert.equal(lines.length, 2);
  assert.ok(lines.some((l) => /Chlorophyll/.test(l)));
  assert.deepEqual(L.documentSearch("text", ""), []);
  const o = L.lectureOutline(
    "# Cell biology\n- Mitochondria make energy\n" +
    "- Ribosomes make proteins\nEnergy energy energy in cells");
  assert.ok(o.headings.includes("Cell biology"));
  assert.equal(o.bullets.length, 2);
  assert.ok(o.keyTerms.includes("energy"));
});

test("server AI modes: caps, JSON prompts, integrity guardrails", () => {
  const modes = server.__test.MODES;
  for (const m of ["quiz_gen", "flashcard_gen", "document_tutor",
                   "lecture_summary", "explain15"])
    assert.ok(modes[m], m + " mode exists");
  assert.ok(modes.document_tutor.maxInput >= 20000);
  const quizPrompt = server.__test.buildSystemPrompt("quiz_gen",
    "2026-12-11");
  assert.match(quizPrompt, /ONLY a JSON array/);
  assert.match(quizPrompt, /Never reproduce exam papers/);
  assert.match(server.__test.buildSystemPrompt("document_tutor",
    "2026-12-11"), /ONLY from that document/);
  assert.match(server.__test.buildSystemPrompt("lecture_summary",
    "2026-12-11"), /Likely exam points/);
  const ex = server.__test.buildSystemPrompt("explain15", "2026-12-11");
  assert.match(ex, /like the student is 15/);
  assert.match(ex, /refuse to produce a copy-ready final answer/);
  assert.equal(server.__test.validatePayload(
    { mode: "quiz_gen", message: "x".repeat(20000) }).error != null,
    true);
  for (const m of ["quiz_gen", "flashcard_gen", "document_tutor",
                   "lecture_summary", "explain15"])
    assert.ok(AI.MODES[m], "client mode " + m);
});

test("migration 19: owner RLS, circle-shared read, AI feature list", () => {
  for (const t of ["study_quizzes", "study_attempts", "study_decks",
                   "study_cards", "study_notes"]) {
    assert.ok(migration.includes("create table if not exists public." + t), t);
    assert.ok(migration.includes(
      "alter table public." + t + " enable row level security"), t);
    assert.ok(migration.includes(
      "revoke all on public." + t + " from anon, authenticated"), t);
  }
  assert.match(migration, /circle members read shared/);
  assert.match(migration, /study_attempts: owner only/);
  assert.match(migration, /study_notes: owner only/);
  assert.ok(!/grant .* to anon/.test(migration), "no anon grants");
  for (const f of ["quiz_gen", "flashcard_gen", "document_tutor",
                   "lecture_summary", "explain15"])
    assert.ok(migration.includes("'" + f + "'"), f);
  assert.match(migration, /v_limit := case when v_plan = 'free' then 10 else 100 end/);
});

test("UI: all eight Study Buddy surfaces wired, honest AI state", () => {
  for (const s of ["Generate a quiz with AI", "Build your own quiz",
      "Spaced review", "Generate a deck with AI",
      "Timed practice test / mock exam", "Document tutor",
      "Lecture summarizer", "Weak topics — fix these first",
      "Revision planner", "Explain like I'm 15",
      "AI generation is not configured yet",
      "nothing here fakes an AI answer",
      "PDF text", "Search lines (no AI)", "Outline without AI",
      "Copy to my decks", "AI-generated practice"])
    assert.ok(app.includes(s), s);
  for (const fn of ["myQuizzes", "saveQuiz", "sharedQuizzes",
      "myAttempts", "saveAttempt", "myDecks", "sharedDecks",
      "myCards", "cardsForDeck", "insertCards", "myStudyNotes"])
    assert.ok(api.includes(fn), fn);
  assert.ok(app.includes('"explain15"'), "explain15 tab in AI page");
});
