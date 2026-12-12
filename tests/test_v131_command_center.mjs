// v1.31: logged-in personal command center — progression
// proposals (propose, never silently change), prioritization
// with reasons, progress timeline, books & materials front.
// Run: node --test tests/test_v131_command_center.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const app = read("assets/js/app.js");
const api = read("assets/js/api.js");

const hs = { id: "u1", level: "high_school", school: "West HS",
             subjects: ["Math", "Biology"] };
const college = { id: "u2", level: "college",
                  school: "Georgia State University",
                  subjects: ["Calculus"] };

test("logged-in home is personal only; guest landing unchanged", () => {
  const home = app.slice(app.indexOf("function vHome()"),
                         app.indexOf("function vTour()"));
  const personal = home.slice(0, home.indexOf("var colleges"));
  assert.ok(personal.includes("if (state.profile)"), "profile branch");
  assert.ok(personal.includes("myday-slot"), "My Day leads");
  assert.ok(!personal.includes("hero--v2"), "no hero for members");
  assert.ok(!personal.includes("bentoCard"), "no feature catalog");
  assert.ok(!personal.includes("final-cta"), "no pricing/CTA sections");
  assert.ok(home.includes("College is hard"), "guest hero stays");
  assert.ok(home.includes("pillars"),
            "guest landing: 3 pillars (v1.32 declutter)");
  assert.ok(!home.includes("Everything student life throws at you"),
            "guest catalog wall gone");
  assert.ok(app.includes("Do this first"));
  assert.ok(app.includes("Help nearby"));
  assert.ok(app.includes("Continue where you left off"));
  assert.ok(app.includes("examCountdowns"));
  assert.ok(app.includes("Your progress"));
});

test("journey stage labels HS grade and college year-semester", () => {
  assert.equal(L.journeyStage(hs, { stage: "high_school",
    grade_level: 11 }).label, "Grade 11 · High school");
  assert.equal(L.journeyStage(college, { stage: "college",
    college_year: 2, semester_in_year: 1 }).label,
    "Sophomore · Semester 1 · College");
  assert.equal(L.journeyStage(college, null).short, "College");
});

test("progression: setup first, nothing before term window", () => {
  assert.equal(L.progressionProposal(hs, null, "2026-12-11").kind,
               "setup");
  const prog = { stage: "high_school", grade_level: 9,
                 term_end: "2027-05-31" };
  assert.equal(L.progressionProposal(hs, prog, "2027-05-16"), null,
               "15 days before term end: no proposal");
  const p = L.progressionProposal(hs, prog, "2027-05-17");
  assert.equal(p.kind, "hs_grade_up", "14 days before: proposal");
  assert.equal(p.ready, false);
  assert.equal(p.next.grade_level, 10);
  assert.ok(p.passItOnPrompt.includes("Pass it on"));
  assert.ok(p.suggestedCircles[0].includes("Grade 10"));
  assert.deepEqual(p.carrySubjects, ["Math", "Biology"]);
  const after = L.progressionProposal(hs, prog, "2027-06-01");
  assert.equal(after.ready, true, "day after term end: ready");
  assert.equal(L.progressionProposal(hs, prog, "2027-05-31").ready,
               false, "term end day itself not yet ready");
});

test("progression: HS chain 11->12, senior admitted->freshman", () => {
  const p11 = L.progressionProposal(hs,
    { stage: "high_school", grade_level: 11,
      term_end: "2027-05-31" }, "2027-06-02");
  assert.equal(p11.next.grade_level, 12);
  const senior = { stage: "high_school", grade_level: 12,
                   term_end: "2027-05-31",
                   admitted_college: "Georgia State University" };
  const p = L.progressionProposal(hs, senior, "2027-06-02");
  assert.equal(p.kind, "hs_to_college");
  assert.equal(p.needsAdmittedCollege, false);
  const applied = L.applyProgression(hs, senior, p,
    { today: "2027-06-02" });
  assert.equal(applied.progression.stage, "college");
  assert.equal(applied.progression.college_year, 1);
  assert.equal(applied.profilePatch.level, "college");
  assert.equal(applied.profilePatch.school,
               "Georgia State University");
  const noAdmit = L.progressionProposal(hs,
    { stage: "high_school", grade_level: 12,
      term_end: "2027-05-31" }, "2027-06-02");
  assert.equal(noAdmit.needsAdmittedCollege, true);
});

