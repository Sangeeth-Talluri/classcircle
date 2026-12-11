// v1.28.0 College/Admissions extras (pillar 7 complete):
// scholarship search + eligibility matching, tuition/net-price
// calculator, interview prep, resume builder, recommendation
// tracker, financial-aid comparison.
// Honesty: typical amount/deadline labels + official links only,
// estimates never offers, gift aid only lowers cost, income band
// device-only, owner-only schema, persona = HS + opt-in paths.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const app = read("assets/js/app.js");
const api = read("assets/js/api.js");
const aiClient = read("assets/js/ai.js");
const aiServer = read("api/ai.js");
const index = read("index.html");
const css = read("assets/css/app.css");
const migration = read(
  "supabase/migrations/20261211000023_admissions_extras.sql");
const doc = read("docs/ADMISSIONS.md");
const seed = read("tools/seed-admissions-demo.sql");
const dataset = JSON.parse(read("data/scholarships.json"));
const colleges = JSON.parse(read("data/colleges.json")).colleges;
const HS = { role: "student", level: "high_school" };
const COLLEGE = { role: "student", level: "college" };
const COLLEGE_SCH = { role: "student", level: "college",
  application_paths: ["scholarships"] };

test("version 1.28.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.28.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.28.0"),
    refs.join(","));
  assert.ok(app.includes("v1.28.0"));
  assert.ok(index.includes('data-route="admissions"'));
});

test("pillar 7 shipped honestly, remaining gaps named", () => {
  const p7 = L.PILLARS.find((p) => p.n === 7);
  assert.equal(p7.status, "shipped");
  assert.match(p7.shipped, /scholarship search \+ eligibility matching/);
  assert.match(p7.shipped, /net-price calculator/);
  assert.match(p7.shipped, /interview prep/);
  assert.match(p7.shipped, /resume builder/);
  assert.match(p7.shipped, /recommendation tracker/);
  assert.match(p7.shipped, /aid offer comparison/);
  assert.match(p7.missing, /Live scholarship deadline feed/);
  assert.deepEqual(L.pillarSummary(),
    { shipped: 11, partial: 1, missing: 0 });
  const row = L.FEATURE_MATRIX.find(
    (r) => /Admissions extras/.test(r.feature));
  assert.ok(row && /never paywalled/.test(row.free));
});

test("persona: HS always, college only via opt-in path", () => {
  assert.ok(L.navShows(HS, "admissions"));
  assert.ok(!L.navShows(COLLEGE, "admissions"));
  assert.ok(L.navShows(COLLEGE_SCH, "admissions"));
  assert.ok(L.navShows(null, "admissions")); // guest discovery
  assert.equal(L.doorForRoute("admissions"), "explore");
  assert.ok(L.doorItems(HS, "explore")
    .some((i) => i.route === "admissions"));
  assert.ok(!L.doorItems(COLLEGE, "explore")
    .some((i) => i.route === "admissions"));
  assert.ok(app.includes('name === "admissions"'));
  assert.equal(L.askRoute("find me a scholarship", HS).route,
    "admissions");
  assert.equal(L.askRoute("scholarship help", COLLEGE).route, "ai");
});

