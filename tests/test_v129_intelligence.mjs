// v1.29.0 Intelligence layer + College Discovery completion
// (pillar 6, the last partial -> 12/12 shipped): journey
// profile with per-type consent, rule-based recommendations
// with reasons, weekly progress coach, eligibility bands,
// verified-enrolled reviews, moderated campus info/links.
// Hard rules: consent gates signals, no data sale/ad
// profiling, no anonymous person ratings, no emoji UI.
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
  "supabase/migrations/20261211000029_intelligence_college_discovery.sql");
const doc = read("docs/INTELLIGENCE.md");
const seed = read("tools/seed-intelligence-demo.sql");
const HS = { role: "student", level: "high_school" };
const COLLEGE = { role: "student", level: "college",
  school: "Georgia State University", verified_student: true };
const GT = { id: "georgia-tech",
  name: "Georgia Institute of Technology", aliases: ["GT"],
  city: "Atlanta", state: "GA", region: "South", size: "large",
  type: "Public university", acceptanceRateBand: "10-20%",
  satBand: "1400-1500 typical", actBand: "32-34 typical",
  netPriceBand: "$10-25k/yr", strengths: ["Computer Science"] };
const GSU = { id: "gsu", name: "Georgia State University",
  aliases: ["GSU"], city: "Atlanta", state: "GA", region: "South",
  size: "large", type: "Public university",
  acceptanceRateBand: "60-80%", satBand: "1050-1200 typical",
  actBand: "21-26 typical", netPriceBand: "$0-15k/yr",
  strengths: ["Business", "Computer Science"] };

test("version 1.29.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.29.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.29.0"),
    refs.join(","));
  assert.ok(app.includes("v1.29.0"));
  assert.ok(index.includes('data-route="journey"'));
});

test("pillar 6 shipped honestly; 12/12 pillars", () => {
  const p6 = L.PILLARS.find((p) => p.n === 6);
  assert.equal(p6.status, "shipped");
  assert.match(p6.shipped, /eligibility assessment/);
  assert.match(p6.shipped, /verified enrolled-student reviews/);
  assert.match(p6.shipped, /rule-based recommendations with reasons/);
  assert.match(p6.missing, /Live College Scorecard API/);
  assert.deepEqual(L.pillarSummary(),
    { shipped: 12, partial: 0, missing: 0 });
  const row = L.FEATURE_MATRIX.find(
    (r) => /Intelligence layer/.test(r.feature));
  assert.ok(row && /never paywalled/.test(row.free));
  assert.match(row.free, /no data sale, no ad profiling/);
});

test("persona: journey in nav/door for all, ask routing", () => {
  for (const p of [null, HS, COLLEGE,
                   { role: "tutor", level: "college" },
                   { role: "alumni", level: "college" }])
    assert.ok(L.navShows(p, "journey"), JSON.stringify(p));
  assert.equal(L.doorForRoute("journey"), "profile");
  assert.ok(L.doorItems(COLLEGE, "profile")
    .some((i) => i.route === "journey"));
  for (const q of ["journey profile", "export my data",
                   "progress coach", "weekly summary"])
    assert.equal(L.askRoute(q, COLLEGE).route, "journey", q);
  assert.equal(L.askRoute("virtual tour of GSU", HS).route, "colleges");
  assert.equal(L.askRoute("college reviews", HS).route, "colleges");
});

test("consent: explicit, per-type, defaults off", () => {
  assert.deepEqual(L.normalizeConsent({}),
    Object.fromEntries(L.CONSENT_TYPES.map((t) => [t.id, false])));
  const c = L.normalizeConsent({ consent_recommendations: true,
    consent_academic: true });
  assert.ok(L.consentAllows(c, "academic"));
  assert.ok(!L.consentAllows(c, "focus"));
  assert.ok(!L.consentAllows({ academic: true }, "academic"),
    "signal needs master recommendations toggle too");
  assert.equal(L.journeyAiContext({ goals: ["x"] }, {}), null);
  assert.deepEqual(
    L.journeyAiContext({ goals: ["x"] }, { ai_context: true }).goals,
    ["x"]);
  assert.match(L.INTELLIGENCE_NOTE, /Nothing is sold/);
  assert.match(L.INTELLIGENCE_NOTE, /export your data/);
});

test("journey profile validation + normalization", () => {
  assert.ok(L.validateJourneyProfile(
    { gpa: 3.6, sat: 1250, act: 28 }).ok);
  assert.ok(!L.validateJourneyProfile({ gpa: 4.5 }).ok);
  assert.ok(!L.validateJourneyProfile({ sat: 200 }).ok);
  assert.ok(!L.validateJourneyProfile({ act: 40 }).ok);
  const j = L.normalizeJourneyProfile({
    goals: "Graduate, Graduate, Get an internship",
    learning_preferences: ["Flashcards", "bogus", "short sessions"],
    gpa: "3.6", preferred_size: "Large" });
  assert.deepEqual(j.goals, ["Graduate", "Get an internship"]);
  assert.deepEqual(j.learning_preferences,
    ["flashcards", "short-sessions"]);
  assert.equal(j.gpa, 3.6);
  assert.equal(j.preferred_size, "large");
  assert.ok(L.journeyCompleteness(j).pct > 0);
});

