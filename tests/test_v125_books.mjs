// v1.28.0 Books & Resources (pillar 9 complete): textbook search
// (Open Library, cached with freshness, offline fallback), reading
// lists, OER library, personal shelf, shared original notes,
// shelf-checked reviews. Integrity: metadata + links only, never
// unauthorized textbook copies; attestation + report/takedown.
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
  "supabase/migrations/20261211000025_books_resources.sql");
const doc = read("docs/BOOKS.md");
const seed = read("tools/seed-books-demo.sql");
const booksDs = JSON.parse(read("data/books.json"));
const HS = { role: "student", level: "high_school" };
const COLLEGE = { role: "student", level: "college" };
const TUTOR = { role: "tutor", level: "college" };
const MENTOR = { role: "mentor", level: "college" };

test("version 1.28.0 in meta and every asset ref", () => {
  assert.ok(index.includes('<meta name="version" content="1.28.0">'));
  const refs = index.match(/\?v=[0-9.]+/g) || [];
  assert.ok(refs.length >= 6 && refs.every((r) => r === "?v=1.28.0"),
    refs.join(","));
  assert.ok(app.includes("v1.28.0"));
  assert.ok(index.includes('data-route="books"'));
});

test("pillar 9 shipped honestly, remaining gaps named", () => {
  const p9 = L.PILLARS.find((p) => p.n === 9);
  assert.equal(p9.status, "shipped");
  assert.match(p9.shipped, /ISBN/);
  assert.match(p9.shipped, /reading lists/);
  assert.match(p9.shipped, /open educational resources/);
  assert.match(p9.shipped, /personal shelf/);
  assert.match(p9.shipped, /shared original notes/);
  assert.match(p9.shipped, /shelf-checked book reviews/);
  assert.match(p9.missing, /never unauthorized copies/);
  assert.deepEqual(L.pillarSummary(),
    { shipped: 11, partial: 1, missing: 0 });
  const row = L.FEATURE_MATRIX.find(
    (r) => /Books & Resources/.test(r.feature));
  assert.ok(row && /never paywalled/.test(row.free));
});

test("persona: books for everyone, learn door, ask routing", () => {
  for (const p of [null, HS, COLLEGE, TUTOR, MENTOR])
    assert.ok(L.navShows(p, "books"), JSON.stringify(p));
  assert.equal(L.doorForRoute("books"), "learn");
  assert.ok(L.doorItems(HS, "learn").some((i) => i.route === "books"));
  assert.ok(L.doorItems(COLLEGE, "learn")
    .some((i) => i.route === "books"));
  assert.equal(L.askRoute("isbn 9780262033848", COLLEGE).route, "books");
  assert.equal(L.askRoute("required reading list for CS 201", HS).route,
    "books");
  assert.equal(L.askRoute("free textbook for algebra", HS).route,
    "books");
  assert.equal(L.askRoute("my shelf wishlist", COLLEGE).route, "books");
  // Buying a used copy still lands in the marketplace.
  assert.equal(L.askRoute("cheap used textbook", COLLEGE).route,
    "marketplace");
});

test("isbn: validation, check digits, 10-to-13 conversion", () => {
  assert.ok(L.isValidIsbn("9780262033848"));
  assert.ok(L.isValidIsbn("978-0-262-03384-8"));
  assert.ok(L.isValidIsbn("0262033844")); // ISBN-10 of the same book
  assert.equal(L.isbn13("0262033844"), "9780262033848");
  assert.equal(L.isbn13("9780262033848"), "9780262033848");
  assert.ok(!L.isValidIsbn("9780262033849")); // bad check digit
  assert.ok(!L.isValidIsbn("12345"));
  assert.ok(!L.isValidIsbn("978026203384X"));
  assert.equal(L.isbn13("nonsense"), "");
  assert.ok(L.looksLikeIsbn("978-0-262-03384-8"));
  assert.ok(!L.looksLikeIsbn("algorithms 9780262033848"));
  assert.equal(L.bookKey({ title: "Clean Code",
    isbn: "9780132350884" }), "isbn:9780132350884");
  assert.equal(L.bookKey({ title: "Precalculus" }),
    "title:precalculus");
  assert.equal(L.bookKey({}), "");
});

