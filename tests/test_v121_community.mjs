// v1.33.0 People & Community extras (pillar 4): class activity
// feed, campus events + RSVP, peer mentorship matching,
// studying-now presence, subject Q&A with accepted answers.
// Safety: minors gates, blocks, report auto-hide, verified
// mentors, coarse opt-in presence, no person ratings.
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
  "supabase/migrations/20261211000021_community_extras.sql");
const doc = read("docs/COMMUNITY.md");
const HS = { role: "student", level: "high_school" };
const COLLEGE = { role: "student", level: "college" };
const NOW = "2026-12-11T17:00:00.000Z";

test("version 1.33.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.33.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.33.0"),
    refs.join(","));
  assert.ok(app.includes("v1.33.0"));
});

test("community route: every persona, Circle door, sidebar, gate", () => {
  for (const p of [null, HS, COLLEGE,
      { role: "tutor", level: "college" },
      { role: "mentor", level: "college" }])
    assert.ok(L.navForPersona(p).includes("community"),
      "community in every persona nav");
  assert.equal(L.doorForRoute("community"), "circle");
  assert.ok(L.doorItems(HS, "circle")
    .some((i) => i.route === "community"));
  assert.ok(L.doorItems(COLLEGE, "circle")
    .some((i) => i.route === "community"));
  assert.ok(app.includes("community: vCommunity"));
  assert.ok(index.includes('data-route="community"'));
  assert.ok(app.includes('community: ["People & Community"'));
  assert.equal(L.askRoute("campus events near me", COLLEGE).route,
    "community");
  assert.equal(L.askRoute("who is studying now", HS).route,
    "community");
  assert.equal(L.askRoute("peer mentor please", COLLEGE).route,
    "community");
});

