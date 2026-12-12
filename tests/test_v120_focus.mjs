// v1.30.0 Focus & Productivity complete (pillar 3): habit
// tracker, smart in-app reminders, planner, distraction journal,
// 7/14/30-day challenges, accountability partners, analytics,
// gentle burnout signals, daily question + today's challenge.
// Email preferences saved, nothing emailed yet — no fake
// notifications, no worth score, no diagnosis.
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
  "supabase/migrations/20261211000020_focus_productivity.sql");
const focusDoc = read("docs/FOCUS.md");
const HS = { role: "student", level: "high_school" };
const COLLEGE = { role: "student", level: "college" };
const TODAY = "2026-12-11"; // Friday

test("version 1.30.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.30.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.30.0"),
    refs.join(","));
  assert.ok(app.includes("v1.30.0"));
});

test("focus route: every persona, Learn door, sidebar, gate copy", () => {
  for (const p of [null, HS, COLLEGE,
      { role: "tutor", level: "college" },
      { role: "mentor", level: "college" }])
    assert.ok(L.navForPersona(p).includes("focus"),
      "focus in every persona nav");
  assert.equal(L.doorForRoute("focus"), "learn");
  assert.ok(L.doorItems(HS, "learn").some((i) => i.route === "focus"));
  assert.ok(L.doorItems(COLLEGE, "learn").some((i) => i.route === "focus"));
  assert.ok(app.includes("focus: vFocus"));
  assert.ok(index.includes('data-route="focus"'));
  assert.ok(app.includes('focus: ["Focus & Productivity"'));
  assert.equal(L.askRoute("build a habit tracker", HS).route, "focus");
  assert.equal(L.askRoute("remind me about deadlines", COLLEGE).route,
    "focus");
  assert.equal(L.askRoute("I feel burnout coming", COLLEGE).route, "focus");
});

test("pillar 3 shipped honestly, email delivery named missing", () => {
  const p3 = L.PILLARS.find((p) => p.n === 3);
  assert.equal(p3.status, "shipped");
  assert.ok(p3.routes.includes("focus"));
  assert.match(p3.missing, /Email\/push reminder delivery/);
  assert.match(p3.missing, /not sending yet/);
  assert.deepEqual(L.pillarSummary(),
    { shipped: 12, partial: 0, missing: 0 });
  const row = L.FEATURE_MATRIX.find((r) => /Focus & Productivity/.test(r.feature));
  assert.ok(row && /never paywalled/.test(row.free));
  const reminders = L.FEATURE_MATRIX.find(
    (r) => r.feature === "Deadline reminders");
  assert.match(reminders.free, /In-app reminder center/);
  assert.match(reminders.pro, /not sending yet/);
});

test("habits: validate + week stats, streaks, target met", () => {
  assert.equal(L.validateHabit({ name: "Cards",
    target_days_per_week: 5 }).ok, true);
  assert.equal(L.validateHabit({ name: "",
    target_days_per_week: 5 }).ok, false);
  assert.equal(L.validateHabit({ name: "Cards",
    target_days_per_week: 8 }).ok, false);
  const habits = [{ id: "h1", name: "Cards", target_days_per_week: 3,
    category: "study", active: true },
    { id: "h2", name: "Archived", target_days_per_week: 7,
      active: false }];
  const checkins = [
    { habit_id: "h1", day: "2026-12-07" }, // Mon
    { habit_id: "h1", day: "2026-12-09" },
    { habit_id: "h1", day: "2026-12-10" },
    { habit_id: "h1", day: "2026-12-11" }];
  const stats = L.habitStats(habits, checkins, TODAY);
  assert.equal(stats.length, 1, "archived hidden");
  assert.equal(stats[0].weekCount, 4);
  assert.equal(stats[0].metTarget, true);
  assert.equal(stats[0].checkedToday, true);
  assert.equal(stats[0].streak, 3);
  assert.equal(stats[0].week.length, 7);
  assert.equal(stats[0].week[0].day, "2026-12-07");
  assert.equal(L.weekStart(TODAY), "2026-12-07");
});

