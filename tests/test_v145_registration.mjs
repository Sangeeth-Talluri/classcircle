// v1.45 Registration Planner: will my classes fit,
// and what is my backup if a section fills? Planned
// courses (must/want/backup), time conflicts, total
// credits, before-you-register checklist — local-only
// page. Secret/PII guard refuses password / API key /
// SSN shapes and never stores them; no invented
// deadlines, seat counts, or school rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const app = read("assets/js/app.js");
const index = read("index.html");
const bio = { name: "BIO 101", credits: 3,
  priority: "must", days: ["mon", "wed"],
  start: "09:00", end: "10:00",
  sectionNote: "Section 2" };
function planned() {
  const r = L.registrationAdd(null, bio, { id: "a" });
  assert.equal(r.ok, true);
  return r.state;
}
function add(state, input, id) {
  const r = L.registrationAdd(state, input, { id });
  assert.equal(r.ok, true, JSON.stringify(input));
  return r.state;
}

test("catalogues: priorities, days, checks, bounds", () => {
  assert.deepEqual(L.REGISTRATION_PRIORITIES,
    ["must", "want", "backup"]);
  assert.deepEqual(L.REGISTRATION_DAYS,
    ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]);
  assert.deepEqual(L.REGISTRATION_CHECKS,
    ["holds", "advisor", "cart", "backup-section",
     "window"]);
  assert.equal(L.REGISTRATION_MAX_COURSES, 12);
  assert.equal(L.REGISTRATION_MAX_NAME, 80);
  for (const p of L.REGISTRATION_PRIORITIES)
    assert.ok(L.REGISTRATION_PRIORITY_LABELS[p], p);
  for (const d of L.REGISTRATION_DAYS)
    assert.ok(L.REGISTRATION_DAY_LABELS[d], d);
  for (const c of L.REGISTRATION_CHECKS)
    assert.ok(L.REGISTRATION_CHECK_LABELS[c], c);
});

test("add lands in the plan; edit and delete work", () => {
  let state = planned();
  assert.equal(state.courses.length, 1);
  assert.equal(state.courses[0].name, "BIO 101");
  assert.deepEqual(state.courses[0].days,
    ["mon", "wed"]);
  let r = L.registrationEdit(state, "a",
    { ...bio, name: "BIO 102", credits: 4,
      priority: "want" });
  assert.equal(r.ok, true);
  state = r.state;
  assert.equal(state.courses[0].name, "BIO 102");
  assert.equal(state.courses[0].priority, "want");
  r = L.registrationDelete(state, "a");
  assert.equal(r.ok, true);
  assert.equal(r.state.courses.length, 0);
  assert.equal(L.registrationDelete(state, "nope").ok,
    false);
  assert.equal(L.registrationEdit(state, "nope", bio).ok,
    false);
});

test("validation: name, credits, priority, days, times",
  () => {
    for (const bad of [
      { name: "   " }, { name: "x".repeat(81) },
      { credits: -1 }, { credits: 7 },
      { credits: "abc" }, { credits: "" },
      { priority: "maybe" },
      { days: ["mon", "funday"] }, { days: "mon" },
      { start: "9am" }, { start: "24:00" },
      { end: "09:00" }, { start: "10:00", end: "10:00" },
      { start: "09:00", end: "" },
      { days: [] },
      { sectionNote: "x".repeat(81) }
    ]) {
      const r = L.registrationAdd(null,
        { ...bio, ...bad }, { id: "b" });
      assert.equal(r.ok, false, JSON.stringify(bad));
      assert.ok(r.reason, JSON.stringify(bad));
      assert.equal(r.state.courses.length, 0);
    }
    // No days/times at all is fine (online or unset).
    assert.equal(L.registrationAdd(null,
      { name: "HIST 200", credits: 0, priority: "want",
        days: [], start: "", end: "" },
      { id: "c" }).ok, true);
    // Credits as a form string are accepted.
    assert.equal(L.registrationAdd(null,
      { ...bio, credits: "3.5" }, { id: "d" })
      .course.credits, 3.5);
  });

test("conflicts: overlap flagged with day and window",
  () => {
    let state = planned();
    state = add(state, { name: "CHEM 110", credits: 4,
      priority: "want", days: ["wed", "fri"],
      start: "09:30", end: "10:30" }, "b");
    const conflicts = L.registrationConflicts(state);
    assert.equal(conflicts.length, 1);
    assert.equal(conflicts[0].aName, "BIO 101");
    assert.equal(conflicts[0].bName, "CHEM 110");
    assert.deepEqual(conflicts[0].days, ["wed"]);
    assert.equal(conflicts[0].overlapStart, "09:30");
    assert.equal(conflicts[0].overlapEnd, "10:00");
  });

