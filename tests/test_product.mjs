// Product-logic tests (onboarding, booking, earnings, matching, auth).
// Run: node --test tests/test_product.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");

const TODAY = "2026-12-10";
const validInput = {
  displayName: "Ada Lovelace",
  role: "student",
  level: "college",
  birthDate: "2008-06-15", // 18 on TODAY
  subjects: ["Calculus"],
  school: "State University",
};

/* ---- ageFrom / isMinor ---- */

test("ageFrom: birthday boundary counts the new age", () => {
  assert.equal(L.ageFrom("2008-12-10", TODAY), 18); // 18th birthday today
  assert.equal(L.ageFrom("2008-12-11", TODAY), 17); // birthday tomorrow
  assert.equal(L.ageFrom("2008-12-09", TODAY), 18);
  assert.equal(L.ageFrom("2000-01-01", new Date("2026-12-10T12:00:00Z")), 26);
});

test("ageFrom: invalid dates return null", () => {
  assert.equal(L.ageFrom("not-a-date", TODAY), null);
  assert.equal(L.ageFrom("2026-02-30", TODAY), null); // not a real date
  assert.equal(L.ageFrom("", TODAY), null);
  assert.equal(L.ageFrom(null, TODAY), null);
});

test("isMinor: exactly 18 is not a minor, day before is", () => {
  assert.equal(L.isMinor("2008-12-10", TODAY), false);
  assert.equal(L.isMinor("2008-12-11", TODAY), true);
  assert.equal(L.isMinor("2013-12-10", TODAY), true); // 13
  assert.equal(L.isMinor("1990-05-01", TODAY), false);
  assert.equal(L.isMinor("garbage", TODAY), false);
});

/* ---- validateOnboarding ---- */

test("validateOnboarding: valid input passes, school optional", () => {
  assert.deepEqual(L.validateOnboarding(validInput, TODAY),
    { ok: true, errors: {} });
  const noSchool = { ...validInput };
  delete noSchool.school;
  assert.equal(L.validateOnboarding(noSchool, TODAY).ok, true);
  // A 16-year-old minor is allowed (only under-13 is rejected).
  assert.equal(L.validateOnboarding(
    { ...validInput, birthDate: "2010-06-15", level: "high_school" },
    TODAY).ok, true);
});

test("validateOnboarding: under 13 rejected, exactly 13 accepted", () => {
  const under = L.validateOnboarding(
    { ...validInput, birthDate: "2013-12-11" }, TODAY); // 12, turns 13 tomorrow
  assert.equal(under.ok, false);
  assert.match(under.errors.birthDate, /at least 13/);
  assert.equal(L.validateOnboarding(
    { ...validInput, birthDate: "2013-12-10" }, TODAY).ok, true); // 13 today
});

test("validateOnboarding: age over 100 and future birth dates rejected", () => {
  assert.equal(L.validateOnboarding(
    { ...validInput, birthDate: "1926-12-10" }, TODAY).ok, true); // exactly 100
  const tooOld = L.validateOnboarding(
    { ...validInput, birthDate: "1925-12-10" }, TODAY); // 101
  assert.equal(tooOld.ok, false);
  assert.ok(tooOld.errors.birthDate);
  assert.ok(L.validateOnboarding(
    { ...validInput, birthDate: "2027-01-01" }, TODAY).errors.birthDate);
});

test("validateOnboarding: missing/invalid birthDate", () => {
  for (const birthDate of [undefined, "", "  ", "12/10/2008", "2008-02-30"]) {
    const r = L.validateOnboarding({ ...validInput, birthDate }, TODAY);
    assert.equal(r.ok, false, String(birthDate));
    assert.ok(r.errors.birthDate, String(birthDate));
  }
});

test("validateOnboarding: name, role, level, subjects, school rules", () => {
  const bad = (patch) => L.validateOnboarding({ ...validInput, ...patch }, TODAY);
  assert.ok(bad({ displayName: "" }).errors.displayName);
  assert.ok(bad({ displayName: "   " }).errors.displayName);
  assert.ok(bad({ displayName: "x".repeat(81) }).errors.displayName);
  assert.equal(bad({ displayName: "x".repeat(80) }).ok, true);
  assert.ok(bad({ role: "admin" }).errors.role);
  assert.ok(bad({ role: "" }).errors.role);
  for (const role of ["student", "tutor", "mentor"])
    assert.equal(bad({ role }).ok, true, role);
  assert.ok(bad({ level: "middle_school" }).errors.level);
  assert.equal(bad({ level: "high_school" }).ok, true);
  assert.ok(bad({ subjects: [] }).errors.subjects);
  assert.ok(bad({ subjects: ["", " "] }).errors.subjects);
  assert.ok(bad({ subjects: "Calculus" }).errors.subjects);
  assert.ok(bad({ subjects: undefined }).errors.subjects);
  assert.ok(bad({ school: "x".repeat(121) }).errors.school);
  assert.equal(bad({ school: "x".repeat(120) }).ok, true);
});

