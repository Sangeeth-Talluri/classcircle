// v1.9.0: Marketplace v2 — taxonomy, wanted board, favorites, bundles.
// Run: node --test tests/test_v19_marketplace.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const mig13 = read("supabase/migrations/20261210000013_marketplace_v2.sql");
const doc = read("docs/MARKETPLACE.md");
const app = read("assets/js/app.js");
const api = read("assets/js/api.js");

test("taxonomy: 24 types across Learn/Services/Stuff, no banned types", () => {
  assert.equal(L.MARKETPLACE_TYPES.length, 24);
  const cats = Object.values(L.MARKETPLACE_CATEGORIES).flat();
  assert.deepEqual([...cats].sort(), [...L.MARKETPLACE_TYPES].sort());
  for (const banned of ["completed_assignment", "exam_answers",
    "meal_swipe", "ticket_scalping", "ghostwriting"])
    assert.ok(!L.MARKETPLACE_TYPES.includes(banned), banned);
  assert.equal(L.marketplaceCategory("tutoring_pack"), "learn");
  assert.equal(L.marketplaceCategory("resume_review"), "services");
  assert.equal(L.marketplaceCategory("bike_scooter"), "stuff");
  assert.equal(L.marketplaceCategory("exam_answers"), "");
});

test("category counts + search filters (category/price/format/free/favorites)", () => {
  const listings = [
    { id: "1", listing_type: "tutoring", price_cents: 2000, format: "online",
      title: "Calc help", subject: "Mathematics", college: "GSU" },
    { id: "2", listing_type: "resume_review", price_cents: 1500,
      format: "online", title: "Resume", subject: "Career", college: "GSU" },
    { id: "3", listing_type: "free_giveaway", price_cents: 0,
      format: "on_campus", title: "Free chair", subject: "Dorm", college: "GSU" },
    { id: "4", listing_type: "furniture", price_cents: 4500,
      format: "on_campus", title: "Fridge", subject: "Dorm", college: "GSU" },
  ];
  assert.deepEqual(L.marketplaceCategoryCounts(listings),
    { learn: 1, services: 1, stuff: 2, free: 1, total: 4 });
  assert.equal(L.marketplaceSearch(listings, { category: "services" }).length, 1);
  assert.equal(L.marketplaceSearch(listings, { freeOnly: true }).length, 1);
  assert.equal(L.marketplaceSearch(listings, { maxPriceCents: 2000 }).length, 3);
  assert.equal(L.marketplaceSearch(listings, { format: "on_campus" }).length, 2);
  assert.equal(L.marketplaceSearch(listings,
    { favoriteIds: ["2", "4"] }).length, 2);
  assert.equal(L.marketplaceSearch(listings, { query: "resume" }).length, 1);
});

test("bundle validation: pack sessions only for tutoring_pack, 2-20", () => {
  const base = { college: "GSU", subject: "Math", title: "Pack",
    description: "x", priceCents: 7000, format: "both",
    ownWorkAttested: true, integrityAttested: true };
  assert.ok(L.validateMarketplaceListing(
    { ...base, listingType: "tutoring_pack", packSessions: 4 }).ok);
  assert.ok(!L.validateMarketplaceListing(
    { ...base, listingType: "tutoring_pack", packSessions: 1 }).ok);
  assert.ok(!L.validateMarketplaceListing(
    { ...base, listingType: "notes", packSessions: 4 }).ok);
  assert.ok(L.validateMarketplaceListing(
    { ...base, listingType: "music_lessons" }).ok);
});

test("migration 13: taxonomy, wanted, favorites, RLS, minors gates, seeds", () => {
  for (const t of L.MARKETPLACE_TYPES)
    assert.ok(mig13.includes("'" + t + "'"), t);
  assert.match(mig13, /sync_marketplace_category/);
  assert.match(mig13, /create table public\.marketplace_wanted /);
  assert.match(mig13, /create table public\.marketplace_wanted_responses/);
  assert.match(mig13, /create table public\.marketplace_favorites/);
  assert.equal((mig13.match(/enable row level security/g) || []).length, 3);
  assert.match(mig13, /not f\.is_minor or f\.guardian_consent/);
  assert.match(mig13, /not b\.is_minor or s\.verified_student/);
  assert.match(mig13, /pack_sessions between 2 and 20/);
  assert.ok((mig13.match(/\(sample\)/g) || []).length >= 15);
  assert.ok(!/meal_swipe|exam_answers'/.test(
    mig13.replace(/--.*$/gm, "")));
});

test("docs: category map with explicit exclusions", () => {
  for (const word of ["Learn", "Services", "Stuff", "Wanted board",
    "meal-swipe", "completed assignments", "ticket scalping"])
    assert.ok(doc.toLowerCase().includes(word.toLowerCase()), word);
});

test("UI: landing tiles, how-it-works, wanted, favorites, storefront", () => {
  for (const marker of ["Buy help. Sell what you know", "mp-tiles",
    "How it works", "Wanted board", "data-mp-fav", "Recently viewed",
    "vSeller", "seller: vSeller", "What sellers keep",
    "Trust &amp; safety", "mp-maxprice", "mp-fav-filter"])
    assert.ok(app.includes(marker), marker);
  for (const fn of ["listWanted", "createWanted", "respondWanted",
    "myFavorites", "addFavorite", "removeFavorite"])
    assert.ok(api.includes(fn), fn);
});
