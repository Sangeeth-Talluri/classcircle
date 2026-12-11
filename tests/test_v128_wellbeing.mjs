// v1.29.0 Wellbeing & Support (pillar 12 complete — the last
// missing pillar): mood check-in, private journal, breathing/
// mindfulness, sleep, moderated campus counseling directory,
// exam-stress toolkit, pseudonym peer circles. Hard rules:
// never diagnose, crisis resources prominent, owner-private
// RLS, wellbeing never paywalled, no emoji UI.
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
  "supabase/migrations/20261211000028_wellbeing_support.sql");
const doc = read("docs/WELLBEING.md");
const seed = read("tools/seed-wellbeing-demo.sql");
const HS = { role: "student", level: "high_school" };
const COLLEGE = { role: "student", level: "college",
  school: "Georgia State University", verified_student: true };

test("version 1.29.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.29.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.29.0"),
    refs.join(","));
  assert.ok(app.includes("v1.29.0"));
  assert.ok(index.includes('data-route="wellbeing"'));
});

test("pillar 12 shipped honestly; no missing pillars left", () => {
  const p12 = L.PILLARS.find((p) => p.n === 12);
  assert.equal(p12.status, "shipped");
  assert.match(p12.shipped, /mood\/energy\/stress check-in/);
  assert.match(p12.shipped, /988, Crisis Text Line, SAMHSA/);
  assert.match(p12.shipped, /pseudonym peer-support circles/);
  assert.match(p12.shipped, /Never diagnoses, never paywalled/);
  assert.match(p12.missing, /Institution-verified/);
  assert.deepEqual(L.pillarSummary(),
    { shipped: 12, partial: 0, missing: 0 });
  const row = L.FEATURE_MATRIX.find(
    (r) => /Wellbeing & Support/.test(r.feature));
  assert.ok(row && /never paywalled/.test(row.free));
  assert.match(row.gate, /never paywalled/);
});

test("persona: wellbeing in nav/door for all, ask routing", () => {
  for (const p of [null, HS, COLLEGE,
                   { role: "tutor", level: "college" },
                   { role: "alumni", level: "college" }])
    assert.ok(L.navShows(p, "wellbeing"), JSON.stringify(p));
  assert.equal(L.doorForRoute("wellbeing"), "circle");
  assert.ok(L.doorItems(COLLEGE, "circle")
    .some((i) => i.route === "wellbeing"));
  for (const q of ["mood check in", "journal prompts",
                   "breathing exercise", "sleep tracker",
                   "campus counseling", "exam stress help",
                   "988 crisis line"])
    assert.equal(L.askRoute(q, COLLEGE).route, "wellbeing", q);
});

test("crisis resources curated, prominent, always rendered", () => {
  const ids = L.CRISIS_RESOURCES.map((r) => r.id);
  assert.deepEqual(ids,
    ["988", "crisis-text-line", "samhsa", "emergency"]);
  assert.match(L.crisisResource("988").action, /988/);
  assert.match(L.crisisResource("crisis-text-line").action,
    /741741/);
  assert.match(L.crisisResource("samhsa").action,
    /1-800-662-4357/);
  for (const r of L.CRISIS_RESOURCES.slice(0, 3))
    assert.ok(r.url.startsWith("https://"), r.id);
  // Rendered in the wellbeing shell (every tab) and the gate.
  assert.match(app, /crisisPanelHtml\(\)/);
  assert.ok((app.match(/crisisPanelHtml\(\)/g) || []).length >= 3);
  assert.match(app, /Need support now\? Free, confidential, 24\/7/);
  assert.match(L.WELLBEING_NOTE, /never diagnoses/);
  assert.match(L.WELLBEING_NOTE, /never scores your worth/);
});

test("mood check-in validation, tags, gentle trends", () => {
  assert.ok(L.validateMoodCheckin(
    { mood: 3, energy: 4, stress: 2 }).ok);
  assert.ok(!L.validateMoodCheckin(
    { mood: 6, energy: 4, stress: 2 }).ok);
  assert.ok(!L.validateMoodCheckin(
    { mood: 3, energy: 4 }).ok);
  assert.equal(L.scaleLabel("stress", 5), "Overwhelming");
  assert.deepEqual(
    L.cleanMoodTags(["Sleep", "exams", "bogus", "sleep"]),
    ["sleep", "exams"]);
  const rows = [
    { checkin_date: "2026-12-10", mood: 2, energy: 2,
      stress: 5, tags: ["exams", "sleep"] },
    { checkin_date: "2026-12-11", mood: 2, energy: 3,
      stress: 4, tags: ["exams"] },
    { checkin_date: "2026-12-09", mood: 2, energy: 2,
      stress: 5, tags: ["exams"] }
  ];
  const t = L.moodTrends(rows, "2026-12-11");
  assert.equal(t.moodAvg7, 2);
  assert.equal(t.stressAvg7, 4.7);
  assert.equal(t.topTags[0].tag, "exams");
  assert.match(t.note, /Stress has felt high/);
  assert.match(t.note, /Campus counseling/);
  assert.doesNotMatch(t.note, /depress|anxiety disorder|diagnos/i);
  assert.match(L.moodTrends([], "2026-12-11").note,
    /No check-ins yet/);
});

