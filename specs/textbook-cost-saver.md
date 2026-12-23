---
id: textbook-cost-saver
title: Textbook Cost Saver — cheapest legitimate copy, access-code check, local-only
areas: [learn, textbook-saver, books]
acceptance:
  - Pure logic turns student-typed facts (course name optional, required/recommended/optional/unknown, access-code need, weeks left optional, prices the student saw for new/used/rental/ebook/older edition, library reserve state, older-edition state, checks done) into a ranked option list with exact totals, savings versus the new price when entered, cost per week when weeks are known, one verdict band, flags, questions to verify, a copyable professor email script, and ordered next steps
  - Every price is student-entered — no invented store prices, no store links, no affiliate anything; unknown stays unknown and changes the verdict to verify-first
  - "One calm page at #/textbook-saver under the Learn door behind the curated disclosure; Ask routes textbook cost / access code / cheaper textbook / rent or buy textbook there without stealing books ISBN search, marketplace buying, money-companion budget, or wellbeing/crisis questions"
  - Honest scope — a thinking aid, not a purchase; never unauthorized textbook copies; nothing is bought or sent, no new contact surface, minors safety untouched, safety and belonging never paywalled
  - Saved plans stay on the device only, bounded to 20, deletable; no backend, no payments, no charges
  - Full test suite passes
---

# Textbook Cost Saver

## What the change does

Roadmap #5 (Textbook Cost Saver), safe local slice: the
textbook/access-code tax is a top student cost, and the
expensive mistake is buying the new bundle before checking
whether the book is really required, whether homework needs
an access code, whether the library holds a reserve copy, or
whether an older edition is allowed. The student types their
own facts: course name (optional), how required the book is,
whether an access code is needed for graded work, weeks left
(optional), the prices they actually saw (new, used, rental,
ebook, older edition — any subset), library reserve state,
older-edition state, and checks already done. Pure logic
(`textbookSaverPlan` in `assets/js/logic.js`) ranks the
entered options by exact total, adds a $0 library-reserve
option only when the student says a reserve copy is
available (labelled borrow, time limits to verify), computes
savings versus the entered new price and cost per week when
weeks are known, and returns one verdict band
(free-first / cheapest-clear / verify-first / wait-and-see)
labelled a thinking aid, flags (access code required but
cheapest copy may not include one, unknowns that can change
the answer, short time left, no prices entered yet),
questions to verify, a copyable professor email script, and
ordered next steps. Saved plans stay on the device only,
bounded to 20.

## Why

Books & Resources finds the book and free open editions, and
the marketplace passes used copies between students, but
neither answers "what is the cheapest legitimate way to get
through this course, and what must I verify before paying?"
That decision — especially the access-code trap, where a
cheap used copy still leaves graded homework locked — is
where students lose money they do not have.

## How we will know it works

Logic tests cover exact ranking and savings math, cost per
week, the $0 reserve option only when available, verdict
bands for optional/unknown/required cases, access-code and
older-edition flags, per-field validation (enums, price and
weeks bounds), honest note wording (prices are the
student's, no unauthorized copies, nothing bought or sent),
door/nav/Ask routing without stealing neighbour questions
(ISBN search to books, buying to marketplace, budget to
money-companion, anxious/crisis to wellbeing), and the
local-only saved list bounded to 20. The full suite passes
and the live page serves the new version.

## What it must not break

No new contact surface, no stranger messaging, minors
safety untouched, safety and belonging never paywalled.
Never unauthorized textbook copies or links to them; free
options are only the library reserve the student confirmed
and the existing open-editions surface. No invented prices,
stores, or campus resources: every number is typed by the
student, and unknowns stay unknown. Nothing is bought,
ordered, or sent: the script is text the student copies and
sends themselves, or not. Decluttered design: one calm page
behind the Learn door disclosure.

## Scale note (100k test)

No backend, no queries, no realtime: pure client logic plus
a bounded local list (max 20 plans on the student's own
device). No new table, index, or policy; nothing to
paginate, cache, or leak. Prices and choices are stored
only on the device, and only if the student saves the plan.
Minors safety is untouched — no contact feature, no
stranger messaging, no data leaves the device. At 100,000
users this feature costs exactly what it costs for one.
