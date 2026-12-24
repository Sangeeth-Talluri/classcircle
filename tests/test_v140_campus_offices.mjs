// v1.40 Campus Office Navigator: who owns my problem?
// Generic owner office, bring list, questions, copyable
// email script, escalation — local-only page. No directory,
// no invented contacts, nothing sent.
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

const OWNERS = {
  "bill-or-hold": "Bursar / student accounts",
  "financial-aid": "Financial aid office",
  "records-transcript": "Registrar",
  "advising-degree": "Academic advising",
  "housing": "Housing office",
  "health-wellbeing": "Student health / counseling center",
  "it-account": "IT help desk",
  "professor-class": "Your professor, then department chair",
  "safety-reporting": "Dean of students office",
  "jobs-internships": "Career center"
};
const allText = (r) => JSON.stringify(r).toLowerCase();

test("catalogue: exactly the ten categories, generic owners", () => {
  assert.deepEqual(L.CAMPUS_OFFICES.map((o) => o.id),
    Object.keys(OWNERS));
  for (const o of L.CAMPUS_OFFICES)
    assert.equal(o.owner, OWNERS[o.id], o.id);
  assert.deepEqual(L.CAMPUS_URGENCIES,
    ["routine", "soon", "urgent"]);
  assert.deepEqual(L.CAMPUS_TRIED,
    ["none", "emailed", "visited", "no-reply"]);
});

test("every category: owner, bring, questions, script, escalation", () => {
  for (const id of Object.keys(OWNERS)) {
    const r = L.campusOfficePlan({ category: id,
      detail: "It started on Jan 5 and I have a screenshot." });
    assert.equal(r.ok, true, id);
    assert.equal(r.owner, OWNERS[id], id);
    assert.ok(r.headline.includes(OWNERS[id]), id);
    assert.ok(r.canDecide.length >= 3, id);
    assert.ok(r.cannotDecide.length >= 3, id);
    assert.ok(r.bring.length >= 3, id);
    assert.ok(r.bring.some((b) => b.includes("Student ID")),
      id + " bring list names student ID");
    assert.ok(r.questions.length >= 3 &&
      r.questions.length <= 5, id);
    for (const q of r.questions)
      assert.ok(q.endsWith("?"), id + ": " + q);
    assert.ok(r.emailScript.includes("[Your full name]"), id);
    assert.ok(r.emailScript.includes("[Student ID]"), id);
    assert.ok(r.emailScript.includes("[Date]"), id);
    assert.ok(r.emailScript.includes(
      "It started on Jan 5 and I have a screenshot."),
      id + " detail line inserted in own script");
    assert.ok(r.emailSubject.includes("[Student ID]"), id);
    assert.ok(r.escalation.wait.length > 30, id);
    assert.ok(r.escalation.next.length > 40, id);
    assert.ok(r.escalation.keepRecords.includes("reference"),
      id);
    assert.deepEqual(r.recordChecklist.map((c) => c.id),
      ["date", "who", "promised", "reference", "copies"], id);
    assert.equal(r.urgency, "routine", id);
    assert.equal(r.alreadyTried, "none", id);
    assert.equal(r.isFollowUp, false, id);
  }
});

test("script without detail keeps an honest placeholder", () => {
  const r = L.campusOfficePlan({ category: "registrar-x" });
  assert.equal(r.ok, false);
  const ok = L.campusOfficePlan(
    { category: "records-transcript" });
  assert.ok(ok.emailScript.includes(
    "[One or two sentences about your situation"));
  assert.equal(ok.detail, "");
});

test("urgency changes advice honestly", () => {
  const urgent = L.campusOfficePlan(
    { category: "bill-or-hold", urgency: "urgent" });
  assert.ok(allText(urgent.advice).includes("in person"));
  assert.ok(allText(urgent.advice).includes(
    "do not rely on email"));
  assert.ok(urgent.escalation.wait.includes(
    "Do not wait on email"));
  const soon = L.campusOfficePlan(
    { category: "bill-or-hold", urgency: "soon" });
  assert.ok(allText(soon.advice).includes("deadline"));
  const routine = L.campusOfficePlan(
    { category: "bill-or-hold", urgency: "routine" });
  assert.ok(allText(routine.advice).includes(
    "polite email is a fine first step"));
  assert.ok(routine.escalation.wait.includes("business days"));
});