test("reminders: generated from real rows, prefs, dismiss/snooze", () => {
  const data = {
    profile: HS,
    assignments: [
      { id: "a1", subject: "Biology", title: "Lab report",
        due_at: "2026-12-12T23:59:00", status: "in_progress" },
      { id: "a2", subject: "Algebra", title: "Old work",
        due_at: "2026-12-09T23:59:00", status: "not_started" },
      { id: "a3", subject: "English", title: "Done essay",
        due_at: "2026-12-12T23:59:00", status: "submitted" },
      { id: "a4", subject: "History", title: "Far away",
        due_at: "2027-02-01T23:59:00", status: "not_started" }],
    exams: [{ id: "e1", subject: "Biology", exam_date: "2026-12-15" }],
    studySessions: [{ id: "s1", topic: "Trig practice",
      starts_at: "2026-12-12T16:00:00", status: "accepted" }],
    sessionRequests: [{ id: "s2", subject: "Chemistry",
      proposed_time: "2026-12-11T17:00:00", status: "requested" }],
    apps: [{ id: "app1", college_name: "GSU",
      deadline: "2026-12-20", status: "in_progress" }],
    planBlocks: [{ id: "p1", title: "Essay outline", day: TODAY,
      start_time: "17:00", block_type: "study", done: false }],
    habits: [{ id: "h1", name: "Flashcards",
      target_days_per_week: 5, active: true }],
    habitCheckins: [{ habit_id: "h1", day: "2026-12-10" }],
    challenges: [{ id: "c1", title: "Revision sprint",
      duration_days: 7, starts_on: "2026-12-09" }],
    challengeCheckins: [],
    dailyAnswered: false
  };
  const list = L.buildReminders(data, null, TODAY);
  const kinds = list.map((r) => r.kind);
  for (const k of ["assignments", "exams", "sessions", "deadlines",
                   "planner", "habits", "challenges", "daily"])
    assert.ok(kinds.includes(k), k + " reminder generated");
  assert.ok(!list.some((r) => /Done essay/.test(r.title)),
    "submitted work never reminds");
  assert.ok(!list.some((r) => /Far away/.test(r.title)),
    "beyond lead days stays quiet");
  assert.equal(list[0].days, -2, "overdue first");
  assert.equal(list[0].urgency, "high");
  // College student: no application deadline reminders.
  const collegeList = L.buildReminders(
    { ...data, profile: COLLEGE }, null, TODAY);
  assert.ok(!collegeList.some((r) => r.kind === "deadlines"));
  // Category toggle + lead days respected.
  const noHabits = L.buildReminders(data, { habits: false }, TODAY);
  assert.ok(!noHabits.some((r) => r.kind === "habits"));
  const shortLead = L.buildReminders(data,
    { assignment_lead_days: 0 }, TODAY);
  assert.ok(!shortLead.some((r) => /Lab report/.test(r.title)));
  // Dismiss + snooze filter by deterministic key.
  const key = list.find((r) => r.kind === "exams").key;
  const dismissed = L.buildReminders(
    { ...data, states: [{ reminder_key: key, state: "dismissed" }] },
    null, TODAY);
  assert.ok(!dismissed.some((r) => r.key === key));
  const snoozed = L.buildReminders(
    { ...data, states: [{ reminder_key: key, state: "snoozed",
      snooze_until: "2026-12-12" }] }, null, TODAY);
  assert.ok(!snoozed.some((r) => r.key === key));
  const prefs = L.normalizeReminderPrefs(
    { email_enabled: true, assignment_lead_days: 999 });
  assert.equal(prefs.email_enabled, true);
  assert.equal(prefs.assignment_lead_days, 30, "lead days clamped");
});

test("planner: validate, week view, overlaps, today blocks", () => {
  assert.equal(L.validatePlanBlock({ title: "Revise", day: TODAY,
    block_type: "study", start_time: "16:00",
    end_time: "17:00" }).ok, true);
  assert.equal(L.validatePlanBlock({ title: "Revise", day: TODAY,
    block_type: "work" }).ok, false);
  assert.equal(L.validatePlanBlock({ title: "Revise", day: TODAY,
    start_time: "17:00", end_time: "16:00" }).ok, false);
  const blocks = [
    { id: "b1", day: TODAY, title: "Biology", block_type: "study",
      start_time: "16:00", end_time: "16:50", done: false },
    { id: "b2", day: TODAY, title: "Dinner", block_type: "personal",
      start_time: "18:00", end_time: "19:00", done: true },
    { id: "b3", day: "2026-12-12", title: "Algebra",
      block_type: "study", start_time: "10:00", end_time: "10:50" }];
  assert.equal(L.planBlocksOn(blocks, TODAY).length, 2);
  const week = L.planWeek(blocks, TODAY);
  assert.equal(week.length, 7);
  const fri = week.find((d) => d.day === TODAY);
  assert.equal(fri.plannedMinutes, 110);
  assert.equal(fri.done, 1);
  assert.equal(L.planOverlaps(blocks,
    { day: TODAY, start_time: "16:30", end_time: "17:30" }).length, 1);
  assert.equal(L.planOverlaps(blocks,
    { id: "b1", day: TODAY, start_time: "16:00",
      end_time: "16:50" }).length, 0, "editing itself is not overlap");
});

