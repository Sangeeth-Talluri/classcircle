// v1.6.1: search/inventory UX — aliases, synonyms, autocomplete data,
// no dead ends. Run: node --test tests/test_v161_search.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const colleges = JSON.parse(read("data/colleges.json")).colleges;
const courses = JSON.parse(read("data/courses.json")).catalog;
const app = read("assets/js/app.js");
const mig10 = read("supabase/migrations/20261210000010_search_seed_wanted.sql");

test("alias resolution: GSU, GT, UGA, OSU, UCLA, punctuation/case", () => {
  assert.equal(L.resolveCollege("Gsu", colleges).name, "Georgia State University");
  assert.equal(L.resolveCollege("g.s.u.", colleges).name, "Georgia State University");
  assert.equal(L.resolveCollege("GT", colleges).name, "Georgia Institute of Technology");
  assert.equal(L.resolveCollege("UGA", colleges).name, "University of Georgia");
  assert.equal(L.resolveCollege("OSU", colleges).name, "Ohio State University");
  assert.equal(L.resolveCollege("UCLA", colleges).name, "UCLA");
  assert.equal(L.resolveCollege("Georgia Tech", colleges).name,
    "Georgia Institute of Technology");
  assert.equal(L.resolveCollege("zzzz-not-a-college", colleges), null);
});

test("autocomplete data integrity: 160 colleges, aliases present", () => {
  assert.equal(colleges.length, 160);
  const withAliases = colleges.filter((c) => (c.aliases || []).length);
  assert.ok(withAliases.length >= 100, `aliases on ${withAliases.length}`);
  for (const c of colleges) assert.ok(Array.isArray(c.aliases), c.id);
  const sugg = L.collegeSuggestions("geo", colleges, 8);
  assert.ok(sugg.some((s) => s.value === "Georgia State University"));
  assert.ok(sugg.every((s) => s.label && s.detail));
  const gsu = L.collegeSuggestions("GSU", colleges, 8);
  assert.equal(gsu[0].value, "Georgia State University");
});

test("subject synonyms: math finds calculus/statistics, cs finds programming", () => {
  assert.ok(L.textMatchesQuery("Math", "Calculus I tutoring"));
  assert.ok(L.textMatchesQuery("math", "Statistics"));
  assert.ok(L.textMatchesQuery("cs", "Computer Science notes"));
  assert.ok(!L.textMatchesQuery("math", "Biology lab"));
  const sugg = L.subjectSuggestions("math",
    ["Mathematics", "Biology"], courses, 8);
  assert.ok(sugg.some((s) => s.value === "Mathematics"));
  assert.ok(sugg.some((s) => /Calculus/.test(s.value)));
});

test("owner screenshot case: Math + Gsu finds the GSU math listing", () => {
  const listings = [
    { id: "1", college: "Georgia State University", subject: "Mathematics",
      course_code: "MATH 2211", title: "Calculus I tutoring",
      description: "limits", listing_type: "tutoring" },
    { id: "2", college: "Spelman College", subject: "Chemistry",
      course_code: "CHEM 111", title: "Gen Chem", description: "",
      listing_type: "tutoring" },
  ];
  const found = L.marketplaceSearch(listings,
    { query: "Math", college: "Gsu", colleges });
  assert.deepEqual(found.map((l) => l.id), ["1"]);
});

test("no dead ends: closest matches by subject and by college", () => {
  const listings = [
    { id: "1", college: "Georgia Institute of Technology",
      subject: "Mathematics", course_code: "MATH 1552",
      title: "Integral calculus", description: "", listing_type: "tutoring" },
    { id: "2", college: "Georgia State University", subject: "Biology",
      course_code: "BIOL 2107", title: "Bio guide", description: "",
      listing_type: "study_guide" },
  ];
  const close = L.marketplaceClosest(listings,
    { query: "Math", college: "GSU", colleges }, 6);
  assert.deepEqual(close.sameSubject.map((l) => l.id), ["1"]);
  assert.deepEqual(close.sameCollege.map((l) => l.id), ["2"]);
  const counts = L.browseCounts(listings);
  assert.equal(counts.colleges.length, 2);
  assert.equal(counts.subjects[0].count, 1);
});

test("filters understand aliases/synonyms across the product", () => {
  assert.ok(L.filterColleges(colleges, { query: "GSU" })
    .some((c) => c.name === "Georgia State University"));
  assert.ok(L.filterCourses(courses, { query: "math" }).length > 0);
  assert.ok(L.filterPastQuestions(
    [{ title: "Limits", body: "", course: "Calc", subject: "Calculus" }],
    { query: "math" }).length === 1);
});

test("UI: autocomplete wired everywhere, ugly counter copy gone", () => {
  for (const id of ["mp-q", "mp-college-filter", "t-q", "b-q", "f-q",
                    "course-q", "q-q", "ob-school", "a-name", "p-school"])
    assert.ok(app.includes(`$("#${id}")`), id);
  assert.ok(app.includes("attachAutocomplete"));
  assert.ok(app.includes("collegeAC") && app.includes("subjectAC"));
  assert.ok(!app.includes("labeled sample · same-college"));
  assert.ok(!app.includes('" labeled sample"'));
  assert.ok(app.includes("No listings yet for"));
  assert.ok(app.includes("Request this help"));
  assert.ok(app.includes("Browse colleges"));
});

test("migration 10: wanted category + labeled seed incl. GSU math/stats", () => {
  assert.ok(mig10.includes("marketplace_wanted"));
  assert.ok(mig10.includes("Georgia State University"));
  assert.ok(mig10.includes("MATH 1070"));
  assert.ok((mig10.match(/sample scholar/g) || []).length >= 12);
  assert.ok(mig10.includes("is_sample"));
});