test("already-tried: no-reply follow-up script + escalate", () => {
  const r = L.campusOfficePlan({ category: "financial-aid",
    alreadyTried: "no-reply" });
  assert.equal(r.isFollowUp, true);
  assert.ok(r.emailSubject.startsWith("Follow-up:"));
  assert.ok(r.emailScript.includes("[date you first wrote]"));
  assert.ok(r.emailScript.includes("have not heard back"));
  assert.ok(allText(r.advice).includes("follow-up script"));
  assert.ok(r.escalation.wait.includes("2 more business days"));
  const emailed = L.campusOfficePlan(
    { category: "financial-aid", alreadyTried: "emailed" });
  assert.equal(emailed.isFollowUp, false);
  assert.ok(allText(emailed.advice).includes("keep that sent"));
  const visited = L.campusOfficePlan(
    { category: "financial-aid", alreadyTried: "visited" });
  assert.ok(allText(visited.advice).includes("written record"));
});

test("safety: emergency + Wellbeing pointer, no invented contacts", () => {
  const r = L.campusOfficePlan({ category: "safety-reporting" });
  assert.equal(r.owner, "Dean of students office");
  assert.equal(r.wellbeingPointer, true);
  assert.ok(r.safetyNote.includes("immediate danger"));
  assert.ok(r.safetyNote.includes("local emergency number"));
  assert.ok(r.safetyNote.includes("Wellbeing page"));
  assert.ok(r.safetyNote.includes("invents no resources"));
  assert.ok(allText(r.advice).includes("emergency number"));
  // no duplicated crisis directory, no invented numbers/contacts
  assert.ok(!allText(r).includes("988"));
  assert.ok(!/\d{3}[- ]\d{3}[- ]\d{4}/.test(JSON.stringify(r)),
    "no phone numbers invented");
  assert.ok(!allText(r).includes("@"), "no email addresses");
});

test("health: generic guidance only, never a diagnosis", () => {
  const r = L.campusOfficePlan({ category: "health-wellbeing" });
  assert.equal(r.wellbeingPointer, true);
  assert.ok(r.safetyNote.includes("never diagnoses"));
  assert.ok(r.safetyNote.includes("Wellbeing page"));
  assert.ok(allText(r.cannotDecide).includes("never diagnoses"));
  assert.ok(!allText(r).includes("988"));
  const other = L.campusOfficePlan({ category: "it-account" });
  assert.equal(other.safetyNote, null);
  assert.equal(other.wellbeingPointer, false);
  assert.ok(allText(other.cannotDecide).includes(
    "never needs it"), "help desk never asks for password");
});

test("honest note: names vary, not a directory, nothing sent", () => {
  const r = L.campusOfficePlan({ category: "advising-degree" });
  assert.ok(r.note.includes("Office names vary by school"));
  assert.ok(r.note.includes("general guidance, not a directory"));
  assert.ok(r.note.includes("invents no campus contacts"));
  assert.ok(r.note.includes("sends nothing"));
  assert.ok(r.note.includes("stored only on this device"));
  assert.ok(r.note.includes("Saved plans stay on this device"));
  for (const banned of ["we contacted", "we emailed",
                        "guaranteed", "near you",
                        "verified directory", "sample data"])
    assert.ok(!allText(r).includes(banned), banned);
});

