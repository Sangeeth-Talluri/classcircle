// v1.11.0: Colleges USA-first + search that works; Buddies redesign
// with healthy-by-design chat. Run: node --test tests/test_v111_colleges_buddies.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const colleges = JSON.parse(read("data/colleges.json")).colleges;
const app = read("assets/js/app.js");
const api = read("assets/js/api.js");
const index = read("index.html");
const mig14 = read("supabase/migrations/20261210000014_buddies_healthy_chat.sql");

test("version 1.22.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.22.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.22.0"), refs.join(","));
});

test("USA-first: 154 US by default scope, 6 international behind toggle", () => {
  assert.equal(L.filterColleges(colleges, { scope: "us" }).length, 154);
  const intl = L.filterColleges(colleges, { scope: "international" });
  assert.equal(intl.length, 6);
  assert.ok(intl.every((c) => !L.isUSCollege(c)));
  assert.ok(L.filterColleges(colleges, { scope: "us" })
    .every((c) => L.isUSCollege(c)));
  assert.deepEqual(L.US_REGIONS, ["South", "Northeast", "Midwest", "West"]);
  // UI defaults to US scope with an explicit international toggle,
  // and the region filter offers US regions only (no UK/Canada/Asia).
  assert.ok(app.includes('var scope = "us"'));
  assert.ok(app.includes('data-scope="international"'));
  assert.ok(app.includes("US colleges to explore — search yours"));
  assert.ok(!app.includes('"Canada","UK","Europe","Asia"'));
});

test("search paths: alias, name, city, state, major — ranked, no false friends", () => {
  const names = (q, extra) =>
    L.filterColleges(colleges, { query: q, scope: "us", ...extra })
      .map((c) => c.name);
  assert.equal(names("GSU")[0], "Georgia State University");
  assert.equal(names("GT")[0], "Georgia Institute of Technology");
  assert.ok(!names("GT").some((n) => n.includes("Washington")),
    "GT must not substring-match Washington");
  assert.equal(names("UGA")[0], "University of Georgia");
  assert.equal(names("Georgia State")[0], "Georgia State University");
  assert.ok(names("Atlanta").includes("Georgia State University"));
  assert.ok(names("Atlanta").includes("Georgia Institute of Technology"));
  assert.ok(names("GA").every((n) => {
    const c = colleges.find((x) => x.name === n);
    return c.state === "GA" || /Georgia/.test(n);
  }), "GA = Georgia colleges only");
  assert.ok(!names("GA").includes("University of Michigan"));
  assert.ok(names("Georgia").length >= 4);
  assert.ok(names("computer science").length >= 20);
  assert.ok(names("cs").length >= 20, "cs synonym finds Computer Science");
  assert.ok(names("nursing").length >= 4);
  assert.equal(L.filterColleges(colleges, { query: "MIT" })[0].name, "MIT");
  assert.ok(!names("MIT").includes("Smith College"));
  // International search works in its scope, hidden in US scope.
  assert.equal(L.filterColleges(colleges,
    { query: "Oxford", scope: "international" })[0].name, "University of Oxford");
  assert.equal(names("Oxford").length, 0);
});

test("search + filters combined; autocomplete; no dead ends", () => {
  const combo = L.filterColleges(colleges,
    { query: "GSU", scope: "us", region: "South", state: "GA" });
  assert.equal(combo[0].name, "Georgia State University");
  assert.equal(L.filterColleges(colleges,
    { query: "GSU", scope: "us", region: "Northeast" }).length, 0);
  assert.ok(L.filterColleges(colleges,
    { scope: "us", state: "Georgia", major: "Computer Science" }).length >= 2);
  assert.ok(L.filterColleges(colleges, { scope: "us", major: "cs" }).length >= 20);
  const sugg = L.collegeSuggestions("gsu", colleges, 8);
  assert.equal(sugg[0].value, "Georgia State University");
  // Unknown major with no strength tag still offers honest closest matches.
  assert.equal(L.filterColleges(colleges, { query: "math" }).length, 0);
  const closest = L.collegeClosest("math", colleges, 6);
  assert.ok(closest.length >= 3);
  assert.ok(closest.some((c) => (c.strengths || []).includes("Engineering")));
  assert.ok(app.includes("Request this college"));
  assert.ok(app.includes("Closest matches we do have"));
});