test("journal prompts, validation, search, export", () => {
  const kinds = new Set(L.JOURNAL_PROMPTS.map((p) => p.kind));
  for (const k of ["gratitude", "reflection", "exam-stress"])
    assert.ok(kinds.has(k), k);
  assert.ok(L.validateJournalEntry({ body: "One honest line." }).ok);
  assert.ok(!L.validateJournalEntry({ body: "  " }).ok);
  assert.ok(!L.validateJournalEntry(
    { body: "x", prompt_kind: "diagnosis" }).ok);
  const entries = [
    { title: "Exam week", body: "Biology felt heavy.",
      prompt_kind: "exam-stress",
      created_at: "2026-12-10T00:00:00Z" },
    { title: "Thanks", body: "Grateful for my roommate.",
      prompt_kind: "gratitude",
      created_at: "2026-12-11T00:00:00Z" }
  ];
  assert.equal(L.searchJournal(entries, "biology").length, 1);
  assert.equal(L.searchJournal(entries, "").length, 2);
  const text = L.journalExportText(entries);
  assert.match(text, /journal export/);
  assert.match(text, /Biology felt heavy/);
  assert.match(app, /Export all/);
  assert.match(app, /Delete this journal entry/);
});

test("breathing patterns, plan math, mindfulness library", () => {
  assert.deepEqual(L.breathingPlan("box", 4).phases.map(
    (p) => p.seconds), [4, 4, 4, 4]);
  assert.equal(L.breathingPlan("box", 4).totalSeconds, 64);
  assert.deepEqual(L.breathingPlan("478", 2).phases.map(
    (p) => p.seconds), [4, 7, 8]);
  assert.equal(L.breathingPlan("478", 2).totalSeconds, 38);
  assert.equal(L.breathingPlan("nope", 99).cycles, 20);
  assert.ok(L.MINDFULNESS_EXERCISES.length >= 6);
  for (const ex of L.MINDFULNESS_EXERCISES)
    assert.ok(ex.steps.length >= 3 && ex.minutes >= 1, ex.id);
  assert.match(app, /breath-circle/);
  assert.match(app, /stopWellbeingTimer/);
  const due = L.breakReminderDue(
    "2026-12-11T10:00:00Z", 50, "2026-12-11T11:00:00Z");
  assert.ok(due.due);
  assert.ok(!L.breakReminderDue(null, 0).due);
});

test("sleep duration across midnight, stats, wind-down", () => {
  assert.equal(L.sleepDurationMinutes("23:30", "07:00"), 450);
  assert.equal(L.sleepDurationMinutes("22:00", "06:30"), 510);
  assert.equal(L.sleepDurationMinutes("bad", "07:00"), null);
  assert.ok(L.validateSleepLog(
    { bed_time: "23:00", wake_time: "07:00", quality: 4 }).ok);
  assert.ok(!L.validateSleepLog(
    { bed_time: "23:00", wake_time: "23:30" }).ok);
  const stats = L.sleepStats([
    { log_date: "2026-12-10", bed_time: "23:00",
      wake_time: "07:00", quality: 4 },
    { log_date: "2026-12-11", bed_time: "23:30",
      wake_time: "07:00", quality: 3 }
  ]);
  assert.equal(stats.count, 2);
  assert.equal(stats.avgHours, 7.8);
  assert.equal(stats.wakeSpreadMinutes, 0);
  assert.match(stats.note, /steady/);
  assert.ok(L.WIND_DOWN_ITEMS.length >= 6);
  assert.equal(L.windDownProgress(["dim", "phone"]).done, 2);
  assert.match(app, /sleep-chart/);
  assert.match(app, /Wind-down checklist/);
});

test("campus directory validation + moderation shape", () => {
  const good = { college: "Georgia State University",
    name: "Student Counseling Center", kind: "counseling",
    url: "https://example.edu/counseling",
    phone: "404-555-0100", description: "Free for students." };
  assert.ok(L.validateSupportResource(good).ok);
  assert.ok(!L.validateSupportResource(
    { ...good, url: "http://example.edu" }).ok);
  assert.ok(!L.validateSupportResource(
    { ...good, description: "mail me a@b.com" }).ok);
  assert.ok(!L.validateSupportResource(
    { ...good, kind: "diagnosis" }).ok);
  const rows = [good,
    { ...good, college: "Other College", name: "Health Center",
      kind: "health" }];
  assert.equal(L.filterSupportResources(rows,
    { college: "georgia" }).length, 1);
  assert.equal(L.filterSupportResources(rows,
    { kind: "health" }).length, 1);
  assert.match(migration, /status = 'pending' or private\.is_owner/);
  assert.match(migration, /url like 'https:\/\/%'/);
  assert.match(app, /Pending moderation/);
  assert.match(app, /data-support-approve/);
});