test("open library: urls pinned, parsers normalize, never invent", () => {
  assert.match(L.openLibrarySearchUrl("clean code"),
    /^https:\/\/openlibrary\.org\/search\.json\?q=clean%20code/);
  assert.equal(L.openLibraryIsbnUrl("0262033844"),
    "https://openlibrary.org/isbn/9780262033848.json");
  const books = L.parseOpenLibrarySearch({ docs: [
    { key: "/works/OL1W", title: "Clean Code",
      author_name: ["Robert C. Martin"], first_publish_year: 2008,
      publisher: ["Prentice Hall"], isbn: ["9780132350884"],
      cover_i: 123, subject: ["Software"],
      number_of_pages_median: 464 },
    { title: "" }, null ] });
  assert.equal(books.length, 1);
  assert.equal(books[0].isbn13, "9780132350884");
  assert.equal(books[0].coverUrl,
    "https://covers.openlibrary.org/b/id/123-M.jpg");
  assert.equal(books[0].source, "Open Library");
  const ed = L.parseOpenLibraryEdition({
    title: "Introduction to Algorithms",
    publishers: ["MIT Press"], publish_date: "Jul 31, 2009",
    number_of_pages: 1292, isbn_13: ["9780262033848"],
    subjects: ["Algorithms"] }, "9780262033848");
  assert.equal(ed.year, 2009);
  assert.deepEqual(ed.authors, []); // edition record has no names
  assert.equal(ed.coverUrl,
    "https://covers.openlibrary.org/b/isbn/9780262033848-M.jpg");
  assert.equal(L.parseOpenLibraryEdition({}, "9780262033848"), null);
  assert.match(L.librarySearchUrl(books[0]),
    /search\.worldcat\.org\/search\?q=bn%3A9780132350884/);
});

test("cache freshness: ttl, labels, stale never silent", () => {
  const now = "2026-12-11T00:00:00Z";
  assert.ok(L.bookCacheFresh("2026-12-01T00:00:00Z", now));
  assert.ok(!L.bookCacheFresh("2026-10-01T00:00:00Z", now));
  assert.ok(!L.bookCacheFresh("", now));
  assert.match(L.bookCacheLabel(
    { fetched_at: "2026-12-01T00:00:00Z" }, now), /cached 2026-12-01/);
  assert.match(L.bookCacheLabel(
    { fetched_at: "2026-10-01T00:00:00Z" }, now), /out of date/);
});

test("marketplace match + local filter + oer alternatives", () => {
  const book = { title: "Introduction to Algorithms",
    isbn13: "9780262033848", subjects: ["Computer Science"] };
  const listings = [
    { title: "Introduction to Algorithms 3rd ed, lightly used",
      description: "ISBN 9780262033848", subject: "Computer Science",
      listing_type: "textbook", price_cents: 4000 },
    { title: "Dorm mini fridge", description: "cold",
      subject: "Dorm", listing_type: "stuff", price_cents: 3000 },
    { title: "Algorithms study guide (my own notes)",
      description: "sorting and trees", subject: "Computer Science",
      listing_type: "study_guide", price_cents: 800 } ];
  const matched = L.matchListingsForBook(book, listings);
  assert.equal(matched[0].title,
    "Introduction to Algorithms 3rd ed, lightly used");
  assert.ok(!matched.some((l) => /fridge/.test(l.title)));
  const local = L.filterBooks(
    [{ title: "Clean Code", authors: ["Robert C. Martin"],
       isbn13: "9780132350884" },
     { title: "Biology 2e", authors: ["OpenStax"] }],
    { query: "9780132350884" });
  assert.equal(local.length, 1);
  assert.equal(L.filterBooks(local, { query: "martin" }).length, 1);
  const alts = L.oerAlternativesForBook(
    { title: "College Algebra", subjects: ["Mathematics"] },
    booksDs.oer);
  assert.ok(alts.length >= 1 && alts.length <= 4);
});