test("validateOnboarding: empty input reports every required field", () => {
  const r = L.validateOnboarding({}, TODAY);
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(),
    ["birthDate", "displayName", "level", "role", "subjects"]);
  assert.equal(L.validateOnboarding(null, TODAY).ok, false);
});

/* ---- profileCompleteness ---- */

const fullProfile = {
  display_name: "Ada", role: "tutor", level: "college", school: "State U",
  subjects: ["Calculus"], goals: "Help students pass calculus",
  study_style: "Problem sets together", timezone: "America/New_York",
  languages: ["English"], headline: "Calculus tutor", bio: "I love math.",
};

test("profileCompleteness: full profile is 100 with nothing missing", () => {
  assert.deepEqual(L.profileCompleteness(fullProfile),
    { percent: 100, missing: [] });
});

test("profileCompleteness: empty/null profile is 0, all fields missing", () => {
  for (const p of [{}, null, undefined]) {
    const r = L.profileCompleteness(p);
    assert.equal(r.percent, 0);
    assert.equal(r.missing.length, L.PROFILE_FIELDS.length);
  }
});

test("profileCompleteness: evenly weighted, blanks count as missing", () => {
  const r = L.profileCompleteness({
    ...fullProfile, bio: "  ", headline: "", subjects: [], languages: [""],
  });
  // 7 of 11 fields filled -> 64%
  assert.equal(r.percent, Math.round(7 / 11 * 100));
  assert.deepEqual(r.missing.sort(),
    ["bio", "headline", "languages", "subjects"]);
});

/* ---- Booking state machine ---- */

test("canTransition: every allowed move", () => {
  const allowed = [
    ["requested", "accepted", "tutor"],
    ["requested", "declined", "tutor"],
    ["requested", "cancelled", "student"],
    ["accepted", "completed", "tutor"],
    ["accepted", "cancelled", "student"],
    ["accepted", "cancelled", "tutor"],
  ];
  for (const [from, to, actor] of allowed)
    assert.equal(L.canTransition(from, to, actor), true,
      `${actor}: ${from} -> ${to}`);
});

test("canTransition: wrong actor and illegal jumps are rejected", () => {
  const denied = [
    ["requested", "accepted", "student"],   // only tutor accepts
    ["requested", "declined", "student"],
    ["requested", "cancelled", "tutor"],    // tutor declines instead
    ["requested", "completed", "tutor"],    // must accept first
    ["accepted", "completed", "student"],   // only tutor completes
    ["accepted", "accepted", "tutor"],
    ["accepted", "declined", "tutor"],
    ["declined", "accepted", "tutor"],      // terminal
    ["cancelled", "requested", "student"],  // terminal
    ["completed", "cancelled", "tutor"],    // terminal
    ["completed", "completed", "tutor"],
    ["bogus", "accepted", "tutor"],
    ["requested", "bogus", "tutor"],
    ["requested", "accepted", "admin"],
    [null, "accepted", "tutor"],
  ];
  for (const [from, to, actor] of denied)
    assert.equal(L.canTransition(from, to, actor), false,
      `${actor}: ${from} -> ${to}`);
});

test("nextActions: per status and actor, terminal states have none", () => {
  assert.deepEqual(L.nextActions("requested", "tutor"), [
    { to: "accepted", label: "Accept" },
    { to: "declined", label: "Decline" },
  ]);
  assert.deepEqual(L.nextActions("requested", "student"),
    [{ to: "cancelled", label: "Cancel" }]);
  assert.deepEqual(L.nextActions("accepted", "tutor"), [
    { to: "completed", label: "Mark completed" },
    { to: "cancelled", label: "Cancel" },
  ]);
  assert.deepEqual(L.nextActions("accepted", "student"),
    [{ to: "cancelled", label: "Cancel" }]);
  for (const status of ["declined", "cancelled", "completed"])
    for (const actor of ["student", "tutor"])
      assert.deepEqual(L.nextActions(status, actor), [], `${status}/${actor}`);
  assert.deepEqual(L.SESSION_STATUSES,
    ["requested", "accepted", "declined", "cancelled", "completed"]);
});

/* ---- Earnings ---- */

