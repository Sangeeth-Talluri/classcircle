// v1.29.0 Marketplace extras (pillar 11 complete): rentals,
// adults-only roommate discovery, curated student deals,
// adults-only accommodation, Pro seller analytics + points-based
// featured listings. Honesty: no money moves, deposits are
// labels, deals are curated links (none sponsored), analytics
// count real events only.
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
  "supabase/migrations/20261211000027_marketplace_extras.sql");
const doc = read("docs/MARKETPLACE.md");
const seed = read("tools/seed-extras-demo.sql");
const dealsDs = JSON.parse(read("data/deals.json"));
const HS = { role: "student", level: "high_school" };
const COLLEGE = { role: "student", level: "college",
  school: "Georgia State University", verified_student: true };
const MINOR = { role: "student", level: "college", is_minor: true };

test("version 1.29.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.29.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.29.0"),
    refs.join(","));
  assert.ok(app.includes("v1.29.0"));
  assert.ok(index.includes('data-route="marketplace-extras"'));
});

test("pillar 11 shipped honestly, payments gap named", () => {
  const p11 = L.PILLARS.find((p) => p.n === 11);
  assert.equal(p11.status, "shipped");
  assert.match(p11.shipped, /rentals with deposit labels/);
  assert.match(p11.shipped, /adults-only roommate discovery/);
  assert.match(p11.shipped, /curated student deals/);
  assert.match(p11.shipped, /Pro seller analytics/);
  assert.match(p11.missing, /no money moves today/);
  assert.deepEqual(L.pillarSummary(),
    { shipped: 12, partial: 0, missing: 0 });
  const row = L.FEATURE_MATRIX.find(
    (r) => /Seller analytics/.test(r.feature));
  assert.ok(row && /my_seller_analytics/.test(row.gate));
});

test("persona: extras in nav/door for all, ask routing", () => {
  for (const p of [null, HS, COLLEGE,
                   { role: "tutor", level: "college" },
                   { role: "alumni", level: "college" }])
    assert.ok(L.navShows(p, "marketplace-extras"), JSON.stringify(p));
  assert.equal(L.doorForRoute("marketplace-extras"), "explore");
  assert.ok(L.doorItems(COLLEGE, "explore")
    .some((i) => i.route === "marketplace-extras"));
  for (const q of ["rent a calculator", "find a roommate",
                   "sublet near campus", "student discount",
                   "seller analytics"])
    assert.equal(L.askRoute(q, COLLEGE).route,
      "marketplace-extras", q);
});

test("adults-only gate: minors and HS excluded, adults in", () => {
  assert.ok(L.extrasAdultGate(COLLEGE).ok);
  assert.equal(L.extrasAdultGate(MINOR).reason, "minor");
  assert.equal(L.extrasAdultGate(HS).reason, "high_school");
  assert.ok(!L.extrasAdultGate(null).ok);
  assert.match(app, /Minors are excluded entirely/);
  assert.match(app, /adults-only/);
});

test("rentals: validation, quote math, deposit honesty", () => {
  const good = { kind: "calculator",
    college: "Georgia State University", title: "TI-84 Plus",
    description: "Fresh batteries.", price_cents: 500,
    period: "week", deposit_cents: 4000,
    avail_from: "2026-12-12", avail_to: "2027-02-01",
    own_item_attested: true };
  assert.ok(L.validateRentalListing(good, COLLEGE).ok);
  assert.ok(!L.validateRentalListing(
    { ...good, own_item_attested: false }, COLLEGE).ok);
  assert.ok(!L.validateRentalListing(good, MINOR).ok);
  assert.ok(!L.validateRentalListing(
    { ...good, description: "mail me a@b.com" }, COLLEGE).ok);
  assert.ok(!L.validateRentalListing(
    { ...good, avail_to: "2026-12-01" }, COLLEGE).ok);
  const q = L.rentalQuote(good, "2026-12-12", "2026-12-26");
  assert.deepEqual([q.units, q.rentCents, q.depositCents,
    q.totalDueCents], [2, 1000, 4000, 5000]);
  assert.equal(L.rentalQuote({ ...good, period: "day" },
    "2026-12-12", "2026-12-15").units, 3);
  assert.equal(L.rentalQuote({ ...good, period: "semester" },
    "2026-12-12", "2027-04-01").units, 1);
  assert.ok(L.validateRentalRequest(
    { start_date: "2026-12-13", end_date: "2026-12-20" }, good).ok);
  assert.ok(!L.validateRentalRequest(
    { start_date: "2026-12-01", end_date: "2026-12-20" }, good).ok);
});

