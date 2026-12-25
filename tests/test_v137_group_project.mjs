// v1.37 Group-Project Team Planner: roles, milestones, contract, local-only page.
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

const base = { projectName: "Biology lab report", teamSize: 4,
  daysLeft: 14, today: "2026-12-17",
  strengths: ["writing", "detail"], workStyle: "steady",
  parts: ["Introduction", "Data and figures", "Slides"] };
const allText = (r) => JSON.stringify(r).toLowerCase();

test("role split scales honestly for 2-6, one slot per person", () => {
  const titles = {};
  for (let n = 2; n <= 6; n++) {
    const r = L.groupProjectPlan({ ...base, teamSize: n });
    assert.equal(r.ok, true, "team " + n);
    assert.equal(r.roles.length, n, "slots == team size " + n);
    assert.deepEqual(r.roles.map((x) => x.slot),
      Array.from({ length: n }, (_, i) => i + 1));
    titles[n] = r.roles.map((x) => x.title);
    const joined = titles[n].join(" ");
    for (const fn of ["Coordinator", "Researcher",
                      "Reviewer", "Presenter"])
      assert.ok(joined.includes(fn), n + " covers " + fn);
    assert.ok(joined.includes("Writer"), n + " covers writing");
    assert.ok(joined.includes("Builder"), n + " covers building");
    for (const role of r.roles) {
      assert.ok(role.owns.length > 20);
      assert.ok(role.firstTask.length > 10);
      assert.ok(role.checkIn.length > 10);
    }
  }
  assert.deepEqual(titles[2],
    ["Coordinator + Writer / Builder",
     "Researcher + Reviewer / Presenter"]);
  assert.deepEqual(titles[4],
    ["Coordinator", "Researcher", "Writer / Builder",
     "Reviewer / Presenter"]);
  assert.deepEqual(titles[6],
    ["Coordinator", "Researcher", "Writer", "Builder",
     "Reviewer", "Presenter"]);
  const small = L.groupProjectPlan({ ...base, teamSize: 2 });
  assert.ok(small.roleNote.includes("without inventing teammates"));
});

test("strengths map to a role that exists in the split", () => {
  assert.deepEqual(L.GROUP_PROJECT_STRENGTHS,
    ["organizing", "research", "writing", "building",
     "presenting", "detail"]);
  for (let n = 2; n <= 6; n++) {
    const r = L.groupProjectPlan({ ...base, teamSize: n,
      strengths: L.GROUP_PROJECT_STRENGTHS });
    assert.equal(r.strengthGuidance.length, 6);
    for (const g of r.strengthGuidance) {
      assert.ok(r.roles.some((x) => x.title === g.suggestedRole),
        n + " " + g.strength + " -> " + g.suggestedRole);
      assert.ok(g.detail.includes("backup"));
    }
  }
  const r = L.groupProjectPlan(base);
  assert.equal(r.strengthGuidance[0].suggestedRole, "Writer / Builder");
  assert.equal(r.strengthGuidance[1].suggestedRole,
    "Reviewer / Presenter");
  const none = L.groupProjectPlan({ ...base, strengths: [] });
  assert.equal(none.strengthGuidance[0].suggestedRole, null);
  assert.ok(none.strengthGuidance[0].detail.includes("kickoff"));
  const dup = L.groupProjectPlan({ ...base,
    strengths: ["writing", "Writing"] });
  assert.equal(dup.strengthGuidance.length, 1, "deduped");
});