test("recommendations: consent-gated, reasons, dismissals", () => {
  const off = L.buildRecommendations({
    consent: {}, weakTopics: [{ subject: "Calculus",
      topic: "Limits", reason: "Scored 40% across 10 questions" }] });
  assert.equal(off.consentOff, true);
  assert.equal(off.items.length, 0);
  const input = {
    profile: HS,
    journey: { struggles: ["Calculus limits"],
      target_careers: ["Software engineer"] },
    consent: { recommendations: true, academic: true,
      career: true, community: true },
    weakTopics: [{ subject: "Calculus", topic: "Limits",
      reason: "Scored 40% across 10 practice questions" }],
    exams: [{ subject: "Calculus", exam_date: "2026-12-14" }],
    today: "2026-12-11" };
  const recs = L.buildRecommendations(input);
  assert.ok(recs.items.length >= 3);
  for (const r of recs.items) {
    assert.ok(r.key && r.title && r.route, JSON.stringify(r));
    assert.match(r.reason, /^Because /);
  }
  assert.match(recs.items[0].reason, /exam|scored/);
  const dismissed = L.buildRecommendations(Object.assign({}, input, {
    feedback: [{ rec_key: recs.items[0].key, action: "dismissed" }] }));
  assert.ok(!dismissed.items.some(
    (r) => r.key === recs.items[0].key));
  // Focus signal stays off without its toggle.
  const noFocus = L.buildRecommendations(Object.assign({}, input, {
    habits: [{ id: "h1", name: "Read", target_days_per_week: 5 }],
    habitCheckins: [] }));
  assert.ok(!noFocus.items.some((r) => r.kind === "focus"));
});

test("progress coach: four domains + next 3 actions", () => {
  const coach = L.progressCoach({
    profile: HS, journey: { goals: ["Graduate"] },
    consent: { recommendations: true, academic: true },
    assignments: [{ id: "a1", title: "Essay", subject: "English",
      status: "done", due_at: "2026-12-10",
      completed_at: "2026-12-10" }],
    weakTopics: [{ subject: "Calculus", topic: "Limits",
      reason: "Scored 40% across 10 practice questions" }],
    today: "2026-12-11" });
  assert.deepEqual(coach.domains.map((d) => d.id),
    ["academic", "focus", "community", "career"]);
  assert.ok(coach.nextActions.length >= 1 &&
    coach.nextActions.length <= 3);
  assert.match(coach.note, /never a score of your worth/);
  assert.equal(L.progressCoach({ consent: {} }).consentOff, true);
});

test("eligibility: reach/target/likely with uncertainty", () => {
  const strong = L.eligibilityAssessment(
    { gpa: 3.9, sat: 1520 }, GT);
  assert.equal(strong.band, "target",
    "very selective colleges cap at target");
  assert.match(strong.uncertainty, /never a promise/);
  const weak = L.eligibilityAssessment({ gpa: 2.8, sat: 1000 }, GT);
  assert.equal(weak.band, "reach");
  const likely = L.eligibilityAssessment(
    { gpa: 3.5, sat: 1250 }, GSU);
  assert.equal(likely.band, "likely");
  const none = L.eligibilityAssessment({}, GSU);
  assert.equal(none.band, "unknown");
  assert.match(none.reasons[0], /Add your GPA/);
});

test("college recommendations from journey, with reasons", () => {
  const recs = L.collegeRecommendations(
    { interests: ["Computer Science"], annual_budget: 20000,
      preferred_regions: ["South"], gpa: 3.6, sat: 1300,
      target_colleges: ["Georgia State University"] },
    [GT, GSU], { limit: 2 });
  assert.equal(recs[0].college.id, "gsu");
  assert.match(recs[0].reasons.join(" "), /target colleges/);
  assert.ok(recs[0].eligibility.label);
});

test("college links: moderated first, labeled link-outs", () => {
  const links = L.collegeLinksFor(GSU, [
    { college_slug: "gsu", kind: "official", status: "approved",
      url: "https://www.gsu.edu" },
    { college_slug: "gsu", kind: "tour", status: "pending",
      url: "https://example.com/tour" }]);
  assert.equal(links[0].url, "https://www.gsu.edu");
  assert.equal(links[0].verified, true);
  assert.ok(links.some((l) => l.kind === "scorecard" &&
    l.url.includes("collegescorecard.ed.gov")));
  assert.ok(links.some((l) => l.kind === "tour-search" &&
    /Link-out/.test(l.note)));
  assert.ok(!links.some((l) => l.url.includes("example.com")),
    "pending links never shown");
  assert.ok(!L.validateCollegeLink(
    { kind: "official", url: "http://x.edu",
      college_slug: "gsu" }).ok);
  assert.ok(L.validateCollegeLink(
    { kind: "tour", url: "https://x.edu/tour",
      college_slug: "gsu" }).ok);
});