test("rentals: two-sided return flow + ledger excludes deposit", () => {
  assert.ok(L.rentalCanTransition("owner", "requested", "accepted"));
  assert.ok(L.rentalCanTransition("owner", "accepted", "active"));
  assert.ok(L.rentalCanTransition("renter", "active", "returned"));
  assert.ok(L.rentalCanTransition("owner", "returned", "completed"));
  assert.ok(!L.rentalCanTransition("renter", "returned", "completed"));
  assert.ok(!L.rentalCanTransition("owner", "active", "completed"));
  const ledger = L.rentalLedger([
    { status: "completed", rent_cents: 1000, deposit_cents: 4000 },
    { status: "active", rent_cents: 500, deposit_cents: 4000 }
  ], COLLEGE);
  assert.equal(ledger.completed, 1);
  assert.equal(ledger.grossCents, 1000);
  assert.equal(ledger.sellerCents, 900);
  assert.match(ledger.note, /Deposits are refundable/);
});

test("roommates: validation, no address, preference match", () => {
  const good = { college: "Georgia State University",
    budget_min_cents: 60000, budget_max_cents: 85000,
    move_in: "2027-01-15", sleep_schedule: "early",
    cleanliness: "tidy", guests: "rarely", study_at_home: true,
    about: "Quiet weeknights." };
  assert.ok(L.validateRoommateProfile(good, COLLEGE).ok);
  assert.ok(!L.validateRoommateProfile(good, MINOR).ok);
  assert.ok(!L.validateRoommateProfile(
    { ...good, about: "I live at 123 Main Street" }, COLLEGE).ok);
  assert.ok(!L.validateRoommateProfile(
    { ...good, budget_max_cents: 100 }, COLLEGE).ok);
  const m = L.roommateMatch(good, { ...good });
  assert.equal(m.score, 100);
  assert.ok(m.reasons.includes("Same college"));
  const ranked = L.rankRoommates(good, [
    { college: "Elsewhere", budget_min_cents: 0,
      budget_max_cents: 100 },
    { ...good }]);
  assert.equal(ranked[0].match.score, 100);
  assert.ok(L.containsStreetAddress("45 College Ave"));
  assert.ok(!L.containsStreetAddress("Near campus — north side"));
});

test("deals: curated, official links, none sponsored, labels", () => {
  assert.ok(dealsDs.deals.length >= 15);
  const cats = new Set(dealsDs.deals.map((d) => d.category));
  for (const c of ["software", "tech", "transport", "food"])
    assert.ok(cats.has(c), c);
  for (const d of dealsDs.deals) {
    assert.ok(L.validateDeal(d).ok, d.id);
    assert.equal(d.sponsored, false, d.id);
    assert.equal(d.sponsor, null, d.id);
    assert.match(L.dealLabel(d), /Curated — verify on the provider/);
    assert.ok(!/coupon code|promo code/i.test(
      d.title + d.benefit), d.id);
  }
  assert.match(L.dealLabel({ sponsored: true, sponsor: "Acme" }),
    /Sponsored by Acme/);
  assert.ok(!L.validateDeal({ id: "x", provider: "X", title: "X",
    category: "software", url: "https://x.example",
    expiryLabel: "soon", sponsored: true }).ok);
  assert.ok(L.filterDeals(dealsDs.deals,
    { category: "transport" }).length >= 1);
  assert.ok(L.filterDeals(dealsDs.deals, { query: "github" })
    .some((d) => d.id === "github-student-pack"));
});

test("accommodation: verified adult poster, coarse area, scam flags", () => {
  const good = { kind: "sublet",
    college: "Georgia State University",
    area_label: "Near campus — north side", price_cents: 75000,
    avail_from: "2027-01-01", avail_to: "2027-05-01",
    description: "Furnished room, shared kitchen.",
    right_to_list_attested: true };
  assert.ok(L.validateAccommodation(good, COLLEGE).ok);
  assert.ok(!L.validateAccommodation(good, MINOR).ok);
  assert.ok(!L.validateAccommodation(good,
    { ...COLLEGE, verified_student: false }).ok);
  assert.ok(!L.validateAccommodation(
    { ...good, area_label: "123 Main Street" }, COLLEGE).ok);
  assert.ok(!L.validateAccommodation(
    { ...good, right_to_list_attested: false }, COLLEGE).ok);
  assert.ok(L.accommodationScamFlags(
    { price_cents: 10000, description: "wire deposit now" },
    80000).length >= 2);
  assert.equal(L.accommodationScamFlags(good, 80000).length, 0);
  assert.ok(L.SCAM_SAFETY_TIPS.length >= 4);
  assert.match(app, /Never pay a deposit|never pay/i);
});

