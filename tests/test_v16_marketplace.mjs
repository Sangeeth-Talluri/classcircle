// v1.6.0 workstream 1: same-college course marketplace.
// Run: node --test tests/test_v16_marketplace.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const L = require("../assets/js/logic.js");
const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const mig9 = read("supabase/migrations/20261210000009_marketplace.sql");
const api = read("assets/js/api.js");
const app = read("assets/js/app.js");
const index = read("index.html");

test("commissionSplit: 90/10, rounding, gross = platform + seller", () => {
  assert.deepEqual(L.commissionSplit(2000),
    { gross: 2000, platform: 200, seller: 1800 });
  assert.deepEqual(L.commissionSplit(0),
    { gross: 0, platform: 0, seller: 0 });
  // Odd cents round the platform share; seller keeps the remainder.
  assert.deepEqual(L.commissionSplit(999),
    { gross: 999, platform: 100, seller: 899 });
  assert.deepEqual(L.commissionSplit(5),
    { gross: 5, platform: 1, seller: 4 });
  assert.deepEqual(L.commissionSplit(1),
    { gross: 1, platform: 0, seller: 1 });
  for (const p of [0, 1, 7, 123, 4999, 50000]) {
    const s = L.commissionSplit(p);
    assert.equal(s.platform + s.seller, s.gross, `split sums at ${p}`);
    assert.equal(s.platform, Math.round(p * L.PLATFORM_FEE_RATE));
  }
  // Invalid input is free, never negative money.
  assert.deepEqual(L.commissionSplit(-500),
    { gross: 0, platform: 0, seller: 0 });
  assert.deepEqual(L.commissionSplit("nope"),
    { gross: 0, platform: 0, seller: 0 });
  assert.equal(L.formatPrice(0), "Free");
  assert.equal(L.formatPrice(2000), "$20.00");
});

const goodListing = {
  college: "Georgia State University",
  courseCode: "MATH 2211",
  subject: "Mathematics",
  title: "Calculus I weekly tutoring",
  description: "Work through problem sets together, step by step.",
  listingType: "tutoring",
  priceCents: 2000,
  format: "both",
  ownWorkAttested: true,
  integrityAttested: true,
};

test("validateMarketplaceListing: happy path + snake_case aliases", () => {
  assert.equal(L.validateMarketplaceListing(goodListing).ok, true);
  assert.equal(L.validateMarketplaceListing({
    college: "Spelman College", course_code: "CHEM 111",
    subject: "Chemistry", title: "Gen Chem sessions",
    description: "Small-group problem solving.",
    listing_type: "notes", price_cents: 0, format: "online",
    own_work_attested: true, integrity_attested: true,
  }).ok, true, "free listing with snake_case keys validates");
});

test("validateMarketplaceListing: integrity attestations required", () => {
  for (const patch of [{ ownWorkAttested: false },
                       { integrityAttested: false },
                       { ownWorkAttested: undefined, integrityAttested: undefined }]) {
    const v = L.validateMarketplaceListing({ ...goodListing, ...patch });
    assert.equal(v.ok, false, JSON.stringify(patch));
  }
  const v = L.validateMarketplaceListing(
    { ...goodListing, integrityAttested: false });
  assert.match(v.errors.integrityAttested, /not complete/i);
});

test("validateMarketplaceListing: price bounds + banned types", () => {
  for (const priceCents of [-1, 50001, 19.99, "20", null]) {
    const v = L.validateMarketplaceListing({ ...goodListing, priceCents });
    assert.equal(v.ok, false, `price ${priceCents} rejected`);
    assert.ok(v.errors.priceCents);
  }
  assert.equal(L.validateMarketplaceListing(
    { ...goodListing, priceCents: 50000 }).ok, true, "$500 cap inclusive");
  for (const listingType of ["completed_assignment", "exam_answers",
                             "homework", "", undefined]) {
    const v = L.validateMarketplaceListing({ ...goodListing, listingType });
    assert.equal(v.ok, false, `type ${listingType} rejected`);
    assert.match(v.errors.listingType, /cannot be sold/i);
  }
  for (const listingType of L.MARKETPLACE_TYPES)
    assert.equal(L.validateMarketplaceListing(
      { ...goodListing, listingType,
        priceCents: listingType === "free_giveaway" ? 0 : goodListing.priceCents }
    ).ok, true, listingType);
  // Contact details are a side channel; rejected like past questions.
  const v = L.validateMarketplaceListing(
    { ...goodListing, description: "Email me at a@b.com to buy" });
  assert.equal(v.ok, false);
  assert.ok(v.errors.description);
});