test("oer dataset: curated, labeled, official links only", () => {
  assert.equal(booksDs.version, "1.0.0");
  assert.ok(booksDs.freshness.updatedAt);
  assert.equal(booksDs.freshness.verifiedAt, null);
  assert.match(booksDs.note, /verify the exact license/);
  assert.match(booksDs.note, /never hosts unauthorized/);
  assert.ok(booksDs.oer.length >= 24, booksDs.oer.length);
  const providers = new Set(booksDs.oer.map((r) => r.provider));
  for (const p of ["OpenStax", "MIT OpenCourseWare",
                   "Khan Academy", "LibreTexts"])
    assert.ok(providers.has(p) ||
      [...providers].some((x) => x.includes(p.split(" ")[0])), p);
  for (const r of booksDs.oer) {
    assert.match(r.url, /^https:\/\//, r.id);
    assert.match(r.licenseLabel, /verify on provider page/, r.id);
    assert.ok(booksDs.subjects.includes(r.subject), r.id);
    assert.ok(L.OER_LEVELS.includes(r.level), r.id);
    assert.ok(L.OER_TYPES.includes(r.type), r.id);
  }
  const math = L.filterOer(booksDs.oer, { subject: "Mathematics" });
  assert.ok(math.length >= 3 &&
    math.every((r) => r.subject === "Mathematics"));
  const hs = L.filterOer(booksDs.oer, { level: "high_school" });
  assert.ok(hs.length && hs.every((r) => r.level === "high_school"));
  assert.ok(L.filterOer(booksDs.oer, { query: "anatomy" })
    .some((r) => r.id === "openstax-anatomy"));
});

test("reading lists: validation + owned/needed progress", () => {
  assert.ok(L.validateReadingList({ title: "CS 201 books",
    visibility: "shared" }).ok);
  assert.ok(!L.validateReadingList({ title: "x",
    visibility: "shared" }).ok);
  assert.ok(!L.validateReadingList({ title: "CS 201 books",
    visibility: "public" }).ok);
  assert.ok(!L.validateReadingList({ title: "mail me a@b.com",
    visibility: "private" }).ok);
  assert.ok(L.validateReadingListItem({ title: "Clean Code",
    isbn: "9780132350884", requirement: "required" }).ok);
  assert.ok(!L.validateReadingListItem({ title: "Clean Code",
    isbn: "9780132350885", requirement: "required" }).ok);
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
  const marks = [{ list_item_id: "a", status: "owned" },
    { list_item_id: "b", status: "borrowed" },
    { list_item_id: "c", status: "needed" }];
  const p = L.readingListProgress(items, marks);
  assert.equal(p.pct, 50);
  assert.match(p.label, /2 of 4 sorted/);
});

test("shelf: validation, progress rules, stats, reviewable gate", () => {
  assert.ok(L.validateShelfItem({ title: "Clean Code",
    status: "reading", kind: "book" }).ok);
  assert.ok(!L.validateShelfItem({ title: "Clean Code",
    status: "skimming" }).ok);
  assert.ok(!L.validateShelfItem({ title: "Clean Code",
    status: "want", resource_url: "http://example.com" }).ok);
  assert.equal(L.normalizeShelfProgress("done", 40), 100);
  assert.equal(L.normalizeShelfProgress("want", 40), 0);
  assert.equal(L.normalizeShelfProgress("reading", 140), 100);
  const shelf = [
    { book_key: "isbn:1", status: "want", owned: false },
    { book_key: "isbn:2", status: "want", owned: true },
    { book_key: "isbn:3", status: "reading", owned: false },
    { book_key: "isbn:4", status: "done", owned: true } ];
  assert.deepEqual(L.shelfStats(shelf),
    { total: 4, want: 2, reading: 1, done: 1, owned: 2 });
  assert.deepEqual(
    L.reviewableShelfItems(shelf).map((s) => s.book_key),
    ["isbn:2", "isbn:3", "isbn:4"]); // wishlist alone never qualifies
  assert.equal(L.reviewBasisForShelfItem(shelf[0]), "");
  assert.equal(L.reviewBasisForShelfItem(shelf[1]), "owned");
  assert.equal(L.reviewBasisForShelfItem(shelf[2]), "read");
  assert.equal(L.reviewBasisForShelfItem(shelf[3]), "owned_and_read");
});

test("shared notes: attestation, substance, search, quality", () => {
  const good = { title: "Trees in plain words",
    subject: "Computer Science",
    body: "x".repeat(150), own_work_attested: true };
  assert.ok(L.validateSharedNote(good).ok);
  const noAttest = L.validateSharedNote(
    { ...good, own_work_attested: false });
  assert.ok(!noAttest.ok && noAttest.errors.attestation);
  assert.ok(!L.validateSharedNote({ ...good, body: "short" }).ok);
  assert.match(L.SHARED_NOTE_ATTESTATION, /own original notes/);
  assert.match(L.SHARED_NOTE_ATTESTATION, /do not copy a textbook/i);
  const notes = [
    { title: "Trees", subject: "Computer Science", summary: "",
      tags: [], helpful_count: 2, save_count: 1, published: true,
      report_count: 0, created_at: "2026-12-01" },
    { title: "Trees draft", subject: "Computer Science", summary: "",
      tags: [], helpful_count: 9, save_count: 9, published: false,
      report_count: 0, created_at: "2026-12-02" },
    { title: "Trees spam", subject: "Computer Science", summary: "",
      tags: [], helpful_count: 9, save_count: 9, published: true,
      report_count: 3, created_at: "2026-12-03" } ];
  const found = L.searchSharedNotes(notes, { query: "trees" });
  assert.equal(found.length, 1);
  assert.match(L.noteQualityLabel(found[0]), /2 found helpful/);
  assert.match(L.noteQualityLabel({}), /no student signals/);
});

test("reviews: shelf gate in logic, summary, honest labels", () => {
  const shelf = [{ book_key: "isbn:9780132350884", status: "done",
    owned: true }, { book_key: "isbn:9781449373320",
    status: "want", owned: false }];
  const ok = L.validateBookReview({
    book_key: "isbn:9780132350884", rating: 5,
    headline: "Great", body: "x".repeat(30) }, shelf);
  assert.ok(ok.ok && ok.basis === "owned_and_read");
  const wishlist = L.validateBookReview({
    book_key: "isbn:9781449373320", rating: 5,
    headline: "Great", body: "x".repeat(30) }, shelf);
  assert.ok(!wishlist.ok && wishlist.errors.basis);
  assert.ok(!L.validateBookReview({
    book_key: "isbn:9780132350884", rating: 6,
    headline: "Great", body: "x".repeat(30) }, shelf).ok);
  const summary = L.reviewSummary([
    { rating: 5, report_count: 0 }, { rating: 4, report_count: 0 },
    { rating: 1, report_count: 3 } ]);
  assert.equal(summary.count, 2);
  assert.equal(summary.average, 4.5);
  assert.match(summary.label, /shelf-checked/);
  assert.match(L.REVIEW_HONESTY_NOTE, /not a\s+purchase receipt/);
  assert.match(L.BOOKS_INTEGRITY_NOTE,
    /never hosts unauthorized textbook copies/);
});

test("schema: rls, no anon, attestation + shelf gate in database", () => {
  const tables = ["book_cache", "reading_lists",
    "reading_list_items", "reading_list_marks", "personal_library",
    "shared_notes", "shared_note_votes", "shared_note_saves",
    "book_reviews", "books_reports"];
  for (const t of tables) {
    assert.ok(migration.includes(
      `alter table public.${t} enable row level security`), t);
    assert.ok(migration.includes(
      `revoke all on public.${t} from anon, authenticated`), t);
    assert.ok(!new RegExp(`grant[^;]*on public\\.${t} to anon`)
      .test(migration), t);
  }
  assert.ok(migration.includes("(select auth.uid())"));
  assert.ok(migration.includes("check (is_sample or own_work_attested)"));
  assert.ok(migration.includes("shelf-checked reviewers only"));
  assert.ok(migration.includes("s.book_key = book_reviews.book_key"));
  assert.ok(migration.includes("unique (profile_id, book_key)"));
  assert.ok(migration.includes("report_count < 3"));
  assert.ok(migration.includes("covers.openlibrary.org"));
  assert.ok(migration.includes("guardian_consent"));
  // No file-upload column anywhere: notes are text, cache metadata.
  assert.ok(!/storage\.|bytea|file_url|pdf_url/.test(migration));
});

test("api + app wiring: tabs, search, honest copy, no pdf path", () => {
  for (const fn of ["bookCacheByIsbn", "saveBookCache",
      "listReadingLists", "saveReadingList", "readingListItems",
      "saveReadingListMark", "myShelf", "saveShelfItem",
      "listSharedNotes", "saveSharedNote", "voteSharedNote",
      "saveSharedNoteBookmark", "listBookReviews", "saveBookReview",
      "reportBooksTarget"])
    assert.ok(api.includes(fn), fn);
  assert.ok(app.includes("function vBooks"));
  assert.ok(app.includes("books: vBooks"));
  for (const tab of ["search", "lists", "open", "shelf", "notes",
                     "reviews"])
    assert.ok(app.includes(`id: "${tab}"`), tab);
  assert.ok(app.includes("openLibrarySearchUrl"));
  assert.ok(app.includes("openLibraryIsbnUrl"));
  assert.ok(app.includes("BOOKS_INTEGRITY_NOTE"));
  assert.ok(app.includes("SHARED_NOTE_ATTESTATION"));
  assert.ok(app.includes("REVIEW_HONESTY_NOTE"));
  assert.ok(app.includes("WorldCat"));
  assert.ok(app.includes("could not be reached"));
  const slice = app.slice(app.indexOf("function vBooks"),
    app.indexOf("function vCourses"));
  assert.ok(!/download (the )?(pdf|textbook)|free pdf download/i
    .test(slice));
  // No emoji as UI in the new view.
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(slice));
});

test("demo seed + docs honest", () => {
  assert.ok(seed.includes("Maya Chen") && seed.includes("Jordan Ellis"));
  for (const t of ["book_cache", "reading_lists", "personal_library",
                   "shared_notes", "book_reviews"])
    assert.ok(seed.includes(t), t);
  assert.match(seed, /is_sample/);
  assert.match(doc, /never hosts|No table can hold a textbook copy/);
  assert.match(doc, /not a\s+purchase receipt/);
  assert.match(doc, /Open Library/);
  assert.match(doc, /verify the exact license/);
});