test("analytics: real events, honest null conversion, featured", () => {
  const out = L.sellerAnalytics(
    [{ id: "a", title: "Notes" }, { id: "b", title: "Guide" }],
    [{ listing_id: "a" }, { listing_id: "a" },
     { listing_id: "a" }, { listing_id: "a" }],
    [{ listing_id: "a", status: "completed" },
     { listing_id: "a", status: "requested" }]);
  const a = out.rows.find((r) => r.listingId === "a");
  assert.deepEqual([a.views, a.requests, a.completed,
    a.conversionPct, a.viewToRequestPct], [4, 2, 1, 50, 50]);
  const b = out.rows.find((r) => r.listingId === "b");
  assert.equal(b.conversionPct, null);
  assert.match(out.note, /real recorded events only/);
  assert.equal(L.FEATURED_POINTS_COST, 50);
  assert.ok(L.featuredState(
    { status: "active", ends_at: "2027-01-01" },
    "2026-12-11").active);
  assert.match(L.featuredState(
    { status: "active", ends_at: "2027-01-01" },
    "2026-12-11").label, /not paid placement/);
  const sorted = L.sortWithFeatured([
    { id: "cheap", college: "GSU", price_cents: 100 },
    { id: "boosted", college: "GSU", price_cents: 900 },
    { id: "other", college: "Elsewhere", price_cents: 50 }
  ], ["boosted"], "GSU");
  assert.equal(sorted[0].id, "boosted");
  assert.equal(sorted[2].id, "other");
});

test("migration: adults-only RLS, no anon, triggers, capacity", () => {
  for (const t of ["rental_listings", "rental_requests",
                   "roommate_profiles", "roommate_interests",
                   "accommodation_listings",
                   "accommodation_interests", "extras_reports",
                   "saved_deals", "marketplace_listing_views",
                   "featured_listings"])
    assert.ok(new RegExp(
      `alter table public\\.${t}\\s+enable row level security`)
      .test(migration), t);
  assert.ok(!/grant[^;]*\bto anon\b/.test(migration),
    "no anon grants in migration 27");
  assert.match(migration, /is_adult_viewer/);
  assert.match(migration, /verified_student/);
  assert.match(migration, /right_to_list_attested/);
  assert.match(migration, /rental_transition_guard/);
  assert.match(migration, /item already rented for those dates/);
  assert.match(migration, /rent must equal the listing quote/);
  assert.match(migration, /my_seller_analytics/);
  assert.match(migration, /plan in \('pro', 'founding'\)/);
  assert.match(migration, /featured_capacity_guard/);
  assert.match(migration, /points_spent = 50/);
  assert.match(migration, /unique \(listing_id, viewer_id, view_day\)/);
  assert.ok(!/exact_address|street_address|home_address/
    .test(migration), "no address column");
});

test("api + app wiring for every extras surface", () => {
  for (const fn of ["listRentals", "requestRental",
                    "listRoommates", "sendRoommateInterest",
                    "listAccommodation",
                    "sendAccommodationInterest", "reportExtras",
                    "mySavedDeals", "recordListingView",
                    "sellerAnalytics", "featureListing"])
    assert.ok(api.includes(fn + ":"), fn);
  for (const s of ["vMarketplaceExtras", "EXTRAS_TABS",
                   "Stay scam-safe", "Featured — points boost",
                   "verify on the provider",
                   "Refundable deposit"])
    assert.ok(app.toLowerCase().includes(s.toLowerCase()), s);
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(app),
    "no emoji UI in app.js");
});

test("docs + seed honesty", () => {
  assert.match(doc, /Marketplace extras \(v1\.27\.0,/);
  assert.match(doc, /adults-only/i);
  assert.match(doc, /none sponsored/i);
  assert.match(seed, /is_sample/);
  assert.match(seed, /never real students or real rooms/);
});