test("conflicts: touching, different day, backup, unset",
  () => {
    let state = planned();
    // Touching: starts exactly when BIO ends.
    state = add(state, { name: "ENG 105", credits: 3,
      priority: "must", days: ["mon"],
      start: "10:00", end: "11:00" }, "b");
    // Different day, same time.
    state = add(state, { name: "MATH 140", credits: 3,
      priority: "want", days: ["tue"],
      start: "09:00", end: "10:00" }, "c");
    // Backup overlapping a must-have: excluded.
    state = add(state, { name: "BIO 101 alt section",
      credits: 3, priority: "backup", days: ["mon"],
      start: "09:00", end: "10:00" }, "d");
    // No times entered: cannot be checked.
    state = add(state, { name: "ART 100", credits: 2,
      priority: "want", days: [], start: "",
      end: "" }, "e");
    assert.deepEqual(L.registrationConflicts(state), []);
    // The backup is still shown in the plan/summary.
    assert.ok(L.registrationSummary(state)
      .includes("BIO 101 alt section"));
  });

test("credits: must+want total, backup excluded, labels",
  () => {
    let state = planned(); // 3 must
    state = add(state, { name: "CHEM 110", credits: 4,
      priority: "want", days: [], start: "", end: "" },
      "b");
    state = add(state, { name: "BIO 101 alt",
      credits: 3, priority: "backup", days: [],
      start: "", end: "" }, "c");
    let load = L.registrationLoad(state);
    assert.equal(load.mustCredits, 3);
    assert.equal(load.wantCredits, 4);
    assert.equal(load.backupCredits, 3);
    assert.equal(load.totalCredits, 7);
    assert.equal(load.label, "light");
    assert.ok(load.note.includes(
      "check your school's own credit limit"));
    const mk = (credits) => L.registrationLoad(
      add(null, { name: "X", credits, priority: "must",
        days: [], start: "", end: "" }, "x")).label;
    assert.equal(mk(6), "light");
    // 12 and 15 are typical, above 15 is heavy.
    let s12 = null;
    for (let i = 0; i < 4; i++)
      s12 = add(s12, { name: "C" + i, credits: 3,
        priority: "must", days: [], start: "",
        end: "" }, "c" + i);
    assert.equal(L.registrationLoad(s12).totalCredits,
      12);
    assert.equal(L.registrationLoad(s12).label,
      "typical");
    const s15 = add(s12, { name: "C4", credits: 3,
      priority: "want", days: [], start: "", end: "" },
      "c4");
    assert.equal(L.registrationLoad(s15).label,
      "typical");
    const s18 = add(s15, { name: "C5", credits: 3,
      priority: "want", days: [], start: "", end: "" },
      "c5");
    assert.equal(L.registrationLoad(s18).label, "heavy");
  });

test("checklist: toggle on/off, unknown item refused",
  () => {
    let state = planned();
    assert.deepEqual(state.checks,
      { holds: false, advisor: false, cart: false,
        "backup-section": false, window: false });
    let r = L.registrationToggleCheck(state, "holds");
    assert.equal(r.ok, true);
    assert.equal(r.done, true);
    state = r.state;
    r = L.registrationToggleCheck(state, "holds");
    assert.equal(r.done, false);
    assert.equal(L.registrationToggleCheck(state,
      "pay-tuition").ok, false);
  });

test("guard refuses secrets and never stores them", () => {
  const secrets = [
    "my password is hunter2xyz",
    "api_key = abcdef1234567890",
    "ssn 123-45-6789",
    "Authorization bearer abcdefghijklmnop1234"
  ];
  for (const text of secrets) {
    for (const input of [
      { ...bio, name: text },
      { ...bio, sectionNote: text }
    ]) {
      const r = L.registrationAdd(null, input,
        { id: "s" });
      assert.equal(r.ok, false, text);
      assert.ok(r.reason.includes("will not store it"),
        text);
      assert.equal(r.state.courses.length, 0, text);
      assert.ok(!JSON.stringify(r.state).includes(
        text.split(" ").at(-1)), text);
    }
    assert.ok(L.registrationSecretRisk(text), text);
  }
  // Ordinary course entries pass.
  assert.equal(L.registrationSecretRisk(
    "BIO 101 section 2, room 123"), null);
  assert.equal(L.registrationSecretRisk(
    "Advisor meeting Tuesday, PIN step done"), null);
});

