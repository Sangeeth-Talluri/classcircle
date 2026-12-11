// v1.29.0 Course & Career Discovery (pillar 8 complete):
// interest/skills assessment, degree-to-career mapping, career
// roadmaps, salary/demand labels, certification discovery, course
// discovery upgrade. Honesty: assessment = guidance not destiny,
// pay/growth/cost = typical ranges with official links, owner-only
// schema, every persona gets discovery.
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
  "supabase/migrations/20261211000024_course_career_discovery.sql");
const doc = read("docs/DISCOVERY.md");
const seed = read("tools/seed-discovery-demo.sql");
const majorsDs = JSON.parse(read("data/majors.json"));
const profsDs = JSON.parse(read("data/professions.json"));
const coursesDs = JSON.parse(read("data/courses.json"));
const discovery = JSON.parse(read("data/discovery.json"));
const majors = majorsDs.majors, profs = profsDs.professions;
const catalog = coursesDs.catalog;
const HS = { role: "student", level: "high_school" };
const COLLEGE = { role: "student", level: "college" };
const TUTOR = { role: "tutor", level: "college" };
const MENTOR = { role: "mentor", level: "college" };

test("version 1.29.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.29.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.29.0"),
    refs.join(","));
  assert.ok(app.includes("v1.29.0"));
  assert.ok(index.includes('data-route="discover"'));
});

test("pillar 8 shipped honestly, remaining gaps named", () => {
  const p8 = L.PILLARS.find((p) => p.n === 8);
  assert.equal(p8.status, "shipped");
  assert.match(p8.shipped, /assessment/);
  assert.match(p8.shipped, /roadmaps/);
  assert.match(p8.shipped, /certification discovery/);
  assert.match(p8.shipped, /prerequisite chains/);
  assert.match(p8.missing, /Live labor-market feed/);
  assert.deepEqual(L.pillarSummary(),
    { shipped: 12, partial: 0, missing: 0 });
  const row = L.FEATURE_MATRIX.find(
    (r) => /Course & career discovery/.test(r.feature));
  assert.ok(row && /never paywalled/.test(row.free));
});

test("persona: discovery for everyone, explore door, ask routing", () => {
  for (const p of [null, HS, COLLEGE, TUTOR, MENTOR])
    assert.ok(L.navShows(p, "discover"), JSON.stringify(p));
  assert.equal(L.doorForRoute("discover"), "explore");
  assert.ok(L.doorItems(HS, "explore")
    .some((i) => i.route === "discover"));
  assert.ok(L.doorItems(COLLEGE, "explore")
    .some((i) => i.route === "discover"));
  assert.equal(L.askRoute("what major should I pick?", HS).route,
    "discover");
  assert.equal(L.askRoute("find a certification for IT", COLLEGE).route,
    "discover");
  assert.equal(L.askRoute("career roadmap for nursing", HS).route,
    "discover");
  // HS still gated from enrolled-course surfaces (persona rule).
  assert.ok(!L.navShows(HS, "courses"));
});

test("assessment: 22 questions, RIASEC+strengths+work style", () => {
  assert.equal(L.ASSESSMENT_QUESTIONS.length, 22);
  for (const t of L.RIASEC_TYPES)
    assert.equal(L.ASSESSMENT_QUESTIONS
      .filter((q) => q.kind === "riasec" && q.key === t.code).length, 2,
      t.code);
  assert.match(L.ASSESSMENT_GUIDANCE_NOTE, /not destiny/);
  assert.match(L.ASSESSMENT_GUIDANCE_NOTE, /not a diagnosis/);
  const partial = L.validateAssessmentAnswers({ r1: 3 });
  assert.equal(partial.ok, false);
  assert.equal(partial.missing.length, 21);
});

test("assessment scoring + matches carry reasons", () => {
  const answers = {};
  L.ASSESSMENT_QUESTIONS.forEach((q) => {
    answers[q.id] = ["S", "people", "communication", "team"]
      .includes(q.key) ? 5 : 2;
  });
  assert.equal(L.validateAssessmentAnswers(answers).ok, true);
  const profile = L.scoreAssessment(answers);
  assert.equal(profile.topCodes[0], "S");
  assert.equal(profile.riasec.S, 100);
  assert.ok(profile.topStrengths.includes("people"));
  const matches = L.assessmentMatches(profile, majors, profs);
  assert.equal(matches.majors.length, majors.length);
  assert.ok(["medicine-health", "education", "psychology"]
    .includes(matches.majors[0].major.id), matches.majors[0].major.id);
  assert.ok(matches.majors[0].reasons.length >= 2);
  assert.ok(matches.careers[0].reasons[0].includes("Reached through"));
  // Deterministic: same answers, same ranking.
  assert.deepEqual(
    L.assessmentMatches(profile, majors, profs).majors
      .map((r) => r.major.id),
    matches.majors.map((r) => r.major.id));
});

