// v1.4.1 application command center.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const colleges = JSON.parse(read("data/colleges.json")).colleges;
const coursesData = JSON.parse(read("data/courses.json"));
const mig7 = read("supabase/migrations/20261210000007_application_command_center.sql");
const api = read("assets/js/api.js");
const app = read("assets/js/app.js");
const index = read("index.html");

test("college inventory: 150+ unique, application fields, bands", () => {
  assert.ok(colleges.length >= 150, colleges.length);
  assert.equal(new Set(colleges.map(c => c.id)).size, colleges.length);
  assert.equal(new Set(colleges.map(c => c.name)).size, colleges.length);
  for (const c of colleges) {
    for (const f of ["state","acceptanceRateBand","tuitionBand","netPriceBand",
      "satBand","actBand","applicationSystems","deadlines","supplementBand",
      "applicationFeeBand","feeWaiver","notablePrograms"])
      assert.ok(f in c, `${c.id} missing ${f}`);
    assert.ok(Array.isArray(c.applicationSystems) && c.applicationSystems.length);
  }
  assert.ok(colleges.some(c => /community/i.test(c.type)));
  assert.ok(colleges.some(c => /HBCU/i.test(c.type) || /Howard|Spelman|Morehouse|Fisk|Hampton/.test(c.name)));
});

test("course inventory: catalog + major maps", () => {
  assert.ok(coursesData.catalog.length >= 80);
  assert.ok(coursesData.majorMaps.length >= 10);
  assert.equal(new Set(coursesData.catalog.map(c => c.id)).size, coursesData.catalog.length);
  for (const m of coursesData.majorMaps) assert.equal(m.semesters.length, 8, m.majorId);
  assert.ok(L.filterCourses(coursesData.catalog, { query: "calculus" }).length);
  assert.ok(L.filterCourses(coursesData.catalog, { majorId: "computer-science" }).length);
});

test("curation: balanced reach/match/safety with reasons", () => {
  const curated = L.curateCollegeList(
    { gpa: 3.7, sat: 1400, budget: 30000, majors: ["Computer Science"] }, colleges, 4);
  assert.ok(curated.reach.length >= 1);
  assert.ok(curated.match.length >= 1);
  assert.ok(curated.safety.length >= 1);
  assert.ok(curated.all.every(x => x.reasons.length >= 1 && x.score >= 0 && x.score <= 100));
  const fit = L.collegeFit({ majors: ["Computer Science"], budget: 999999 },
    colleges.find(c => (c.strengths || []).includes("Computer Science")));
  assert.ok(fit.reasons.some(r => r.includes("Computer Science")));
});

test("checklist generation: supplements, aid, fee, portfolio", () => {
  const comps = L.applicationComponentsFor(
    { applicationSystems: ["Common App"], supplementBand: "several", strengths: ["Art"] },
    { deadline: "2027-01-01" });
  assert.equal(comps.filter(c => c.kind === "supplement").length, 3);
  for (const k of ["essay","recommendation","transcript","test_scores","fee","financial_aid","portfolio"])
    assert.ok(comps.some(c => c.kind === k), k);
  assert.ok(comps.every(c => c.due_date === "2027-01-01"));
  assert.equal(L.componentProgress([{status:"ready"},{status:"todo"}]), 50);
});

test("cost summary + deadline calendar", () => {
  const s = L.applicationCostSummary([
    { fee_cents: 7500, estimated_net_price_cents: 2000000 },
    { fee_cents: 5000, fee_waiver: true, estimated_net_price_cents: 3000000 }]);
  assert.equal(s.feeTotalCents, 7500);
  assert.equal(s.waivedCount, 1);
  assert.equal(s.averageNetPriceCents, 2500000);
  const cal = L.deadlineCalendar(
    [{ id: "a", college_name: "A", deadline: "2027-01-05", status: "drafting" }],
    [{ application_id: "a", title: "Essay", kind: "essay", due_date: "2027-01-01", status: "todo" },
     { application_id: "a", title: "Done", kind: "fee", due_date: "2026-12-01", status: "submitted" }]);
  assert.deepEqual(cal.map(x => x.title), ["Essay", "A application deadline"]);
});

test("migration 7: components/documents/storage private owner-only", () => {
  for (const t of ["application_components", "application_documents"])
    assert.ok(mig7.includes(`create table public.${t}`), t);
  assert.ok((mig7.match(/enable row level security/g) || []).length >= 2);
  assert.ok(mig7.includes("'application-documents'"));
  assert.ok(mig7.includes("public = false") || mig7.includes("false,"));
  assert.ok(mig7.includes("storage.foldername(name)"));
  assert.ok(mig7.includes("(select auth.uid())"));
  assert.ok(!/grant[^;]*to anon/.test(mig7) && !/for (select|insert|update|delete|all) to anon/.test(mig7), "no anon access in migration 7");
  assert.ok(mig7.includes("10485760"), "10 MiB limit");
});

test("api + app wiring, official-portal honesty", () => {
  for (const s of ["myApplicationComponents","saveApplicationComponent",
    "myApplicationDocuments","uploadApplicationDocument",
    "downloadApplicationDocument","deleteApplicationDocumentFile"])
    assert.ok(api.includes(s), s);
  for (const s of ["Application command center","One-shot balanced list",
    "Private documents","Deadline calendar","Course inventory",
    "you submit on the official portal","vCourses"])
    assert.ok(app.includes(s), s);
  for (const r of ["apply", "courses"]) assert.ok(index.includes(`data-route="${r}"`), r);
});

test("version 1.8.0 in meta and asset refs", () => {
  assert.ok(index.includes('<meta name="version" content="1.8.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 5 && refs.every(r => r === "?v=1.8.0"), refs.join(","));
});
