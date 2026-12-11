// v1.23.0 Study Rooms by course + exam date (roadmap #2): rooms
// reuse member-only course circles with a structured topic, so
// minors gates and report auto-hide apply unchanged.
// Run: node --test tests/test_v115_rooms.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const app = read("assets/js/app.js");
const index = read("index.html");
const spec = read("specs/study-rooms-course-exam.md");

const TODAY = "2026-12-11";
const room = (course, examDate, college, extra) => Object.assign({
  id: course + examDate, kind: "course", name: L.studyRoomName(course, examDate),
  college: college || null, topic: L.studyRoomTopic(course, examDate),
  member_count: 3, is_sample: false,
}, extra || {});

test("version 1.23.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.23.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.23.0"), refs.join(","));
  assert.ok(app.includes("v1.23.0"));
});

test("topic round-trip: course normalized, date kept", () => {
  assert.equal(L.normalizeCourseCode(" math-151 "), "MATH 151");
  assert.equal(L.studyRoomTopic("math 151", "2026-12-18"),
    "study-room|MATH 151|2026-12-18");
  const parsed = L.parseStudyRoom(room("biol 1108", "2026-12-20", "GSU"));
  assert.equal(parsed.course, "BIOL 1108");
  assert.equal(parsed.examDate, "2026-12-20");
  assert.equal(parsed.college, "GSU");
});

test("non-rooms are not rooms", () => {
  assert.equal(L.parseStudyRoom(null), null);
  assert.equal(L.parseStudyRoom({ kind: "major", topic: "study-room|MATH 151|2026-12-18" }), null);
  assert.equal(L.parseStudyRoom({ kind: "course", topic: "Class of 2029" }), null);
  assert.equal(L.parseStudyRoom({ kind: "course", topic: "study-room|MATH 151|2026-13-40" }), null);
  assert.equal(L.parseStudyRoom({ kind: "course", topic: "study-room||2026-12-18" }), null);
});

test("validation: course code, real future date, no contact details", () => {
  assert.equal(L.validateStudyRoom(
    { course: "MATH 151", examDate: "2026-12-18" }, TODAY).ok, true);
  assert.equal(L.validateStudyRoom(
    { course: "math", examDate: "2026-12-18" }, TODAY).ok, false);
  assert.equal(L.validateStudyRoom(
    { course: "MATH 151", examDate: "2026-12-01" }, TODAY).ok, false);
  assert.equal(L.validateStudyRoom(
    { course: "MATH 151", examDate: "not-a-date" }, TODAY).ok, false);
  assert.equal(L.validateStudyRoom(
    { course: "MATH 151", examDate: "2028-01-01" }, TODAY).ok, false);
  const contact = L.validateStudyRoom(
    { course: "MATH 151", examDate: "2026-12-18",
      description: "text me at sam@example.com" }, TODAY);
  assert.equal(contact.ok, false);
  assert.match(contact.errors.description, /contact details/);
});

test("duplicate detection: same course + date + college only", () => {
  const circles = [room("MATH 151", "2026-12-18", "Georgia State University"),
                   room("MATH 151", "2026-12-18", "Georgia Tech")];
  const dup = L.findDuplicateStudyRoom(circles,
    { course: "math 151", examDate: "2026-12-18",
      college: " georgia state university " });
  assert.ok(dup && dup.college === "Georgia State University");
  assert.equal(L.findDuplicateStudyRoom(circles,
    { course: "MATH 151", examDate: "2026-12-19",
      college: "Georgia State University" }), null);
  assert.equal(L.findDuplicateStudyRoom(circles,
    { course: "MATH 151", examDate: "2026-12-18", college: "" }), null);
});

test("sort: soonest exam first, past exams last, non-rooms dropped", () => {
  const sorted = L.sortStudyRooms([
    room("CHEM 1211", "2026-12-01"),
    { kind: "college", topic: "x", name: "Not a room" },
    room("MATH 151", "2026-12-18"),
    room("BIOL 1108", "2026-12-12"),
  ], TODAY);
  assert.deepEqual(sorted.map((r) => r.course),
    ["BIOL 1108", "MATH 151", "CHEM 1211"]);
});

test("filter by course or college, empty query keeps all", () => {
  const rooms = L.sortStudyRooms([
    room("MATH 151", "2026-12-18", "Georgia State University"),
    room("BIOL 1108", "2026-12-12", "Georgia Tech"),
  ], TODAY);
  assert.equal(L.filterStudyRooms(rooms, "").length, 2);
  assert.deepEqual(L.filterStudyRooms(rooms, "math").map((r) => r.course),
    ["MATH 151"]);
  assert.deepEqual(L.filterStudyRooms(rooms, "georgia tech").map((r) => r.course),
    ["BIOL 1108"]);
  assert.equal(L.filterStudyRooms(rooms, "physics").length, 0);
});

test("plan phases shrink toward the exam and end in rest", () => {
  assert.equal(L.daysUntilExam("2026-12-18", TODAY), 7);
  assert.equal(L.studyRoomPlan("2026-12-01", TODAY).phase, "past");
  assert.equal(L.studyRoomPlan(TODAY, TODAY).phase, "exam-day");
  const final = L.studyRoomPlan("2026-12-12", TODAY);
  assert.equal(final.phase, "final");
  assert.ok(final.steps.some((s) => /sleep/i.test(s)));
  assert.equal(L.studyRoomPlan("2026-12-18", TODAY).phase, "final-week");
  assert.equal(L.studyRoomPlan("2026-12-25", TODAY).phase, "building");
  assert.equal(L.studyRoomPlan("2027-02-01", TODAY).phase, "early");
  assert.equal(L.studyRoomPlan("junk", TODAY), null);
});

test("persona nav: rooms for college/tutor/mentor, not HS nav", () => {
  const hs = L.navForPersona({ role: "student", level: "high_school" });
  const col = L.navForPersona({ role: "student", level: "college" });
  assert.ok(col.includes("rooms"));
  assert.ok(L.navForPersona({ role: "tutor", level: "college" }).includes("rooms"));
  assert.ok(!hs.includes("rooms"), "HS reaches rooms via Circles, not nav");
  assert.ok(hs.includes("circles"));
});

test("UI wiring: route, nav links, create/join, safety copy", () => {
  assert.ok(app.includes("rooms: vRooms"));
  assert.ok(app.includes("function vRooms()"));
  assert.ok(app.includes("L.findDuplicateStudyRoom(circles, input)"));
  assert.ok(app.includes("topic: L.studyRoomTopic(input.course, input.examDate)"));
  assert.ok(app.includes('kind: "course"'));
  assert.ok(app.includes("No open DMs. Under-18"));
  assert.ok(app.includes('href="#/rooms">Open study rooms</a>'));
  assert.ok(index.includes('data-route="rooms"'));
  assert.ok(spec.includes("Scale note (100k"));
});