test("sessionEarnings: gross, fee, net, pending, requested", () => {
  const r = L.sessionEarnings([
    { status: "completed", rate_cents: 4000, duration_min: 60 },  // $40.00
    { status: "completed", rate_cents: 4000, duration_min: 30 },  // $20.00
    { status: "accepted", rate_cents: 5000, duration_min: 60 },   // pending $50
    { status: "requested", rate_cents: 5000, duration_min: 60 },
    { status: "requested", rate_cents: 5000, duration_min: 60 },
    { status: "declined", rate_cents: 5000, duration_min: 60 },
    { status: "cancelled", rate_cents: 5000, duration_min: 60 },
  ]);
  assert.equal(L.PLATFORM_FEE_RATE, 0.10);
  assert.deepEqual(r, {
    completedCount: 2, grossCents: 6000, feeCents: 600, netCents: 5400,
    pendingCents: 5000, requestedCount: 2,
  });
});

test("sessionEarnings: rounding of prorated amount and fee", () => {
  // $33.33/hr for 30 min = 1666.5c -> 1667c gross; fee 166.7c -> 167c.
  const r = L.sessionEarnings([
    { status: "completed", rate_cents: 3333, duration_min: 30 },
  ]);
  assert.equal(r.grossCents, 1667);
  assert.equal(r.feeCents, 167);
  assert.equal(r.netCents, 1500);
  // Fee half-cent rounds up: gross 1005c -> fee 101c, net 904c.
  const half = L.sessionEarnings([
    { status: "completed", rate_cents: 1005, duration_min: 60 },
  ]);
  assert.equal(half.feeCents, 101);
  assert.equal(half.netCents, 904);
});

test("sessionEarnings: empty/missing input and missing duration", () => {
  const zero = { completedCount: 0, grossCents: 0, feeCents: 0,
    netCents: 0, pendingCents: 0, requestedCount: 0 };
  assert.deepEqual(L.sessionEarnings([]), zero);
  assert.deepEqual(L.sessionEarnings(null), zero);
  assert.deepEqual(L.sessionEarnings(undefined), zero);
  // Missing duration defaults to a 60-minute session.
  const r = L.sessionEarnings([{ status: "completed", rate_cents: 2500 }]);
  assert.equal(r.grossCents, 2500);
});

test("formatMoney: dollars, commas, cents, negatives, null", () => {
  assert.equal(L.formatMoney(123450), "$1,234.50");
  assert.equal(L.formatMoney(100000000), "$1,000,000.00");
  assert.equal(L.formatMoney(0), "$0.00");
  assert.equal(L.formatMoney(null), "$0.00");
  assert.equal(L.formatMoney(undefined), "$0.00");
  assert.equal(L.formatMoney(NaN), "$0.00");
  assert.equal(L.formatMoney(5), "$0.05");
  assert.equal(L.formatMoney(199), "$1.99");
  assert.equal(L.formatMoney(-1234), "-$12.34");
});

/* ---- matchScoreReal / rankProfiles ---- */

const me = {
  id: "me", level: "college", subjects: ["Calculus", "Physics"],
  languages: ["English", "Telugu"], study_style: "Problem sets together",
  timezone: "America/New_York",
  goals: "Pass calculus exam and improve problem solving",
};

test("matchScoreReal: full overlap scores 100 with reasons", () => {
  const other = {
    id: "other", level: "college", subjects: ["Physics", "Calculus"],
    languages: ["English"], study_style: "Problem sets together",
    timezone: "America/New_York",
    goals: "Prepare for the calculus exam, problem solving practice",
  };
  const m = L.matchScoreReal(me, other);
  assert.equal(m.score, 100);
  assert.ok(m.reasons.some(r => r.includes("Calculus")));
  assert.ok(m.reasons.some(r => /goals/i.test(r) && r.includes("calculus")));
  assert.ok(m.reasons.some(r => r.includes("study style")));
});

test("matchScoreReal: partial and no overlap", () => {
  const partial = L.matchScoreReal(me, {
    level: "high_school", subjects: ["Calculus"], languages: ["Spanish"],
    study_style: "Quiet solo", timezone: "Europe/London",
    goals: "Learn Spanish conversation",
  });
  assert.equal(partial.score, 20); // one shared subject only
  const none = L.matchScoreReal(me, {
    level: "high_school", subjects: ["Latin"], languages: ["Spanish"],
    study_style: "Quiet solo", timezone: "Europe/London",
    goals: "Read ancient poetry",
  });
  assert.equal(none.score, 0);
  assert.deepEqual(none.reasons, []);
  assert.deepEqual(L.matchScoreReal(null, null), { score: 0, reasons: [] });
});

test("matchScoreReal: goal stopwords alone do not count as overlap", () => {
  const m = L.matchScoreReal(
    { goals: "I want help to improve" },
    { goals: "I need help and want to get better" });
  assert.equal(m.score, 0);
  assert.deepEqual(m.reasons, []);
});