test("progression: college semester, year rollover, graduation", () => {
  const sem = L.progressionProposal(college,
    { stage: "college", college_year: 2, semester_in_year: 1,
      term_end: "2026-12-15" }, "2026-12-16");
  assert.equal(sem.kind, "college_semester_up");
  assert.equal(sem.next.semester_in_year, 2);
  assert.equal(sem.next.college_year, 2);
  assert.equal(sem.passItOnPrompt, null);
  const yr = L.progressionProposal(college,
    { stage: "college", college_year: 2, semester_in_year: 2,
      term_end: "2027-05-31" }, "2027-06-01");
  assert.equal(yr.kind, "college_year_up");
  assert.equal(yr.next.college_year, 3);
  assert.equal(yr.next.semester_in_year, 1);
  assert.ok(yr.passItOnPrompt);
  const grad = L.progressionProposal(college,
    { stage: "college", college_year: 4, semester_in_year: 2,
      term_end: "2027-05-31" }, "2027-06-01");
  assert.equal(grad.kind, "college_graduation");
  const applied = L.applyProgression(college, {}, grad,
    { today: "2027-06-01" });
  assert.equal(applied.profilePatch.role, "alumni");
  assert.equal(L.progressionProposal(college,
    { stage: "graduated", term_end: "2027-05-31" },
    "2027-06-01"), null);
});

test("progression: dismissal snoozes 30 days, never silent", () => {
  const prog = { stage: "college", college_year: 1,
    semester_in_year: 2, term_end: "2027-05-31" };
  const p = L.progressionProposal(college, prog, "2027-06-01");
  const dismissed = { ...prog, dismissed_proposal_key: p.key,
                      dismissed_at: "2027-06-01" };
  assert.equal(L.progressionProposal(college, dismissed,
    "2027-06-20"), null, "snoozed");
  assert.ok(L.progressionProposal(college, dismissed,
    "2027-07-05"), "asks again after 30 days");
  // Proposal computation must not mutate inputs.
  const before = JSON.stringify(prog);
  L.progressionProposal(college, prog, "2027-06-01");
  assert.equal(JSON.stringify(prog), before);
});

test("prioritization ranks deadline+impact+struggle with reasons", () => {
  const items = L.prioritizedDay(college, {
    assignments: [
      { id: "a1", subject: "Calculus", title: "Problem set 9",
        due_at: "2026-12-10", status: "not_started",
        priority: "normal", kind: "assignment" },
      { id: "a2", subject: "History", title: "Essay draft",
        due_at: "2026-12-18", status: "not_started",
        priority: "low", kind: "assignment" }
    ],
    exams: [{ id: "e1", subject: "Calculus",
              exam_date: "2026-12-14", confidence: 2 }],
    weakTopics: [{ subject: "Calculus", topic: "Integrals" }],
    sessions: [], apps: []
  }, "2026-12-11");
  assert.equal(items[0].kind, "assignment", "overdue first");
  assert.ok(items[0].reasons.some((r) => r.includes("Overdue")));
  assert.ok(items[0].reasons.some((r) => r.includes("finding hard")));
  assert.equal(items[0].helpRoute, "tutors");
  assert.ok(items[0].focusMinutes >= 25);
  const exam = items.find((i) => i.kind === "exam");
  assert.ok(exam.reasons.some((r) => r.includes("Low confidence")));
  assert.ok(items.every((i) => i.reasons.length >= 1));
  const scores = items.map((i) => i.score);
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
});

test("prioritization: HS application deadlines, weak-topic slot", () => {
  const items = L.prioritizedDay(hs, {
    assignments: [], exams: [], sessions: [],
    apps: [{ id: "app1", college_name: "Georgia State University",
             deadline: "2026-12-13" }],
    weakTopics: [{ subject: "Biology", topic: "Cells" }]
  }, "2026-12-11");
  assert.equal(items[0].kind, "deadline");
  assert.ok(items.some((i) => i.kind === "weak_topic" &&
                              i.helpRoute === "tutors"));
  // College students never see application items.
  const none = L.prioritizedDay(college, {
    apps: [{ college_name: "X", deadline: "2026-12-12" }]
  }, "2026-12-11");
  assert.equal(none.length, 0);
});

test("progress timeline from real rows only", () => {
  const t = L.progressTimeline(college, {
    grades: [
      { course: "Calculus", percent: 80, credits: 4,
        graded_on: "2026-10-01" },
      { course: "Calculus", percent: 92, credits: 4,
        graded_on: "2026-11-01" }
    ],
    topics: [
      { subject: "Calculus", topic: "Limits",
        confidence: "confident" },
      { subject: "Calculus", topic: "Integrals",
        confidence: "learning" }
    ],
    assignments: [
      { status: "graded", due_at: "2026-12-01" },
      { status: "not_started", due_at: "2026-12-20" }
    ],
    focusSessions: [
      { day: "2026-12-10", minutes: 50 },
      { day: "2026-12-03", minutes: 25 }
    ],
    progression: { stage: "college", college_year: 2,
                   semester_in_year: 1 },
    streak: { current: 8 }, goalsDone: 2, goalsTotal: 3
  }, "2026-12-11");
  assert.equal(t.stage.label, "Sophomore · Semester 1 · College");
  assert.equal(t.gpaTrend.length, 2);
  assert.equal(t.syllabusPct, 75);
  assert.equal(t.completionPct, 50);
  assert.equal(t.studyMinutes7, 50);
  assert.ok(t.weekly.headline.includes("50 study minute"));
  assert.ok(t.milestones.some((m) => m.label.includes("streak")));
  const empty = L.progressTimeline(college, {}, "2026-12-11");
  assert.equal(empty.gpa, null, "no invented GPA");
  assert.equal(empty.gpaTrend.length, 0);
});