test("plain college actions: save to my list, compare, start application after saving", () => {
  assert.ok(app.includes("Save to my list"));
  assert.ok(app.includes("On my list"));
  assert.ok(app.includes("Start application"));
  assert.ok(!app.includes("Track application"));
  // Start application renders only for saved colleges, and only
  // when Apply applies to your persona (v1.14).
  assert.ok(/isSaved && L\.showsApply\(state\.profile\)/.test(app));
});

test("buddies purpose is plain; samples labeled; dead marketplace code gone", () => {
  assert.ok(app.includes("Not dating. Not open social chat."));
  assert.ok(app.includes("Study partners for your courses, accountability"));
  assert.ok(app.includes("Healthy chat by design"));
  assert.ok(app.includes("Sample profiles — labeled and fictional"));
  // v1.10 bug: marketplace landing/wanted functions were defined
  // inside vBuddies (throwing on undefined vars) while vMarketplace
  // called them. They now live in vMarketplace.
  const buddiesFn = app.slice(app.indexOf("function vBuddies"),
                              app.indexOf("function vTutors"));
  assert.ok(!buddiesFn.includes("marketplaceCategoryCounts"));
  assert.ok(app.includes("function landingSections()"));
  assert.ok(app.includes("function wantedSection()"));
});

test("matching reasons: same college, same major, subjects, goals", () => {
  const me = { id: "me", school: "Georgia State University",
    major: "Computer Science", subjects: ["Mathematics"],
    goals: "pass calculus midterm", level: "college" };
  const other = { id: "x", school: "Georgia State University",
    major: "Computer Science", subjects: ["Mathematics"],
    goals: "pass calculus final", level: "college" };
  const m = L.matchScoreReal(me, other);
  assert.ok(m.reasons.some((r) => r.startsWith("Same college")));
  assert.ok(m.reasons.some((r) => r.startsWith("Same major")));
  assert.ok(m.score > 50);
});

test("presence: opt-in, coarse, never for minors", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  assert.equal(L.presenceLabel({ is_online_optin: true,
    last_active_at: "2026-12-10T11:58:00Z" }, now), "Online now");
  assert.equal(L.presenceLabel({ is_online_optin: true,
    last_active_at: "2026-12-10T02:00:00Z" }, now), "Active today");
  assert.equal(L.presenceLabel({ is_online_optin: false,
    last_active_at: "2026-12-10T11:58:00Z" }, now), null);
  assert.equal(L.presenceLabel({ is_online_optin: true, is_minor: true,
    last_active_at: "2026-12-10T11:58:00Z" }, now), null);
  assert.equal(L.presenceLabel({ presence: "online" }), "Online now");
  const me = { id: "me", school: "GSU" };
  const people = [
    { id: "a", display_name: "A", presence: "online", subjects: [] },
    { id: "b", display_name: "B", subjects: [] },
    { id: "c", display_name: "C", presence: "online", subjects: [] },
  ];
  assert.deepEqual(L.filterBuddies(me, people,
    { onlineOnly: true, blockedIds: ["c"] }).map((p) => p.id), ["a"]);
});

test("healthy-chat moderation: kind study text passes, filth/contact flagged", () => {
  assert.ok(L.moderateMessage("Want to study calculus tomorrow at 5?").ok);
  assert.ok(L.moderateMessage("Chapter 5, problem 12 — I got stuck.").ok);
  assert.ok(!L.moderateMessage("send nudes").ok);
  assert.ok(!L.moderateMessage("fuuuck this").ok);
  assert.ok(!L.moderateMessage("sh1t").ok);
  assert.ok(!L.moderateMessage("kill yourself").ok);
  assert.ok(!L.moderateMessage("add me on whatsapp").ok);
  assert.ok(!L.moderateMessage("text me 555-123-4567").ok);
  assert.ok(!L.moderateMessage("email me at a@b.com").ok);
  assert.ok(L.CHAT_STARTERS.length >= 6);
  assert.ok(L.CHAT_STARTERS.every((s) => L.moderateMessage(s).ok));
});

