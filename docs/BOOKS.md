# Books & Resources (v1.25.0, pillar 9 complete)

One page, `#/books` (Learn door), six tabs. Every persona: high
schoolers finding required books without the bookstore markup,
college students tracking course books, tutors/mentors sharing
reading lists and original notes.

## The six surfaces

1. **Find a book** — search by title, author or ISBN. ISBNs are
   check-digit validated (ISBN-10 converts to ISBN-13) before any
   lookup. Book details come from the **Open Library public API**
   (`openlibrary.org/search.json`, `/isbn/{isbn}.json`; no key,
   client-side fetch with an 8-second timeout) and are cached in
   the `book_cache` table keyed by ISBN-13 with a `fetched_at`
   freshness date (30-day TTL in logic; stale rows are labeled,
   never silently presented as current). Offline or API failure
   falls back gracefully to local results: your shelf, cached
   books, and open resources — labeled as local. Each result links
   to the honest ways to get the book: a WorldCat library search
   (availability lives there and at the college library — never
   claimed here), matching marketplace listings for the same book
   (used copies / pass-it-on, title- and ISBN-matched), free open
   alternatives on the same subject (labeled as a different book,
   not this edition), and the Open Library record.
2. **Reading lists** — required reading per course/college,
   created by students, private or shared. Items carry author,
   ISBN, edition, required/recommended/optional and a note. Every
   student marks items **needed / owned / borrowed** (private
   marks, progress label). Shared lists are moderated: contact
   details rejected, moderation-flag check, one report per student,
   auto-hide at three reports, owner can make private or delete
   anytime.
3. **Open resources** — curated OER library (`data/books.json`,
   26 resources): OpenStax textbooks, MIT OpenCourseWare, Khan
   Academy, LibreTexts, CK-12, PhET, Saylor, Open Textbook
   Library, Project Gutenberg. Search + subject/level filters.
   License labels are the provider's usual terms, summarized —
   **verify the exact license on the provider page** before
   reusing content. ClassCircle links out; it does not host
   copies.
4. **My shelf** — personal digital library: want (wishlist) /
   reading / done, owned flag, reading progress %, private notes,
   add manually or from search/OER. Owner-only in the database.
5. **Shared notes** — publish your own original notes/guides
   (text only) with attribution, subject/course tags, summary.
   Quality signals: helpful votes (never on your own notes) and
   saves, trigger-maintained counts. Report/takedown: reports
   auto-hide at three; authors can unpublish or delete anytime.
   Integrity attestation is required by the UI, the logic
   validator, a database check constraint and the insert policy.
6. **Reviews** — star ratings with headline and honest take.
   **Shelf-checked**: the reviewer must first mark the book owned
   and/or reading/done on their own shelf, and the database
   insert policy verifies the claimed basis against that shelf
   row. A wishlist row never qualifies. Honest label: this is
   self-attested ownership checked against the shelf, **not a
   purchase receipt**.

## Integrity: no unauthorized textbook distribution

Structural, not a promise:

- No table can hold a textbook copy: `book_cache` is metadata
  only (cover URLs constrained to `covers.openlibrary.org`),
  shared notes are text in the author's own words behind an
  attestation, and there is no file-upload column anywhere.
- Search returns metadata and links: library, used marketplace
  copies, pass-it-on, free open editions. There is no "download
  PDF" path for commercial textbooks.
- Marketplace exclusions (docs/MARKETPLACE.md) are unchanged.

## Schema (migration 25, applied live)

`book_cache`, `reading_lists`, `reading_list_items`,
`reading_list_marks`, `personal_library`, `shared_notes`,
`shared_note_votes`, `shared_note_saves`, `book_reviews`,
`books_reports`. RLS on every table, **no anon grant anywhere**
(anon 401 verified), column grants keep `report_count` and
attestation flags out of client reach, `(select auth.uid())`
initplan policies, indexes with the tables. Minors gate:
publishing shared content (shared lists, notes, reviews, helpful
votes) needs guardian consent on record for minor profiles;
private shelf/lists/marks/saves are the student's own records.

## Honest gaps

No live library availability (WorldCat link-out), no e-book
lending, Open Library metadata can lag new editions (cache
freshness is shown), OER license labels need provider-page
verification before reuse, review ownership is shelf-attested
rather than receipt-verified. Demo seed
(`tools/seed-books-demo.sql`): Maya + Jordan shelves, lists,
notes and reviews plus labeled sample rows, so the page can be
seen working end to end.