test("milestones backwards from due date, computed dates", () => {
  const r = L.groupProjectPlan(base);
  assert.equal(r.dueDate, "2026-12-31");
  assert.equal(r.daysLeft, 14);
  assert.deepEqual(r.milestones.map((m) => m.id),
    ["kickoff", "outline", "draft", "review", "final", "due"]);
  assert.deepEqual(r.milestones.map((m) => m.date),
    ["2026-12-17", "2026-12-21", "2026-12-25", "2026-12-28",
     "2026-12-30", "2026-12-31"]);
  assert.deepEqual(r.milestones.map((m) => m.daysBeforeDue),
    [14, 10, 6, 3, 1, 0]);
  assert.ok(r.milestones[4].do.includes("day early"),
    "buffer day when there is time");

  const byDate = L.groupProjectPlan({ ...base, daysLeft: null,
    dueDate: "2027-01-07" });
  assert.equal(byDate.daysLeft, 21);
  assert.equal(byDate.milestones.at(-1).date, "2027-01-07");
  assert.equal(byDate.milestones[0].date, "2026-12-17");
  // due date wins when both are given
  const both = L.groupProjectPlan({ ...base, daysLeft: 3,
    dueDate: "2026-12-31" });
  assert.equal(both.daysLeft, 14);

  for (const days of [30, 21, 7, 5, 3, 2, 1, 0]) {
    const p = L.groupProjectPlan({ ...base, daysLeft: days });
    const offsets = p.milestones.map((m) => m.offsetDays);
    assert.deepEqual(offsets, [...offsets].sort((a, b) => a - b),
      "monotonic at " + days + " days");
    assert.equal(offsets[0], 0);
    assert.equal(offsets.at(-1), days);
    assert.equal(p.milestones.at(-1).daysBeforeDue, 0);
  }
  const tight = L.groupProjectPlan({ ...base, daysLeft: 2 });
  assert.ok(tight.warnings.some((w) => w.includes("Tight timeline")));
  const today = L.groupProjectPlan({ ...base, daysLeft: 0 });
  assert.ok(today.warnings.some((w) => w.includes("Due today")));
  assert.ok(today.milestones.every((m) => m.date === "2026-12-17"));
  const roomy = L.groupProjectPlan({ ...base, daysLeft: 30 });
  assert.deepEqual(roomy.warnings, []);
});

test("contract: response, cadence, silent member private path", () => {
  const r = L.groupProjectPlan(base);
  const ids = r.contract.map((c) => c.id);
  assert.deepEqual(ids, ["response-time", "meeting-cadence",
    "one-shared-version", "decision-rule", "silent-member",
    "credit"]);
  const silent = r.contract.find((c) => c.id === "silent-member");
  assert.ok(silent.detail.includes("Talk first, privately"));
  assert.ok(silent.detail.includes("document the facts"));
  assert.ok(silent.detail.includes("tell the instructor early"));
  assert.ok(silent.detail.includes("Never public ratings"));
  assert.ok(r.contract[0].detail.includes("24 hours"));
  assert.ok(r.contract[1].detail.includes("Every two days"));
  const long = L.groupProjectPlan({ ...base, daysLeft: 30 });
  assert.ok(long.contract[1].detail.includes("Twice a week"));
  const short = L.groupProjectPlan({ ...base, daysLeft: 3 });
  assert.ok(short.contract[0].detail.includes("same day"));
  assert.ok(short.contract[1].detail.includes("every day"));
  assert.equal(r.checkInScript.length, 5);
  assert.ok(r.checkInScript[3].includes("are you okay"));
  assert.ok(allText(r).includes("never public ratings"));
  for (const banned of ["rate your teammate", "peer rating",
                        "call them out", "lazy", "freeloader"])
    assert.ok(!allText(r).includes(banned), banned);
});

test("parts: bounded 6, owner never their own reviewer", () => {
  const r = L.groupProjectPlan(base);
  assert.equal(r.partAssignments.length, 3);
  for (const p of r.partAssignments)
    assert.notEqual(p.ownerSlot, p.reviewerSlot);
  assert.equal(r.partAssignments[0].part, "Introduction");
  const fromText = L.groupProjectPlan({ ...base,
    parts: "Intro\n\nData\nSlides\n" });
  assert.deepEqual(fromText.parts, ["Intro", "Data", "Slides"]);
  const six = L.groupProjectPlan({ ...base, teamSize: 2,
    parts: ["a", "b", "c", "d", "e", "f"] });
  assert.equal(six.partAssignments.length, 6);
  for (const p of six.partAssignments)
    assert.notEqual(p.ownerSlot, p.reviewerSlot);
  const none = L.groupProjectPlan({ ...base, parts: [] });
  assert.deepEqual(none.partAssignments, []);
  assert.ok(none.warnings.some((w) => w.includes("No project parts")));
  assert.equal(L.GROUP_PROJECT_MAX_PARTS, 6);
});

test("work style note is honest per style", () => {
  for (const style of L.GROUP_PROJECT_WORK_STYLES) {
    const r = L.groupProjectPlan({ ...base, workStyle: style });
    assert.ok(r.workStyleNote.length > 20, style);
  }
  const dl = L.groupProjectPlan({ ...base,
    workStyle: "deadline-driven" });
  assert.ok(dl.workStyleNote.includes("guardrails"));
  assert.equal(L.groupProjectPlan({ ...base, workStyle: null })
    .workStyleNote, null);
});