test("marketplaceSort: same-college first, then price, no mutation", () => {
  const rows = [
    { id: "a", college: "Other University", price_cents: 0,
      created_at: "2026-12-10T00:00:00Z" },
    { id: "b", college: "Georgia State University", price_cents: 3000,
      created_at: "2026-12-09T00:00:00Z" },
    { id: "c", college: "georgia state university", price_cents: 1000,
      created_at: "2026-12-08T00:00:00Z" },
    { id: "d", college: "Other University", price_cents: 500,
      created_at: "2026-12-10T00:00:00Z" },
  ];
  const sorted = L.marketplaceSort(rows, "Georgia State University");
  assert.deepEqual(sorted.map((r) => r.id), ["c", "b", "a", "d"],
    "same college (case-insensitive) first, cheapest first inside");
  assert.deepEqual(rows.map((r) => r.id), ["a", "b", "c", "d"],
    "input not mutated");
  // Guest / no college: plain price order.
  assert.deepEqual(L.marketplaceSort(rows, "").map((r) => r.id),
    ["a", "d", "c", "b"]);
  assert.deepEqual(L.marketplaceSort(null, "X"), []);
});

test("migration 9: tables + RLS on every table", () => {
  for (const t of ["marketplace_listings", "marketplace_requests",
                   "marketplace_ratings", "marketplace_reports"]) {
    assert.ok(mig9.includes(`create table public.${t}`), t);
    assert.ok(mig9.includes(`alter table public.${t} enable row level security`),
      `${t} RLS`);
    assert.ok(mig9.includes(`revoke all on public.${t} from anon, authenticated`),
      `${t} default deny`);
  }
  assert.ok((mig9.match(/enable row level security/g) || []).length >= 4);
  assert.ok(mig9.includes("(select auth.uid())"), "RLS initplan form");
});

test("migration 9: minors cannot sell, public read is adult/sample only", () => {
  // Insert gate: non-minor via profile_flags, not a sample, attested.
  assert.ok(mig9.includes("marketplace_listings: adult owner creates own"));
  assert.ok(/private\.profile_flags\(auth\.uid\(\)\) f\s*\n?\s*where not f\.is_minor/
    .test(mig9), "non-minor insert gate");
  assert.ok(mig9.includes(
    "using (active and report_count < 3 and (is_sample or owner_adult))"),
    "public read: active, <3 reports, sample or adult");
  assert.ok(mig9.includes("owner_adult boolean not null default false"),
    "fail-safe visibility default");
  assert.ok(mig9.includes("sync_marketplace_owner_adult"));
  assert.ok(mig9.includes("update public.marketplace_listings\n    set owner_adult"),
    "minor-flag propagation covers marketplace listings");
  // Sample XOR seller + attestation check constraints.
  assert.ok(mig9.includes("(is_sample and seller_id is null)"));
  assert.ok(mig9.includes("check (is_sample or (own_work_attested and integrity_attested))"));
  // Banned types have no value to pick.
  assert.ok(mig9.includes("'tutoring', 'notes', 'study_guide'"));
  assert.ok(!mig9.includes("'completed_assignment'") &&
            !mig9.includes("'exam_answers'"),
    "no completed-assignment / exam-answer listing type");
  assert.ok(mig9.includes("price_cents >= 0 and price_cents <= 50000"));
});

test("migration 9: no client grant on report_count / owner_adult / is_sample writes", () => {
  // Column-grant statements must never name the moderation columns.
  for (const m of mig9.matchAll(/grant (select|insert|update) \(([^)]*)\)\s*\n?\s*on public\.marketplace_listings/g)) {
    assert.ok(!m[2].includes("report_count"), `grant leaks report_count: ${m[2]}`);
    assert.ok(!m[2].includes("owner_adult"), `grant leaks owner_adult: ${m[2]}`);
    if (m[1] === "select")
      assert.ok(!m[2].includes("attested"),
        "attestations writable only, never in a select grant");
  }
  assert.ok(!/grant (insert|update) \([^)]*is_sample/.test(mig9),
    "clients cannot mint samples");
  assert.ok(!/grant select[^;]*on public\.marketplace_reports/.test(mig9),
    "reports are write-only for clients");
  assert.ok(!/grant (update|delete)[^;]*on public\.marketplace_reports/.test(mig9));
  assert.ok(!/grant (update|delete)[^;]*on public\.marketplace_ratings/.test(mig9),
    "ratings immutable through the API");
});

test("migration 9: request minors gate + price snapshot pinned", () => {
  assert.ok(mig9.includes("marketplace_requests: buyer sends with minors gate"));
  assert.ok(mig9.includes("(not b.is_minor or b.guardian_consent)"),
    "minor buyer needs guardian consent");
  assert.ok(mig9.includes("(not s.is_minor or b.verified_student)"),
    "minor seller only contacted by verified student");
  assert.ok(mig9.includes("marketplace_listing_requestable"),
    "listing check via security-definer helper (ungranted columns)");
  assert.ok(mig9.includes("l.price_cents = p_price_cents"),
    "price snapshot must equal listing price");
  assert.ok(mig9.includes("l.seller_id = p_seller_id"));
  assert.ok(mig9.includes("not l.is_sample"), "samples cannot be requested");
  assert.ok(mig9.includes("check (buyer_id <> seller_id)"));
  assert.ok(mig9.includes("grant update (status, updated_at) on public.marketplace_requests"),
    "status-only updates");
  assert.ok(mig9.includes(
    "alter publication supabase_realtime add table public.marketplace_requests"));
});

