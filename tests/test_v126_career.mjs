// v1.26.0 Career & Future (pillar 10 complete): portfolio
// builder, internship program discovery + tracker, mock
// interview practice by field, LinkedIn guidance, alumni mentor
// role + directory, career progress dashboard. Honesty: no fake
// listings, no promised referrals, templates edited by student.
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
  "supabase/migrations/20261211000026_career_future.sql");
const doc = read("docs/CAREER.md");
const seed = read("tools/seed-career-demo.sql");
const careerDs = JSON.parse(read("data/career.json"));
const HS = { role: "student", level: "high_school" };
const COLLEGE = { role: "student", level: "college",
  school: "Georgia State University", major: "Computer Science" };
const TUTOR = { role: "tutor", level: "college" };
const MENTOR = { role: "mentor", level: "college" };
const ALUMNI = { role: "alumni", level: "college",
  school: "Georgia State University", major: "Statistics" };

test("version 1.26.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.26.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.26.0"),
    refs.join(","));
  assert.ok(app.includes("v1.26.0"));
  assert.ok(index.includes('data-route="career"'));
});

test("pillar 10 shipped honestly, remaining gaps named", () => {
  const p10 = L.PILLARS.find((p) => p.n === 10);
  assert.equal(p10.status, "shipped");
  assert.match(p10.shipped, /Portfolio builder/);
  assert.match(p10.shipped, /internship program discovery/);
  assert.match(p10.shipped, /mock interview practice by field/);
  assert.match(p10.shipped, /LinkedIn guidance/);
  assert.match(p10.shipped, /alumni mentor role/);
  assert.match(p10.shipped, /career progress dashboard/);
  assert.match(p10.missing, /never fake listings or referrals/);
  assert.deepEqual(L.pillarSummary(),
    { shipped: 10, partial: 1, missing: 1 });
  const row = L.FEATURE_MATRIX.find(
    (r) => /Career & Future/.test(r.feature));
  assert.ok(row && /never paywalled/.test(row.free));
});

test("persona: career for everyone, alumni persona, explore door", () => {
  for (const p of [null, HS, COLLEGE, TUTOR, MENTOR, ALUMNI])
    assert.ok(L.navShows(p, "career"), JSON.stringify(p));
  assert.equal(L.personaOf(ALUMNI), "alumni");
  assert.equal(L.personaLabel(ALUMNI), "Alumni");
  assert.ok(L.PERSONAS.includes("alumni"));
  assert.ok(L.validateOnboarding({
    displayName: "Grace Kim", role: "alumni", level: "college",
    birthDate: "2000-01-01", subjects: ["Statistics"]
  }).ok);
  assert.equal(L.doorForRoute("career"), "explore");
  assert.ok(L.doorItems(COLLEGE, "explore")
    .some((i) => i.route === "career"));
  assert.ok(L.doorItems(ALUMNI, "explore")
    .some((i) => i.route === "career"));
  // HS framing is exploration-light; alumni gives back.
  assert.equal(L.careerFraming(HS).mode, "explore");
  assert.equal(L.careerFraming(COLLEGE).mode, "launch");
  assert.equal(L.careerFraming(TUTOR).mode, "guide");
  assert.equal(L.careerFraming(ALUMNI).mode, "give_back");
  assert.match(L.dashboardNextStep(ALUMNI, {}).title, /Give back/);
  // Alumni never gets the HS application tracker by default.
  assert.ok(!L.navShows(ALUMNI, "apply"));
  assert.ok(L.showsEarn(ALUMNI));
});

test("ask routing: career intents land on career, admissions intact", () => {
  for (const q of ["build my portfolio", "find an internship",
                   "linkedin headline help", "alumni mentor",
                   "mock interview practice", "first job search"])
    assert.equal(L.askRoute(q, COLLEGE).route, "career", q);
  assert.equal(L.askRoute("interview prep for college", HS).route,
    "admissions");
  assert.equal(L.askRoute("resume builder", HS).route, "admissions");
});