test("stored state is sanitised on re-read", () => {
  const dirty = { courses: [
    { id: "ok", ...bio },
    { id: "bad", ...bio,
      sectionNote: "password is hunter2xyz" },
    { id: "ok", ...bio, name: "duplicate" },
    { id: "junk", ...bio, priority: "maybe" },
    { id: "junk2", ...bio, credits: 99 }
  ], checks: { holds: true, advisor: "yes",
    "pay-tuition": true } };
  const clean = L.registrationState(dirty);
  assert.deepEqual(clean.courses.map((c) => c.id),
    ["ok"]);
  assert.equal(clean.checks.holds, true);
  assert.equal(clean.checks.advisor, false);
  assert.ok(!("pay-tuition" in clean.checks));
  assert.ok(!JSON.stringify(clean).includes("hunter2"));
  assert.deepEqual(L.registrationState(null),
    { courses: [], checks: { holds: false,
      advisor: false, cart: false,
      "backup-section": false, window: false } });
});

test("bound: 12 courses max, add then refuses", () => {
  let state = null;
  for (let i = 0; i < 12; i++)
    state = add(state, { name: "Course " + i,
      credits: 3, priority: "want", days: [],
      start: "", end: "" }, "n" + i);
  const over = L.registrationAdd(state,
    { name: "One too many", credits: 3,
      priority: "want", days: [], start: "", end: "" },
    { id: "over" });
  assert.equal(over.ok, false);
  assert.ok(over.reason.includes("12"));
  assert.equal(over.state.courses.length, 12);
});

test("summary: only the student's own entries", () => {
  let state = planned();
  state = add(state, { name: "CHEM 110", credits: 4,
    priority: "want", days: ["wed"],
    start: "09:30", end: "10:30" }, "b");
  state = L.registrationToggleCheck(state, "holds")
    .state;
  const summary = L.registrationSummary(state);
  assert.ok(summary.includes(
    "- BIO 101 (3 credits, Mon/Wed 09:00-10:00)"));
  assert.ok(summary.includes("Section 2"));
  assert.ok(summary.includes(
    "Credits (must-have + want): 7"));
  assert.ok(summary.includes(
    "BIO 101 and CHEM 110 overlap Wed 09:30-10:00"));
  assert.ok(summary.includes("- [x] Holds cleared"));
  assert.ok(summary.includes(
    "- [ ] Registration window time noted"));
  assert.ok(summary.includes("on this device only"));
  const empty = L.registrationSummary(null);
  assert.ok(empty.includes("Nothing here yet"));
  assert.ok(empty.includes("No time conflicts"));
});

test("honest note: local-only, nothing invented", () => {
  const n = L.registrationNote();
  assert.ok(n.includes("on this device only"));
  assert.ok(n.includes("nothing is sent"));
  assert.ok(n.includes("never invents"));
  assert.ok(n.includes("advisor PIN"));
  assert.ok(n.includes("deletable"));
});

test("routing: door, nav, ask without stealing", () => {
  assert.equal(L.doorForRoute("registration"), "learn");
  const items = L.doorItems(null, "learn");
  assert.ok(items.some(
    (i) => i.route === "registration"));
  for (const q of [
    "help with registration",
    "how do I register for classes",
    "add drop",
    "I am on a waitlist",
    "class schedule conflict",
    "will my classes fit together"
  ])
    assert.equal(L.askRoute(q).route, "registration", q);
  assert.equal(
    L.askRoute("should I drop a class").route,
    "course-drop");
  assert.equal(
    L.askRoute("add drop deadline").route,
    "course-drop");
  assert.equal(
    L.askRoute("my timetable and grades").route,
    "academic");
  assert.equal(
    L.askRoute("weekly planner for focus").route,
    "focus");
  assert.equal(
    L.askRoute("open my study memory inbox").route,
    "study-memory");
});

test("page wired: route, local bounded state, guard UI",
  () => {
    assert.ok(app.includes("vRegistration"));
    assert.ok(app.includes(
      "registration: vRegistration"));
    assert.ok(app.includes("cc-registration-planner"));
    assert.ok(app.includes("Registration Planner"));
    assert.ok(app.includes("will not store it"));
    assert.ok(app.includes("data-reg-check"));
    assert.ok(app.includes("data-reg-day"));
  });

test("version 1.45.0 in meta and asset refs", () => {
  assert.ok(index.includes(
    '<meta name="version" content="1.45.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 &&
    refs.every((r) => r === "?v=1.45.0"),
    refs.join(","));
});
