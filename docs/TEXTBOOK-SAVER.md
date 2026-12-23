# Textbook Cost Saver (v1.43.0)

Roadmap #5, safe local slice. One calm page at
`#/textbook-saver` (Learn door, behind the curated
disclosure): "what is the cheapest legitimate way to get
through this course, and what must I verify before paying?"

## What it does

The student types their own facts: course name (optional),
how required the book is, whether graded work needs an
access code, weeks left (optional), the prices they
actually saw (new / used / rental / ebook / older edition,
any subset), library reserve state, older-edition state,
and checks already done. Pure logic
(`textbookSaverPlan` in `assets/js/logic.js`) returns:

- options ranked by exact total, with savings versus the
  entered new price (unknown stays unknown — never
  invented) and cost per week when weeks are known;
- a $0 library-reserve option only when the student says a
  reserve copy is available, labelled borrow;
- one verdict band — free-first / cheapest-clear /
  verify-first / wait-and-see — labelled a thinking aid;
  unknowns force verify-first, optional books wait;
- flags: the access-code trap (cheap copy, graded homework
  still locked), code inclusion, library unchecked, older
  edition not allowed, short time left, recommended-not-
  required;
- questions to verify, a copyable professor email script,
  and ordered next steps.

## Honest scope

A thinking aid, not a purchase. Every price is typed by
the student from what they saw — no invented store prices,
no store links, no affiliate anything, and never
unauthorized textbook copies. Free paths are only the
library reserve the student confirmed and the existing
Books & Resources open editions. Nothing is bought,
ordered, or sent; no new contact surface; minors safety
untouched; safety and belonging never paywalled. Saved
plans stay on the device only, bounded to 20, deletable.
No backend — 100k test trivially passed.

Spec: `specs/textbook-cost-saver.md` (osf spec gate
validated via `osf validate` + `osf add`; hand-built
release, no model run).
