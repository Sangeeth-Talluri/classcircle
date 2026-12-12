// v1.30.0 persona relevance: applications belong to high
// schoolers; college students opt into transfer/grad/scholarships;
// nav, dashboard, profile and guards follow who you are.
// Run: node --test tests/test_v114_personas.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const app = read("assets/js/app.js");
const index = read("index.html");
const mig = read("supabase/migrations/20261211000016_persona_application_paths.sql");
const doc = read("docs/PERSONAS.md");

// Demo-shaped profiles (docs/DEMO.md): Maya HS senior, Jordan GSU
// freshman, Priya tutor, Grace mentor.
const maya = { role: "student", level: "high_school" };
const jordan = { role: "student", level: "college", application_paths: [] };
const priya = { role: "tutor", level: "college" };
const grace = { role: "mentor", level: "college" };
const transfer = { role: "student", level: "college",
                   application_paths: ["transfer"] };

test("version 1.30.0 everywhere", () => {
  assert.ok(index.includes('content="1.30.0"'));
  assert.ok(app.includes("v1.30.0"));
  assert.ok(!index.includes("1.13.0"));
});

test("personaOf: role wins, then level, guest without profile", () => {
  assert.equal(L.personaOf(null), "guest");
  assert.equal(L.personaOf(maya), "high_school");
  assert.equal(L.personaOf(jordan), "college");
  assert.equal(L.personaOf(priya), "tutor");
  assert.equal(L.personaOf(grace), "mentor");
  assert.equal(L.personaLabel(maya), "High school student");
});

test("applications belong to high schoolers; college opts in", () => {
  assert.equal(L.showsApply(maya), true);
  assert.equal(L.showsApply(jordan), false);
  assert.equal(L.showsApply(priya), false);
  assert.equal(L.showsApply(grace), false);
  assert.equal(L.showsApply(transfer), true);
  assert.equal(L.applyLabel(maya), "Apply");
  assert.equal(L.applyLabel(transfer), "Transfer");
  assert.equal(L.applyLabel({ role: "student", level: "college",
    application_paths: ["grad_school", "scholarships"] }), "Applications");
  // junk paths are sanitized away
  assert.deepEqual(L.applicationPaths({ application_paths: ["nope", "transfer", "transfer"] }),
    ["transfer"]);
  assert.equal(L.showsApply({ role: "student", level: "college",
    application_paths: ["bogus"] }), false);
});

test("nav matrix: no Apply/Colleges for college, no Earn/Semester for HS", () => {
  const hs = L.navForPersona(maya);
  for (const r of ["colleges", "apply", "circles", "buddies", "tutors",
                   "marketplace", "questions", "exams", "ai"])
    assert.ok(hs.includes(r), "HS nav missing " + r);
  for (const r of ["earn", "semester", "lecturers", "courses"])
    assert.ok(!hs.includes(r), "HS nav should hide " + r);

  const col = L.navForPersona(jordan);
  for (const r of ["circles", "buddies", "tutors", "marketplace",
                   "semester", "questions", "courses", "lecturers",
                   "professions", "earn", "ai"])
    assert.ok(col.includes(r), "college nav missing " + r);
  for (const r of ["apply", "colleges"])
    assert.ok(!col.includes(r), "college nav should hide " + r);

  const tr = L.navForPersona(transfer);
  assert.ok(tr.includes("apply") && tr.includes("colleges"),
    "opt-in brings Apply + Colleges back");

  for (const p of [priya, grace]) {
    const nav = L.navForPersona(p);
    assert.ok(nav.includes("earn"), "tutor/mentor earn front and center");
    assert.ok(!nav.includes("apply") && !nav.includes("colleges"));
  }
  assert.ok(L.navForPersona(null).includes("apply"), "guest discovery");
});

test("dashboard widgets are persona-specific", () => {
  const hs = L.dashboardWidgets(maya);
  assert.ok(hs.includes("applications") && hs.includes("next_step"));
  assert.ok(!hs.includes("earnings") && !hs.includes("semester"));

  const col = L.dashboardWidgets(jordan);
  assert.ok(col.includes("semester") && col.includes("next_step"));
  assert.ok(!col.includes("applications") && !col.includes("earnings"));
  assert.ok(L.dashboardWidgets(transfer).includes("applications"));

  for (const p of [priya, grace]) {
    const w = L.dashboardWidgets(p);
    assert.equal(w[0], "earnings");
    assert.ok(!w.includes("applications"));
  }
});

test("next step: HS essay deadline, college exam/semester, tutor requests", () => {
  const hsStep = L.dashboardNextStep(maya, { apps: [], components: [] });
  assert.equal(hsStep.route, "apply");

  const colStep = L.dashboardNextStep(jordan, {
    apps: [{ college_name: "Georgia State", deadline: "2027-01-01" }],
    exams: [{ subject: "Calculus", exam_date: "2026-12-20" }],
    semesterPlan: {} }, "2026-12-11");
  assert.equal(colStep.route, "exams");
  assert.ok(!/essay|application/i.test(colStep.title));

  const tutorStep = L.dashboardNextStep(priya, { pendingRequests: 2 });
  assert.ok(tutorStep.title.includes("2 session request"));
});

test("exam windows and profile sections follow persona", () => {
  assert.ok(L.examWindowsFor(maya).includes("SAT"));
  assert.ok(!L.examWindowsFor(jordan).includes("SAT"));
  assert.ok(L.profileSections(maya).includes("college_list"));
  assert.ok(!L.profileSections(maya).includes("major"));
  assert.ok(!L.profileSections(maya).includes("application_paths"));
  assert.ok(L.profileSections(jordan).includes("application_paths"));
  assert.ok(L.profileSections(priya).includes("earning"));
  assert.equal(L.showsEarn(maya), false);
  assert.equal(L.showsEarn(jordan), true);
});

test("app wiring: nav filter, guards, onboarding personas, dashboard", () => {
  for (const needle of ["applyPersonaNav", "navForPersona", "personaGate",
      "vApplyOptIn", "dashboardWidgets", "dashboardNextStep",
      "examWindowsFor", "application_paths", "data-ob-path",
      "data-p-path", "data-enable-path", "High school student",
      "College student", "Tutor (earn)", "Mentor"])
    assert.ok(app.includes(needle), "app.js missing " + needle);
  assert.ok(index.includes('data-route="earn"'), "sidebar earn link");
});

test("migration 16: opt-in paths, private, owner-writable only", () => {
  assert.ok(mig.includes("add column if not exists application_paths"));
  assert.ok(mig.includes("default '{}'"));
  assert.ok(mig.includes("transfer") && mig.includes("grad_school") &&
            mig.includes("scholarships"));
  assert.ok(mig.includes("grant insert (application_paths)"));
  assert.ok(mig.includes("grant update (application_paths)"));
  assert.ok(!/grant select[^;]*application_paths/.test(mig),
    "application paths must not be publicly selectable");
});

test("docs/PERSONAS.md carries the matrix", () => {
  for (const needle of ["High school student", "Transfer", "Graduate",
      "Scholarships", "Maya", "Jordan", "opt-in"])
    assert.ok(doc.includes(needle), "PERSONAS.md missing " + needle);
});