test("invalid input: per-field errors, never a plan", () => {
  const empty = L.campusOfficePlan({});
  assert.equal(empty.ok, false);
  assert.ok(empty.errors.category);
  assert.ok(L.campusOfficePlan({ category: "nope" })
    .errors.category);
  assert.ok(L.campusOfficePlan({ category: "housing",
    urgency: "panic" }).errors.urgency);
  assert.ok(L.campusOfficePlan({ category: "housing",
    alreadyTried: "called" }).errors.alreadyTried);
  assert.ok(L.campusOfficePlan({ category: "housing",
    detail: "x".repeat(301) }).errors.detail);
  assert.ok(L.campusOfficePlan({ category: "housing",
    detail: 42 }).errors.detail);
  assert.deepEqual(L.validateCampusOfficeInput(
    { category: "housing", urgency: "soon",
      alreadyTried: "emailed", detail: "Room change." }), {});
  const trimmed = L.campusOfficePlan({ category: "housing",
    detail: "  Room change.  " });
  assert.equal(trimmed.detail, "Room change.");
});

test("routing: Learn door behind disclosure, persona nav, Ask", () => {
  assert.equal(L.doorForRoute("campus-offices"), "learn");
  const profiles = [null,
    { role: "student", level: "high_school" },
    { role: "student", level: "college" }];
  for (const profile of profiles) {
    assert.ok(L.navShows(profile, "campus-offices"));
    const items = L.doorItems(profile, "learn");
    const idx = items.findIndex(
      (i) => i.route === "campus-offices");
    assert.ok(idx >= 6,
      "behind the <=6 curated disclosure, idx " + idx);
    assert.equal(items[idx].icon, "compass");
  }
  for (const q of ["who do i ask about my bill",
                   "which office handles transcripts",
                   "bursar hold on my account",
                   "registrar transcript question",
                   "there is a hold on my account",
                   "who handles housing problems",
                   "campus office for aid",
                   "dean of students",
                   "who owns my problem",
                   "who handles internships"])
    assert.equal(L.askRoute(q, null).route,
      "campus-offices", q);
  // neighbours not stolen
  assert.equal(L.askRoute("office hours with my professor",
    null).route, "office-hours");
  assert.equal(L.askRoute("talk to my professor", null).route,
    "office-hours");
  assert.equal(L.askRoute("help with my lease, landlord",
    null).route, "housing-safety");
  assert.equal(L.askRoute("apartment housing costs", null)
    .route, "housing-safety");
  assert.equal(L.askRoute("budget for the semester", null)
    .route, "money-companion");
  assert.equal(L.askRoute("student loan payoff", null).route,
    "money-companion");
  assert.equal(L.askRoute("feeling anxious, counseling", null)
    .route, "wellbeing");
  assert.equal(L.askRoute("crisis line 988", null).route,
    "wellbeing");
  assert.equal(L.askRoute("internship help", null).route,
    "career");
  assert.equal(L.askRoute("financial aid comparison", null)
    .route, "admissions");
  assert.equal(L.askRoute("paid my deposit, admitted what next",
    null).route, "summer-bridge");
  assert.equal(L.askRoute("find a roommate", null).route,
    "marketplace-extras");
});

test("page: local-only saved plans bounded 20, route, version", () => {
  assert.ok(app.includes('"campus-offices": vCampusOffices'));
  assert.ok(app.includes("cc-campus-offices-plans"));
  const view = app.slice(app.indexOf("function vCampusOffices"),
                         app.indexOf("var ROUTES"));
  assert.ok(view.includes("slice(0, 20)"), "saved list bounded");
  assert.ok(view.includes("data-co-del"), "deletable");
  assert.ok(view.includes("data-co-copy"), "copyable script");
  assert.ok(view.includes("L.campusOfficePlan"));
  assert.ok(view.includes("L.CAMPUS_OFFICES"));
  assert.ok(view.includes("not a directory"),
    "honest not-a-directory note on the page");
  assert.ok(view.includes("nothing is sent"),
    "nothing-sent note on the page");
  assert.ok(view.includes("#/wellbeing"),
    "Wellbeing pointer on the page");
  assert.ok(!/API\.(create|update|delete|insert|upsert)/.test(view),
    "no backend writes from this page");
  assert.ok(index.includes('content="1.44.0"'));
  assert.ok(index.includes("?v=1.44.0"));
  assert.ok(!index.includes("1.39.0"));
});