test("portfolio: validation, https links, minor public gate", () => {
  const good = { title: "Food-bank inventory app", kind: "project",
    role_title: "Builder", summary: "Built it.",
    outcomes: "Used by 40 volunteers.", skills: ["JavaScript"],
    link_url: "https://example.com/app", visibility: "public" };
  assert.ok(L.validatePortfolioItem(good, COLLEGE).ok);
  assert.ok(!L.validatePortfolioItem(
    { ...good, link_url: "http://example.com" }, COLLEGE).ok);
  assert.ok(!L.validatePortfolioItem(
    { ...good, summary: "mail me a@b.com" }, COLLEGE).ok);
  assert.ok(!L.validatePortfolioItem(
    { ...good, kind: "gig" }, COLLEGE).ok);
  const minor = { is_minor: true, guardian_consent: false };
  const blocked = L.validatePortfolioItem(good, minor);
  assert.ok(!blocked.ok && blocked.errors.visibility);
  assert.ok(L.validatePortfolioItem(
    { ...good, visibility: "private" }, minor).ok);
  assert.ok(L.validatePortfolioItem(good,
    { is_minor: true, guardian_consent: true }).ok);
});

test("portfolio: stats, skills, plain text print view", () => {
  const items = [
    { title: "App", kind: "project", role_title: "Builder",
      org: "Club", summary: "Built.", outcomes: "40 users.",
      skills: ["JavaScript", "Teamwork"],
      link_url: "https://example.com", visibility: "public" },
    { title: "Job", kind: "experience", skills: ["Teamwork"],
      visibility: "private" },
    { title: "Research", kind: "research", skills: ["Python"],
      outcomes: "Presented.", visibility: "public" } ];
  const stats = L.portfolioStats(items);
  assert.equal(stats.total, 3);
  assert.equal(stats.publicCount, 2);
  assert.equal(stats.withLink, 1);
  assert.equal(stats.withOutcomes, 2);
  assert.equal(stats.skills[0].skill, "Teamwork");
  assert.equal(stats.skills[0].count, 2);
  const text = L.portfolioPlainText("Liam", "Senior CS", items);
  assert.match(text, /PROJECT: App/);
  assert.match(text, /Outcome: 40 users\./);
  assert.match(text, /Skills: JavaScript, Teamwork/);
  assert.deepEqual(L.cleanTags("Python, python, SQL,, ", 12, 40),
    ["Python", "SQL"]);
});

