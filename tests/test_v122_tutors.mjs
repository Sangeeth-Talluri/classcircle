// v1.28.0 Tutors & Mentors complete (pillar 5): availability
// calendar + exceptions, slot booking with confirm/decline and
// meeting link or campus place, cancel/reschedule rules, group
// tutoring with DB capacity, session history + notes + rating
// prompt, credential verification with owner review, bundle
// packages and honest commission ledger.
// Safety: minors cannot tutor, minor booking needs guardian
// consent, verified badge only after approval, no anon access.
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
  "supabase/migrations/20261211000022_tutors_mentors.sql");
const doc = read("docs/TUTORS.md");
const seed = read("tools/seed-tutors-demo.sql");
// Monday 2026-12-14 09:00 local.
const NOW = new Date(2026, 11, 14, 9, 0, 0);

test("version 1.28.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.28.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.28.0"),
    refs.join(","));
  assert.ok(app.includes("v1.28.0"));
});

test("pillar 5 shipped honestly, remaining gaps named", () => {
  const p5 = L.PILLARS.find((p) => p.n === 5);
  assert.equal(p5.status, "shipped");
  assert.match(p5.shipped, /weekly availability/);
  assert.match(p5.shipped, /group tutoring with DB capacity/);
  assert.match(p5.shipped, /credential verification with owner review/);
  assert.match(p5.missing, /Payments live/);
  assert.match(p5.missing, /built-in video/);
  assert.match(p5.missing, /background checks/);
  assert.deepEqual(L.pillarSummary(),
    { shipped: 11, partial: 1, missing: 0 });
  const row = L.FEATURE_MATRIX.find(
    (r) => /Tutors & mentors \(availability/.test(r.feature));
  assert.ok(row && /never paywalled/.test(row.free));
});

test("availability validation: weekday, order, minimum window", () => {
  assert.ok(L.validateAvailability(
    { weekday: 1, start_time: "16:00", end_time: "18:00" }).ok);
  assert.ok(!L.validateAvailability(
    { weekday: 7, start_time: "16:00", end_time: "18:00" }).ok);
  assert.ok(!L.validateAvailability(
    { weekday: 1, start_time: "18:00", end_time: "16:00" }).ok);
  assert.ok(!L.validateAvailability(
    { weekday: 1, start_time: "16:00", end_time: "16:15" }).ok);
  assert.ok(L.validateAvailabilityException(
    { exception_date: "2026-12-25", kind: "unavailable" }).ok);
  assert.ok(!L.validateAvailabilityException(
    { exception_date: "2026-12-25", kind: "extra" }).ok);
  assert.ok(L.validateAvailabilityException(
    { exception_date: "2026-12-20", kind: "extra",
      start_time: "14:00", end_time: "16:00" }).ok);
});

test("open slots: weekly windows, exceptions, bookings, past", () => {
  const windows = [
    { id: "a1", weekday: 1, start_time: "16:00", end_time: "18:00",
      active: true },
    { id: "a2", weekday: 3, start_time: "16:00", end_time: "17:00",
      active: true },
    { id: "a3", weekday: 1, start_time: "09:00", end_time: "10:00",
      active: false }
  ];
  const slots = L.openSlots(windows, [], [], NOW, { days: 7 });
  assert.deepEqual(slots.map((s) => s.availabilityId),
    ["a1", "a1", "a2"]);
  assert.equal(new Date(slots[0].start).getHours(), 16);
  // Whole-day unavailable exception removes Monday entirely.
  const out = L.openSlots(windows,
    [{ exception_date: "2026-12-14", kind: "unavailable" }],
    [], NOW, { days: 7 });
  assert.deepEqual(out.map((s) => s.availabilityId), ["a2"]);
  // Part-day block + extra hours on Sunday.
  const mixed = L.openSlots(windows, [
    { exception_date: "2026-12-14", kind: "unavailable",
      start_time: "16:00", end_time: "17:00" },
    { exception_date: "2026-12-20", kind: "extra",
      start_time: "14:00", end_time: "16:00" }
  ], [], NOW, { days: 7 });
  assert.equal(mixed.length, 4); // Mon 17:00, Wed, Sun 14:00+15:00
  // A requested booking hides its slot; 30-min stepping doubles.
  const booked = L.openSlots(windows, [], [
    { status: "requested",
      proposed_time: slots[0].start, duration_min: 60 }
  ], NOW, { days: 7 });
  assert.equal(booked.length, 2);
  const half = L.openSlots(windows, [], [], NOW,
    { days: 1, durationMin: 30 });
  assert.equal(half.length, 4);
  // Past slots today are gone.
  const late = L.openSlots(windows, [], [],
    new Date(2026, 11, 14, 17, 30), { days: 1 });
  assert.equal(late.length, 0);
});

test("meeting details: https link or campus place, never fake video", () => {
  assert.ok(L.validateMeetingDetails(
    { meeting_url: "https://meet.example.com/room" }).ok);
  assert.equal(L.validateMeetingDetails(
    { meeting_url: "https://meet.example.com/room" }).locationKind,
    "online");
  assert.ok(L.validateMeetingDetails(
    { location_label: "Library, main floor" }).ok);
  assert.ok(!L.validateMeetingDetails({}).ok);
  assert.ok(!L.validateMeetingDetails(
    { meeting_url: "http://meet.example.com/room" }).ok);
  assert.ok(!L.validateMeetingDetails(
    { location_label: "text me at 555-123-4567" }).ok);
  assert.ok(L.isHttpsMeetingUrl("https://zoom.us/j/123"));
  assert.ok(!L.isHttpsMeetingUrl("zoom.us/j/123"));
});

test("cancel/reschedule rules mirror the DB guard", () => {
  const soon = { status: "accepted",
    proposed_time: new Date(NOW.getTime() + 3600000).toISOString() };
  const later = { status: "accepted", reschedule_count: 0,
    proposed_time: new Date(NOW.getTime() + 72 * 3600000).toISOString() };
  assert.equal(L.bookingCancelState(soon, NOW).late, true);
  assert.equal(L.bookingCancelState(later, NOW).late, false);
  assert.ok(!L.bookingCancelState({ status: "completed" }, NOW).ok);
  assert.ok(L.bookingRescheduleState(later, NOW).ok);
  assert.ok(!L.bookingRescheduleState(soon, NOW).ok);
  assert.ok(!L.bookingRescheduleState(
    Object.assign({}, later, { reschedule_count: 2 }), NOW).ok);
  assert.equal(L.BOOKING_RULES.rescheduleNoticeHours, 12);
  assert.equal(L.BOOKING_RULES.maxReschedules, 2);
});

test("group sessions: validation and seat state", () => {
  const future = new Date(NOW.getTime() + 86400000).toISOString();
  assert.ok(L.validateGroupSession({
    subject: "CS", topic: "Recursion together", starts_at: future,
    capacity: 6, price_per_seat_cents: 1000,
    meeting_url: "https://meet.example.com/x" }, NOW).ok);
  assert.ok(!L.validateGroupSession({
    subject: "CS", topic: "Recursion together", starts_at: future,
    capacity: 31, price_per_seat_cents: 1000,
    meeting_url: "https://meet.example.com/x" }, NOW).ok);
  assert.ok(!L.validateGroupSession({
    subject: "CS", topic: "Recursion together",
    starts_at: NOW.toISOString(), capacity: 6,
    price_per_seat_cents: 1000,
    location_label: "Library" }, NOW).ok);
  const g = { status: "published", starts_at: future,
              capacity: 6, seats_taken: 6 };
  assert.equal(L.groupSeatState(g, null, NOW).full, true);
  assert.equal(L.groupSeatState(g, null, NOW).canJoin, false);
  const open = Object.assign({}, g, { seats_taken: 2 });
  assert.equal(L.groupSeatState(open, null, NOW).left, 4);
  assert.ok(L.groupSeatState(open, null, NOW).canJoin);
  assert.equal(L.groupSeatState(open, { status: "joined" }, NOW).label,
    "Seat reserved");
});

test("pricing/packages: hourly, bundle saving, 10/5 commission", () => {
  const packs = [{ id: "p1", title: "4-pack", sessions_count: 4,
                   price_cents: 8000, active: true }];
  const free = L.tutorPricing(2500, packs, { plan: "free" });
  assert.equal(free.hourly.feePct, 10);
  assert.equal(free.hourly.netCents, 2250);
  assert.equal(free.packages[0].perSessionCents, 2000);
  assert.equal(free.packages[0].savingPct, 20);
  assert.match(free.note, /no payment moves/);
  const pro = L.tutorPricing(2500, packs,
    { plan: "pro", plan_expires: null });
  assert.equal(pro.hourly.feePct, 5);
  assert.equal(pro.packages[0].split.netCents, 7600);
  assert.ok(L.validateTutorPackage(
    { title: "Pack", sessions_count: 4, price_cents: 8000 }).ok);
  assert.ok(!L.validateTutorPackage(
    { title: "Pack", sessions_count: 21, price_cents: 8000 }).ok);
});

test("verification badge honesty: approved only", () => {
  assert.equal(L.verificationBadge({ credential_verified: true }).label,
    "Verified credentials");
  assert.equal(L.verificationBadge({}).label,
    "Credentials not verified yet");
  assert.equal(L.verificationBadge({}, "pending").label,
    "Credential review pending");
  assert.equal(L.verificationBadge({}, "rejected").label,
    "Credentials not approved yet");
  assert.ok(!app.includes("Verification pending"));
  assert.ok(L.validateVerification(
    { qualification: "BSc Maths", institution: "GSU" }).ok);
  assert.ok(!L.validateVerification({ qualification: "x" }).ok);
});

test("session history: upcoming/past, notes and rating prompts", () => {
  const sessions = [
    { id: "s1", student_id: "me", tutor_id: "t1", subject: "Maths",
      status: "accepted",
      proposed_time: new Date(NOW.getTime() + 86400000).toISOString(),
      location_label: "Library" },
    { id: "s2", student_id: "me", tutor_id: "t1", subject: "Maths",
      status: "completed",
      proposed_time: new Date(NOW.getTime() - 86400000).toISOString() },
    { id: "s3", student_id: "other", tutor_id: "me", subject: "CS",
      status: "completed", tutor_notes: "done",
      proposed_time: new Date(NOW.getTime() - 2 * 86400000).toISOString() }
  ];
  const h = L.sessionHistory(sessions, "me", NOW, []);
  assert.deepEqual(h.upcoming.map((s) => s.id), ["s1"]);
  assert.deepEqual(h.past.map((s) => s.id), ["s2", "s3"]);
  assert.equal(h.past[0].needsRating, true);
  assert.equal(h.past[0].needsNotes, true);
  assert.equal(h.past[1].asTutor, true);
  assert.equal(h.past[1].needsNotes, false);
  const rated = L.sessionHistory(sessions, "me", NOW, ["s2"]);
  assert.equal(rated.past[0].needsRating, false);
});

test("ledger: 1:1 + group seats, commission, no money moves", () => {
  const ledger = L.tutorLedger([
    { status: "completed", rate_cents: 2500, duration_min: 60 },
    { status: "accepted", rate_cents: 2500, duration_min: 60 }
  ], [
    { status: "completed", seats_taken: 3, price_per_seat_cents: 800 },
    { status: "published", seats_taken: 2, price_per_seat_cents: 1000 }
  ], { plan: "free" });
  assert.equal(ledger.grossCents, 2500 + 2400);
  assert.equal(ledger.feeCents, 490);
  assert.equal(ledger.netCents, 4410);
  assert.equal(ledger.pendingCents, 2500 + 2000);
  assert.match(ledger.note, /no money has moved/);
});

test("reminders: sessions, group sessions, rating prompt", () => {
  const today = "2026-12-14";
  const out = L.buildReminders({
    profile: { id: "me", role: "student", level: "college" },
    sessionRequests: [
      { id: "s1", student_id: "me", subject: "Maths",
        status: "accepted", proposed_time: "2026-12-15T16:00:00Z" },
      { id: "s2", student_id: "me", subject: "Chemistry",
        status: "completed", proposed_time: "2026-12-12T16:00:00Z" }
    ],
    groupSessions: [
      { id: "g1", topic: "Recursion", status: "published",
        starts_at: "2026-12-15T18:00:00Z", seats_taken: 2, capacity: 6 }
    ],
    ratedSessionIds: []
  }, {}, today);
  const keys = out.map((r) => r.key);
  assert.ok(keys.some((k) => k.startsWith("session:s1")));
  assert.ok(keys.some((k) => k.startsWith("group-session:g1")));
  assert.ok(keys.some((k) => k.startsWith("rate-session:s2")));
  assert.ok(out.every((r) => r.route !== "dashboard" ||
    !String(r.key).startsWith("session:")));
});

test("migration 22: RLS, no anon, minors, capacity, badge triggers", () => {
  for (const table of ["tutor_availability",
      "tutor_availability_exceptions", "tutor_packages",
      "group_tutoring_sessions", "group_tutoring_joins",
      "tutor_verifications"]) {
    assert.ok(migration.includes(
      "alter table public." + table + " enable row level security") ||
      migration.includes("alter table public." + table +
        "\n  enable row level security"), table);
    assert.ok(new RegExp("revoke all on public\\." + table +
      "\\s+from anon, authenticated").test(migration), table);
    assert.ok(!new RegExp("grant [^;]*on public\\." + table +
      " to anon").test(migration), table + " no anon grant");
  }
  // Minors cannot tutor; minor booking needs guardian consent.
  assert.match(migration, /where not r\.is_minor/);
  assert.match(migration, /not s\.is_minor or s\.guardian_consent/);
  assert.match(migration, /Minors cannot tutor/);
  // Booking guard: transitions, meeting place, double-booking.
  assert.match(migration, /guard_session_booking/);
  assert.match(migration, /only the tutor confirms a booking/);
  assert.match(migration, /add an https meeting link or a campus location/);
  assert.match(migration, /overlaps another confirmed session/);
  assert.match(migration, /decline_overlapping_requests/);
  assert.match(migration, /late_cancel/);
  assert.match(migration, /reschedule at least 12 hours/);
  // Group capacity under row lock + maintained count.
  assert.match(migration, /guard_group_capacity/);
  assert.match(migration, /for update/);
  assert.match(migration, /this group session is full/);
  assert.match(migration, /sync_group_seats/);
  // Verification: owner-only approval flips badge; private bucket.
  assert.match(migration, /guard_tutor_verification/);
  assert.match(migration, /private\.is_owner\(\)/);
  assert.match(migration, /sync_tutor_verified/);
  assert.match(migration, /credential_verified/);
  assert.match(migration, /'tutor-credentials', 'tutor-credentials', false/);
  assert.match(migration, /storage\.foldername\(name\)/);
  // Indexes.
  assert.match(migration, /tutor_availability_tutor_idx/);
  assert.match(migration, /group_sessions_starts_idx/);
  assert.match(migration, /tutor_verifications_status_idx/);
});

test("UI + API wiring: booking, group, verification, admin queue", () => {
  for (const needle of ["See open slots &amp; book", "Next open slot",
      "Group tutoring", "Reserve a seat", "My sessions",
      "Weekly availability", "exception day", "Bundle packages",
      "Credential verification", "Verified credentials",
      "Tutor credential review", "How tutor pricing works",
      "no money moves", "data-book-confirm", "data-book-rate",
      "data-group-join", "sessionHistoryHtml", "wireSessionActions"]) {
    assert.ok(app.includes(needle), needle);
  }
  for (const fn of ["listAvailability", "saveAvailability",
      "listAvailabilityExceptions", "updateSessionBooking",
      "listGroupSessions", "joinGroupSession", "leaveGroupSession",
      "listTutorPackages", "submitTutorVerification",
      "listTutorVerifications", "reviewTutorVerification",
      "credentialSignedUrl"]) {
    assert.ok(api.includes(fn + ":"), fn);
  }
  assert.ok(api.includes('"tutor-credentials"'));
  assert.match(doc, /Minors cannot tutor/);
  assert.match(doc, /no money moves/i);
  assert.match(seed, /is_demo/);
  assert.match(seed, /group_tutoring_sessions/);
  assert.match(seed, /tutor_verifications/);
});