test("distraction journal: validate + patterns, not blame", () => {
  assert.equal(L.validateDistraction({ what: "Videos",
    minutes_lost: 30, trigger: "video" }).ok, true);
  assert.equal(L.validateDistraction({ what: "",
    minutes_lost: 30 }).ok, false);
  assert.equal(L.validateDistraction({ what: "Videos",
    minutes_lost: 0 }).ok, false);
  const logs = [
    { day: "2026-12-10", hour: 21, what: "Videos", trigger: "video",
      minutes_lost: 40 },
    { day: "2026-12-09", hour: 20, what: "Videos again",
      trigger: "video", minutes_lost: 30 },
    { day: "2026-12-08", hour: 15, what: "Group chat",
      trigger: "phone", minutes_lost: 15 }];
  const p = L.distractionPatterns(logs, TODAY);
  assert.equal(p.totalMinutes, 85);
  assert.equal(p.triggers[0].trigger, "video");
  assert.equal(p.buckets[0].bucket, "evening");
  assert.match(p.observation, /video/);
  assert.equal(p.weekMinutes, 85);
});

test("challenges: 7/14/30 validate + state from check-ins", () => {
  for (const d of [7, 14, 30])
    assert.equal(L.validateChallenge({ title: "Sprint",
      duration_days: d, starts_on: TODAY, kind: "personal" }).ok, true);
  assert.equal(L.validateChallenge({ title: "Sprint",
    duration_days: 10, starts_on: TODAY }).ok, false);
  assert.equal(L.validateChallenge({ title: "Sprint",
    duration_days: 7, starts_on: TODAY, kind: "circle" }).ok, false,
    "circle challenge needs a circle");
  const c = { id: "c1", title: "Sprint", duration_days: 7,
    starts_on: "2026-12-09" };
  const st = L.challengeState(c, [
    { challenge_id: "c1", day: "2026-12-09", minutes: 25 },
    { challenge_id: "c1", day: "2026-12-10", minutes: 30 },
    { challenge_id: "c1", day: "2026-12-11", minutes: 25 },
    { challenge_id: "other", day: "2026-12-11", minutes: 99 }], TODAY);
  assert.equal(st.status, "active");
  assert.equal(st.dayOf, 3);
  assert.equal(st.checkedDays, 3);
  assert.equal(st.minutes, 80);
  assert.equal(st.checkedToday, true);
  assert.equal(st.endsOn, "2026-12-15");
  assert.equal(L.challengeState(
    { ...c, starts_on: "2026-12-20" }, [], TODAY).status, "upcoming");
  assert.equal(L.challengeState(
    { ...c, starts_on: "2026-11-01" }, [], TODAY).status, "complete");
});

test("accountability: buddy gate + moderation on shared text", () => {
  const me = { id: "me", is_minor: false, guardian_consent: false,
    verified_student: true };
  const other = { id: "you", is_minor: false,
    guardian_consent: false, verified_student: false };
  const accepted = { from_profile: "me", to_profile: "you",
    status: "accepted" };
  assert.equal(L.accountabilityEligible(me, other, accepted, []).ok, true);
  assert.equal(L.accountabilityEligible(me, other,
    { ...accepted, status: "pending" }, []).ok, false,
    "pending buddy request shares nothing");
  assert.equal(L.accountabilityEligible(me, other, accepted,
    ["you"]).ok, false, "blocked pair shares nothing");
  const minor = { id: "me", is_minor: true, guardian_consent: false,
    verified_student: false };
  assert.equal(L.accountabilityEligible(minor, other, accepted, []).ok,
    false, "minor needs guardian consent");
  const minorOk = { ...minor, guardian_consent: true };
  assert.equal(L.accountabilityEligible(minorOk,
    { ...other, verified_student: false }, accepted, []).ok, false,
    "minor needs verified counterpart");
  assert.equal(L.validateSharedGoal(
    { title: "Finish 3 past papers" }).ok, true);
  assert.equal(L.validateSharedGoal(
    { title: "text me at 555-123-4567" }).ok, false,
    "no contact details in shared goals");
  assert.equal(L.validatePartnerCheckin(
    { wins: "Kept my habit", focus_next: "Trig" }).ok, true);
  assert.equal(L.validatePartnerCheckin({ wins: "", focus_next: "" }).ok,
    false);
  assert.ok(L.ACCOUNTABILITY_PROMPTS.includes(
    L.accountabilityPrompt(TODAY)));
});