test("reviews: verified enrolled only, structured, moderated", () => {
  assert.ok(L.canReviewCollege(COLLEGE, GSU).ok);
  assert.ok(!L.canReviewCollege(
    Object.assign({}, COLLEGE, { verified_student: false }),
    GSU).ok);
  assert.ok(!L.canReviewCollege(COLLEGE, GT).ok,
    "cannot review a college you do not attend");
  assert.ok(L.validateCollegeReview({ college_slug: "gsu",
    teaching: 4, campus: 5, support: 4,
    body: "Professors hold real office hours and advising helped." }).ok);
  assert.ok(!L.validateCollegeReview({ college_slug: "gsu",
    teaching: 9, campus: 5, support: 4,
    body: "Professors hold real office hours and advising helped." }).ok);
  assert.ok(!L.validateCollegeReview({ college_slug: "gsu",
    teaching: 4, campus: 5, support: 4,
    body: "Email me at a@b.com for the real story about dorms." }).ok);
  const summary = L.collegeReviewSummary([
    { status: "approved", teaching: 4, campus: 5, support: 3,
      report_count: 0 },
    { status: "pending", teaching: 1, campus: 1, support: 1 },
    { status: "approved", teaching: 1, campus: 1, support: 1,
      report_count: 3 }]);
  assert.equal(summary.count, 1);
  assert.equal(summary.teaching, 4);
  assert.match(summary.note, /never a person/);
});

test("campus info validation", () => {
  assert.ok(L.validateCampusInfo({ college_slug: "gsu",
    kind: "accommodation", title: "First-year dorms",
    body: "Suite-style dorms near the library; apply early." }).ok);
  assert.ok(!L.validateCampusInfo({ college_slug: "gsu",
    kind: "party", title: "Dorms",
    body: "Suite-style dorms near the library; apply early." }).ok);
});

test("ask suggestions respect consent", () => {
  const j = { struggles: ["Calculus limits"],
    target_colleges: ["Georgia State University"] };
  const off = L.askSuggestions(j, {}, HS);
  assert.ok(!off.some((s) => /Calculus|Georgia State/.test(s)));
  const on = L.askSuggestions(j, { recommendations: true }, HS);
  assert.ok(on.some((s) => /Calculus limits/.test(s)));
  assert.ok(on.some((s) => /reach, target or likely/.test(s)));
});

test("data export strips sensitive keys, counts rows", () => {
  const out = L.buildDataExport(
    { display_name: "A", email: "a@b.com", school: "GSU" },
    { applications: [{ id: 1, token: "x" }], habits: [] },
    "2026-12-11T00:00:00Z");
  assert.equal(out.counts.applications, 1);
  assert.ok(!JSON.stringify(out).includes("a@b.com"));
  assert.ok(!JSON.stringify(out).includes("token"));
  assert.match(out.note, /never sells/);
});

test("migration 29: RLS, consent defaults, enrolled-only reviews", () => {
  for (const t of ["journey_profiles", "recommendation_feedback",
                   "college_reviews", "college_review_reports",
                   "college_campus_info", "college_links"]) {
    assert.ok(migration.includes(
      "alter table public." + t + " enable row level security"), t);
    assert.ok(migration.includes(
      "revoke all on public." + t + " from anon"), t);
  }
  assert.match(migration, /consent_recommendations boolean not null default false/);
  assert.match(migration, /consent_ai_context boolean not null default false/);
  assert.match(migration, /journey_profiles: owner only/);
  assert.match(migration, /verified enrolled only/);
  assert.match(migration, /f\.verified_student/);
  assert.match(migration, /lower\(btrim\(p\.school\)\)/);
  assert.match(migration, /report_count < 3/);
  assert.match(migration, /url like 'https:\/\/%'/);
  assert.match(migration, /guardian_consent/);
  assert.ok(!/to anon/.test(migration.replace(
    /revoke all on public\.\w+ from anon, authenticated;/g, "")),
    "no anon grants");
});

test("api + app wiring", () => {
  for (const fn of ["myJourneyProfile", "saveJourneyProfile",
                    "deleteJourneyProfile",
                    "myRecommendationFeedback",
                    "saveRecommendationFeedback",
                    "listCollegeReviews", "createCollegeReview",
                    "reportCollegeReview", "listCollegeCampusInfo",
                    "createCollegeCampusInfo", "listCollegeLinks",
                    "createCollegeLink"])
    assert.ok(api.includes(fn + ":"), fn);
  assert.match(app, /function vJourney\(\)/);
  assert.match(app, /Recommended for you/);
  assert.match(app, /Weekly progress coach/);
  assert.match(app, /Export my data \(JSON\)/);
  assert.match(app, /Eligibility check/);
  assert.match(app, /Details, tours &amp; reviews/);
  assert.match(app, /Verified student reviews/);
  assert.match(app, /Accommodation &amp; campus life/);
  assert.match(app, /askSuggestions/);
  assert.match(app, /college-mod-queue/);
  assert.match(app, /journeyAiContext/);
  assert.match(app, /ai_not_configured/);
});

test("docs + seed honesty", () => {
  assert.match(doc, /no data sale/i);
  assert.match(doc, /verified enrolled/i);
  assert.match(seed, /NO fake student reviews/);
  assert.match(seed, /gatech\.edu/);
});