test("canChat: mutual accept only, block wins, minors gates", () => {
  const me = { id: "me" }, other = { id: "x", verified_student: true };
  const accepted = { from_profile: "me", to_profile: "x", status: "accepted" };
  assert.ok(L.canChat(me, other, accepted, []).ok);
  assert.equal(L.canChat(me, other,
    { ...accepted, status: "pending" }, []).reason, "not_accepted");
  assert.equal(L.canChat(me, other, accepted, ["x"]).reason, "blocked");
  assert.equal(L.canChat({ id: "me", is_minor: true }, other, accepted, [])
    .reason, "guardian_consent_needed");
  assert.equal(L.canChat(
    { id: "me", is_minor: true, guardian_consent: true },
    { id: "x", verified_student: false }, accepted, [])
    .reason, "counterpart_not_verified");
  assert.ok(L.canChat(
    { id: "me", is_minor: true, guardian_consent: true }, other,
    accepted, []).ok);
});

test("study sessions + pair progress", () => {
  assert.ok(L.validateStudySession(
    { topic: "Calculus", startsAt: "2999-01-01T10:00", minutes: 45 }).ok);
  assert.ok(!L.validateStudySession(
    { topic: "", startsAt: "2999-01-01T10:00", minutes: 45 }).ok);
  assert.ok(!L.validateStudySession(
    { topic: "Calculus", startsAt: "2000-01-01T10:00", minutes: 45 }).ok);
  const prog = L.pairProgress([
    { status: "completed", minutes: 45, shared_goal: "Pass midterm" },
    { status: "completed", minutes: 60 },
    { status: "proposed", starts_at: "2999-01-01T10:00:00Z" },
  ]);
  assert.equal(prog.completed, 2);
  assert.equal(prog.minutesStudied, 105);
  assert.equal(prog.sharedGoal, "Pass midterm");
});

test("migration 14: chat tables, RLS, held moderation, block, rate limit, minors", () => {
  for (const t of ["buddy_messages", "buddy_blocks", "message_reports",
                   "study_sessions"])
    assert.ok(mig14.includes(`create table if not exists public.${t}`), t);
  assert.ok(mig14.includes("enable row level security"));
  assert.ok(mig14.includes("can_chat_pair"));
  assert.ok(mig14.includes("status = 'accepted'"));
  assert.ok(mig14.includes("'held'"), "flagged messages held for review");
  assert.ok(mig14.includes("moderation_flag"));
  assert.ok(mig14.includes("interval '1 minute'"), "rate limit window");
  assert.ok(mig14.includes(">= 10"), "10 messages/minute cap");
  assert.ok(mig14.includes("is_blocked_pair"));
  assert.ok(mig14.includes("guardian_consent and r.verified_student"));
  assert.ok(mig14.includes("presence_for"));
  assert.ok(mig14.includes("not p.is_minor"), "presence never for minors");
  assert.ok(mig14.includes("alter publication supabase_realtime add table public.buddy_messages"));
  // No client write access to moderation state; no anon grants on chat.
  assert.ok(!/grant[^;]*on public\.buddy_messages to anon/.test(mig14));
  assert.ok(mig14.includes("grant insert (request_id, sender_id, recipient_id, kind, body)"));
  // Text only: no attachment columns anywhere in the migration.
  assert.ok(!/image_url|file_url|attachment/.test(mig14));
});

test("api: chat/presence/block/report/session surface, no attachments", () => {
  for (const fn of ["presenceFor", "touchPresence", "myBlocks", "blockBuddy",
                    "buddyMessages", "sendBuddyMessage", "reportMessage",
                    "subscribeMessages", "studySessions",
                    "proposeStudySession", "moderationQueue"])
    assert.ok(api.includes(fn + ":"), fn);
  assert.ok(api.includes("school,major,study_style,goals"));
});