test("dataset: curated, versioned, typical labels, official links", () => {
  assert.equal(dataset.dataset, "scholarships");
  assert.ok(dataset.version && dataset.freshness.updatedAt);
  assert.equal(dataset.freshness.verifiedAt, null);
  assert.match(dataset.note, /TYPICAL \/ APPROXIMATE/);
  assert.match(dataset.note, /never pay/i);
  const list = dataset.scholarships;
  assert.ok(list.length >= 40, list.length);
  const ids = new Set();
  for (const s of list) {
    assert.ok(!ids.has(s.id), s.id); ids.add(s.id);
    assert.match(s.officialUrl, /^https:\/\//, s.id);
    assert.ok(s.levels.length && s.states.length && s.majors.length);
    assert.ok(["need", "merit", "both"].includes(s.basis), s.id);
    assert.match(s.amountLabel, /typical|varies|full|covers|verify/i, s.id);
    assert.match(s.deadlineLabel, /typically|verify|file|through|windows|nomination|entry|sign up|enroll/i, s.id);
    // No fabricated precise current deadlines (no ISO dates,
    // no "due January 15, 2027" style claims).
    assert.ok(!/\d{4}-\d{2}-\d{2}/.test(s.deadlineLabel), s.id);
    assert.ok(!/20(26|27)/.test(s.deadlineLabel), s.id);
  }
  for (const id of ["pell-grant", "gates-scholarship",
      "questbridge-match", "dell-scholars", "georgia-hope",
      "nsf-grfp", "jack-kent-cooke-transfer"])
    assert.ok(ids.has(id), id);
});

test("filters: level, state, major, basis, first-gen, search", () => {
  const list = dataset.scholarships;
  const ga = L.filterScholarships(list, { state: "GA" });
  assert.ok(ga.some((s) => s.id === "georgia-hope"));
  assert.ok(!ga.some((s) => s.id === "cal-grant"));
  assert.ok(ga.some((s) => s.id === "pell-grant")); // national
  const grad = L.filterScholarships(list, { level: "graduate" });
  assert.ok(grad.length && grad.every(
    (s) => s.levels.includes("graduate")));
  const eng = L.filterScholarships(list, { major: "Engineering" });
  assert.ok(eng.some((s) => s.id === "lockheed-martin-stem"));
  assert.ok(eng.some((s) => s.id === "pell-grant")); // any major
  const need = L.filterScholarships(list, { basis: "need" });
  assert.ok(need.every((s) => ["need", "both"].includes(s.basis)));
  const fg = L.filterScholarships(list, { firstGenOnly: true });
  assert.ok(fg.length && fg.every((s) => s.firstGen === "preferred"));
  const q = L.filterScholarships(list, { query: "questbridge" });
  assert.deepEqual(q.map((s) => s.id), ["questbridge-match"]);
});

test("eligibility matching: reasons, blockers, honest fit", () => {
  const byId = Object.fromEntries(
    dataset.scholarships.map((s) => [s.id, s]));
  const maya = { level: "high_school", gpa: 3.8, state: "GA",
    major: "Engineering", firstGen: true, incomeBand: "30_60k" };
  const gates = L.scholarshipMatch(maya, byId["gates-scholarship"]);
  assert.equal(gates.fit, "likely");
  assert.ok(gates.reasons.some((r) => /first-generation/i.test(r)));
  const hope = L.scholarshipMatch(maya, byId["georgia-hope"]);
  assert.ok(hope.reasons.some((r) => /GA residents/.test(r)));
  const wrongState = L.scholarshipMatch(
    { ...maya, state: "TX" }, byId["georgia-hope"]);
  assert.ok(wrongState.blockers.some((b) => /GA/.test(b)));
  assert.notEqual(wrongState.fit, "likely");
  const lowGpa = L.scholarshipMatch(
    { ...maya, gpa: 2.5 }, byId["jack-kent-cooke-college"]);
  assert.ok(lowGpa.blockers.some((b) => /GPA/.test(b)));
  const rich = L.scholarshipMatch(
    { ...maya, incomeBand: "over_150k" }, byId["pell-grant"]);
  assert.ok(rich.blockers.some((b) => /need-based/i.test(b)));
  const unknown = L.scholarshipMatch(
    { level: "high_school" }, byId["dell-scholars"]);
  assert.ok(unknown.reasons.some((r) => /income band/.test(r)));
  const ranked = L.rankScholarships(maya, dataset.scholarships);
  assert.ok(ranked[0].score >= ranked[ranked.length - 1].score);
  assert.ok(L.validateSavedScholarship(
    { scholarship_id: "x", scholarship_name: "X",
      status: "applying", deadline: "2027-01-15" }).ok);
  assert.ok(!L.validateSavedScholarship(
    { scholarship_id: "x", scholarship_name: "X",
      deadline: "next Friday" }).ok);
});

test("net-price estimate: bands, income scaling, 4-year, honesty", () => {
  const gsu = colleges.find((c) => c.id === "gsu");
  const mid = L.netPriceEstimate(gsu, null);
  const low = L.netPriceEstimate(gsu, "under_30k");
  const high = L.netPriceEstimate(gsu, "over_150k");
  assert.ok(low.estNetMid < mid.estNetMid);
  assert.ok(high.estNetMid > mid.estNetMid);
  assert.ok(mid.estNetLow <= mid.estNetMid &&
            mid.estNetMid <= mid.estNetHigh);
  assert.ok(mid.fourYearMid > mid.estNetMid * 4); // +3%/yr
  assert.ok(mid.fourYearMid < mid.estNetMid * 4.4);
  assert.match(mid.method, /Not an offer/);
  assert.match(mid.method, /net price calculator/);
  assert.equal(L.netPriceEstimate({}, null), null);
  const rows = L.compareNetPrice(colleges.slice(0, 30), "60_100k");
  assert.ok(rows.length > 5);
  assert.ok(rows[0].estNetMid <= rows[rows.length - 1].estNetMid);
  assert.deepEqual(L.moneyBandRange("$10-25k/yr"),
    { low: 10000, high: 25000 });
  assert.deepEqual(L.moneyBandRange("$50k+/yr"),
    { low: 50000, high: 60000 });
});

test("fee-waiver guidance: plain, never a determination", () => {
  const gsu = colleges.find((c) => c.id === "gsu");
  const low = L.feeWaiverGuidance(
    { incomeBand: "under_30k", firstGen: true }, gsu);
  assert.ok(low.some((g) => /fee waivers/.test(g)));
  assert.ok(low.some((g) => /First-generation/.test(g)));
  assert.ok(low.some((g) => /FAFSA is always free/.test(g)));
  const unknown = L.feeWaiverGuidance({}, {});
  assert.ok(unknown.some((g) => /counselor/.test(g)));
});

test("interview bank, self-review, college notes", () => {
  assert.ok(L.INTERVIEW_QUESTIONS.length >= 15);
  const cats = new Set(L.INTERVIEW_QUESTIONS.map((q) => q.category));
  for (const c of L.INTERVIEW_CATEGORIES) assert.ok(cats.has(c.id));
  assert.ok(L.interviewQuestions("why_college").length >= 2);
  const strong = "When I joined the robotics club last year, " +
    "I decided to rebuild our intake system after it failed at " +
    "regionals. I started by asking each driver what went " +
    "wrong, then I built three prototypes with two freshmen " +
    "over six weekends. One time the arm snapped in testing " +
    "and we learned more from that break than from any win. " +
    "It taught me that listening first makes the engineering " +
    "better, and now I run a short check-in before every build " +
    "session because the best ideas came from the quietest " +
    "people on the team.";
  const r = L.interviewSelfReview(strong, 100);
  assert.ok(r.ready >= 4, JSON.stringify(r.checks));
  const weak = L.interviewSelfReview(
    "I am passionate about this dream school since I was little.", 20);
  assert.ok(weak.ready < r.ready);
  assert.ok(weak.checks.some((c) => c.id === "no_cliches" && !c.ok));
  const gsu = colleges.find((c) => c.id === "gsu");
  const notes = L.collegeInterviewNotes(gsu);
  assert.ok(notes.some((n) => /official admissions page/.test(n)));
  assert.ok(L.validateInterviewPractice(
    { question: "Why us?", answer: strong }).ok);
  assert.ok(!L.validateInterviewPractice(
    { question: "Why us?", answer: "short" }).ok);
});

test("AI interview coach: client + server mode, honest limits", () => {
  assert.ok(aiClient.includes("interview_coach"));
  assert.ok(aiServer.includes("interview_coach"));
  assert.match(aiServer, /Do not write or rewrite a script/);
  assert.match(aiServer, /Never promise admission/);
  assert.ok(app.includes('mode: "interview_coach"'));
  assert.ok(app.includes("r.error.message")); // not-configured surfaces
});

test("resume: clean, validate, completeness, plain text", () => {
  const content = { name: "Maya Chen", headline: "Senior",
    email: "maya@example.com", city: "Atlanta, GA",
    education: [{ title: "Riverside HS", org: "Class of 2027",
      dates: "2023-2027", detail: "GPA 3.8" }],
    activities: [{ title: "Robotics Captain" }],
    awards: [], experience: [],
    skills: ["Python", "Spanish", "CPR"] };
  assert.ok(L.validateResume(
    { title: "College", template: "modern", content }).ok);
  assert.ok(!L.validateResume(
    { title: "", template: "fancy", content: {} }).ok);
  assert.ok(!L.validateResume({ title: "x", template: "classic",
    content: { name: "A", email: "not-an-email" } }).ok);
  const comp = L.resumeCompleteness(content);
  assert.ok(comp.percent > 50 && comp.percent < 100);
  const text = L.resumePlainText(content);
  assert.match(text, /Maya Chen/);
  assert.match(text, /EDUCATION/);
  assert.match(text, /Python, Spanish, CPR/);
  // Oversized sections are capped, junk rows dropped.
  const cleaned = L.cleanResume({ name: "A",
    skills: Array(30).fill("x"), education: [{}, { title: "B" }] });
  assert.equal(cleaned.skills.length, 20);
  assert.equal(cleaned.education.length, 1);
  assert.match(css, /@media print/);
  assert.match(css, /printing-resume/);
  assert.ok(app.includes("window.print()"));
});

test("recommenders: validation, next step, thank-you note", () => {
  assert.ok(L.validateRecommender(
    { name: "Ms. Johnson", status: "asked",
      deadline: "2027-01-15" }).ok);
  assert.ok(!L.validateRecommender({ name: "" }).ok);
  assert.ok(!L.validateRecommender(
    { name: "X", email: "nope" }).ok);
  const today = "2026-12-11";
  assert.match(L.recommenderNextStep(
    { name: "Ms. J", status: "to_ask", deadline: "2026-12-20" },
    today).action, /Ask Ms\. J/);
  assert.equal(L.recommenderNextStep(
    { name: "Ms. J", status: "agreed", deadline: "2026-12-15" },
    today).urgency, "high");
  assert.match(L.recommenderNextStep(
    { name: "Ms. J", status: "received" }, today).action, /Thank/);
  const note = L.thankYouNote({ name: "Ms. Johnson" },
    "Maya Chen", "Georgia State University");
  assert.match(note, /Dear Ms\. Johnson/);
  assert.match(note, /Georgia State University/);
  assert.match(note, /Maya Chen/);
});

test("aid comparison: gift aid only lowers cost, ranked, flags", () => {
  const a = { college_name: "A College",
    cost_of_attendance_cents: 3200000, grants_cents: 900000,
    scholarships_cents: 1100000, loans_cents: 550000,
    work_study_cents: 250000, other_cents: 0 };
  const s = L.aidOfferSummary(a);
  assert.equal(s.giftAidCents, 2000000);
  assert.equal(s.netCostCents, 1200000);
  assert.equal(s.fourYearNetCents, 4800000);
  assert.equal(s.fourYearLoansCents, 2200000);
  assert.equal(s.outOfPocketAfterLoansWorkCents, 400000);
  assert.ok(s.flags.some((f) => /Work-study is earned/.test(f)));
  const loanHeavy = L.aidOfferSummary({ college_name: "B",
    cost_of_attendance_cents: 6000000, grants_cents: 0,
    scholarships_cents: 0, loans_cents: 1500000,
    work_study_cents: 0, other_cents: 0 });
  assert.ok(loanHeavy.flags.some((f) => /\$40,000/.test(f)));
  const rows = L.compareAidOffers([loanHeavy && {
    college_name: "B", cost_of_attendance_cents: 6000000,
    grants_cents: 0, scholarships_cents: 0, loans_cents: 1500000,
    work_study_cents: 0, other_cents: 0 }, a]);
  assert.equal(rows[0].summary.collegeName, "A College");
  assert.equal(rows[0].rank, 1);
  assert.ok(L.validateAidOffer(a).ok);
  assert.ok(!L.validateAidOffer(
    { college_name: "X", cost_of_attendance_cents: 0 }).ok);
  assert.ok(!L.validateAidOffer({ ...a, loans_cents: -5 }).ok);
});

test("deadlines merge: calendar + reminders integration", () => {
  const saved = [{ id: "s1", scholarship_id: "dell-scholars",
    scholarship_name: "Dell Scholars Program", status: "applying",
    deadline: "2026-12-20" },
    { id: "s2", scholarship_id: "x", scholarship_name: "Done",
      status: "submitted", deadline: "2026-12-15" }];
  const recs = [{ id: "r1", name: "Ms. Johnson", status: "agreed",
    deadline: "2026-12-18" }];
  const cal = L.admissionsCalendar(
    [{ college_name: "GSU", deadline: "2026-12-22",
       status: "drafting" }], [], saved, recs);
  assert.deepEqual(cal.map((e) => e.kind),
    ["recommendation", "scholarship", "application"]);
  const reminders = L.buildReminders({
    profile: HS, savedScholarships: saved, recommenders: recs,
    apps: [], dailyAnswered: true
  }, null, "2026-12-11");
  assert.ok(reminders.some((r) => /Dell Scholars/.test(r.title) &&
    r.route === "admissions"));
  assert.ok(reminders.some((r) => /Ms\. Johnson/.test(r.title)));
  assert.ok(!reminders.some((r) => /Done/.test(r.title)));
  // College student without opt-in: no admissions reminders.
  const none = L.buildReminders({
    profile: COLLEGE, savedScholarships: saved,
    recommenders: recs, apps: [], dailyAnswered: true
  }, null, "2026-12-11");
  assert.ok(!none.some((r) => r.route === "admissions"));
  assert.ok(app.includes("admissionsCalendar"));
  assert.ok(app.includes("savedScholarships: D.savedScholarships"));
});

test("schema: five owner-only tables, no anon, constraints", () => {
  for (const t of ["saved_scholarships", "interview_practice",
      "student_resumes", "recommenders", "aid_offers"]) {
    assert.ok(migration.includes(
      "create table if not exists public." + t), t);
    assert.ok(migration.includes(
      "alter table public." + t + " enable row level security"), t);
    assert.ok(migration.includes(
      "revoke all on public." + t + " from anon, authenticated"), t);
    assert.ok(migration.includes(
      '"' + t + ': owner only"'), t);
  }
  assert.match(migration, /profile_id = \(select auth\.uid\(\)\)/);
  assert.ok(!/to anon/.test(migration));
  assert.match(migration, /unique \(profile_id, scholarship_id\)/);
  assert.match(migration, /student_resumes_one_primary_idx/);
  assert.match(migration, /pg_column_size\(content\) <= 65536/);
  assert.match(migration, /income band \/ eligibility inputs are NOT stored/i);
  for (const fn of ["mySavedScholarships", "saveSavedScholarship",
      "myInterviewPractice", "saveInterviewPractice", "myResumes",
      "saveResume", "myRecommenders", "saveRecommender",
      "myAidOffers", "saveAidOffer"])
    assert.ok(api.includes(fn), fn);
});

test("app surface: six tabs, honesty copy, no emoji UI", () => {
  for (const tab of ["scholarships", "cost", "interview",
      "resume", "recommenders", "aid"])
    assert.ok(app.includes('id: "' + tab + '"'), tab);
  assert.match(app, /stays on this device/);
  assert.match(app, /estimate for comparing colleges, not an/);
  assert.match(app, /Never pay anyone to apply/);
  assert.match(app, /loans and[\s\S]{0,40}work-study do not/);
  assert.match(doc, /typical \/\s+approximate labels/);
  assert.match(seed, /Maya Chen/);
  assert.match(seed, /saved_scholarships/);
  assert.match(seed, /student_resumes/);
  assert.match(seed, /recommenders/);
  assert.match(seed, /aid_offers/);
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  assert.ok(!emoji.test(app), "emoji in app.js");
  assert.ok(!emoji.test(css), "emoji in app.css");
});