test("migration 9: reports auto-hide at 3, own listing unreportable", () => {
  assert.ok(mig9.includes("primary key (listing_id, reporter_id)"),
    "one report per user per listing");
  assert.ok(mig9.includes("l.seller_id <> (select auth.uid())"),
    "cannot report own listing");
  assert.ok(mig9.includes("bump_marketplace_report_count"));
  assert.ok(mig9.includes("set report_count = report_count + 1"));
  assert.ok(mig9.includes("report_count < 3"), "auto-hide threshold");
});

test("migration 9: earnings RPC is authenticated-only, 90/10 ledger", () => {
  assert.ok(mig9.includes("create or replace function public.my_marketplace_earnings()"));
  assert.ok(mig9.includes(
    "revoke all on function public.my_marketplace_earnings() from public, anon"),
    "earnings RPC revoked from anon");
  assert.ok(mig9.includes("grant execute on function public.my_marketplace_earnings()"));
  assert.ok(mig9.includes("where seller_id = auth.uid()"),
    "ledger pinned to caller");
  assert.ok(mig9.includes("round(price_cents::numeric / 10)"),
    "10% commission rounded per request, matching commissionSplit");
  assert.ok(!/grant[^;]*my_marketplace_earnings[^;]*to anon/.test(mig9));
});

test("migration 9: scale indexes + labeled idempotent samples", () => {
  for (const s of ["marketplace_listings_public_idx",
                   "marketplace_listings_seller_idx",
                   "marketplace_requests_buyer_status_idx",
                   "marketplace_requests_seller_status_idx",
                   "marketplace_ratings_seller_created_idx",
                   "marketplace_reports_listing_created_idx"])
    assert.ok(mig9.includes(s), s);
  assert.ok(mig9.includes("(college, subject, course_code, created_at desc)"));
  assert.ok(mig9.includes("where active and report_count < 3"),
    "public browse partial index");
  // ~6 labeled samples across types incl. a free one, guarded re-run.
  assert.ok((mig9.match(/\(sample scholar\)/g) || []).length >= 6,
    "sample scholars labeled");
  assert.ok((mig9.match(/\(sample\)'/g) || []).length >= 6,
    "sample titles labeled");
  assert.ok(mig9.includes("where not exists"), "seed is idempotent");
  assert.ok(/'notes', 0, 'online'/.test(mig9), "one free sample listing");
  for (const t of ["'tutoring'", "'notes'", "'study_guide'", "'project_help'"])
    assert.ok(mig9.includes(t), `sample type ${t}`);
});

test("api + app wiring: marketplace flows, honesty, nav", () => {
  for (const s of ["listMarketplace", "myMarketplaceListings",
                   "createMarketplaceListing", "updateMarketplaceListing",
                   "deleteMarketplaceListing", "requestMarketplace",
                   "myMarketplaceRequests", "updateMarketplaceRequest",
                   "rateMarketplace", "reportMarketplace",
                   "marketplaceEarnings", "marketplaceRatings",
                   "my_marketplace_earnings"])
    assert.ok(api.includes(s), s);
  // Client never requests moderation columns.
  assert.ok(!/\.select\("[^"]*report_count/.test(api),
    "api never selects report_count");
  assert.ok(!/\.select\("[^"]*owner_adult/.test(api),
    "api never selects owner_adult");
  for (const s of ["vMarketplace", "Scholars at", "your college",
                   "Seller keeps", "keepPct()",
                   "Selling opens at 18", "Integrity rules",
                   "completed assignments", "guardian consent",
                   "marketplace: vMarketplace", "Your marketplace requests",
                   "Marketplace earnings"])
    assert.ok(app.includes(s), s);
  assert.ok(!app.includes("Pay now"), "no fake payment claims");
  // Nav: topnav/sidebar/footer; bottom bar is persona-prioritized
  // (v1.14): Market for college/tutor/mentor, Apply for HS, six max.
  assert.ok((index.match(/data-route="marketplace"/g) || []).length >= 3,
    "marketplace in topnav, sidebar and footer");
  const bottom = index.match(/id="bottomnav"[\s\S]*?<\/nav>/)[0];
  assert.ok(bottom.includes('data-route="marketplace"') &&
            bottom.includes('data-route="apply"'),
    "bottom nav carries persona doors");
  assert.ok(app.includes("bottomPriority"),
    "bottom nav filtered to six persona doors");
});