test("exam stress toolkit: templates, plans, break planner", () => {
  assert.match(L.examStressPlanTemplate(0)[0], /exam day/);
  assert.match(L.examStressPlanTemplate(2).join(" "),
    /25-minute focus blocks/);
  assert.match(L.examStressPlanTemplate(30).join(" "),
    /buffer days/);
  assert.ok(L.GROUNDING_EXERCISES.length >= 3);
  const plan = { title: "Biology final",
    steps: [{ text: "List topics", done: true },
            { text: "Practice set", done: false }] };
  assert.ok(L.validateExamStressPlan(plan).ok);
  assert.ok(!L.validateExamStressPlan(
    { title: "x", steps: [] }).ok);
  assert.deepEqual(L.examPlanProgress(plan),
    { done: 1, total: 2, pct: 50 });
  const bp = L.studyBreakPlan(25, 5, 4);
  assert.equal(bp.focusTotal, 100);
  assert.equal(bp.totalMinutes, 115);
  assert.equal(bp.items.filter((i) => i.kind === "break").length, 3);
  assert.match(app, /Study-break planner/);
  assert.match(app, /#\/focus/);
});

test("peer circles: rules, pseudonym, validation", () => {
  assert.ok(L.PEER_CIRCLE_RULES.some(
    (r) => /do not diagnose/.test(r)));
  assert.ok(L.PEER_CIRCLE_RULES.some((r) => /988/.test(r)));
  assert.ok(L.PEER_CIRCLE_RULES.some(
    (r) => /guardian-consent/.test(r)));
  assert.ok(L.validateWellbeingCircle(
    { name: "Exam-season support", rules_accepted: true }).ok);
  assert.ok(!L.validateWellbeingCircle(
    { name: "Exam-season support", rules_accepted: false }).ok);
  assert.ok(L.validateWellbeingPost(
    { body: "Rough week, small plan helped.",
      pseudonym: "Quiet Owl" }).ok);
  assert.ok(!L.validateWellbeingPost(
    { body: "text me a@b.com" }).ok);
  assert.equal(L.cleanPseudonym(""), "Quiet student");
  assert.equal(L.wellbeingPostDisplay(
    { pseudonym: "Quiet Owl" }).name, "Quiet Owl");
  assert.match(app, /Peers see only this name/);
  assert.match(app, /Guardian consent needed/);
});

test("migration: owner-private RLS, pseudonym, no anon", () => {
  for (const table of ["mood_checkins", "journal_entries",
      "sleep_logs", "wellbeing_settings", "mindfulness_sessions",
      "exam_stress_plans", "campus_support_resources",
      "wellbeing_circles", "wellbeing_circle_members",
      "wellbeing_posts", "wellbeing_post_reports"])
    assert.ok(migration.includes(
      "create table if not exists public." + table), table);
  // Private tables: owner-only policy, repeated per table.
  const ownerOnly = migration.match(/: owner only"/g) || [];
  assert.ok(ownerOnly.length >= 6, ownerOnly.length);
  assert.match(migration,
    /mood_checkins: owner only[\s\S]*profile_id = \(select auth\.uid\(\)\)/);
  assert.match(migration,
    /journal_entries: owner only[\s\S]*profile_id = \(select auth\.uid\(\)\)/);
  assert.match(migration,
    /sleep_logs: owner only[\s\S]*profile_id = \(select auth\.uid\(\)\)/);
  // No anon grant anywhere.
  assert.doesNotMatch(migration, /to anon/);
  assert.match(migration, /revoke all on public\.mood_checkins from anon/);
  // Pseudonym: author_id never in a select grant for posts.
  assert.match(migration,
    /grant select \(id, circle_id, pseudonym, body, is_sample, created_at\)\s*\n\s*on public\.wellbeing_posts/);
  assert.match(migration, /my_wellbeing_post_ids/);
  // Minors gate on create/join/post.
  assert.ok((migration.match(/guardian_consent/g) || []).length >= 3);
  // Report auto-hide + moderation delete.
  assert.match(migration, /report_count < 3/);
  assert.match(migration, /author mod or owner deletes/);
  // No diagnosis / score columns.
  assert.doesNotMatch(migration,
    /\b(diagnosis|risk_score|worth_score|condition_label)\s+(text|int|numeric|boolean)/);
  // API never selects author_id for wellbeing posts.
  assert.doesNotMatch(api,
    /wellbeing_posts"\)\s*\n?\s*\.select\("[^"]*author_id/);
  assert.match(api, /myMoodCheckins/);
  assert.match(api, /listWellbeingPosts/);
});

test("demo seed minimal: sample circle only, no fake health data", () => {
  assert.match(seed, /is_sample/);
  assert.match(seed, /Sample student/);
  assert.doesNotMatch(seed,
    /insert into public\.(mood_checkins|journal_entries|sleep_logs|campus_support_resources)/);
  assert.match(doc, /never paywalled/);
  assert.match(doc, /988/);
  assert.match(doc, /owner-private/);
});
