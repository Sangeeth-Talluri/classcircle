// v1.10.0: dynamic content, social circle core, free/Pro clarity.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const index = read("index.html"), app = read("assets/js/app.js"),
      api = read("assets/js/api.js"),
      mig = read("supabase/migrations/20261210000012_dynamic_social.sql");

test("version 1.32.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.32.0">'));
  const refs = [...index.matchAll(/\?v=([\d.]+)/g)].map(m => m[0]);
  assert.ok(refs.length >= 6 && refs.every(r => r === "?v=1.32.0"), refs.join(","));
});

test("freshness label never claims unverified verification", () => {
  assert.match(L.freshnessLabel({ cycleYear: "2025-26" }), /verify on the official site/);
  assert.match(L.freshnessLabel({ cycleYear: "2025-26", verifiedAt: "2026-12-01T00:00:00Z" }),
    /last verified 2026-12-01/);
});

test("every dataset carries freshness metadata", () => {
  for (const n of ["colleges","courses","majors","professions","lecturers","past-questions"]) {
    const d = JSON.parse(read(`data/${n}.json`));
    assert.ok(d.freshness && d.freshness.source && d.freshness.cycleYear, n);
  }
});

test("migration: dynamic tables with RLS + freshness fields", () => {
  for (const t of ["colleges","data_corrections","lecturers","circles",
                   "circle_members","circle_posts","circle_post_reports",
                   "help_requests","kudos","study_checkins"]) {
    assert.ok(mig.includes(`create table if not exists public.${t}`), t);
    assert.ok(mig.includes(`alter table public.${t} enable row level security`), t);
  }
  assert.match(mig, /verified_at timestamptz/);
  assert.match(mig, /cycle_year text not null/);
  assert.match(mig, /private\.is_owner\(\)/);
  // 160-college seed present
  assert.ok((mig.match(/'2025-26'\)/g) || []).length >= 160);
});

test("migration: minors gates in social features", () => {
  assert.match(mig, /circle_members: join as self[\s\S]*?guardian_consent/);
  assert.match(mig, /circle_posts: members post[\s\S]*?guardian_consent/);
  assert.match(mig, /help_requests: post own[\s\S]*?guardian_consent/);
  assert.match(mig, /kudos: send with minors gate[\s\S]*?verified_student/);
  assert.match(mig, /report_count < 3/);
});

test("pass-it-on marketplace types, free giveaway is $0", () => {
  for (const t of ["used_book","materials","dorm_stuff","free_giveaway"])
    assert.ok(L.MARKETPLACE_TYPES.includes(t), t);
  const base = { college: "GSU", subject: "Math", title: "Calc book",
    description: "Good condition", format: "on_campus",
    ownWorkAttested: true, integrityAttested: true };
  assert.equal(L.validateMarketplaceListing(
    { ...base, listingType: "free_giveaway", priceCents: 0 }).ok, true);
  assert.equal(L.validateMarketplaceListing(
    { ...base, listingType: "free_giveaway", priceCents: 500 }).ok, false);
  assert.match(mig, /free_giveaway' or price_cents = 0/);
});

test("circle validators + slug", () => {
  assert.equal(L.validateCircle({ name: "CS majors", kind: "major" }).ok, true);
  assert.equal(L.validateCircle({ name: "x", kind: "dm" }).ok, false);
  assert.equal(L.circleSlug("Georgia State · Class of 2029!"),
               "georgia-state-class-of-2029");
  assert.equal(L.validateCirclePost({ kind: "win", body: "A!" }).ok, true);
  assert.equal(L.validateCirclePost({ kind: "win", body: "mail me a@b.com" }).ok, false);
  assert.equal(L.validateHelpRequest(
    { kind: "ask", subject: "Chem", title: "Help" }).ok, true);
});

test("study streak + challenge progress", () => {
  const s = L.studyStreak(
    [{ day: "2026-12-08", minutes: 20 }, { day: "2026-12-09", minutes: 30 },
     { day: "2026-12-10", minutes: 10 }], "2026-12-10");
  assert.deepEqual([s.current, s.longest, s.totalMinutes, s.checkedInToday],
                   [3, 3, 60, true]);
  assert.equal(L.studyStreak(["2026-12-09"], "2026-12-10").current, 1);
  assert.equal(L.studyStreak(["2026-12-01"], "2026-12-10").current, 0);
  assert.equal(L.challengeProgress(150, 300).pct, 50);
});

test("feature matrix: belonging/safety free, every Pro row gated", () => {
  const m = L.FEATURE_MATRIX;
  assert.ok(m.length >= 10);
  for (const row of m) {
    assert.ok(row.feature && row.free && row.pro && row.gate, row.feature);
  }
  const belong = m.find(r => /Circles/.test(r.feature));
  assert.match(belong.free, /Full access/);
  const safety = m.find(r => /Minors/.test(r.feature));
  assert.match(safety.gate, /never paywalled/);
  assert.ok(app.includes("FEATURE_MATRIX"), "pricing page renders matrix");
});

test("social routes + api wired", () => {
  assert.match(app, /circles: vCircles, circle: vCircle, rooms: vRooms, help: vHelp/);
  for (const fn of ["listCircles","joinCircle","circlePosts","createCirclePost",
                    "listHelpRequests","sendKudos","checkIn","listColleges",
                    "submitCorrection","listLecturers","addLecturer"])
    assert.ok(api.includes(fn + ":"), fn);
  assert.ok(index.includes('#/circles'));
});

test("importer + freshness docs exist, honest not-configured", () => {
  assert.ok(existsSync(new URL("../tools/import-college-scorecard.py", import.meta.url)));
  const imp = read("tools/import-college-scorecard.py");
  assert.match(imp, /COLLEGE_SCORECARD_API_KEY/);
  assert.ok(read("docs/DATA-FRESHNESS.md").includes("release"));
});