test("datasets: majors/professions versioned with honest labels", () => {
  assert.equal(majorsDs.version, "1.1.0");
  assert.equal(profsDs.version, "1.1.0");
  assert.match(majorsDs.note, /never a diagnosis or destiny/);
  assert.match(profsDs.note, /APPROXIMATE/);
  assert.match(profsDs.note, /never precise current figures/);
  for (const ds of [majorsDs, profsDs, discovery]) {
    assert.ok(ds.version && ds.freshness.updatedAt);
    assert.equal(ds.freshness.verifiedAt, null);
  }
  for (const m of majors) {
    assert.ok(m.riasec.length >= 2 && m.strengths.length);
    assert.ok(m.workloadLevel >= 1 && m.workloadLevel <= 5, m.id);
    assert.ok(m.mathLevel >= 1 && m.mathLevel <= 5, m.id);
    assert.match(m.outcomesLabel, /typical|verify/i, m.id);
    for (const id of m.minorPairings)
      assert.ok(majors.some((x) => x.id === id), id);
  }
  for (const p of profs) {
    assert.ok(L.GROWTH_OUTLOOKS.some((g) => g.id === p.growthOutlook),
      p.id);
    assert.match(p.blsUrl, /^https:\/\/www\.bls\.gov\/ooh\//, p.id);
    assert.match(p.salaryBand, /^\$[\d]+k-\$[\d]+k\+?$/, p.id);
    assert.ok(p.typicalCourses.length >= 4, p.id);
    assert.equal(p.roadmap.length, 5, p.id);
    assert.deepEqual(p.roadmap.map((s) => s.stage),
      L.ROADMAP_STAGES.map((s) => s.id), p.id);
    for (const id of p.majorIds)
      assert.ok(majors.some((m) => m.id === id), id);
  }
});

test("mapping explorer: both directions + compare", () => {
  const csCareers = L.careersForMajor(profs, "computer-science")
    .map((p) => p.id);
  assert.ok(csCareers.includes("software-engineer"));
  const nurse = profs.find((p) => p.id === "registered-nurse");
  assert.deepEqual(L.majorsForCareer(majors, nurse).map((m) => m.id),
    ["medicine-health"]);
  const rows = L.compareMajors(majors, profs, catalog,
    ["computer-science", "education", "business", "psychology"]);
  assert.equal(rows.length, 3); // capped at three
  assert.ok(rows[0].mathLevel > rows[1].mathLevel);
  assert.ok(rows[0].careers.includes("Software engineer"));
  assert.ok(rows[0].typicalCourses.length >= 4);
  const lowMath = L.filterMajors(majors, { maxMath: 2 });
  assert.ok(lowMath.length && lowMath.every((m) => m.mathLevel <= 2));
  const social = L.filterMajors(majors, { riasec: "S" });
  assert.ok(social.some((m) => m.id === "education"));
  assert.deepEqual(L.filterMajors(majors, { query: "psychology" })
    .map((m) => m.id), ["psychology"]);
});

test("roadmaps: progress, next step, validation", () => {
  const p = profs.find((x) => x.id === "software-engineer");
  assert.deepEqual(L.roadmapSteps(p).map((s) => s.id),
    ["hs", "college-early", "college-late", "experience", "first-job"]);
  const prog = L.roadmapProgress(p, ["hs", "college-early"]);
  assert.equal(prog.percent, 40);
  assert.equal(prog.nextStep.id, "college-late");
  assert.equal(L.roadmapProgress(p,
    p.roadmap.map((s) => s.id)).nextStep, null);
  assert.equal(L.validateRoadmapProgress(
    { career_id: p.id, done_steps: ["hs"] }).ok, true);
  assert.equal(L.validateRoadmapProgress(
    { career_id: "", done_steps: "hs" }).ok, false);
  assert.equal(L.validateAssessmentRow(
    { answers: {}, top_codes: ["S"] }).ok, false);
});

test("certifications: curated fields, typical cost, official links", () => {
  assert.equal(discovery.dataset, "discovery");
  assert.match(discovery.note, /TYPICAL RANGES/);
  assert.match(discovery.note, /never guarantees a job/);
  const certs = discovery.certifications;
  assert.ok(certs.length >= 24, certs.length);
  for (const f of ["it", "health", "business", "trades"])
    assert.ok(certs.some((c) => c.field === f), f);
  const ids = new Set();
  for (const c of certs) {
    assert.ok(!ids.has(c.id), c.id); ids.add(c.id);
    assert.match(c.officialUrl, /^https:\/\//, c.id);
    assert.match(c.costLabel, /typically|verify|included/i, c.id);
    assert.ok(["beginner", "intermediate", "advanced"]
      .includes(c.level), c.id);
    assert.ok(c.provider && c.note, c.id);
  }
  assert.ok(L.filterCertifications(certs, { field: "health" })
    .every((c) => c.field === "health"));
  assert.ok(L.filterCertifications(certs, { query: "security" })
    .some((c) => c.id === "comptia-security"));
  assert.ok(L.filterCertifications(certs,
    { majorId: "medicine-health" }).length >= 5);
});

test("online courses: open labeled, filters work", () => {
  const online = discovery.onlineCourses;
  assert.ok(online.length >= 12, online.length);
  for (const c of online) {
    assert.match(c.officialUrl, /^https:\/\//, c.id);
    assert.match(c.costLabel, /free|verify/i, c.id);
    assert.ok(c.provider && c.subject, c.id);
  }
  const free = L.filterOnlineCourses(online, { freeOnly: true });
  assert.ok(free.length && free.every(
    (c) => c.costLabel.toLowerCase().startsWith("free")));
  assert.ok(L.filterOnlineCourses(online,
    { majorId: "computer-science" })
    .some((c) => c.id === "cs50"));
});

test("course upgrade: prerequisite chain + unlocks + minor compare", () => {
  const res = L.prerequisiteChain(catalog, "algorithms");
  assert.equal(res.course.title, "Algorithms");
  const titles = res.chain.map((s) => s.course.title);
  assert.equal(titles[titles.length - 1], "Algorithms");
  assert.ok(titles.includes("Data Structures"));
  assert.ok(titles.indexOf("Introduction to Programming") <
            titles.indexOf("Data Structures"));
  assert.equal(L.prerequisiteChain(catalog, "nope").course, null);
  assert.ok(L.coursesUnlockedBy(catalog, "data-structures")
    .some((c) => c.id === "algorithms"));
  const mm = L.majorMinorCompare(catalog,
    "computer-science", "data-statistics");
  assert.ok(mm.overlap.length >= 1);
  assert.ok(mm.addedCredits > 0);
  assert.match(mm.loadLabel, /typical pattern/);
  // Cycle safety: synthetic cycle terminates.
  const cyc = L.prerequisiteChain(
    [{ id: "a", title: "A", prerequisites: ["b"] },
     { id: "b", title: "B", prerequisites: ["a"] }], "a");
  assert.equal(cyc.chain.length, 2);
});

test("schema: owner-only tables, RLS, no anon", () => {
  for (const t of ["career_assessments", "career_roadmap_progress"]) {
    assert.ok(migration.includes(
      `alter table public.${t} enable row level security`), t);
    assert.ok(migration.includes(
      `revoke all on public.${t} from anon, authenticated`), t);
    assert.ok(migration.includes(`"${t}: owner only"`), t);
    assert.ok(migration.includes("(select auth.uid())"), t);
    assert.ok(!new RegExp(`grant[^;]*on public\\.${t} to anon`)
      .test(migration), t);
  }
  assert.ok(migration.includes("unique (profile_id, career_id)"));
  assert.match(migration, /guidance, not diagnosis\/destiny/);
});

test("api + app wiring: tabs, save paths, honest copy", () => {
  for (const fn of ["myCareerAssessments", "saveCareerAssessment",
      "myRoadmapProgress", "saveRoadmapProgress"])
    assert.ok(api.includes(fn), fn);
  assert.ok(app.includes("function vDiscover"));
  assert.ok(app.includes("discover: vDiscover"));
  for (const tab of ["assessment", "map", "roadmaps",
      "certifications", "certifications", "courses"])
    assert.ok(app.includes(`id: "${tab}"`), tab);
  assert.ok(app.includes("ASSESSMENT_GUIDANCE_NOTE"));
  assert.ok(app.includes("SALARY_SOURCE_NOTE"));
  assert.ok(app.includes("Saved to your journey profile"));
  assert.ok(app.includes("Retake the quiz"));
  assert.ok(app.includes("prerequisiteChain"));
  assert.ok(app.includes("majorMinorCompare"));
  assert.ok(!/guaranteed job|your destiny is|you are a .* type/i
    .test(app.slice(app.indexOf("function vDiscover"),
                    app.indexOf("function vCourses"))));
});

test("demo seed + docs honest", () => {
  assert.ok(seed.includes("Maya Chen") && seed.includes("Jordan Ellis"));
  assert.ok(seed.includes("career_assessments"));
  assert.ok(seed.includes("career_roadmap_progress"));
  assert.match(doc, /guidance, not destiny/i);
  assert.match(doc, /BLS/);
  assert.match(doc, /typical ranges/i);
});