test("invalid input: per-field errors, never a plan", () => {
  const empty = L.groupProjectPlan({});
  assert.equal(empty.ok, false);
  assert.ok(empty.errors.projectName);
  assert.ok(empty.errors.teamSize);
  assert.ok(empty.errors.daysLeft);
  for (const teamSize of [1, 7, 2.5, "many"])
    assert.ok(L.groupProjectPlan({ ...base, teamSize })
      .errors.teamSize, String(teamSize));
  assert.ok(L.groupProjectPlan({ ...base, daysLeft: -1 })
    .errors.daysLeft);
  assert.ok(L.groupProjectPlan({ ...base, daysLeft: 400 })
    .errors.daysLeft);
  assert.ok(L.groupProjectPlan({ ...base, daysLeft: 1.5 })
    .errors.daysLeft);
  assert.ok(L.groupProjectPlan({ ...base, daysLeft: null,
    dueDate: "2026-12-01" }).errors.dueDate, "past due date");
  assert.ok(L.groupProjectPlan({ ...base, daysLeft: null,
    dueDate: "2026-02-30" }).errors.dueDate, "not a real date");
  assert.ok(L.groupProjectPlan({ ...base,
    strengths: ["charm"] }).errors.strengths);
  assert.ok(L.groupProjectPlan({ ...base,
    workStyle: "chaotic" }).errors.workStyle);
  assert.ok(L.groupProjectPlan({ ...base,
    parts: ["1", "2", "3", "4", "5", "6", "7"] }).errors.parts);
  assert.deepEqual(L.validateGroupProjectInput(base), {});
});

test("honesty: plans your team, no matching, no contact", () => {
  for (const over of [{}, { teamSize: 2 }, { daysLeft: 1 },
                      { parts: [] }]) {
    const r = L.groupProjectPlan({ ...base, ...over });
    assert.ok(r.note.includes("does not match you with strangers"));
    assert.ok(r.note.includes("no new way to contact anyone"));
    assert.ok(r.note.includes("never ratings of anyone"));
    assert.ok(r.note.includes("Nothing here is sent anywhere"));
    const all = allText(r);
    for (const banned of ["we matched you", "find teammates here",
                          "message strangers", "sample data",
                          "guaranteed grade", "we will contact"])
      assert.ok(!all.includes(banned), banned);
  }
});

test("links only to existing buddies/circles/rooms", () => {
  const r = L.groupProjectPlan(base);
  assert.deepEqual(r.links.map((l) => l.route),
    ["buddies", "circles", "rooms"]);
});

test("routing: Learn door behind disclosure, persona nav, Ask", () => {
  assert.equal(L.doorForRoute("group-project"), "learn");
  const profiles = [null,
    { role: "student", level: "high_school" },
    { role: "student", level: "college" }];
  for (const profile of profiles) {
    assert.ok(L.navShows(profile, "group-project"));
    const items = L.doorItems(profile, "learn");
    const idx = items.findIndex((i) => i.route === "group-project");
    assert.ok(idx >= 6, "behind the <=6 curated disclosure, idx " + idx);
  }
  for (const q of ["help with my group project",
                   "team project roles",
                   "group work is falling apart",
                   "my teammate not helping",
                   "silent teammate what do I do",
                   "group assignment plan"])
    assert.equal(L.askRoute(q, null).route, "group-project", q);
  // neighbours not stolen
  assert.equal(L.askRoute("find me a study buddy", null).route,
    "buddies");
  assert.equal(L.askRoute("study group near me", null).route,
    "buddies");
  assert.equal(L.askRoute("should I switch majors", null).route,
    "major-fit");
  assert.equal(L.askRoute("office hours with my professor", null).route,
    "office-hours");
});

test("page: local-only saved plans bounded 20, route, version", () => {
  assert.ok(app.includes('"group-project": vGroupProject'));
  assert.ok(app.includes("cc-group-project-plans"));
  const view = app.slice(app.indexOf("function vGroupProject"),
                         app.indexOf("var ROUTES"));
  assert.ok(view.includes("slice(0, 20)"), "saved list bounded");
  assert.ok(view.includes("data-gp-del"), "deletable");
  assert.ok(view.includes("L.groupProjectPlan"));
  assert.ok(view.includes("does not match you with"),
    "honest no-matching note on the page");
  assert.ok(!/API\.(create|update|delete|insert|upsert)/.test(view),
    "no backend writes from this page");
  assert.ok(index.includes('content="1.46.0"'));
  assert.ok(index.includes("?v=1.46.0"));
  assert.ok(!index.includes("1.36.0"));
});