test("daily question: persona-filtered rotation + answer streak", () => {
  const hsQ = L.dailyQuestion(
    { ...HS, subjects: ["Biology"] }, TODAY);
  assert.ok(hsQ.personas.includes("high_school"));
  const collegeQ = L.dailyQuestion(
    { ...COLLEGE, subjects: ["Calculus"] }, TODAY);
  assert.ok(collegeQ.personas.includes("college"));
  assert.equal(L.dailyQuestion(HS, TODAY).id,
    L.dailyQuestion(HS, TODAY).id, "same day, same question");
  const bank = L.DAILY_QUESTIONS;
  assert.ok(bank.length >= 20);
  for (const q of bank) {
    assert.ok(q.choices.length >= 2 && q.explanation, q.id);
    assert.ok(q.answerIndex >= 0 && q.answerIndex < q.choices.length);
  }
  const streak = L.dailyAnswerStreak([
    { day: "2026-12-09", correct: true },
    { day: "2026-12-10", correct: false },
    { day: "2026-12-11", correct: true }], TODAY);
  assert.equal(streak.current, 3);
  assert.equal(streak.correct, 2);
  assert.equal(streak.answeredToday, true);
  assert.ok(L.todaysChallenge(HS, TODAY).title);
  assert.equal(L.todaysChallenge(HS, TODAY).id,
    L.todaysChallenge(COLLEGE, TODAY).id, "deterministic per day");
});

test("analytics + weekly summary: signals, never a worth score", () => {
  const data = {
    focusSessions: [
      { day: TODAY, minutes: 50 }, { day: "2026-12-10", minutes: 25 },
      { day: "2026-12-03", minutes: 100 }],
    dailyGoals: [
      { day: TODAY, text: "A", done: true },
      { day: TODAY, text: "B", done: false },
      { day: "2026-12-10", text: "C", done: true }],
    habits: [{ id: "h1", name: "Cards", target_days_per_week: 2,
      active: true }],
    habitCheckins: [{ habit_id: "h1", day: "2026-12-10" },
      { habit_id: "h1", day: TODAY }],
    distractions: [{ day: TODAY, hour: 21, trigger: "video",
      minutes_lost: 30 }],
    studySessions: [{ status: "completed", minutes: 45 },
      { status: "proposed", minutes: 45 }],
    challengeCheckins: [{ day: TODAY }],
    dailyAnswers: [{ day: TODAY, correct: true }]
  };
  const a = L.focusAnalytics(data, TODAY);
  assert.equal(a.series.length, 7);
  assert.equal(a.focusMinutes7d, 75);
  assert.equal(a.goalCompletionPct, 67);
  assert.equal(a.habitConsistencyPct, 100);
  assert.equal(a.buddySessionsCompleted, 1);
  assert.match(a.note, /never one score/);
  assert.ok(!("worthScore" in a) && !("score" in a));
  const w = L.weeklyProgress(data, TODAY);
  assert.equal(w.focusMinutes, 75);
  assert.equal(w.dailyStreak, 1);
  assert.match(w.headline, /focus minutes/);
});

test("burnout signals: gentle, patterned, never diagnostic", () => {
  const calm = L.burnoutSignals({ focusSessions: [
    { day: TODAY, minutes: 50, break_minutes: 10, end_hour: 16 }] },
    TODAY);
  assert.equal(calm.signals.length, 0);
  assert.equal(calm.level, "balanced");
  const strained = L.burnoutSignals({ focusSessions: [
    { day: "2026-12-11", minutes: 180, break_minutes: 0, end_hour: 23 },
    { day: "2026-12-10", minutes: 150, break_minutes: 5, end_hour: 0 },
    { day: "2026-12-09", minutes: 60, break_minutes: 5, end_hour: 23 },
    { day: "2026-12-08", minutes: 50, break_minutes: 5, end_hour: 20 },
    { day: "2026-12-07", minutes: 50, break_minutes: 5, end_hour: 20 },
    { day: "2026-12-06", minutes: 50, break_minutes: 5, end_hour: 20 },
    { day: "2026-12-05", minutes: 50, break_minutes: 5, end_hour: 20 }] },
    TODAY);
  const ids = strained.signals.map((s) => s.id);
  assert.ok(ids.includes("long_no_break"));
  assert.ok(ids.includes("late_nights"));
  assert.ok(ids.includes("no_rest_day"));
  assert.equal(strained.level, "rest_suggested");
  assert.match(strained.disclaimer, /not a diagnosis/);
  assert.equal(strained.supportRoute, "help");
  for (const s of strained.signals)
    assert.ok(!/diagnos|disorder|depress/i.test(s.title + s.detail),
      "no diagnostic language: " + s.id);
});