test("materials: ISBN validation, search, guidance, matches", () => {
  assert.ok(L.validIsbn("978-0-13-235088-4"));
  assert.ok(!L.validIsbn("9780132350885"));
  assert.ok(L.validIsbn("0-306-40615-2"));
  const listings = [
    { id: "l1", listing_type: "used_book", material_kind: "textbook",
      title: "Clean Code", subject: "Computer Science",
      course_code: "CS 1301", college: "Georgia State University",
      isbn: "9780132350884", price_cents: 3500,
      new_price_cents: 10000, condition: "good", seller_id: "s1" },
    { id: "l2", listing_type: "materials", material_kind: "lab_kit",
      title: "Chem lab kit", subject: "Chemistry",
      course_code: "CHEM 1211", college: "Other College",
      price_cents: 2000, seller_id: "s2" },
    { id: "l3", listing_type: "tutoring", title: "Tutoring",
      subject: "Math", college: "Georgia State University",
      price_cents: 2000, seller_id: "s3" }
  ];
  assert.equal(L.materialsSearch(listings,
    { query: "9780132350884" }).length, 1, "ISBN search");
  assert.equal(L.materialsSearch(listings,
    { kind: "lab_kit" })[0].id, "l2");
  assert.equal(L.materialsSearch(listings,
    { myCollege: "Georgia State University",
      sameCollegeOnly: true }).length, 1);
  const g = L.usedPriceGuidance(listings[0]);
  assert.equal(g.pctOfNew, 35);
  assert.equal(g.fair, true);
  assert.equal(L.usedPriceGuidance({ price_cents: 0 }).label,
               "Free — pass it on");
  assert.equal(L.usedPriceGuidance({ price_cents: 5000 }).pctOfNew,
               null, "no invented new price");
  const alerts = L.wantedMatches(
    [{ id: "w1", buyer_id: "u2", status: "open",
       isbn: "9780132350884", college: "Georgia State University",
       budget_cents: 4000 }],
    listings, college);
  assert.equal(alerts.length, 1);
  assert.ok(alerts[0].reasons[0].includes("ISBN"));
  assert.equal(L.wantedMatches(
    [{ id: "w1", buyer_id: "u2", status: "open",
       isbn: "9780132350884", budget_cents: 1000 }],
    listings, college).length, 0, "over budget: no alert");
});

test("seller chat gate: mutual accept + minors rules", () => {
  const me = { id: "u2" }, other = { id: "s1" };
  assert.equal(L.sellerChatGate(me, other,
    { buyer_id: "u2", seller_id: "s1", status: "requested" }).ok,
    false, "no chat before accept");
  assert.equal(L.sellerChatGate(me, other,
    { buyer_id: "u2", seller_id: "s1", status: "accepted" }).ok,
    true);
  assert.equal(L.sellerChatGate(
    { id: "u2", is_minor: true, guardian_consent: false },
    { id: "s1", verified_student: true },
    { buyer_id: "u2", seller_id: "s1", status: "accepted" }).reason,
    "guardian_consent_needed");
  assert.equal(L.sellerChatGate(
    { id: "u2", is_minor: true, guardian_consent: true },
    { id: "s1", verified_student: false },
    { buyer_id: "u2", seller_id: "s1", status: "accepted" }).reason,
    "counterpart_not_verified");
  assert.ok(app.includes("openSellerChat"));
  assert.ok(app.includes("data-mp-chat"));
  assert.ok(app.includes("tab=materials"), "materials front linked");
  assert.ok(api.includes("marketplace_messages"));
  assert.ok(api.includes("student_progression"));
  assert.ok(api.includes("marketplace_wanted_alerts"));
});

test("migration 30: RLS, minors gate, alert trigger, indexes", () => {
  const p = "supabase/migrations/" +
    "20261211000030_command_center_materials.sql";
  assert.ok(existsSync(new URL(p, root)), p);
  const sql = read(p);
  for (const s of ["student_progression", "marketplace_messages",
                   "marketplace_wanted_alerts", "material_kind",
                   "can_seller_chat", "moderation_flag",
                   "alert_wanted_matches", "enable row level security",
                   "revoke all on public.student_progression from anon",
                   "revoke all on public.marketplace_messages from anon",
                   "guardian_consent", "verified_student",
                   "create index"]) {
    assert.ok(sql.includes(s), "migration: " + s);
  }
});