test("rankProfiles: sorted best-first and excludes self", () => {
  const ranked = L.rankProfiles(me, [
    { id: "me", subjects: ["Calculus", "Physics"] }, // self, would rank top
    { id: "low", subjects: ["Latin"] },
    { id: "high", level: "college", subjects: ["Calculus"],
      languages: ["English"], study_style: "Problem sets together",
      timezone: "America/New_York", goals: "calculus exam" },
    { id: "mid", subjects: ["Physics"] },
  ]);
  assert.deepEqual(ranked.map(r => r.profile.id), ["high", "mid", "low"]);
  assert.ok(ranked[0].score > ranked[1].score);
  assert.deepEqual(L.rankProfiles(me, null), []);
});

/* ---- Deadlines ---- */

test("deadlineUrgency: bucket boundaries", () => {
  assert.equal(L.deadlineUrgency(-30), "overdue");
  assert.equal(L.deadlineUrgency(-1), "overdue");
  assert.equal(L.deadlineUrgency(0), "today");
  assert.equal(L.deadlineUrgency(1), "soon");
  assert.equal(L.deadlineUrgency(7), "soon");
  assert.equal(L.deadlineUrgency(8), "near");
  assert.equal(L.deadlineUrgency(30), "near");
  assert.equal(L.deadlineUrgency(31), "later");
  assert.equal(L.deadlineUrgency(null), "later");
  assert.equal(L.deadlineUrgency(NaN), "later");
});

test("sortApplications: deadline ascending, nulls/invalid last, no mutation", () => {
  const apps = [
    { id: "none", deadline: null },
    { id: "late", deadline: "2027-03-01" },
    { id: "soon", deadline: "2026-12-15" },
    { id: "bad", deadline: "whenever" },
    { id: "mid", due_date: "2027-01-15" },
    { id: "past", deadline: "2026-11-01" },
  ];
  const sorted = L.sortApplications(apps);
  assert.deepEqual(sorted.slice(0, 4).map(a => a.id),
    ["past", "soon", "mid", "late"]);
  assert.deepEqual(sorted.slice(4).map(a => a.id).sort(), ["bad", "none"]);
  assert.equal(apps[0].id, "none"); // original untouched
  assert.deepEqual(L.sortApplications(null), []);
});

/* ---- authErrorMessage ---- */

test("authErrorMessage: known Supabase errors become friendly", () => {
  assert.match(L.authErrorMessage("Invalid login credentials"),
    /Email or password is incorrect/);
  assert.match(L.authErrorMessage({ message: "Email not confirmed" }),
    /confirm your email/i);
  assert.match(L.authErrorMessage("User already registered"),
    /already exists.*signing in/i);
  assert.match(L.authErrorMessage(
    "Password should be at least 6 characters"), /too weak/i);
  assert.match(L.authErrorMessage("weak password"), /too weak/i);
  assert.match(L.authErrorMessage(
    "Unsupported provider: provider is not enabled"), /Google sign-in/);
  assert.match(L.authErrorMessage("Email rate limit exceeded"),
    /Too many attempts/);
  assert.match(L.authErrorMessage({ message: "Too many requests" }),
    /Too many attempts/);
  assert.match(L.authErrorMessage("Failed to fetch"), /Network problem/);
  assert.match(L.authErrorMessage(new Error("Network request failed")),
    /Network problem/);
});

test("authErrorMessage: unknown passes through, empty gets generic", () => {
  assert.equal(L.authErrorMessage("  Some odd backend error  "),
    "Some odd backend error");
  assert.equal(L.authErrorMessage({ message: "Odd error" }), "Odd error");
  for (const err of [null, undefined, "", "   ", {}, { message: "" }])
    assert.equal(L.authErrorMessage(err),
      "Something went wrong. Please try again.");
});

/* ---- Avatars ---- */

test("initials: first+last, single name, empty", () => {
  assert.equal(L.initials("Ada Lovelace"), "AL");
  assert.equal(L.initials("Mary Jane Watson"), "MW");
  assert.equal(L.initials("  ada   lovelace "), "AL");
  assert.equal(L.initials("Madonna"), "M");
  assert.equal(L.initials(""), "?");
  assert.equal(L.initials(null), "?");
  assert.equal(L.initials(undefined), "?");
});

test("avatarVariant: deterministic a-f, case-insensitive", () => {
  for (const name of ["Ada Lovelace", "Grace Hopper", "Alan Turing", "x"]) {
    const v = L.avatarVariant(name);
    assert.match(v, /^[a-f]$/);
    assert.equal(L.avatarVariant(name), v); // stable across calls
  }
  assert.equal(L.avatarVariant("Ada Lovelace"),
    L.avatarVariant("  ada lovelace "));
  assert.equal(L.avatarVariant(""), "a");
  assert.equal(L.avatarVariant(null), "a");
  const variants = new Set(
    ["Ada", "Grace", "Alan", "Edsger", "Barbara", "Donald", "Radia",
     "Linus", "Margaret", "Katherine"].map(n => L.avatarVariant(n)));
  assert.ok(variants.size > 1, "names spread across variants");
});
