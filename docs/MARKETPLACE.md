# ClassCircle Marketplace — category map (v1.9.0, Dec 10, 2026)

The marketplace promise in five seconds: **buy help, sell what you
know, pass on what you no longer need — with students at your own
college first.** Sellers keep 90% (95% on Pro); ClassCircle's
published commission is 10% (5% Pro), charged only when payments
launch. No money moves today; earnings are an honest ledger.

## Why this can win

Incumbents tax or wall off exactly this exchange. Wyzant tutors
average $35–60/hr plus a 9% buyer service fee on top of the tutor's
own platform cut; Chegg Study is $15.95/mo and Course Hero Premier
starts at $9.95/mo billed annually for course documents
([edutrion, Nov 2026 checks](https://www.edutrion.com/blog/best-tutoring-websites-for-college-students)).
ClassCircle's edge is same-college trust (the seller took your
professor's exact course), one published fee, and categories that
span the whole student life — learn, services, and stuff — instead
of one slice.

## Category map

Commission fit = does a 10%/5% fee work for both sides at student
price points? Free/giveaway listings are always $0, no fee ever.

### 🎓 Learn — help with classes

| Type | Buyer value | Seller value | Commission | Risk | Verdict |
|---|---|---|---|---|---|
| Tutoring hours | Course-specific help, cheaper than platforms | Monetize an A grade | 10/5% on $15–40/hr | Integrity (do-my-work requests) — attestation + report | **Include** |
| Tutoring packs (4–8 sessions) | Commitment discount, exam-season plan | Predictable income | Same % on bundle | Same as tutoring | **Include** |
| Class notes (own work) | Catch up, see how a top student organizes | Sell once, earn repeatedly | 10/5% on $5–15 | Copyright if not own work — attestation | **Include** |
| Study guides | Exam-ready structure | Reusable asset | 10/5% | Same | **Include** |
| Practice packs (original questions) | Self-testing with answer keys | Reusable asset | 10/5% | Must be original, never copied exams | **Include** |
| Project help (guidance) | Unstuck without cheating | Skill income | 10/5% | Scope creep into doing the project — guidelines | **Include, guidance only** |
| Peer essay feedback | Second pair of eyes, voice preserved | Writing majors earn | 10/5% | Ghostwriting — feedback-only rule | **Include, feedback only** |

### 🛠️ Services — student skills, student prices

| Type | Buyer value | Seller value | Commission | Risk | Verdict |
|---|---|---|---|---|---|
| Resume / LinkedIn review | Career-ready documents | Upperclassmen/alumni-adjacent income | 10/5% | Low | **Include** |
| Mock interviews / career prep | Practice before the real thing | Industry-experienced students earn | 10/5% | No fake referrals promised | **Include, prep only** |
| Language conversation practice | Fluency with a peer | Native speakers earn | 10/5% | Low | **Include** |
| Translation (non-academic docs) | Clubs, events, family docs | Bilingual students earn | 10/5% | Not for graded coursework | **Include, non-graded only** |
| Music lessons | Affordable, on campus | Music majors earn | 10/5% | Meet-safely guidance | **Include** |
| Art lessons | Portfolio/skill growth | Art majors earn | 10/5% | Same | **Include** |
| Creative services (design/photo/video) | Club posters, headshots, event coverage | Portfolio + income | 10/5% | Copyright of delivered work agreed upfront | **Include** |
| Event / club services (DJ, MC, setup) | Campus life runs on this | Performers earn | 10/5% | Safety at events; public venues | **Include** |
| Moving / dorm help | Move-in/out muscle + local know-how | Quick cash | 10/5% | Physical safety — public/daytime guidance | **Include** |
| Research assistance (legit) | Literature search, data cleaning, lab prep help | Research-experienced students earn | 10/5% | Must follow lab/course rules; no doing graded analysis | **Include, rules-bound** |

### 📦 Stuff — pass it on

| Type | Buyer value | Seller value | Commission | Risk | Verdict |
|---|---|---|---|---|---|
| Used textbooks | Beat the bookstore markup | Recover cost | 10/5% | Edition mismatch — course code required | **Include** |
| Class materials (kits, calculators, lab gear) | Required items, cheap | Declutter + cash | 10/5% | Low | **Include** |
| Dorm stuff / furniture | Move-in for less | Move-out without waste | 10/5% | Meet-safely, on-campus pickup | **Include** |
| Bikes / scooters | Campus transport | Graduating sellers | 10/5% | Ownership attestation, serial note | **Include** |
| Graduation regalia | One-day item, reused | Recover cost | 10/5% | Check college rental rules | **Include** |
| Free giveaways | Basic needs, belonging | Goodwill, zero waste | $0, no fee ever | Low | **Include, prominent** |

### 🙋 Wanted board (demand side)

Buyers post what they need (subject, course, budget); sellers respond
inside ClassCircle. This captures demand that listings miss and tells
scholars what to offer. Same minors/integrity gates as requests.

## Explicit exclusions — never on ClassCircle

- **Completed assignments, exam answers, essay ghostwriting** —
  academic dishonesty; no listing type exists for them, attestations
  + reports enforce it.
- **Meal-swipe / meal-plan resale** — university dining policies
  prohibit sharing, transferring, or reselling swipes (e.g.
  [Missouri S&T](https://dining.mst.edu/mealplans/mealswipeusepolicy/),
  [Muhlenberg](https://dining.muhlenberg.edu/my-meal-plan/AdditionInfo),
  [Western Michigan](https://wmich.edu/dining/mealplans/residence-hall));
  meal-plan *guidance* (choosing a plan, budgeting) is fine as advice
  content, never swipe trading.
- **Fake reviews, rating manipulation, ticket scalping, fake IDs,
  alcohol/cannabis, prescription anything, stolen goods** — illegal
  or policy-violating; report + removal.
- **Anything violating college policy or law**, including selling
  access to campus systems, parking permits where non-transferable,
  or course materials the seller doesn't own.

## Trust & safety model (unchanged, extended)

Minors cannot sell; minor buyers need guardian consent on record;
contact stays inside ClassCircle (no contact details in listings);
report + auto-hide at 3 distinct reporters; ratings only from
completed requests; meet-safely guidance (public, on-campus,
daytime) for in-person exchange; sample listings labeled and
non-requestable. Payments launch with Stripe Connect + Vercel Pro;
until then the ledger records what would be owed and says so.

## Marketplace extras (v1.27.0, Dec 11, 2026)

Pillar 11 complete: one page `#/marketplace-extras` with five
tabs, migration 27, `data/deals.json`.

- **Rentals** — textbooks, calculators, dorm items and lab gear
  rented per day/week/semester with availability dates and a
  refundable-deposit label. Adult owners only; minor renters need
  guardian consent. Request flow is a two-sided state machine
  (requested → accepted → active → returned → completed) enforced
  by trigger, with one active rental per item (overlap guard) and
  the rent recomputed from period + dates in SQL so snapshots
  cannot be forged. The deposit is arranged and returned between
  students — ClassCircle never holds it — and the rental ledger
  (`my_rental_earnings`) excludes deposits and records only what
  would be owed when payments launch. No money moves today.
- **Roommate discovery — adults-only.** Profile cards show
  college, budget range, move-in date and habits preferences;
  match scores use stated preferences only. Minors are excluded
  entirely in the database (create and read policies require a
  non-minor profile, samples included). No exact address and no
  contact details can be stored; interest is mutual-accept inside
  ClassCircle under the existing request rules (blocks honored),
  and accepted interest opens in-app contact via buddy request.
- **Student discounts/deals board** — 19 curated student programs
  (software, tech, transport, food aggregators, media) in
  `data/deals.json`, each labeled "Curated — verify on the
  provider" with eligibility and a typical-expiry label and a
  link to the provider's own page. No fake coupons, no countdown
  timers, no affiliate ranking. The sponsored-label framework is
  ready (`sponsored`/`sponsor` fields, label renders "Sponsored
  by …") and **none sponsored** today. Students can save deals.
- **Accommodation listings — adults-only.** Sublets/rooms with
  coarse college-area location only (there is no address column;
  street-address-shaped text is rejected by check constraint),
  price, dates, furnished/utilities flags. Posters must be
  verified students with a right-to-list attestation. Report +
  auto-hide at 3, scam-safety guidance on the page, below-market
  and urgent-payment flags on cards, interest mutual-accept with
  blocks honored. The exact address is shared only after mutual
  accept, off the public board.
- **Seller analytics (Pro)** — per-listing views, requests,
  completed and conversion from real recorded events only
  (`marketplace_listing_views`: one view per signed-in viewer per
  listing per day, never own views; raw viewer rows are not
  client-readable). `my_seller_analytics()` is Pro-gated in SQL;
  conversion is null, not 0%, until the first request.
  **Featured listings** are a points-based boost framework: 50
  non-cash circle points for 7 days, at most 3 active boosts per
  seller and 1 per listing, always labeled "Featured — points
  boost". No payment is taken today and featured never buys a
  rating, a review, or rank over safety.

Schema: ten tables, RLS on, no anon grants, column grants keep
`report_count`/`owner_adult` client-invisible, indexes ship with
the tables, bounded lists (docs/SCALE.md). Demo seed:
`tools/seed-extras-demo.sql` (labeled samples, non-requestable).