test("pillar 4 shipped honestly, remaining gaps named", () => {
  const p4 = L.PILLARS.find((p) => p.n === 4);
  assert.equal(p4.status, "shipped");
  assert.ok(p4.routes.includes("community"));
  assert.match(p4.shipped, /campus events with RSVP/);
  assert.match(p4.shipped, /peer mentorship/);
  assert.match(p4.shipped, /studying-now/);
  assert.match(p4.missing, /group messaging/);
  assert.deepEqual(L.pillarSummary(),
    { shipped: 12, partial: 0, missing: 0 });
  const row = L.FEATURE_MATRIX.find(
    (r) => /Community \(activity feed/.test(r.feature));
  assert.ok(row && /never paywalled/.test(row.free));
});

test("feed: relevance, blocks, auto-hide, filters, pagination", () => {
  const me = { id: "me", school: "Georgia State University",
    subjects: ["Calculus"] };
  const data = {
    posts: [
      { id: "p1", circle_id: "c1", author_id: "a", kind: "win",
        title: "Win", body: "b", created_at: "2026-12-11T10:00:00Z" },
      { id: "p2", circle_id: "other", author_id: "a", kind: "post",
        title: "Not my circle", body: "b",
        created_at: "2026-12-11T11:00:00Z" },
      { id: "p3", circle_id: "c1", author_id: "blocked",
        kind: "post", title: "Blocked", body: "b",
        created_at: "2026-12-11T12:00:00Z" },
      { id: "p4", circle_id: "c1", author_id: "a", kind: "resource",
        title: "Hidden", body: "b", report_count: 3,
        created_at: "2026-12-11T13:00:00Z" }],
    help: [{ id: "h1", profile_id: "a", kind: "ask",
      subject: "Calculus", college: "Elsewhere", title: "Help",
      status: "open", created_at: "2026-12-11T09:00:00Z" },
      { id: "h2", profile_id: "a", kind: "ask", subject: "Art",
      college: "Elsewhere", title: "Irrelevant", status: "open",
      created_at: "2026-12-11T09:30:00Z" }],
    listings: [{ id: "l1", seller_id: "a", subject: "Biology",
      college: "Georgia State University", title: "Notes",
      active: true, price_cents: 0,
      created_at: "2026-12-11T08:00:00Z" }],
    events: [{ id: "e1", creator_id: "a", title: "Session",
      event_type: "study_session", status: "published",
      starts_at: "2026-12-12T10:00:00Z",
      created_at: "2026-12-11T07:00:00Z" },
      { id: "e2", creator_id: "a", title: "Cancelled",
      status: "cancelled", created_at: "2026-12-11T07:30:00Z" }],
    questions: [{ id: "q1", author_id: "a", subject: "Calculus",
      title: "Chain rule?", status: "open",
      created_at: "2026-12-11T06:00:00Z" }]
  };
  const feed = L.buildActivityFeed(data, me,
    { blockedIds: ["blocked"], myCircleIds: ["c1"] });
  const titles = feed.items.map((i) => i.title);
  assert.deepEqual(titles,
    ["Win", "Help", "Notes", "Session", "Chain rule?"]);
  assert.equal(feed.total, 5);
  const questions = L.buildActivityFeed(data, me,
    { blockedIds: ["blocked"], myCircleIds: ["c1"],
      filter: "questions" });
  assert.deepEqual(questions.items.map((i) => i.title),
    ["Chain rule?"]);
  const page = L.buildActivityFeed(data, me,
    { blockedIds: ["blocked"], myCircleIds: ["c1"],
      page: 1, pageSize: 2 });
  assert.equal(page.items.length, 2);
  assert.equal(page.hasMore, true);
  assert.equal(L.FEED_PAGE_SIZE, 20);
});

test("events: validate, minors coarse location, state, filter", () => {
  const base = { title: "Calc session", event_type: "study_session",
    visibility: "college", college: "Georgia State University",
    starts_at: "2026-12-12T10:00:00Z", capacity: 12,
    location_kind: "campus_public",
    location_label: "Library, main floor" };
  assert.equal(L.validateEvent(base, {}, NOW).ok, true);
  assert.equal(L.validateEvent({ ...base, capacity: 1 }, {}, NOW).ok,
    false);
  assert.equal(L.validateEvent({ ...base,
    starts_at: "2026-12-01T10:00:00Z" }, {}, NOW).ok, false);
  assert.equal(L.validateEvent({ ...base, location_kind: "online",
    online_url: "http://insecure.example.com" }, {}, NOW).ok, false);
  assert.equal(L.validateEvent({ ...base, location_kind: "online",
    online_url: "https://meet.example.com/x" }, {}, NOW).ok, true);
  const minor = { is_minor: true, guardian_consent: false };
  assert.match(L.validateEvent(base, minor, NOW).errors.guardian,
    /Guardian consent/);
  const minorOk = { is_minor: true, guardian_consent: true };
  assert.equal(L.validateEvent({ ...base,
    location_label: "Room 204, 123 Main Street" },
    minorOk, NOW).ok, false);
  assert.equal(L.validateEvent(base, minorOk, NOW).ok, true);
  const st = L.eventState(
    { id: "e1", capacity: 2, rsvp_count: 2, status: "published",
      starts_at: "2026-12-12T10:00:00Z", creator_id: "x" },
    [{ event_id: "e1", profile_id: "me", status: "interested" }],
    { id: "me" }, NOW);
  assert.equal(st.full, true);
  assert.equal(st.myStatus, "interested");
  const list = L.filterEvents([
    { title: "B", event_type: "club", status: "published",
      starts_at: "2026-12-13T10:00:00Z" },
    { title: "A", event_type: "workshop", status: "published",
      starts_at: "2026-12-12T10:00:00Z" },
    { title: "Past", event_type: "club", status: "published",
      starts_at: "2026-12-01T10:00:00Z" }],
    { type: "club" }, NOW);
  assert.deepEqual(list.map((e) => e.title), ["B"]);
});

test("mentorship: verified gate, matching reasons, request rules", () => {
  assert.equal(L.validateMentorOffer(
    { college: "GSU", capacity: 3 },
    { is_minor: false, verified_student: true }).ok, true);
  assert.match(L.validateMentorOffer({ college: "GSU" },
    { is_minor: false, verified_student: false }).errors.mentor,
    /verified/);
  assert.match(L.validateMentorOffer({ college: "GSU" },
    { is_minor: true, verified_student: true }).errors.mentor,
    /adult/);
  const me = { id: "me", school: "Georgia State University",
    major: "Computer Science", subjects: ["Calculus"] };
  const offer = { profile_id: "g", active: true,
    college: "Georgia State University",
    major: "Computer Science", subjects: ["Calculus", "Physics"],
    topics: ["First semester"] };
  const m = L.mentorMatch(me, offer, ["First semester"]);
  assert.ok(m.score >= 80);
  assert.ok(m.reasons.includes("Same college"));
  assert.ok(m.reasons.includes("Same major"));
  const ranked = L.rankMentors(me,
    [offer, { ...offer, profile_id: "blocked" },
     { ...offer, profile_id: "me" }],
    { blockedIds: ["blocked"] });
  assert.equal(ranked.length, 1);
  assert.equal(L.validateMentorshipRequest(
    { goal: "Survive first semester" }, {}, offer).ok, true);
  assert.match(L.validateMentorshipRequest(
    { goal: "Help me" },
    { is_minor: true, guardian_consent: false },
    offer).errors.guardian, /Guardian consent/);
});

test("presence: opt-in, time-boxed, coarse label, minors gate", () => {
  const row = { subject: "Calculus", course_code: "MATH 1113",
    mode: "quiet_then_discuss", opt_in: true,
    visible_until: "2026-12-11T18:00:00.000Z" };
  assert.equal(L.validatePresence(row, {}, NOW).ok, true);
  assert.equal(L.validatePresence({ ...row,
    visible_until: "2026-12-12T18:00:00.000Z" }, {}, NOW).ok,
    false);
  assert.match(L.validatePresence(row,
    { is_minor: true, guardian_consent: false }, NOW)
    .errors.guardian, /Guardian consent/);
  const label = L.presenceStudyLabel(row, NOW);
  assert.match(label.text, /Studying Calculus \(MATH 1113\) now/);
  assert.equal(label.bucket, "for about an hour");
  assert.equal(L.presenceStudyLabel({ ...row, opt_in: false }, NOW),
    null);
  assert.equal(L.presenceStudyLabel({ ...row,
    visible_until: "2026-12-11T16:00:00.000Z" }, NOW), null);
  const visible = L.filterPresence(
    [{ ...row, profile_id: "a" }, { ...row, profile_id: "blocked" },
     { ...row, profile_id: "me" }],
    { blockedIds: ["blocked"], excludeId: "me" }, NOW);
  assert.equal(visible.length, 1);
});

test("Q&A: validate, accepted-first sort, search", () => {
  assert.equal(L.validateQaQuestion(
    { subject: "Calculus", title: "Why chain rule?" }, {}).ok, true);
  assert.equal(L.validateQaQuestion(
    { subject: "Calculus", title: "Why?" }, {}).ok, false);
  assert.match(L.validateQaAnswer({ body: "Because rates chain." },
    { is_minor: true, guardian_consent: false }).errors.guardian,
    /Guardian consent/);
  const sorted = L.sortQaAnswers([
    { id: "a1", helpful_count: 9, created_at: "2026-12-11T08:00:00Z" },
    { id: "a2", helpful_count: 1, created_at: "2026-12-11T09:00:00Z" },
    { id: "a3", helpful_count: 5, created_at: "2026-12-11T07:00:00Z" }],
    "a2");
  assert.deepEqual(sorted.map((a) => a.id), ["a2", "a1", "a3"]);
  const found = L.searchQa([
    { title: "Chain rule help", subject: "Calculus",
      status: "open", created_at: "2026-12-11T08:00:00Z" },
    { title: "Essay thesis", subject: "English", status: "open",
      created_at: "2026-12-11T09:00:00Z" },
    { title: "Hidden chain", subject: "Calculus", status: "open",
      report_count: 3, created_at: "2026-12-11T10:00:00Z" }],
    { query: "chain" });
  assert.deepEqual(found.map((q) => q.title), ["Chain rule help"]);
});

test("migration 21: RLS, no anon, minors/block/report gates", () => {
  const tables = ["community_events", "community_event_rsvps",
    "community_event_reports", "mentorship_offers",
    "mentorship_requests", "mentorship_goals",
    "mentorship_checkins", "study_presence", "study_proposals",
    "qa_questions", "qa_answers", "qa_votes", "qa_reports",
    "help_reports"];
  for (const t of tables) {
    assert.ok(migration.includes("create table if not exists public." + t), t);
    assert.ok(migration.includes(
      "alter table public." + t + " enable row level security"), t);
    assert.ok(migration.includes(
      "revoke all on public." + t + " from anon, authenticated"), t);
  }
  assert.ok(!/grant .* to anon/.test(migration), "no anon grants");
  assert.match(migration, /event is full/);
  assert.match(migration, /coarse public location only/);
  assert.match(migration, /no private\/home location kind/);
  assert.match(migration, /verified adult offers/);
  assert.match(migration, /only the mentor can accept or decline/);
  assert.match(migration, /mentor is at capacity/);
  assert.match(migration, /accepted pair reads/);
  assert.match(migration, /never public: visible only to verified/);
  assert.match(migration, /interval '4 hours'/);
  assert.match(migration, /propose with contact gates/);
  assert.match(migration, /is_blocked_pair/);
  assert.match(migration, /accepted answer must belong to the question/);
  assert.match(migration, /Helpful votes rate an answer, never a person/);
  assert.match(migration, /vote helpful, never own answer/);
  assert.match(migration, /guardian_consent/);
  assert.match(migration, /moderation_flag/);
});

test("UI: all five Community surfaces wired, honest labels", () => {
  for (const s of ["Class activity feed",
      "authors never appear",
      "Campus events board", "RSVP — I am going",
      "never a private address",
      "Peer mentorship matching", "Verified peer mentor",
      "mentor accepts",
      "Mentorship goals", "Check-ins",
      "Find someone studying now", "Default is off",
      "max 4 hours",
      "Subject Q&A", "Accepted answer",
      "Helpful votes rate an answer",
      "belonging free for everyone"])
    assert.ok(app.includes(s), s);
  for (const fn of ["feedCirclePosts", "listEvents", "createEvent",
      "updateEvent", "myEventRsvps", "rsvpEvent", "reportEvent",
      "listMentorOffers", "myMentorOffer", "saveMentorOffer",
      "myMentorshipRequests", "requestMentorship",
      "respondMentorship", "mentorshipGoals",
      "saveMentorshipGoal", "mentorshipCheckins",
      "addMentorshipCheckin", "listStudyPresence",
      "myStudyPresence", "saveStudyPresence",
      "clearStudyPresence", "myStudyProposals", "proposeStudy",
      "respondStudyProposal", "listQaQuestions",
      "createQaQuestion", "updateQaQuestion", "qaAnswers",
      "createQaAnswer", "myQaVotes", "voteQaAnswer",
      "unvoteQaAnswer", "reportQa", "reportHelp"])
    assert.ok(api.includes(fn), fn);
  assert.match(doc, /never paywalled/);
  assert.match(doc, /group messaging/);
});