test("internship programs dataset: curated, official, typical only", () => {
  assert.equal(careerDs.version, "1.0.0");
  assert.ok(careerDs.freshness.updatedAt);
  assert.equal(careerDs.freshness.verifiedAt, null);
  assert.match(careerDs.note, /never invents job or internship/);
  assert.match(careerDs.note, /typical window is a planning pattern/);
  assert.ok(careerDs.programs.length >= 14,
    careerDs.programs.length);
  for (const p of careerDs.programs) {
    assert.match(p.url, /^https:\/\//, p.id);
    assert.match(p.urlLabel, /Official|Where to find/, p.id);
    assert.match(p.typicalWindow, /typical/, p.id);
    assert.ok(p.fields.every((f) => careerDs.fields.includes(f)),
      p.id);
    // No fake listing fields can exist in the dataset shape.
    assert.ok(!("deadline" in p) && !("salary" in p) &&
      !("pay" in p) && !("applyUrl" in p), p.id);
  }
  const research = L.filterInternshipPrograms(careerDs.programs,
    { field: "Research" });
  assert.ok(research.length >= 3 &&
    research.every((p) => p.fields.includes("Research")));
  assert.ok(L.filterInternshipPrograms(careerDs.programs,
    { query: "federal" }).some((p) => p.id === "federal-pathways"));
  assert.ok(L.filterInternshipPrograms(careerDs.programs,
    { query: "nasa" }).some((p) => p.id === "nasa-ostem"));
});

test("internship tracker: validation, pipeline, next actions", () => {
  assert.ok(L.validateInternship({ company: "Acme",
    role_title: "SWE intern", status: "saved",
    url: "https://example.com/job", deadline: "2027-01-15" }).ok);
  assert.ok(!L.validateInternship({ company: "Acme",
    role_title: "SWE intern", url: "http://example.com" }).ok);
  assert.ok(!L.validateInternship({ company: "A",
    role_title: "SWE intern" }).ok);
  assert.ok(!L.validateInternship({ company: "Acme",
    role_title: "SWE intern", status: "hired" }).ok);
  const rows = [
    { id: "1", company: "A", role_title: "Intern",
      status: "saved", deadline: "2026-12-15" },
    { id: "2", company: "B", role_title: "Intern",
      status: "applied", deadline: "2026-12-01" },
    { id: "3", company: "C", role_title: "Intern",
      status: "interview" },
    { id: "4", company: "D", role_title: "Intern",
      status: "offer" },
    { id: "5", company: "E", role_title: "Intern",
      status: "rejected" } ];
  const pipe = L.internshipPipeline(rows, "2026-12-11");
  assert.deepEqual(pipe.counts, { saved: 1, applied: 1,
    interview: 1, offer: 1, rejected: 1, withdrawn: 0 });
  assert.equal(pipe.next.length, 3); // offer/rejected need no action
  assert.equal(pipe.next[0].company, "B"); // soonest deadline first
  assert.match(pipe.next[0].action, /Prepare one story/);
  assert.equal(L.internshipStatusLabel("interview"),
    "Interviewing");
});

test("reminders integration: internship + certification deadlines", () => {
  const reminders = L.buildReminders({
    profile: COLLEGE, dailyAnswered: true,
    internships: [
      { id: "i1", company: "Acme", role_title: "SWE intern",
        status: "saved", deadline: "2026-12-18" },
      { id: "i2", company: "Done Co", role_title: "Intern",
        status: "offer", deadline: "2026-12-18" } ],
    certifications: [
      { id: "c1", name: "Cloud cert", status: "studying",
        target_date: "2026-12-20" } ]
  }, {}, "2026-12-11");
  const career = reminders.filter((r) => r.route === "career");
  assert.equal(career.length, 2);
  assert.ok(career.some((r) => /Acme/.test(r.title) &&
    r.params.tab === "internships"));
  assert.ok(career.some((r) => /Cloud cert/.test(r.title)));
  assert.ok(!career.some((r) => /Done Co/.test(r.title)));
});

test("mock interviews: fields, kinds, timed self-review", () => {
  assert.ok(L.MOCK_FIELDS.length >= 8);
  const tech = L.mockQuestions("technology");
  assert.ok(tech.some((q) => q.kind === "technical"));
  assert.ok(tech.some((q) => q.field === "general"));
  assert.ok(L.mockQuestions("technology", "technical")
    .every((q) => q.kind === "technical"));
  assert.ok(L.mockQuestions("health")
    .some((q) => q.id === "health-scenario"));
  assert.ok(L.mockQuestions("general")
    .every((q) => q.field === "general"));
  for (const q of L.MOCK_QUESTIONS) {
    assert.ok(q.seconds >= 60 && q.tip.length > 20, q.id);
  }
  assert.ok(L.validateMockPractice({ field: "technology",
    kind: "behavioral", question: "Tell me about yourself.",
    answer: "x".repeat(40), confidence: 4 }).ok);
  assert.ok(!L.validateMockPractice({ field: "space",
    question: "Q?", answer: "x".repeat(40) }).ok);
  const answer = "When our app double-counted donations, " +
    "I decided to add a lock and I built a reconciliation view. " +
    "It taught me to check real usage first, and the result was " +
    "counts matched for a month with 40 volunteers using it " +
    "every weekend without errors during the whole term ahead.";
  const review = L.mockSelfReview(answer, 100, 120);
  assert.ok(review.checks.some((c) => c.id === "result" && c.ok));
  assert.ok(review.checks.some((c) => c.id === "timing" && c.ok));
  assert.ok(review.ready >= 4);
});

test("linkedin: checklist, templates, validation, honesty", () => {
  assert.ok(L.LINKEDIN_CHECKLIST.length >= 10);
  const progress = L.linkedinProgress(
    { photo: true, headline: true });
  assert.equal(progress.done, 2);
  assert.equal(progress.next.id, "about");
  const headlines = L.linkedinHeadlineTemplates(COLLEGE);
  assert.ok(headlines.length >= 3);
  assert.match(headlines[0], /Computer Science/);
  assert.match(headlines[0], /\[field\]/); // placeholders stay visible
  assert.match(L.linkedinSummaryTemplate(COLLEGE),
    /\[graduation year\]/);
  assert.ok(L.NETWORKING_TEMPLATES.length >= 4);
  assert.match(L.NETWORKING_TEMPLATES
    .find((t) => t.id === "referral-guidance").body,
    /understand if you cannot refer/);
  assert.ok(L.validateLinkedinProgress({
    profile_url: "https://www.linkedin.com/in/example",
    headline_draft: "CS student", summary_draft: "Hello." }).ok);
  assert.ok(!L.validateLinkedinProgress({
    profile_url: "https://example.com/in/example" }).ok);
  assert.ok(!L.validateLinkedinProgress({
    summary_draft: "mail a@b.com" }).ok);
  assert.match(L.LINKEDIN_HONESTY_NOTE, /minimum-age/);
});

test("alumni: validation, matching reasons, mentor offer gate", () => {
  assert.ok(L.validateAlumniProfile({
    college: "Georgia State University", graduation_year: 2024,
    job_title: "Data analyst" }, ALUMNI).ok);
  assert.ok(!L.validateAlumniProfile({
    college: "GSU", job_title: "Analyst",
    bio: "mail a@b.com" }, ALUMNI).ok);
  assert.ok(!L.validateAlumniProfile({
    college: "GSU", job_title: "Analyst" },
    { is_minor: true }).ok);
  const alumni = [
    { profile_id: "a1", display_name: "Grace",
      college: "Georgia State University", major: "Statistics",
      topics: ["First job search"], mentor_opt_in: true,
      referral_guidance: true, directory_opt_in: true },
    { profile_id: "a2", display_name: "Hidden",
      college: "Georgia State University",
      directory_opt_in: false },
    { profile_id: "a3", display_name: "Other",
      college: "Elsewhere College", major: "Biology",
      topics: [], directory_opt_in: true } ];
  const ranked = L.rankAlumni(
    { ...COLLEGE, major: "Statistics" }, alumni,
    { goalTopics: ["First job search"] });
  assert.equal(ranked.length, 2); // opt-out never listed
  assert.equal(ranked[0].alum.profile_id, "a1");
  assert.ok(ranked[0].reasons.includes("Same college"));
  assert.ok(ranked[0].reasons.includes("Same major"));
  assert.ok(ranked[0].reasons
    .includes("Can explain referral process"));
  // Alumni can offer mentorship without verified-student flag;
  // students still cannot.
  assert.ok(L.validateMentorOffer(
    { college: "GSU", headline: "Alumni mentor", capacity: 3 },
    { role: "alumni", is_minor: false,
      verified_student: false }).ok);
  assert.ok(!L.validateMentorOffer(
    { college: "GSU", headline: "Mentor", capacity: 3 },
    { role: "student", is_minor: false,
      verified_student: false }).ok);
  assert.match(L.REFERRAL_HONESTY_NOTE, /promise you a referral/);
});

test("certifications tracked + career dashboard from real rows", () => {
  assert.ok(L.validateCertTrack({ name: "Cloud cert",
    status: "studying", target_date: "2027-02-01" }).ok);
  assert.ok(!L.validateCertTrack({ name: "Cloud cert",
    status: "earned" }).ok); // earned needs a date
  assert.ok(L.validateCertTrack({ name: "Cloud cert",
    status: "earned", earned_on: "2026-11-01",
    credential_url: "https://example.com/cred" }).ok);
  const dash = L.careerDashboard({
    portfolio: [
      { title: "A", visibility: "public", skills: ["Python"] },
      { title: "B", visibility: "private", skills: ["SQL"] },
      { title: "C", visibility: "public", skills: ["Python"] } ],
    internships: [{ id: "1", company: "Acme",
      role_title: "Intern", status: "applied",
      deadline: "2026-12-20" }],
    mockPractice: [{ field: "technology" }, {}, {}],
    linkedin: { checklist: Object.fromEntries(
      L.LINKEDIN_CHECKLIST.map((i) => [i.id, true])) },
    certifications: [{ name: "Cert", status: "earned" }],
    roadmapProgress: [{ career_id: "software-engineer",
      done_step_ids: ["hs", "college-early"] }]
  }, "2026-12-11");
  assert.equal(dash.doneCount, 6);
  assert.equal(dash.percent, 100);
  assert.ok(dash.nextActions.length >= 1);
  const empty = L.careerDashboard({}, "2026-12-11");
  assert.equal(empty.doneCount, 0);
  assert.ok(empty.nextActions.length >= 2);
});

test("schema: rls, no anon, gates in database", () => {
  const tables = ["portfolio_items", "internship_applications",
    "mock_interview_practice", "linkedin_progress",
    "alumni_profiles", "certification_progress", "career_reports"];
  for (const t of tables) {
    assert.ok(migration.includes(
      `alter table public.${t} enable row level security`), t);
    assert.ok(migration.includes(
      `revoke all on public.${t} from anon, authenticated`), t);
    assert.ok(!new RegExp(`grant[^;]*on public\\.${t} to anon`)
      .test(migration), t);
  }
  assert.ok(migration.includes("(select auth.uid())"));
  assert.ok(migration.includes(
    "check (role in ('student', 'tutor', 'mentor', 'alumni'))"));
  assert.ok(migration.includes("guardian_consent"));
  assert.ok(migration.includes("directory_opt_in and report_count < 3"));
  assert.ok(migration.includes("report_count < 3"));
  assert.ok(migration.includes("p.role = 'alumni'"));
  assert.ok(migration.includes("linkedin\\.com"));
  assert.ok(migration.includes("like 'https://%'"));
  // No listing/referral table can exist by design.
  assert.ok(!/create table[^;]*(job_listings|internship_listings|referrals)/i
    .test(migration));
});

test("api + app wiring: tabs, share link, print, honest copy", () => {
  for (const fn of ["myPortfolio", "publicPortfolio",
      "samplePortfolio", "savePortfolioItem", "deletePortfolioItem",
      "reportPortfolioItem", "myInternships", "saveInternship",
      "deleteInternship", "myMockPractice", "saveMockPractice",
      "myLinkedinProgress", "saveLinkedinProgress", "listAlumni",
      "myAlumniProfile", "saveAlumniProfile", "deleteAlumniProfile",
      "reportAlumniProfile", "myCertifications",
      "saveCertification", "deleteCertification"])
    assert.ok(api.includes(fn), fn);
  assert.ok(app.includes("function vCareer"));
  assert.ok(app.includes("career: vCareer"));
  for (const tab of ["dashboard", "portfolio", "internships",
                     "interview", "linkedin", "alumni"])
    assert.ok(app.includes(`id: "${tab}"`), tab);
  assert.ok(app.includes("CAREER_HONESTY_NOTE"));
  assert.ok(app.includes("REFERRAL_HONESTY_NOTE"));
  assert.ok(app.includes("LINKEDIN_HONESTY_NOTE"));
  assert.ok(app.includes("printing-portfolio"));
  assert.ok(app.includes("Copy share link"));
  assert.ok(app.includes('mode: "interview_coach"'));
  assert.ok(app.includes("saveMentorOffer"));
  assert.ok(app.includes("requestMentorship"));
  const slice = app.slice(app.indexOf("function vCareer"),
    app.indexOf("function vCourses"));
  assert.ok(!/guaranteed (job|referral|internship)|we will refer/i
    .test(slice));
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(slice));
});

test("demo seed + docs honest", () => {
  assert.ok(seed.includes("Liam O''Connor"));
  assert.ok(seed.includes("Grace Kim"));
  assert.ok(seed.includes("Maya Chen"));
  for (const t of ["portfolio_items", "internship_applications",
                   "mock_interview_practice", "linkedin_progress",
                   "alumni_profiles", "certification_progress"])
    assert.ok(seed.includes(t), t);
  assert.match(seed, /is_sample/);
  assert.match(doc, /never invents|No fake listings/i);
  assert.match(doc, /typical window/i);
  assert.match(doc, /referral/i);
  assert.match(doc, /signed-in\s+ClassCircle\s+members/);
});