test("myDay carries focus: reminders, daily Q, weekly, plan", () => {
  const day = L.myDay(HS, {
    assignments: [], exams: [], sessions: [], apps: [],
    goals: [{ text: "Win", done: false }],
    focus: {
      habits: [], habitCheckins: [],
      planBlocks: [{ id: "p1", title: "Essay", day: TODAY,
        start_time: "17:00", block_type: "study", done: false }],
      focusSessions: [{ day: TODAY, minutes: 25 }],
      distractions: [], challenges: [], challengeCheckins: [],
      dailyAnswers: [], dailyAnswered: false,
      reminderPrefs: null, reminderStates: [], studySessions: [],
      dailyGoals: [], checkins: []
    }
  }, TODAY);
  assert.ok(day.focus);
  assert.equal(day.focus.planToday.length, 1);
  assert.ok(day.focus.dailyQuestion.prompt);
  assert.ok(day.focus.todaysChallenge.title);
  assert.ok(day.focus.reminderCount >= 2, "planner + daily reminders");
  assert.ok(day.focus.weekly.headline);
});

test("migration 20: owner RLS, circle + buddy gates, no anon", () => {
  const tables = ["focus_habits", "focus_habit_checkins",
    "focus_daily_goals", "focus_sessions", "focus_plan_blocks",
    "focus_distractions", "focus_reminder_prefs",
    "focus_reminder_states", "focus_daily_answers",
    "focus_challenges", "focus_challenge_participants",
    "focus_challenge_checkins", "focus_accountability",
    "focus_shared_goals", "focus_partner_checkins"];
  for (const t of tables) {
    assert.ok(migration.includes("create table if not exists public." + t), t);
    assert.ok(migration.includes(
      "alter table public." + t + " enable row level security"), t);
    assert.ok(migration.includes(
      "revoke all on public." + t + " from anon, authenticated"), t);
  }
  assert.ok(!/grant .* to anon/.test(migration), "no anon grants");
  assert.match(migration, /focus_habits: owner only/);
  assert.match(migration, /duration_days in \(7, 14, 30\)/);
  assert.match(migration, /circle member reads/);
  assert.match(migration, /challenge_aggregate/);
  assert.match(migration, /counts only — no ranking|never a ranking/);
  assert.match(migration, /private\.can_chat_pair\(proposer_id, partner_id, request_id\)/);
  assert.match(migration, /proposer cannot accept their own proposal/);
  assert.match(migration, /focus_shared_goals: owner or accepted partner reads/);
  assert.match(migration, /guardian_consent/);
  assert.match(migration, /moderation_flag/);
  assert.match(migration, /email_enabled/);
  assert.match(migration, /no email is sent in v1\.20/);
});

test("UI: all nine Focus surfaces wired, honest labels", () => {
  for (const s of ["Smart reminder center",
      "Email reminders are not sending yet",
      "nothing here is a fake notification",
      "Add a habit", "Check in today", "target met",
      "Add a plan block", "Week of", "Previous week",
      "Create a study challenge", "7/14/30-day challenges",
      "Counts only — no ranking",
      "Accountability partner",
      "Buddy accept alone shares nothing",
      "Weekly check-in", "Shared goals",
      "Log a distraction", "Patterns, not blame",
      "Focus minutes — last 7 days", "never one score for your worth",
      "A gentle rest nudge", "not a diagnosis",
      "Wellbeing support", "988",
      "Daily question", "Today's challenge",
      "Weekly progress summary", "Reminder center",
      "Log a focus session", "Session logged to your"])
    assert.ok(app.includes(s), s);
  for (const fn of ["myHabits", "saveHabit", "habitCheckIn",
      "myDailyGoals", "saveDailyGoal", "myFocusSessions",
      "logFocusSession", "myPlanBlocks", "savePlanBlock",
      "myDistractions", "saveDistraction", "myReminderPrefs",
      "saveReminderPrefs", "saveReminderState", "myChallenges",
      "saveChallenge", "joinChallenge", "challengeCheckIn",
      "challengeAggregate", "myAccountability",
      "proposeAccountability", "respondAccountability",
      "mySharedGoals", "saveSharedGoal", "myPartnerCheckins",
      "savePartnerCheckin", "myDailyAnswers", "saveDailyAnswer"])
    assert.ok(api.includes(fn), fn);
  assert.match(focusDoc, /reminder_outbox/);
  assert.match(focusDoc, /No email or push is\s+sent/);
  assert.match(focusDoc, /never a diagnosis/i);
});
