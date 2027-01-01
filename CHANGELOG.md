# Changelog

## 1.53.0 — 2027-01-01

Commuter Student Planner — plan my commute from
my own entered facts (Campus Offices can point to
the transit or parking office, and Money Companion
can budget around travel, but nothing held the
actual route plan: which route, how long it takes,
what it costs each month, what is checked, and
when to review it). Hand-built release; spec in
`specs/commuter-planner.md` (osf spec gate
validated via `osf validate` + `osf add`, item
registered; no model run). **One calm page**
(`#/commute-plan`, Explore door behind the curated
disclosure, guest, high-school, and college
persona nav — commuting is for every student; Ask
routes "commute / bus pass / parking pass /
getting to campus" here, without stealing housing
or campus-offices questions): the student keeps up
to 8 plans (route name up to 80 characters and
required, mode drive/bus/train/walk/bike/mixed/
other, optional one-way minutes, optional days
per week, optional monthly cost the student
enters, status planning/testing/settled/
needs-change, optional student-entered review
date, checklist toggles by name only with no
uploads, note up to 280 characters), every plan
editable and deletable. **No live transit data,
schedule, price, or pass rule is ever fetched or
invented:** minutes, days, and costs are only what
the student typed, and unknown stays unknown.
**Weekly commute minutes** are one-way minutes x 2
x days per week only when both are entered (the
round-trip assumption is stated), the **monthly
cost total** sums only costs the student entered
and says how many plans it covers (a plan with no
cost entered is unknown, not free), **readiness**
is only the checklist count (checked the transit
or parking schedule myself, backup route, parking
or transit pass sorted by name only, leave-by time
set, weather plan, tried the route once),
**days-to-review** only from the student's own
entered date, and plain **flags** cover no backup
route checked while testing or settled, a one-way
commute over the stated 60-minute threshold, an
entered review date that has passed, and a settled
plan without a leave-by time marked. **Ordered
next steps** and a copyable **summary plus transit
or parking office script** are built only from the
student's own entries with bracketed placeholders;
the page is labelled a thinking aid and no outcome
is promised. **Secret/PII guard:** add and edit
refuse route name or note text that looks like a
password, API key, private key, bearer token, or
SSN (reusing the study-memory guard) with a plain
reason and never store it (the fields are cleared,
not echoed); re-reading stored state re-runs the
guard and drops risky items — labelled a safety
net, not a promise. Nothing is sent or synced; no
new contact surface, minors safety untouched,
safety and belonging never paywalled. State stays
on the device only (`cc-commute-plan`), bounded to
8 plans. No backend — 100k test trivially passed.
740 tests (703 Node + 37 Python); new tests in
`tests/test_v153_commute_plan.mjs` and
`tests/test_v153_commute_plan.py`. See
docs/COMMUTE-PLAN.md.

## 1.52.0 — 2026-12-31

Accessibility Support Planner — plan support
requests from my own entered facts (Wellbeing
lists accessibility services as a resource, and
Campus Offices can point to the office, but
nothing helped a student plan the actual steps:
what support they need, for which course or
setting, what they have checked, and when it must
be renewed). Hand-built release; spec in
`specs/accessibility-support-planner.md` (osf
spec gate validated via `osf validate` + `osf
add`, item registered; no model run). **One calm
page** (`#/access-plan`, Explore door behind the
curated disclosure, guest, high-school, and
college persona nav — support is for every
student; Ask routes "accessibility / disability
support / accommodation letter / exam
accommodation" here, without stealing housing
accommodation, campus-offices, wellbeing-crisis,
or course-drop questions): the student keeps up
to 8 plans (support needed up to 80 characters
and required, optional course or setting up to
80 characters, optional term up to 40 characters,
kind exam/classroom/materials/technology/
housing/transport/other, status exploring/
asking/approved-in-place/needs-renewal/
not-needed, optional student-entered review or
expiry date, checklist toggles by name only with
no uploads, note up to 280 characters), every
plan editable and deletable. **No diagnosis or
medical detail is ever asked for, stored, or
needed:** the page says plainly to enter only
the support needed, never a diagnosis, medical
record, or document contents. **Readiness** is
only the checklist count (read the accessibility
office page, checked what the office asks for,
documents ready by name only, asked the office,
told the instructor, checked it works in the
room), **days-to-review** only from the
student's own entered date, and plain **flags**
cover an entered review or expiry date passed
while support is still marked in place or being
asked for, asking without reading the office
page or checking what it asks for marked, and
in place without telling the instructor or
checking it works in the room marked. **Ordered
next steps** and a copyable **summary plus
accessibility-office or instructor script** are
built only from the student's own entries with
bracketed placeholders; the page is labelled a
thinking aid, the accessibility office decides,
and no outcome is promised. No invented office
rules, deadlines, or requirements.
**Secret/PII guard:** add and edit refuse
support, course, term, or note text that looks
like a password, API key, private key, bearer
token, or SSN (reusing the study-memory guard)
with a plain reason and never store it (the
fields are cleared, not echoed); re-reading
stored state re-runs the guard and drops risky
items — labelled a safety net, not a promise.
Nothing is sent or synced; no new contact
surface, minors safety untouched, safety and
belonging never paywalled. State stays on the
device only (`cc-access-plan`), bounded to 8
plans. No backend — 100k test trivially passed.
720 tests (687 Node + 33 Python); new tests in
`tests/test_v152_access_plan.mjs`. See
docs/ACCESS-PLAN.md.

## 1.51.0 — 2026-12-30

Graduate School Application Planner — track
graduate programs from my own entered facts
(Admissions extras cover applying to college, the
Research Opportunity Planner covers labs, and the
Career page covers jobs, but nothing held the
second admissions journey: program, school or
department, term, deadline, yearly cost, funding,
and checks done). Hand-built release; spec in
`specs/grad-school-planner.md` (osf spec gate
validated via `osf validate` + `osf add`, item
registered; no model run). **One calm page**
(`#/grad-school`, Explore door behind the curated
disclosure, guest and college persona nav only —
not high school; Ask routes "grad school /
graduate school / graduate program / phd program /
masters program" here, without stealing
high-school admissions, scholarship, career, or
research questions): the student keeps up to 8
programs (name up to 80 characters and required,
optional school or department up to 80 characters,
optional term up to 40 characters, kind
masters/phd/professional/certificate/other, status
exploring/application-started/submitted/interview/
accepted/waitlisted/declined/not-going, optional
student-entered deadline date, optional estimated
yearly cost and funding amount, funding type
unknown/fellowship/assistantship/employer/
self-funded/other as entered, checklist toggles by
name only with no uploads, note up to 280
characters), every program editable and deletable.
**Remaining yearly cost** is only the entered
estimated yearly cost minus the entered funding
amount when both are entered, with unknown staying
unknown and never estimated. **Readiness** is only
the checklist count (read the program page,
eligibility checked by the student, transcripts
ready by name only, letters requested, statement
draft ready, funding checked), **days-to-deadline**
only from the student's own entered date, and
plain **flags** cover an entered deadline passed
before submission, a submitted program without
reading the program page or eligibility checked
marked, an accepted program whose funding is still
unknown, and entered funding above entered cost.
**Ordered next steps** and a copyable **summary
plus advisor or recommender script** are built
only from the student's own entries with bracketed
placeholders; the page is labelled a thinking
aid, the program decides, and no outcome is
promised. No invented programs, deadlines,
requirements, or funding terms. **Secret/PII
guard:** add and edit refuse name, school, term,
or note text that looks like a password, API key,
private key, bearer token, or SSN (reusing the
study-memory guard) with a plain reason and never
store it (the fields are cleared, not echoed);
re-reading stored state re-runs the guard and
drops risky items — labelled a safety net, not a
promise. Nothing is sent or synced; no new
contact surface, minors safety untouched, safety
and belonging never paywalled. State stays on the
device only (`cc-grad-school`), bounded to 8
programs. No backend — 100k test trivially
passed. 705 tests (672 Node + 33 Python); new
tests in `tests/test_v151_grad_school.mjs`. See
docs/GRAD-SCHOOL.md.

## 1.50.0 — 2026-12-29

Research Opportunity Planner — track labs and
programs from my own entered facts (Career covers
internships and jobs, and Office-Hours Prep covers
talking with a professor, but nothing held a small
set of possible research opportunities: lab or
program, term, deadline, hours per week,
compensation, and checks done). Hand-built release;
spec in `specs/research-opportunity-planner.md`
(osf spec gate validated via `osf validate` + `osf
add`, item registered; no model run). **One calm
page** (`#/research-opportunities`, Explore door
behind the curated disclosure; Ask routes "research
opportunity / undergraduate research / research lab /
join a lab" here, without stealing internship,
office-hours, study-abroad, or career questions):
the student keeps up to 8 opportunities (title up to
80 characters, optional lab, department, or program
up to 80 characters, optional term up to 40
characters, kind faculty-lab/summer-program/
course-based/independent/other, status exploring/
reading/reaching-out/application-started/submitted/
accepted/not-going, optional student-entered
deadline date, optional hours per week 0–40,
compensation unknown/paid/stipend/course-credit/
unpaid/other as entered, checklist toggles by name
only with no uploads, note up to 280 characters),
every opportunity editable and deletable. **Weekly
load** is only the sum of entered hours per week for
accepted opportunities, with unknown hours counted
as unknown and never estimated. **Readiness** is
only the checklist count (read the posting or lab
page, eligibility checked by the student, CV or
resume ready by name only, draft message ready,
mentor or advisor asked, schedule checked),
**days-to-deadline** only from the student's own
entered date, and plain **flags** cover an entered
deadline passed before submission, reaching out or
applying without reading the posting or page
marked, submitted or accepted without eligibility
checked marked, and accepted with hours or
compensation still unknown. **Ordered next steps**
and a copyable **summary plus introduction script**
are built only from the student's own entries with
bracketed placeholders; the page is labelled a
thinking aid, the lab, program, and college decide,
and no outcome is promised. No invented labs,
deadlines, eligibility rules, or pay terms.
**Secret/PII guard:** add and edit refuse title,
lab, term, or note text that looks like a password,
API key, private key, bearer token, or SSN
(reusing the study-memory guard) with a plain
reason and never store it (the fields are cleared,
not echoed); re-reading stored state re-runs the
guard and drops risky items — labelled a safety
net, not a promise. Nothing is sent or synced; no
new contact surface, minors safety untouched,
safety and belonging never paywalled. State stays
on the device only (`cc-research-opportunities`),
bounded to 8 opportunities. No backend — 100k test
trivially passed. 689 tests
(656 Node + 33 Python); new tests in
`tests/test_v150_research_opportunities.mjs`. See
docs/RESEARCH-OPPORTUNITIES.md.

## 1.49.0 — 2026-12-28

Study Abroad Planner — compare programs from my own
entered facts (Admissions extras cover applying to
colleges, Transfer Credit covers courses taken
elsewhere, and Degree Progress covers the whole
degree, but nothing held a small set of possible
study-abroad programs: place, term, deadline, cost,
aid, credits hoped for, and checks done). Hand-built
release; spec in `specs/study-abroad-planner.md`
(osf spec gate validated via `osf validate` + `osf
add`, item registered; no model run). **One calm
page** (`#/study-abroad`, Explore door behind the
curated disclosure; Ask routes "study abroad /
semester abroad / summer abroad / exchange program"
here, without stealing transfer-credit,
degree-progress, registration, or aid-appeal
questions): the student keeps up to 6 programs
(program name up to 80 characters, optional place up
to 80 characters, optional term up to 40 characters,
kind semester/summer/year/short-term/other, status
exploring/advisor-meeting/application-started/
submitted/accepted/not-going, optional
student-entered deadline date, optional estimated
total cost and aid or scholarship amounts, optional
credits hoped for 0–30, checklist toggles by name
only with no uploads, note up to 280 characters),
every program editable and deletable. **Remaining
cost** is estimated total cost minus entered aid or
scholarship only when both amounts are entered, and
unknown stays unknown. **Readiness** is only the
checklist count (advisor meeting, course approval,
budget reviewed, aid checked, passport validity
checked by the student, housing plan noted),
**days-to-deadline** only from the student's own
entered date, and plain **flags** cover an entered
deadline passed before submission, submitted or
accepted without course approval marked, aid above
estimated cost, and accepted without budget and aid
checks marked. **Ordered next steps** and a copyable
**summary plus advisor script** are built only from
the student's own entries with bracketed
placeholders; the page is labelled a thinking aid,
the college and program decide, and no outcome is
promised. No invented programs, deadlines, costs,
credit rules, eligibility rules, or travel advice.
**Secret/PII guard:** add and edit refuse program,
place, term, or note text that looks like a
password, API key, private key, bearer token, or SSN
(reusing the study-memory guard) with a plain reason
and never store it (the fields are cleared, not
echoed); re-reading stored state re-runs the guard
and drops risky items — labelled a safety net, not a
promise. Nothing is sent or synced; no new contact
surface, minors safety untouched, safety and
belonging never paywalled. State stays on the device
only (`cc-study-abroad`), bounded to 6 programs. No
backend — 100k test trivially passed. 673 tests
(640 Node + 33 Python); new tests in
`tests/test_v149_study_abroad.mjs`. See
docs/STUDY-ABROAD.md.

## 1.48.0 — 2026-12-27

Degree Progress Planner — am I on track, from my own
degree-audit numbers (Semester planner covers this
term, Major Fit covers switching, and Transfer Credit
covers courses taken elsewhere, but nothing held the
whole-degree picture: each requirement category, how
many credits it needs, how many are done, and how
many are in progress). Hand-built release; spec in
`specs/degree-progress-planner.md` (osf spec gate
validated via `osf validate` + `osf add`, item
registered; no model run). **One calm page**
(`#/degree-progress`, Learn door behind the curated
disclosure; Ask routes "degree progress / am I on
track to graduate / credits remaining / graduation
requirements" here, without stealing major-fit,
registration, or transfer-credit questions): the
student copies up to 16 requirement categories from
their own degree audit or catalog (name up to 80
characters, kind general-education/major/minor/
elective/other, credits required, done, and in
progress each 0–200, note up to 280 characters),
every category editable and deletable. **Remaining
credits** (required minus done, and after
in-progress credits, never below zero) and **percent
done** are arithmetic on the student's own entries,
per category and in total — not an official audit
and not a graduation prediction. Plain **flags**
cover credits done above required, done plus
in-progress above required, and a category still
remaining with no note. **Ordered next steps** and a
copyable **summary plus advisor script** are built
only from the student's own entries with bracketed
placeholders; the page is labelled a thinking aid,
the degree audit and advisor are the source of
truth, and no graduation outcome is promised. No
invented requirements, catalog rules, or deadlines;
unknown stays unknown. **Secret/PII guard:** add and
edit refuse name or note text that looks like a
password, API key, private key, bearer token, or
SSN (reusing the study-memory guard) with a plain
reason and never store it (the fields are cleared,
not echoed); re-reading stored state re-runs the
guard and drops risky items — labelled a safety net,
not a promise. Nothing is sent or synced; no new
contact surface, minors safety untouched, safety and
belonging never paywalled. State stays on the device
only (`cc-degree-progress`), bounded to 16
categories. No backend — 100k test trivially passed.
657 tests (624 Node + 33 Python); new tests in
`tests/test_v148_degree_progress.mjs`. See
docs/DEGREE-PROGRESS.md.

## 1.47.0 — 2026-12-26

Transfer Credit Planner — track courses you hope will
transfer, with your own facts in order (Admissions
compares offers, Registration assembles next term's
classes, and Aid Appeal asks a college to look again
at money, but nothing helped a student track what
might count from courses taken elsewhere: what was
taken where, what it might fill, which documents they
have, and what has actually been decided). Hand-built
release; spec in `specs/transfer-credit-planner.md`
(osf spec gate validated via `osf validate` + `osf
add`, item registered; no model run). **One calm
page** (`#/transfer-credit`, Explore door behind the
curated disclosure; Ask routes "transfer credit /
will my credits transfer / transfer courses / credit
evaluation" here, without stealing registration,
admissions, or aid-appeal questions): the student
keeps up to 20 courses (course name/code up to 80
characters, where taken up to 80 characters, credits
0–6, grade A/B/C/D/F/pass-fail/in-progress/not-yet,
optional target requirement up to 80 characters,
status planned/taken/transcript-sent/under-review/
accepted-as-elective/accepted-for-requirement/
not-accepted, document checklist toggles by name only
with no uploads, note up to 280 characters), every
course editable and deletable. **Credit totals** are
sums of the student's own entries grouped by status —
accepted total (elective plus requirement),
under-review total, and not-accepted total — not a
prediction. **Readiness** is only the document
checklist count (official transcript, course
syllabus, course description, catalog page), and
plain **flags** cover an accepted claim with no
official transcript marked, an in-progress grade with
an accepted status, and a not-accepted course with
no note. **Ordered next steps** and a copyable
**summary plus registrar/advisor script** are built
only from the student's own entries with bracketed
placeholders; the page is labelled a thinking aid,
the receiving college decides, and no outcome is
promised. No invented transfer policies, deadlines,
minimum grades, or guarantees; unknown stays
unknown. **Secret/PII guard:** add and edit refuse
course, where-taken, target-requirement, or note text
that looks like a password, API key, private key,
bearer token, or SSN (reusing the study-memory guard)
with a plain reason and never store it (the fields
are cleared, not echoed); re-reading stored state
re-runs the guard and drops risky items — labelled a
safety net, not a promise. Nothing is sent or synced;
no new contact surface, minors safety untouched,
safety and belonging never paywalled. State stays on
the device only (`cc-transfer-credit`), bounded to 20
courses. No backend — 100k test trivially passed.
642 tests (609 Node + 33 Python); new tests in
`tests/test_v147_transfer_credit.mjs`. See
docs/TRANSFER-CREDIT.md.

## 1.46.0 — 2026-12-25

Financial Aid Appeal Planner — ask a college to look
again, with your own facts in order (Admissions
compares aid offers and Money Companion plans weekly
spending, but nothing helped a student ask one college
to reconsider with what changed, what it costs now,
what they are asking for, and which documents they
have). Hand-built release; spec in
`specs/aid-appeal-planner.md` (osf spec gate validated
via `osf validate` + `osf add`, item registered; no
model run). **One calm page** (`#/aid-appeal`, Explore
door behind the curated disclosure; Ask routes "aid
appeal / appeal my financial aid / reconsider my aid /
competing offer" here, without stealing scholarship,
money-companion, or admissions questions): the student
keeps up to 6 college appeals (college name up to 80
characters, type changed-circumstances/competing-offer/
error-correction/special-circumstance, optional current
net cost and additional aid requested per year as
non-negative amounts, optional student-entered deadline
date, status drafting/gathering-documents/submitted/
waiting/decision-received, document checklist toggles
by name only with no uploads, circumstance note up to
280 characters), every appeal editable and deletable.
**Remaining gap** is net cost minus requested aid, and
unknown stays unknown when either amount is not
entered. **Readiness** is only the document checklist
count (tax return, recent pay stubs, medical bills,
job-loss proof, other college's offer letter, household
change proof), **days-to-deadline** only from the
student's own entered date, and plain **flags** cover a
competing-offer appeal without the other-offer document
marked, a passed entered deadline, and a submitted
appeal with no documents marked. **Ordered next steps**
and a copyable **appeal-letter script** are built only
from the student's own entries with bracketed
placeholders; the page is labelled a thinking aid, the
college decides, and no outcome is promised. No
invented deadlines, policies, amounts, or success
rates. **Secret/PII guard:** add and edit refuse a
college name or circumstance note that looks like a
password, API key, private key, bearer token, or SSN
(reusing the study-memory guard) with a plain reason
and never store it (the fields are cleared, not
echoed); re-reading stored state re-runs the guard and
drops risky items — labelled a safety net, not a
promise. Nothing is sent or synced; no new contact
surface, minors safety untouched, safety and belonging
never paywalled. State stays on the device only
(`cc-aid-appeal`), bounded to 6 appeals. No backend —
100k test trivially passed. 627 tests (594 Node + 33
Python); new tests in
`tests/test_v146_aid_appeal.mjs`. See
docs/AID-APPEAL.md.

## 1.45.0 — 2026-12-24

Registration Planner — will my classes fit, and what
is my backup if a section fills? (Academic Hub tracks
assignments once classes exist and Course Drop helps
decide whether to leave a class, but nothing helped
assemble next term's set before registration opens.)
Hand-built release; spec in
`specs/registration-planner.md` (osf spec gate
validated via `osf validate` + `osf add`, item
registered; no model run). **One calm page**
(`#/registration`, Learn door behind the curated
disclosure; Ask routes "registration / register for
classes / add drop / waitlist / class schedule
conflict" here, without stealing course-drop,
academic, or focus questions): the student lists
planned courses (code/name up to 80 characters,
credits 0–6, priority must-have/want/backup, meeting
days Mon–Sun, optional start/end time, optional
section note) in a bounded local list of 12, every
course editable and deletable. **Time conflicts**
between must-have/want courses sharing a day with
overlapping times are flagged by name, day, and
window; touching times are not conflicts and backup
courses are excluded but shown. **Total credits**
count must-have plus want with a plain
light/typical/heavy label and an honest note to check
the school's own credit limit — no invented school
rule. A **before-you-register checklist** (holds
cleared, advisor PIN/meeting, cart built, backup
section for each must-have, registration window time
noted) is toggleable state, and a copyable summary is
built only from the student's own entries. No invented
deadlines or seat counts. **Secret/PII guard:** add
and edit refuse text that looks like a password, API
key, private key, bearer token, or SSN with a plain
reason and never store it (the fields are cleared, not
echoed; the checklist records only that the advisor
PIN step is done, never the PIN); re-reading stored
state re-runs the guard — labelled a safety net, not
a promise. Nothing is sent or synced; no new contact
surface, minors safety untouched, safety and
belonging never paywalled. State stays on the device
only, bounded to 12 courses. No backend — 100k test
trivially passed. 611 tests (578 Node + 33 Python);
new tests in `tests/test_v145_registration.mjs`. See
docs/REGISTRATION.md.

## 1.44.0 — 2026-12-23

Study Memory Inbox — capture quick notes in seconds,
decide later (Academic Hub tracks assignments and
Focus plans the week, but neither was a low-friction
capture inbox with a weekly consolidation step).
Hand-built release; spec in
`specs/study-memory-inbox.md` (osf spec gate validated
via `osf validate` + `osf add`, item registered; no
model run). **One calm page** (`#/study-memory`, Learn
door behind the curated disclosure; Ask routes "study
memory / memory inbox / capture a note / weekly review
/ organize my notes" here, without stealing wellbeing
journal, focus weekly planner, books shared notes, or
journey weekly summary questions): the student captures
a note (category class/deadline/idea/question, text up
to 280 characters, optional course) into an inbox, and
the weekly review promotes durable items to an active
list, archives done or superseded ones, restores,
edits, or deletes any item, and clears the archive in
one tap. Counts for inbox/active/archived, a simple
bounded move log (action, category, date — never the
note text), and a copyable weekly summary built only
from the student's own notes. **Secret/PII guard:**
capture and edit refuse text that looks like a
password, API key, private key, bearer token, or SSN
with a plain reason and never store it (the field is
cleared, not echoed); re-reading stored state re-runs
the guard so a hand-edited local store cannot smuggle
a secret back in — labelled a safety net, not a
promise. No invented or sample notes; nothing is sent
or synced; no new contact surface, minors safety
untouched, safety and belonging never paywalled.
State stays on the device only, bounded to 50 notes
and 50 log entries, every note editable and
deletable. No backend — 100k test trivially passed.
596 tests (563 Node + 33 Python); new tests in
`tests/test_v144_study_memory.mjs`. See
docs/STUDY-MEMORY.md.

## 1.43.0 — 2026-12-23

Textbook Cost Saver (roadmap #5: the textbook and
access-code tax). Hand-built release; spec in
`specs/textbook-cost-saver.md` (osf spec gate validated
via `osf validate` + `osf add`, item registered; no model
run). **One calm page** (`#/textbook-saver`, Learn door
behind the curated disclosure; Ask routes "textbook cost /
access code / cheaper textbook / rent or buy textbook"
here, without stealing books ISBN search, marketplace
buying, money-companion budget, or wellbeing/crisis
questions): the student types course name (optional), how
required the book is, whether graded work needs an access
code, weeks left (optional), the prices they actually saw
(new, used, rental, ebook, older edition — any subset),
library reserve state, older-edition state, and checks
done. Pure deterministic logic ranks the entered options
by exact total, adds a $0 library-reserve option only when
the student confirms one, computes savings versus the
entered new price (unknown stays unknown) and cost per
week, and returns one verdict band (free-first /
cheapest-clear / verify-first / wait-and-see) labelled a
thinking aid, cost-trap flags (access code required but
cheapest copy may not include one, library unchecked,
older edition not allowed, short time left,
recommended-not-required), questions to verify, a copyable
professor email script, and ordered next steps. Every
price is student-entered — no invented store prices, no
store links, never unauthorized textbook copies. Nothing
is bought, ordered, or sent; no new contact surface,
minors safety untouched, safety and belonging never
paywalled. Saved plans stay on the device only, bounded
to 20, deletable. No backend — 100k test trivially
passed. 580 tests (547 Node + 33 Python); new tests in
`tests/test_v143_textbook_saver.mjs`. See
docs/TEXTBOOK-SAVER.md.

## 1.42.0 — 2026-12-22

Roommate Agreement Planner — "how do we split this
fairly and not fight about it?" (belonging help for the
home students actually live in; housing-lease safety
checks a lease before signing and the marketplace helps
adults find roommates, but neither helped people who
already share a home agree the daily rules). Hand-built
release; spec in `specs/roommate-agreement.md` (osf spec
gate validated via `osf validate` + `osf add`, item
registered; no model run). **One calm page**
(`#/roommate-agreement`, Circle door behind the curated
disclosure; Ask routes "roommate agreement / chores /
quiet hours / roommate conflict / split rent with
roommates" here, without stealing housing-safety
lease/scam, marketplace finding-roommates,
money-companion budget, or wellbeing/crisis questions):
the student types people sharing (including them), total
monthly rent, other shared monthly costs, split method
(equal or custom percents adding to 100), chores chosen,
quiet-hours choice, guest policy, shared-space concerns,
and whether a conflict already happened. Pure
deterministic logic returns an exact per-person split
(integer cents, shares sum to the entered total, rounding
remainder cents named with who carries them), a weekly
chore rotation, agreement clauses generated from the
choices, talk-first flags (conflict already happened,
one person carrying much more, zero share, no quiet
hours, unlimited guests, undecided items, no chores,
many concerns), one readiness band labelled a thinking
aid, questions to verify, a copyable conversation script
(repair-first after a conflict), and ordered next steps.
A thinking aid, not a legal lease: school housing rules
vary, so guest limits, quiet-hours rules, and occupancy
appear only as questions to verify. Nothing is sent, no
money moves, no roommate matching, no new contact
surface, minors safety untouched, safety and belonging
never paywalled. Saved plans stay on the device only,
bounded to 20, deletable. No backend — 100k test
trivially passed. 565 tests (532 Node + 33 Python); new
tests in `tests/test_v142_roommate_agreement.mjs`. See
docs/ROOMMATE-AGREEMENT.md.

## 1.41.0 — 2026-12-21

Course Drop Decision Planner — "should I drop this
course?" (hidden-curriculum help, especially
first-generation students; the drop/withdraw decision
named in Grade Rescue only as a deadline to beat).
Hand-built release; spec in
`specs/course-drop-decision.md` (osf spec gate validated
via `osf validate` + `osf add`, item registered; no model
run). **One calm page** (`#/course-drop`, Learn door
behind the curated disclosure; Ask routes "drop a class /
withdraw from a course / should I drop / W on my
transcript / add-drop deadline" here, without stealing
drop-my-major, failing/grade-rescue, office-hours,
registrar-transcript, budget/loan, or wellbeing/crisis
questions): the student types course name (optional),
course credits, total credits, minimum credits they must
keep if known (blank stays unknown — never an invented
threshold), days until the deadline if known, reason,
grade outlook, required-for-degree, retake timing, and
checks already done. Pure deterministic logic returns
credits remaining and load change, one verdict band
(check first / deadline first / dropping may protect /
stay and rescue / talk before deciding) labelled a
thinking aid, never a decision, consequence flags (aid,
prerequisites, transcript/refund, status/eligibility,
deadline state), alternatives to try first, exact
questions, a copyable advisor email script, and ordered
next steps. School rules vary, so aid minimums,
transcript marks, and refund windows appear only as
questions to verify, never as fact. Health/life reasons
point to the existing Wellbeing page; no diagnosis, no
invented resources. Nothing is sent, no enrollment is
changed, no new contact surface, minors safety untouched,
safety and belonging never paywalled. Saved plans stay on
the device only, bounded to 20, deletable. No backend —
100k test trivially passed. 553 tests (520 Node + 33
Python); new tests in `tests/test_v141_course_drop.mjs`.
See docs/COURSE-DROP.md.

## 1.40.0 — 2026-12-20

Campus Office Navigator — "who owns my problem?"
(hidden-curriculum help, especially first-generation
students). Hand-built release; spec in
`specs/campus-office-navigator.md` (osf spec gate validated
via `osf validate` + `osf add`, item registered; no model
run). **One calm page** (`#/campus-offices`, Learn door
behind the curated disclosure; Ask routes "who do I ask /
which office / bursar / registrar / hold on my account /
who handles / campus office / dean of students" here,
without stealing professor office-hours, lease and
housing-cost, budget and loan, or wellbeing and crisis
questions): the student picks a problem category
(bill-or-hold, financial-aid, records-transcript,
advising-degree, housing, health-wellbeing, it-account,
professor-class, safety-reporting, jobs-internships) plus
optional urgency, already-tried state, and a short detail
line in their own words. Pure deterministic logic returns
the generic owner office, what that office can and cannot
decide, what to bring, 3-5 exact questions to ask, a
copyable polite email script (name/ID/date placeholders,
the student's detail line inserted; ClassCircle sends
nothing), an escalation path, and a record-keeping
checklist. Urgency and already-tried change the advice
honestly: urgent means go in person or call rather than
relying on email; no-reply produces a follow-up script
plus escalation guidance. Office names vary by school —
general guidance, not a directory, no campus contacts
invented. Safety invents no resources: immediate danger
means call the local emergency number, and crisis
resources point to the existing Wellbeing page; health is
generic guidance only, never a diagnosis. No new contact
surface, no stranger messaging, no payments, minors safety
untouched, safety and belonging never paywalled. Saved
plans stay on the device only, bounded to 20, deletable;
the detail line is stored only there, only if saved. No
backend — 100k test trivially passed. 540 tests (507 Node
+ 33 Python); new tests in
`tests/test_v140_campus_offices.mjs`. See
docs/CAMPUS-OFFICES.md.

## 1.39.0 — 2026-12-19

Housing & Lease Safety Planner (roadmap #12 Campus Life
Layer, safe slice only). Hand-built release; spec in
`specs/housing-lease-safety.md` (osf spec gate validated via
`osf validate` + `osf add`, item registered; no model run).
**One calm page** (`#/housing-safety`, Learn door behind the
curated disclosure; Ask routes "lease / housing / apartment /
deposit / landlord" here, without stealing enrollment-deposit,
roommate-search, or college-housing questions): lease basics
the student was quoted (total monthly rent, deposit, one-time
fees, lease months, people sharing including them, utilities
estimate, optional days until move-in) and a checklist (lease
in writing, deposit receipt, condition photos, guarantor
requirement, early-termination clause, sublet rule, repair
contact, renters insurance). Pure deterministic logic returns
true monthly cost per person, total move-in cash (first month
plus deposit plus fees, assumption stated), total lease cost
with the deposit kept separate, red-flag warnings for every
unchecked item with a concrete next step and question to ask
(plus large-deposit, missing-utilities, and sharing flags), a
readiness count, and a move-in documentation checklist.
Estimates are labelled estimates; guidance is generic only —
not legal advice, no claim about what any law requires, no
invented campus resources. No listings, no roommate matching,
no contact surface, no payments, minors safety untouched.
Saved plans stay on the device only, bounded to 20, deletable.
No backend — 100k test trivially passed. 529 tests (496 Node +
33 Python); new tests in
`tests/test_v139_housing_safety.mjs`. See
docs/HOUSING-SAFETY.md.

## 1.38.0 — 2026-12-18

Money Companion (roadmap #10: semester money is the quiet
stress under student life). Hand-built release; spec in
`specs/money-companion.md` (osf spec gate validated via
`osf validate` + `osf add`, item registered; no model run).
**One calm page** (`#/money-companion`, Learn door behind the
curated disclosure; Ask routes "budget / meal plan / student
loan / safe to spend" here): money in (monthly job and family
support, optional per-term aid refund spread over the months
left), fixed costs (rent, phone, transport, subscriptions),
variable categories, months/weeks left, and current savings.
Pure deterministic logic returns a weekly safe-to-spend
number after fixed costs, the monthly surplus or deficit, an
end-of-term projection with savings runway when spending
beats income, emergency-cushion progress toward a $500
starter goal (honest framing, no shame), and — only from
numbers the student enters — a meal-plan vs groceries
comparison and a loan payoff estimate (standard amortization,
including the payment-too-low case where the balance never
falls; labelled an estimate, not financial advice). Deficit
warnings carry concrete levers, never moralizing. Basic-needs
help is generic guidance and questions to ask (campus food
pantry, emergency grants, financial aid office) — no invented
campus resources, no fake directory. No product
recommendations, no affiliate anything, no charges, no new
contact surface, minors safety untouched. Saved plans stay
on the device only, bounded to 20, deletable. No backend, no
payments — 100k test trivially passed. 519 tests (486 Node +
33 Python); new tests in
`tests/test_v138_money_companion.mjs`. See
docs/MONEY-COMPANION.md.

Also in this release, agent context hygiene (docs only, no
user-facing change, committed before this release): added a
lean `AGENTS.md` — boundaries, commands, and pointers to the
real docs, nothing a model can infer from the code — with a
test keeping it under 200 lines, pointed at existing docs,
and free of generic advice, lint rules, and duplicated lines.

## 1.37.0 — 2026-12-17

Group-Project Team Planner (roadmap #8: group projects fail on
unclear roles, no milestones, silent members). Hand-built
release; spec in `specs/group-project-planner.md` (osf spec
gate validated via `osf validate` + `osf add`, item
registered; no model run). **One calm page**
(`#/group-project`, Learn door behind the curated disclosure;
Ask routes "group project / team project / group work" here):
course/project name, due date or days left, team size (2–6),
the student's strengths, work style, and up to 6 project
parts they type. Pure deterministic logic returns a role
split sized exactly to the team (coordinator, researcher,
writer/builder, reviewer/presenter combined honestly for 2–3
people, split for 5–6, never inventing teammates),
strength-to-role guidance, starting owner/reviewer suggestions
per part, milestones backwards from the due date (kickoff,
outline, draft, review, final-ready with buffer, due) with
computed dates and a tight-timeline warning, a team contract
(response time, meeting cadence, one shared version, decision
rule, credit, and a silent-member path: talk first privately,
document facts, then instructor — never public ratings), and
a check-in script. Honest note: this plans your team; it does
not match you with strangers. Links only to existing
buddies/circles/rooms routes; no new contact surface, minors
safety untouched, no anonymous peer ratings. Saved plans stay
on the device only, bounded to 20, deletable. No backend, no
payments — 100k test trivially passed. 509 tests (476 Node +
33 Python); new tests in `tests/test_v137_group_project.mjs`.
See docs/GROUP-PROJECT.md.

## 1.36.0 — 2026-12-16

Major Fit Validator (roadmap #9: should I switch majors,
honestly). Hand-built release; spec in
`specs/major-fit-validator.md` (osf spec gate validated via
`osf validate` + `osf add`, item registered; no model run).
**One calm page** (`#/major-fit`, Explore door behind the
curated disclosure; Ask routes "major fit / switch majors /
wrong major / major regret" here): current and optional
alternative major, credits completed / counting toward the
alternative, pace, semesters left, interest and energy ratings
(1–5) for both sides, course-taste checks, optional
student-entered salary figures, and the student's reason. Pure
deterministic logic returns the switch-cost math (credits lost,
extra semesters at the entered pace, honest faster/slower
range; unknown counting credits stay a 0-to-all range, never a
guess), fit signals with the numbers behind them, one verdict
band (stay and deepen / test before switching / switch looks
worth it / not enough signal) that is a thinking aid, never a
promise, a test-before-you-switch checklist, and advisor
questions. Salary figures are only ever what the student
typed, labelled as entered by the student with a source to
verify, and never drive the verdict alone. Honest note: no
guarantee, the college degree audit and advisor are the source
of truth. Links only to existing majors/professions/career/
office-hours/academic routes; talking to students in the
alternative major goes through the existing circles/buddies
surfaces — no new contact surface, minors safety untouched.
Saved plans stay on the device only, bounded to 20, deletable.
No backend, no payments — 100k test trivially passed. 498 tests
(465 Node + 33 Python); new tests in
`tests/test_v136_major_fit.mjs`. See docs/MAJOR-FIT.md.

## 1.35.0 — 2026-12-15

Summer Bridge (roadmap #4: the deposit-to-move-in anti-melt
companion). Hand-built release; spec in `specs/summer-bridge.md`
(spec gate validated, config valid; no model run). **One calm
page** (`#/summer-bridge`, Explore door behind the curated
disclosure; Ask routes "summer bridge / deposited / move-in /
melt" here): college name, start date or weeks left,
first-generation / international / living-at-home flags, and aid
status. Pure deterministic logic returns one phased checklist —
Now / Next / Before move-in / First week — covering aid
verification (worded per aid status), housing or commute,
orientation, holds, health/immunization records, billing,
placement, final transcript, and move-in, each item with why it
matters and what done looks like. Nudges change with
weeks-to-start (early / steady / close / starting now). Honest
note: no guarantee, the college's portal and letters are the
source of truth, nothing invented about the named college.
Pre-arrival belonging links only to the existing buddies/circles
surfaces — no new contact surface, minors safety untouched.
Saved plans stay on the device only, bounded to 20, deletable.
No backend, no payments — 100k test trivially passed. 487 tests
(454 Node + 33 Python); new tests in
`tests/test_v135_summer_bridge.mjs`. See docs/SUMMER-BRIDGE.md.

## 1.34.0 — 2026-12-14

Grade Rescue Plan (roadmap: the "am I going to fail?" sheet).
Hand-built release; spec in `specs/grade-rescue-plan.md`.
**One calm page** (`#/grade-rescue`, Learn door behind the
curated disclosure; linked from Academic Hub grades; Ask routes
"failing / raise my grade / what do I need to pass" here): course,
points earned/possible, points still to come, target percent,
days left, up to five weak topics (prefilled from the student's
own practice weak topics when signed in). Pure deterministic
logic reusing `gradeForecast` returns one rescue sheet — the
honest math (secured / reachable / out of reach / missed, never
a promised grade), a plain reframe when out of reach (best
finish still open, protect other courses, talk to instructor or
advisor before option deadlines), a week-by-week plan (weakest
topic first, interleaved, light final days), a this-week
checklist, and links only to existing help (rooms, questions,
tutors, office-hours prep, focus). Saved sheets stay on the
device only, bounded to 20, deletable. No backend, no payments,
no new contact surface — 100k test trivially passed. 473 tests
(444 Node + 29 Python); new tests in
`tests/test_v134_grade_rescue.mjs`. See docs/GRADE-RESCUE.md.

## 1.33.1 — 2026-12-13

First-impression fixes (hand-built; the three defects found in the
Dec 12 morning check). **No cold-load flash:** the static shell
stays hidden until the app renders the real first screen
(`cc-ready`), with a 4-second failsafe and a no-JS override so the
page can never stay blank. **Hero pill:** the "Matched" pill now
hangs below the preview card instead of overlapping its title bar.
**Pricing link:** "Pricing & questions" on the dark CTA band is
white and underlined, above the decorative rings — it was
ink-on-indigo and unreadable. No feature, route, or data change;
100k test untouched. 462 tests (433 Node + 29 Python); new tests in
`tests/test_v1331_first_impression.mjs`.

## 1.33.0 — 2026-12-12

Office-Hours Prep (roadmap: office-hours prep for students nobody
taught the script — first-generation students especially).
Hand-built release; spec in `specs/office-hours-prep.md`.
**One calm page** (`#/office-hours`, Learn door; Ask routes
"office hours / talk to my professor" here): pick one of six
purposes (stuck, grade/feedback, course/path advice, research,
future recommendation, introduce myself), add course/teacher,
where you are stuck, and what you tried — get a prep sheet with
an opener in plain words, three questions worth asking, what to
bring, etiquette (posted times or email first; never ask for
marks directly), a before-you-knock checklist, and a same-day
thank-you. Pure deterministic logic, no model, nothing sent to
any teacher; saved sheets stay on the device only, bounded to
20, deletable on the page. No backend — 100k test trivially
passed. 458 tests (429 Node + 29 Python). See
docs/OFFICE-HOURS.md.

## 1.32.0 — 2026-12-11

Radical declutter (owner critique: too busy, every screen too
much content, not appealing, not mature). Less is the product.
**Landing** cut from 8 sections / 19 cards to hero + 3 pillars
(Learn / Connect / Discover) + how it works + pricing teaser;
persona-door walls, bento catalog, earn visual, voices and FAQ
walls removed (FAQ via Pricing & questions link).
**My Day** above the fold is now greeting + ONE priority
(rest behind "Next in line") + compact today row + one
progress ring + one help row + Ask; goals, focus timer,
continue, recommendations, reminders, daily question,
challenge and weekly progress behind "More of today".
**Door pages** are short curated row lists (max 6), rest
behind disclosure; Ask-a-Senior card and banners removed.
**Marketplace** opens with title, one line, search and
listings; how-it-works/tiles/trust, type chips and browse
chips (capped 4), wanted board, sell form and
your-marketplace behind disclosure.
**Sidebar** shows only the 5 doors; all tools behind an
"All tools" disclosure; promo card removed. Footer trimmed.
**Pricing** checklists shortened; full matrix, free-Pro
detail and FAQ behind "Compare every feature".
Ask bar hint wall removed. Calm page width, quiet links,
disclosure styling in CSS. No feature removed — every route
reachable via doors, disclosure, search and Ask.
451 tests (422 Node + 29 Python). See docs/DECLUTTER.md.

## 1.31.0 — 2026-12-11

Logged-in experience rethink (owner critique: signed-in home
repeated the landing feature list). Hand-built release.
**Logged-in home is personal only** — My Day command center
with journey stage, one prioritized list (deadline + impact +
struggle, reasons shown, focus launch, help CTA), today's
timetable, exam countdowns, study plan, progress rings +
timeline (GPA trend, syllabus confidence, completion, study
minutes, weekly summary, milestones), help nearby (buddies
online, tutors, circle activity, wanted matches) and
continue-where-you-left-off. No hero/catalog/pricing for
members; discovery under Explore; guest landing unchanged.
**Automatic progression** — term-date proposal engine
(HS 9-12, senior admitted to freshman, college semester/year
rollover, graduation) stored in `student_progression`;
system proposes with one-tap confirm/dismiss (30-day snooze),
never silently changes grade/persona; subjects carry forward,
new-year circles suggested, pass-it-on prompted.
**Books & Materials front** (`#/marketplace?tab=materials`) —
textbooks by course/ISBN, notes, lab kits, calculators,
drafting/art/music instruments, senior-to-junior framing,
same-college pickup, used-vs-new guidance, wanted-match
in-app alerts (DB trigger), seller chat after mutual accept
with healthy-chat moderation + minors rules in SQL
(migration 30, applied; anon 401 on private tables verified).
444 tests (415 Node + 29 Python). See docs/COMMAND-CENTER.md.

## 1.30.0 — 2026-12-11

Product-maturity pass (owner critique: looked like a student
project, not a serious public product). Hand-built release.

Shipped: **Guest marketing chrome** — logged-out visitors on
home/pricing/tour/pilot no longer see the 30-item app sidebar;
landing is a centered marketing layout, Profile hidden for
guests, feedback FAB members-only. **Hero rebuilt** — copy
left, product preview right (was stacked with overlap and dead
space), trust row (free forever · no targeted ads · safety
never paywalled · open source), "Illustration" label retired.
**Brand system** — real logo mark (assets/brand/logo.svg),
SVG favicon, Apple touch icon, 1200x630 OG/Twitter image,
canonical + social meta, docs/BRAND.md. **Pricing polish** —
checklist word-gap bug fixed, calm check marks, Pro card
emphasis. **Footer rebuilt** — was malformed HTML with stale
labels; now Product/Guides/Trust columns with GitHub, security,
contributing and license links. **Open-source maturity** —
product-grade README with screenshots, CONTRIBUTING,
CODE_OF_CONDUCT, SECURITY, issue/PR templates. **Care** —
focus-visible rings, reduced-motion support, print styles,
balanced headings. 432 tests (403 Node + 29 Python).

## 1.29.0 — 2026-12-11

Intelligence layer + College Discovery complete (pillar 6
shipped — the last partial; now **12 shipped · 0 partial ·
0 missing**). Docs in docs/INTELLIGENCE.md. Hand-built
release (factory/harness code generation remains
quota-bound; labelled honestly). 424 tests (395 Node +
29 Python).

Shipped: **Journey profile** (`#/journey`, Profile door) —
goals, struggles, interests, learning preferences, target
colleges/careers, GPA/SAT/ACT, budget, region/size/type
preferences; explicit per-type consent toggles (recommendations
master, Circle AI context, academic/focus/community/career/
college signals) defaulting OFF in the database; correct,
delete and JSON export-my-data controls. **Recommendations**
on My Day and the journey page — deterministic rules over
real rows (weak topics, overdue work, exams, deadlines,
habits, saved colleges, assessment, struggles), every item
showing its reason, with Helpful/Dismiss feedback persisted
owner-private; AI enrich through the existing /api/ai
endpoint with honest not-configured state. **Weekly progress
coach** across academic/focus/community/career with the next
3 actions, never a worth score. **College Discovery
completion** — eligibility assessment (GPA/scores vs admitted
bands, reach/target/likely with honest uncertainty),
journey-profile college recommendations with reasons,
official/virtual-tour link-outs (moderated approved links +
labeled College Scorecard/search link-outs), verified
enrolled-student reviews (teaching/campus/support, moderated,
report auto-hide, never person ratings; enrolled-only
enforced in RLS), community accommodation/campus-life info
(moderated, minors guardian-consent gate), owner moderation
queue in Admin. **Ask Class Circle** suggestions are
journey-aware only under consent. Migration 29 (six tables;
journey/feedback owner-private, no anon grant) applied live;
demo seed is six official college homepages as approved
links — no fake reviews or campus info. Remaining honest
gaps: live College Scorecard API data (key pending),
institution-verified accommodation data, AI generation when
the Gemini key lands.

## 1.28.0 — 2026-12-11

Wellbeing & Support complete (pillar 12 shipped — the last
missing pillar; now 11 shipped · 1 partial · 0 missing).
Docs in docs/WELLBEING.md. Hand-built release
(factory/harness code generation remains quota-bound;
labelled honestly). 407 tests (378 Node + 29 Python).

Shipped, one page `#/wellbeing` with seven tabs and crisis
resources (988, Crisis Text Line, SAMHSA, 911) rendered at
the top of every tab: **daily check-in** — mood/energy/stress
1-5 scales, tags (sleep, exams, friends…), private history,
gentle plain-word trends, never a diagnosis or worth score;
break reminders integrated with Focus. **Journal** —
owner-only entries, gratitude/reflection/exam-stress prompts,
search own entries, plain-text export, delete forever.
**Breathe** — guided breathing timer with visual circle
(box, 4-7-8, calm; stop anytime, reduced-motion respected),
text-guided mindfulness library, private session log.
**Sleep** — bed/wake log, duration across midnight,
consistency chart, wake-spread in plain words, wind-down
checklist. **Support** — moderated campus counseling
directory (student-added rows land pending, owner approves,
official https links only) under always-visible national
resources. **Exam stress** — plan templates by days left,
private checkable plans, grounding exercises, study-break
planner linked to Focus. **Peer circles** — wellbeing circle
type with extra moderation rules, pseudonym-to-peers posting
(author_id has no client select grant; authors delete via
my_wellbeing_post_ids), report auto-hide at three, creator/
owner moderation, minors need guardian consent in the
database to create/join/post. Migration 28 (eleven tables,
owner-private RLS for mood/journal/sleep/settings/
mindfulness/exam plans — no public read ever, no anon grant)
applied live; demo seed is one labeled sample peer circle —
no fake mental-health data, no fake counseling listing.
Wellbeing is never paywalled. Remaining honest gaps:
institution-verified counseling listings, wearable sleep
import.

## 1.27.0 — 2026-12-11

Marketplace extras complete (pillar 11 shipped; still
10 shipped · 1 partial · 1 missing — pillar 11 deepened).
Docs in docs/MARKETPLACE.md. Hand-built release
(factory/harness code generation remains quota-bound;
labelled honestly). 394 tests (365 Node + 29 Python).

Shipped, one page `#/marketplace-extras` with five tabs:
**Rentals** — textbooks/calculators/dorm items per
day/week/semester, refundable-deposit labels, availability
dates, request flow with two-sided return confirmation
(requested → accepted → active → returned → completed,
trigger-enforced, one active rental per item), rent
recomputed in SQL from period + dates, ledger honesty
(completed only, deposits excluded, no money moves).
**Roommate discovery** — adults only, minors excluded
entirely in the database (samples included); profile cards
(college, budget range, move-in, habits), preference match
with reasons, mutual-interest contact under the existing
request rules (blocks honored), safety guidance, no exact
address or contact details storable. **Student deals
board** — 19 curated programs (software, tech, transport,
food aggregators, media) in `data/deals.json`, labeled
curated + verify on the provider, official links,
typical-expiry labels, save-to-list; sponsored-label
framework ready and none sponsored; no fake coupons.
**Accommodation listings** — adults only, verified student
posters with right-to-list attestation, coarse college-area
location only (no address column exists), price/dates,
report auto-hide at three, scam warnings and flags, mutual
interest. **Seller analytics (Pro)** — views/requests/
conversion per listing from real recorded events (one view
per signed-in viewer per day, never own views), Pro-gated
in SQL, honest null conversion; featured listing framework
is points-based (50 circle points, 7 days, capped), labeled
a points boost, no payment yet, never buys rating.
Migration 27 (ten tables, RLS, no anon, capacity/overlap/
transition triggers) applied live; demo seed with labeled
samples. Remaining honest gap: payments live (Stripe gate).
## 1.26.0 — 2026-12-11

Career & Future complete (pillar 10 shipped; now
10 shipped · 1 partial · 1 missing). Docs in docs/CAREER.md.
Hand-built release (factory/harness code generation remains
quota-bound; labelled honestly). 381 tests (352 Node + 29 Python).

Shipped, one page `#/career` with six tabs, persona-framed
(high school explores lightly, college launches, tutor/mentor
guides, alumni gives back): **Portfolio builder** —
projects/experiences/research/volunteering/awards with role,
skills, https links and honest outcomes; private by default,
public to signed-in members via share link (minor public needs
guardian consent, report auto-hide at three), print view and
copy-as-text. **Internship discovery + tracker** — 16 curated
program types (federal Pathways, NSF REU, NASA OSTEM, NIH SIP,
industry student programs, campus/Handshake, nonprofit,
AmeriCorps, apprenticeships) with official links labeled and
typical windows labeled as planning patterns; no fake listings
anywhere — the tracker holds only student-added opportunities
(company, role, deadline, saved/applied/interview/offer
pipeline) with deadline reminders in the reminder center.
**Mock interview practice** by field (behavioral core +
technical/role sets, original questions), timed, STAR
self-review, AI feedback through the existing interview-coach
endpoint (prompt broadened; honest not-configured state,
self-review always works). **LinkedIn guidance** — 11-item
completeness checklist, headline/summary templates with visible
placeholders, networking message templates; drafts private,
nothing posted for you, minimum-age honesty note. **Alumni
mentor role** — role `alumni` in onboarding/profile, opt-in
directory (adult, signed-in, self-reported role labeled),
matching with reasons, office hours, referral guidance (never
promised referrals); mentoring requests reuse the mentorship
flow and its gates (capacity, blocks, guardian consent).
**Career progress dashboard** — roadmap progress, skills,
portfolio, pipeline, LinkedIn, mock practice and certifications
tracked (target-date reminders, earned needs a date) from real
rows only. Migration 26 (seven tables, RLS, no anon), demo seed
(senior + alumni + labeled samples), `data/career.json` v1.0.0.
Remaining honest gaps: no live listing feed or employer
partnerships (by design), alumni role/employer self-reported.

## 1.25.0 — 2026-12-11

Books & Resources complete (pillar 9 shipped; now
9 shipped · 2 partial · 1 missing). Docs in docs/BOOKS.md.
Hand-built release (factory/harness code generation remains
quota-bound; labelled honestly). 365 tests (336 Node + 29 Python).

Shipped, one page `#/books` with six tabs, every persona:
**Textbook search** by title/author/ISBN — ISBN check-digit
validation (ISBN-10 converts to ISBN-13), Open Library public API
client-side (no key, 8-second timeout), results cached in
`book_cache` with a freshness date (30-day TTL, stale labeled),
graceful local fallback offline (shelf, cache, open resources).
Each result links to a WorldCat library search (availability
never claimed), matching marketplace used copies/pass-it-on, and
free open alternatives labeled as a different book.
**Required reading lists** per course/college, private or shared
(moderated: report auto-hide at three), items with
required/recommended/optional, per-student owned/needed/borrowed
marks with progress. **Open educational resources** — 26 curated
links (OpenStax, MIT OpenCourseWare, Khan Academy, LibreTexts,
CK-12, PhET, Saylor, Open Textbook Library, Project Gutenberg)
with subject/level search and license labels to verify on the
provider page. **Personal shelf** — want (wishlist)/reading/done,
owned flag, progress %, private notes. **Shared notes library**
— original student notes with attribution, subject/course tags,
helpful votes + saves as quality signals, report/takedown,
own-work attestation required by UI, logic, check constraint and
insert policy. **Book reviews** — shelf-checked in the database:
the reviewer must own or have read the book on their shelf and
the claimed basis must match that row; honestly labeled
self-attested, not a purchase receipt. Integrity is structural:
no table can hold a textbook copy (metadata-only cache, text-only
notes, no file column) — never unauthorized textbook
distribution. Schema (migration 25, applied live): ten tables
with RLS, no anon access (anon 401 verified), minors gate on
publishing shared content. Demo seed: Maya + Jordan shelves,
lists, notes and reviews plus labeled samples. Honest gaps: no
live library availability or e-book lending (link-out today).

## 1.24.0 — 2026-12-11

Course & Career Discovery complete (pillar 8 shipped; now
8 shipped · 3 partial · 1 missing). Docs in docs/DISCOVERY.md.
Hand-built release (factory/harness code generation remains
quota-bound; labelled honestly). 350 tests (321 Node + 29 Python).

Shipped, one page `#/discover` with five tabs, every persona
(HS choosing a direction, college confirming/adding/pivoting,
tutors/mentors guiding): **Interest + skills assessment** —
22 statements (RIASEC-style interests, strengths, work style),
scored profile with top codes, majors/careers mapped **with
reasons**, saved privately to the journey profile, retakes
append; labeled guidance, not diagnosis or destiny.
**Degree-to-career mapping explorer** — major to careers and
career to majors, skills needed, typical courses, browse/search/
filter (interest type, math intensity) and compare up to three
majors (workload, math, outcomes as typical-pattern labels).
**Career roadmaps** — per-career five steps HS to first job
(subjects, experiences, internships, certifications) with a
personal saved checklist, progress, next step and private notes.
**Salary/demand** — approximate bands + growth-outlook labels
editorially summarized from the BLS Occupational Outlook
Handbook with per-career official verify links; never precise
fabricated current figures. **Certification discovery** — 24
curated certs (IT, health, business, trades) with provider,
level, typical cost-range labels and official links. **Course
discovery upgrade** — prerequisite chains visual (ordered steps
+ what a course unlocks), major/minor comparison (overlap,
added credits, load label), 12 open online courses labeled
free/open with provider links. Datasets versioned with freshness
(majors/professions v1.1.0, discovery v1.0.0). Schema
(migration 24, applied live): two owner-only tables
(`career_assessments`, `career_roadmap_progress`), RLS, no anon
access (anon 401 verified). Demo seed: Maya + Jordan quiz
results and roadmaps. Honest gaps: no live labor-market feed,
no institution-specific program outcomes.

## 1.23.0 — 2026-12-11

College/Admissions extras complete (pillar 7 shipped; now
7 shipped · 4 partial · 1 missing). Docs in docs/ADMISSIONS.md.
Hand-built release (factory/harness code generation remains
quota-bound; labelled honestly). 336 tests (307 Node + 29 Python).

Shipped, one page `#/admissions` with six tabs, persona-gated
like Apply (high schoolers always; college students via the
transfer/grad/scholarships opt-in): **Scholarship search** over a
curated, versioned 42-program dataset (`data/scholarships.json`)
— federal grants, national need/merit, field/identity programs,
graduate fellowships, eight state programs — with filters
(level/state/major/need-merit/first-gen) and eligibility matching
from GPA/state/major/first-gen plus an optional income band that
stays on the device and is never stored server-side. Amounts and
deadlines are typical/approximate labels with official-site links;
no precise current deadline is ever stated. Save + deadline
tracker (the date the student verified) merged into the Apply
deadline calendar and the reminder center. **Tuition/net-price
calculator** — sticker band vs estimated net range by income
band, four-year projection at +3%/yr, saved/application colleges
compared side by side, fee-waiver guidance; labeled estimate, not
an offer. **Interview prep** — 18-question bank, timed practice
with typed answers, self-review checklist, AI feedback via the
existing endpoint (new `interview_coach` mode, honest
not-configured state, never scripts answers), college-specific
prep notes, saved attempts. **Resume builder** — education,
activities, awards, experience, skills; three clean templates,
completeness checklist, saved versions with one primary,
print/PDF via browser print CSS, plain-text copy; shared asset
for the career pillar next. **Recommendation tracker** —
recommenders with asked/agreed/reminded/received/thanked status,
per-college deadlines in the same calendar/reminders, next-step
guidance and a thank-you note helper the student sends
themselves. **Financial-aid comparison** — student-entered offer
letters compared by net cost where only gift aid lowers cost and
loans/work-study stay separate, four-year net and loan totals,
honest flags. Schema (migration 23): five owner-only tables
(`saved_scholarships`, `interview_practice`, `student_resumes`,
`recommenders`, `aid_offers`), RLS, no anon access. Demo seed:
Maya Chen tracked scholarships, resume versions, recommenders,
interview practice and two aid offers. Honest gaps: no live
scholarship deadline feed, no institution-verified aid data,
state coverage is eight states.

## 1.22.0 — 2026-12-11

Tutors & Mentors complete (pillar 5 shipped; now 6 shipped ·
5 partial · 1 missing). Docs in docs/TUTORS.md. Hand-built
release (factory/harness code generation remains quota-bound;
labelled honestly). 320 tests (291 Node + 29 Python).

Shipped: **Availability calendar** — tutors set weekly windows
plus unavailable/extra-hours exception days on Teach & earn;
students see real open slots for the next 14 days on tutor
cards and in the booking dialog (windows minus exceptions
minus overlapping bookings, stepped by session length;
overlapping windows refused in the database). **Booking flow**
— pick a slot, request (optional bundle pack), tutor confirms
with their own https meeting link or a campus public-place
label (no fake built-in video) or declines; confirming
declines overlapping pending requests and double-booking is
refused by trigger. Cancel either party (inside 2 hours =
recorded late cancel), reschedule with 12 hours notice at
most twice (student moving a confirmed session asks the tutor
to reconfirm), completion only by the tutor after start —
all enforced by a DB guard trigger, not just the UI.
Reminders for sessions, group sessions and unrated completed
sessions join the in-app reminder center. **Group tutoring** —
tutor creates a session (topic, 2–30 seats, price per seat),
students reserve seats, capacity enforced under a row lock
with trigger-maintained seat count and per-seat price
snapshot. **Session history** — upcoming/past for student and
tutor with place/link, tutor/student notes after completion
and a rating prompt. **Credential verification** — qualification
+ institution + optional document to the private
`tutor-credentials` bucket (owner-folder paths, signed links);
owner review queue in Pilot admin approve/reject; the Verified
credentials badge is trigger-maintained and appears only
after approval — the blanket "Verification pending" label is
replaced by honest "Credentials not verified yet" (pending /
not-approved states shown to the tutor themselves).
**Pricing/packages clarity** — hourly rate, bundle packs with
per-session price and saving, 10% Free / 5% Pro commission
next to every price, combined 1:1 + group earnings ledger;
ledger only, no money moves until payments launch.

Backend: migration 22 applied live — 6 tables (availability,
exceptions, packages, group sessions/joins, verifications)
plus booking columns on session_requests and the private
storage bucket; RLS on, no anon grants (anon 401 verified),
minors cannot tutor and minor booking needs guardian consent
in RLS, indexes on tutor + time orderings. Demo seed
(`tools/seed-tutors-demo.sql`): badged demo tutors with weekly
windows, exceptions, packages, Sofia approved / Marcus pending
verification, confirmed/requested/completed bookings and group
sessions with reserved seats. Still missing, named in VISION:
payments live (Stripe gate), built-in video, background checks.

## 1.21.0 — 2026-12-11

People & Community extras (pillar 4 deepened; still 5 shipped ·
6 partial · 1 missing). One Community surface at `#/community`
(Circle door + sidebar, every persona) with five tabs, docs in
docs/COMMUNITY.md. Hand-built release (factory/harness code
generation remains quota-bound; labelled honestly). 306 tests
(277 Node + 29 Python).

Shipped: **Class activity feed** — unified read model over
member circle posts (posts/questions/resources/wins), open help
requests, relevant new listings, upcoming events and recent Q&A,
merged newest-first with college/subject relevance, filters and
bounded pagination (20/page). Each source keeps its own RLS;
blocked authors never appear; report + auto-hide at 3 (help
reports added). **Campus events board** — study session,
workshop, club, career and social events by college, circle or
community; RSVP going/interested/cancelled with capacity as a
database fact (row-lock trigger, trigger-maintained count);
attendee lists private (own + creator, count for everyone
else); locations are public-place labels or an https online
link only — no private/home location kind exists. Minors need
guardian consent to create/RSVP and minor-created events carry
only a coarse public location (trigger-enforced). Report +
auto-hide at 3. **Peer mentorship matching** — verified adult
senior mentors matched by same college, same major, shared
subjects and goal topics with reasons shown (no hidden person
score); request/accept flow reusing the contact rules (blocks,
minors gate, mentor-only accept, capacity, either side ends);
mentorship goals and weekly check-ins visible only to the
accepted pair, moderation-flagged text refused. **Find someone
studying now** — opt-in coarse presence by subject/course,
default off, time-boxed to 4 hours, no location column, rough
time bucket only; join a study room or propose a session
(recipient accepts; contact gates in both directions). A
minor's presence is visible only to verified students and only
with guardian consent — never publicly. **Subject Q&A upgrade**
— ask/answer by subject and course, accepted-answer marking
(question solved, accepted sorts first), helpful votes on
answers never people (one per student, never your own), search
and subject filter, report + auto-hide at 3.

Backend: migration 21 applied live — 14 tables (events, RSVPs,
event reports, mentorship offers/requests/goals/check-ins,
study presence/proposals, Q&A questions/answers/votes/reports,
help reports), RLS on, no anon grants (anon 401 verified),
column grants keep moderation counters and safety flags
client-unwritable, indexes on college/circle/subject + time
orderings, bounded lists, no realtime. Demo seed
(`tools/seed-community-demo.sql`): badged demo members host 3
events with RSVPs, Grace mentors Jordan (accepted, goals +
check-ins), Jordan and Daniel studying now (presence expires
in 2 hours; re-run seed to refresh), solved calculus Q&A with
a helpful vote. Still missing, named in VISION: subject
communities at scale and group messaging.

## 1.20.0 — 2026-12-11

Focus & Productivity complete (pillar 3, docs/VISION.md:
partial → shipped; 5 shipped · 6 partial · 1 missing). One
Focus surface at `#/focus` (Learn door + sidebar, every
persona) with seven tabs, plus My Day widgets. Hand-built
release (factory/harness code generation remains quota-bound;
labelled honestly). 296 tests (267 Node + 29 Python).

Shipped: **Habit tracker** — habits with target days/week,
category and cue; daily check-ins, streaks, Mon–Sun week view,
archive. **Smart reminders** — in-app reminder center
generated from real rows (assignments due/overdue, exams,
buddy + tutor sessions, application deadlines for high
schoolers and opted-in paths only, today's plan blocks, habit
nudges, challenge check-ins, daily question) with per-category
preferences, lead days, quiet hours, snooze/dismiss.
Email/push preferences are saved for a future sender and
**nothing is emailed yet** — the outbox/scheduler/sender design
is documented in docs/FOCUS.md; no fake notifications.
**Daily/weekly planner** — study/class/personal blocks with
times, week view with prev/next, done toggles, overlap
warnings, today's plan on My Day. **Distraction journal** —
what/when/minutes/trigger/next-time note, pattern summary by
trigger and time of day ("patterns, not blame"). **Study
challenges** — 7/14/30-day personal and circle challenges,
create/join/leave, daily check-in with minutes, personal
progress and streaks; circle aggregates are counts only via
`challenge_aggregate` RPC — no leaderboard, no ranking.
**Accountability partner** — second mutual accept on top of
the accepted-buddy gate (`private.can_chat_pair`: no block,
minors need guardian consent + verified counterpart, enforced
in RLS), shared goals visible only to the accepted pair,
weekly check-in prompts, healthy-chat moderation on all shared
text, ending the link stops sharing. **Productivity
analytics** — focus minutes/sessions (Pomodoro now logs real
sessions), goal completion, habit consistency, buddy sessions,
distraction patterns, SVG charts, several honest signals and
never a worth score. **Burnout warning** — gentle,
non-diagnostic pattern signals (very long focus without
breaks, late nights, no rest day, missed breaks) computed
client-side from the student's own logs, rest suggestions,
wellbeing support link and 988; never a diagnosis, no health
inference stored. **Daily question + today's challenge** —
24-question curated bank rotated deterministically by
subject/persona, answer streak, explanation; weekly progress
summary card on My Day and Focus overview. Daily goals moved
from device-local to synced account rows (one-time import of
today's local goals).

Backend: migration 20 applied live — 15 `focus_*` tables,
owner-only RLS with column grants and indexes, no anon access
(anon 401 verified on tables and the aggregate RPC), circle
challenges member-gated with guardian consent for minors,
accountability transition guard (proposer cannot self-accept).
Demo seed (`tools/seed-focus-demo.sql`): badged demo members
get habits, plan blocks, sessions, journal, challenges, an
accepted accountability link, daily answers. Still missing,
named in VISION: email/push reminder delivery and calendar
sync.

## 1.19.0 — 2026-12-11

AI Study Buddy complete (pillar 2, docs/VISION.md: partial →
shipped; 4 shipped · 7 partial · 1 missing). One Study Buddy at
`#/study` (Learn door + sidebar, every persona), AI through the
existing `/api/ai` endpoint with five new modes; honest
not-configured state until the owner adds `GEMINI_API_KEY` in
Vercel — every manual/rule-based path works now, no fake AI.

Shipped: **Quiz generator** — subject/topic or pasted notes →
original MCQ/short-answer quiz (JSON-only AI output, parsed and
normalized client-side, labeled AI-generated practice); take in
app with scoring, explanations, per-topic breakdown, saved
attempts. **Manual quiz builder** fallback (no AI needed).
**Flashcards** — manual decks + AI generation from topic/notes;
SM-2-lite spaced review (again/hard/good/easy intervals, ease
clamped, 180-day cap), review session UI, due counts, mastered
count; optional read-only sharing to one circle (members copy a
deck onto their own schedule; grades never shared).
**Practice tests / mock exams** — timed mode from any quiz in
the bank (own or circle-shared) or a mixed mock across quizzes,
auto-submit at zero, results breakdown by topic, attempts saved.
**Document tutor** — paste text or upload .txt/.md (read
client-side, 20,000-char cap), questions answered only from the
document; keyword line search as the labeled non-AI fallback;
PDF text extraction not built in (paste text, said plainly).
**Lecture summarizer** — structured summary + key terms + likely
exam points + check questions; rule-based outline fallback.
**Weak-topic identification** — quiz topic breakdowns merged
with syllabus confidence (v1.18 academic_topics), weakest first,
each with next actions (explain, flashcards, practice, tutor,
buddy). **Revision planner** — exam date + topics → day-by-day
rule-based plan (weakest first, interleaved, light final day),
saveable; AI enrich optional. **Explain-like-15** mode +
step-by-step solver framing in Circle AI: teaches the method,
refuses copy-ready graded work.

Migration 19 applied live (201): study_quizzes, study_attempts,
study_decks, study_cards, study_notes — owner-only RLS, no anon
grant, column grants (profile_id insert-only), indexes per
screen, bounded lists; quizzes/decks optionally shared read-only
to one circle (member read policy), attempts/notes never shared;
ai_usage feature allow-list extended to the five new modes, plan
caps unchanged (Free 10/day, Pro 100/day). Demo seed
(`tools/seed-study-demo.sql`, relative due dates, re-runnable):
Jordan (college) CS quiz + attempt + trig deck, Maya (high
school) biology quiz + mock attempt + deck + revision plan,
through the real tables. Hand-built; 281 tests green (252 Node
+ 29 Python).

## 1.18.0 — 2026-12-11

Academic Hub complete (pillar 1, docs/VISION.md: partial →
shipped; 3 shipped · 8 partial · 1 missing). One persona-aware
system at `#/academic` (Learn door + sidebar): high-school
homework and college assignments are the same rows with different
labels (subject/course, teacher/instructor).

Shipped: **Assignment tracker** — CRUD with subject, title, due
date/time, status (not started / in progress / submitted /
graded), priority, notes; overdue / due today / this week / later
/ done grouping. **Projects** — group work on the same system
(kind=project) with milestone checklists and member names as plain
text (no contact surface). **Timetable** — weekly class schedule
CRUD with a today view. **Grades & GPA** — per-course grades
(percent, points, or letter), credit-weighted 4.0 GPA,
points-weighted course standing, a what-do-I-need forecast
(reachable / secured / out of reach, honestly), grade trend.
**Attendance** — present/absent/late per course per day, percent
(late counts as attended), shortage warning under 75% with the
number of attended classes needed to recover. **Syllabus topics**
— confidence (not started / learning / confident) with progress
per subject. **Progress report** — completion rate, GPA,
attendance, topic confidence, streak, SVG grade-trend chart and
per-course bars; several signals, never one score for a student.
**My Day** now shows today's classes, overdue and due-today work
and the next exam from real rows. Ask Class Circle routes
homework/GPA/timetable questions to the Hub.

Migration 18 applied live (201): academic_assignments,
academic_classes, academic_grades, academic_attendance,
academic_topics — owner-only RLS, no anon grant, column grants
(profile_id insert-only), indexes per screen, bounded lists
(≤200). Own records are never paywalled (feature matrix), never
ranked or compared, and never feed ads/matching. Demo seed
(`tools/seed-academic-demo.sql`, relative dates, re-runnable):
Jordan (college) and Maya (high school) academic records through
the real tables. Hand-built; 268 tests green (239 Node + 29
Python).

## 1.17.0 — 2026-12-11

Growth engine slice (owner strategy: a business, not just an app —
acquisition, engagement, retention, monetization, network effect).
`docs/STRATEGY.md`: growth flywheel, acquisition channels ranked
(institution communities, ambassadors, SEO, referral rewards,
social, partnerships, seasonal campaigns), three businesses
(Student / Marketplace / Campus), revenue-mix hypothesis, ads
policy (contextual and clearly labeled only, later; never in AI
chat, DMs, grades, wellbeing or financial surfaces; minors never
behaviorally profiled; no pay-to-rank; counsel review before
launch), founder metrics, 90-day MVP checklist mapped to shipped
state. Renunciations preserved; copy now says "no targeted ads".

Shipped: **Invite Your Class** — one link per circle/class/course
community (`#/class/<circle-code>/<inviter-code>`), public landing
showing the community waiting (members, college, topic), pending
invite survives signup/onboarding, then auto-joins and records
attribution. **Referral dashboard** (`#/invite`): personal + class
links with share/copy, invited/activated counts, non-cash points
ledger (10 per activated referral — profile + first real action,
never bare signups; badges now, Pro trial days when payments
launch). **Campus Ambassadors** (`#/ambassador`): adults-only
apply flow, owner approval queue in admin, approval grants badge +
free founding Pro + 50 points (flag/plan not user-writable).
**Founder metrics** in owner admin: signups, WAU/MAU activity
proxies, activation, community join %, invites per active,
free-to-Pro waitlist conversion, D1/D7/D30 retention cohorts,
demo excluded by default with toggle — aggregates only, owner-only
RPC. **SEO guides**: three genuinely useful public pages under
`guides/` (CS colleges in Georgia from inventory, how to choose a
college, scholarship guide) with meta/OG/canonical, linked from
the footer; no thin programmatic pages.

Migration 17 applied live (201): referrals, points_ledger,
ambassador_applications, circle invite codes, activity/activation
helpers, founder_metrics. Live anon verification:
resolve_circle_invite 200 with community facts; founder_metrics,
referrals, points_ledger, ambassador_applications and
circles.invite_code all 401. Hand-built; 254 tests green
(225 Node + 29 Python).

## 1.16.0 — 2026-12-11

Vision blueprint adopted (owner, Dec 11): one student, one
platform, every step HS → college → graduation → first career.
`docs/VISION.md` maps the 12 pillars to honest current state
(2 shipped · 9 partial · 1 missing — wellbeing), ranked gap queue
and phased roadmap for the daily release train; machine-readable
map is `PILLARS` in logic.js.

Shipped this release: five-door navigation (Home/My Day, Learn,
Circle, Explore, Profile) across top bar, grouped sidebar and
mobile bottom bar, every existing route under exactly one door,
persona-filtered contents; **My Day** home command center for
signed-in students (persona next step, coming-up exams/deadlines/
sessions from real data, daily goals capped at five, Pomodoro
focus timer, study streak); **Ask Class Circle** universal entry
(search-shaped queries route to colleges/courses/listings/people
with the search prefilled, everything else to Circle AI with the
question prefilled — never a dead end); **Ask a Senior** surface
in the Circle door; Study With Me surfaced from Learn.

Pricing: founding Pro stays $4.99/month or $39/year (blueprint
anchor $7.99 not adopted — founding promise + student anchors,
docs/PRICING.md); **Pro Plus $14.99/month designed as an honest
future tier** on the pricing page — not available, no checkout,
gates nothing until its features are real. Renunciations and
minors-safety gates unchanged. Hand-built; 244 tests green
(215 Node + 29 Python).

## 1.15.0 — 2026-12-11

Study Rooms by course + exam date (roadmap #2). New `#/rooms`
page: small member-only rooms for one course facing one exam
date, soonest exam first, with a countdown and a plain session
plan for the days left (practice, teach-back, rest before the
exam — never a grade promise). Search by course or college;
creating a room detects an existing room for the same course,
exam date and college and points the student to join it instead
of splitting the group.

Built on the existing circles table (kind "course", structured
topic `study-room|<COURSE>|<YYYY-MM-DD>` in logic.js) — no new
table, no new contact surface: member-only feed, guardian-consent
gate for minors, and report auto-hide apply unchanged; no open
DMs, no fake rooms, sample content stays labeled. Persona-aware:
Study Rooms in nav for college/tutor/mentor (college "Study
together" door now opens rooms); high schoolers reach rooms from
Circles for class exams. Spec in specs/study-rooms-course-exam.md
with the 100k scale note; spec passed the osf gate (`osf
validate` + `osf add`, item study-rooms-course-exam registered).
The build itself was hand-built and is labeled as such — no live
factory model run was attempted this cycle, so no stack-built
claim is made. 235 tests green (206 Node + 29 Python).

## 1.14.0 — 2026-12-11

Persona relevance (owner point: applications are for high
schoolers; an applications section makes no sense for students
already in college). One persona model in logic.js drives nav,
home doors, dashboard widgets/next step, profile sections and
page guards (docs/PERSONAS.md): HS students get the full Apply
journey; college students/tutors/mentors have no Apply/Colleges
in nav, no essay-deadline widget and no application profile
section unless they opt into Transfer / Graduate school /
Scholarships (profiles.application_paths, migration 16, off by
default, private). Onboarding asks persona with four clear cards;
persona switchable in profile settings. Direct links to
non-applicable pages explain and offer the right door. Audit
fixes: SAT windows hidden from college students, marketplace
sell prompts hidden from high schoolers, Save/Start-application
hidden when Apply does not apply, persona sidebar promo and
mobile bottom bar. Demo community already reflects it (Maya HS
sees Apply, Jordan college does not), locked by persona tests.

## 1.13.0 — 2026-12-10

Living demo community + end-to-end proof (owner critique: dummy
pages do not make a real product). 12 labeled demo accounts
(demo+<name>@classcircle.example, adults only, random passwords
never printed/committed) across Georgia State, Georgia Tech, UGA,
Kennesaw State and one HS senior, with real activity through real
tables/RLS: 6 tutor listings, 14 marketplace listings, wanted board
with responses, 4 circles with posts, help board, 6 accepted buddy
pairs with healthy chat, study sessions, completed session and
marketplace requests with ratings, applications with checklists,
approved past questions, kudos and streaks.

Honesty: profiles.is_demo is owner-set only (no user grant); Demo
member badge on buddies, tutors, marketplace, circles, help and
storefronts; demo ratings labeled, never real-student reviews.
Public guided tour at #/tour with live demo_community_stats counts.
Seed + E2E proof tooling in tools/ (15/15 checks: auth, GSU math
search, tutor request-accept-complete-rate, listing post/remove,
circle join, buddy chat, anon boundaries). Purge path in
docs/DEMO.md. Bug fixed: wanted-response inserts failed on missing
poster_ok/report_count SELECT grants (migration 15).

## 1.12.0 — 2026-12-10

Design system overhaul (owner critique: emoji icons, boxy UI, color
theme). Professional icons: every emoji/glyph used as UI (175 across
app.js, logic.js, index.html — sparkles, graduation cap, party,
shield, hearts, stars, checkmarks, arrows, marketplace/circle kind
labels, toasts) replaced by one inline-SVG icon system: 58
Lucide-style stroke icons via `icon(name, size)` / `iconLabel()` in
app.js (24x24 grid, stroke-width 1.75, round caps/joins,
currentColor, aria-hidden; icon-only buttons keep aria-labels).
Static chrome uses the same stroke style; data carries icon names,
never glyphs. No emoji as UI anywhere — enforced by test.

De-boxed editorial layout: whitespace over borders, flat hairline
cards that lift only on hover, list rows instead of boxed
mini-cards, ruled stats/steps/FAQ, softer radii, quiet chrome
(hairline topbar/sidebar, soft-tint active nav, no glow), one
consistent language for buttons/chips/inputs/segmented/modals/
toasts/skeletons/focus. Declutter rule kept — nothing re-added.

Mature color: deep indigo/violet primary (#4338ca/#5b21b6), warm
amber as a sparing accent, neutral surfaces; gradient only as
accent (hero headline, primary buttons, logo, deep CTA bands),
never wallpaper; dark mode refined in the same family on
near-black violet (cyan neon and brand pink retired). Contrast
measured numerically for 21 text/background pairs per theme plus
filled surfaces — every pair passes WCAG AA (>=4.5:1; weakest
4.86:1 light teal-on-soft, 6.53:1 dark faint-on-surface; body text
16.6:1 light / 17.4:1 dark). Tokens, icon rules, and the full
contrast table live in docs/DESIGN.md; tests recompute contrast
from the CSS tokens and fail below AA. 210 tests green
(181 Node + 29 Python).

## 1.11.0 — 2026-12-10

Colleges + Buddies rethink. Colleges are USA-first: 154 US colleges
by default ("154 US colleges to explore — search yours"), the 6
international colleges behind an explicit toggle, US region + state
filters (the old region list mixed in Canada/UK/Europe/Asia, and
"UK" matched nothing). Search audited and fixed: word-boundary
matching ends false friends (GT no longer matches Washington, GA no
longer matches Michigan, MIT no longer matches Smith), results rank
by match quality (alias GSU/GT/UGA first), city/state-name/major and
synonyms (cs) work, filters combine, autocomplete labels country,
and zero results offer closest matches + Request this college
instead of a dead end. Plain actions: "Save to my list" (heart),
side-by-side Compare, and "Start application" only on saved
colleges ("Track application" removed).

Buddies redesigned around growing together — study partners for your
courses, accountability, exam prep; explicitly not dating or open
social chat. (Also fixed: the v1.10 buddies page threw on misplaced
marketplace code, and the marketplace page called functions defined
inside it; both pages work again.) Same-college/major/subject/goal
matching with reasons (school/major/goals now visible to signed-in
students; minors still invisible), search + Online now / Same
college / Verified filters, sample profiles labeled. Presence is
opt-in with coarse buckets only (Online now / Active today), never
exact times, never for minors; heartbeat while the page is open.

Healthy chat (migration 14, applied live): messages only between
mutually accepted buddies, text only (no attachment path exists),
study-focused starters, client + database moderation — flagged
profanity/harassment/sexual/contact-detail content is held for
review and never delivered to the recipient; report auto-hides and
queues for the owner (admin moderation queue with release/hide);
block ends messaging, session proposals and new requests both ways;
10 messages/minute rate limit; minors need guardian consent and a
verified-student counterpart. Growth mechanics: propose/accept
study sessions with topic + shared goal, pair progress (sessions,
minutes, next session), kudos, streak check-ins. Live verification:
anon gets 401 on all chat tables and presence RPC; rolled-back RLS
test proved recipient sees only clean messages, held/report/block/
minor gates hold, non-participant sees nothing. 202 tests green
(173 Node + 29 Python).

## 1.10.0 — 2026-12-10

Apply experience redesign: guided journey, not a database UI.
Persona doors on home ("I'm in high school" — Find colleges /
Build my list / Essays / Deadlines / Money & aid; "I'm in
college" — subject help / study together / sell & earn / semester
/ career). Apply home leads with one clear next step (nearest
unfinished piece, plain words) plus journey progress ring
(List built → Essays underway → Applications sent → Decisions
in) and door navigation. College cards carry human status chips
(Not started / In progress / Ready to submit / Submitted /
Decision in); rounds in plain language. Deadlines grouped
Needs you now / This week / This month / Later. Money & aid
section: fees, waivers, net price, FAFSA/CSS guidance.
Course inventory reframed as "What you will study" inside the
journey. Banned jargon removed from UI copy: workspace, tracker,
inventory, command center, one-shot. Backend/data/gates
unchanged. New logic helpers (applicationJourney,
nextApplicationStep, groupDeadlines, personaDoors, status
labels) with tests; 189 tests green (160 Node + 29 Python).

## 1.9.0 — 2026-12-10

Marketplace v2 (docs/MARKETPLACE.md category map with explicit
exclusions: completed assignments, exam answers, meal-swipe resale,
scalping, policy violations). Taxonomy: Learn (tutoring, tutoring
packs, notes, study guides, practice packs, project help, essay
feedback), Services (resume review, mock interviews, language
practice, translation, music/art lessons, creative services, event
services, moving help, research help), Stuff (textbooks, materials,
dorm, furniture, bikes/scooters, regalia, free pass-it-on) — 24
types, category derived by DB trigger. Landing redesign: clear
buy/sell/pass-on hero, category tiles with counts, how-it-works,
seller earnings examples (illustrative), trust/safety strip, featured
same-college listings. Wanted board with seller responses, seller
storefronts with completed-request ratings, tutoring bundles
(pack_sessions 2–20), favorites/watchlist, recently viewed, price/
format/free filters. Migration 13: taxonomy + category/pack columns,
marketplace_wanted + responses + favorites, RLS/minors/integrity
gates preserved, labeled samples across new categories. Commission
ledger honesty unchanged: 90/95% keep, no money moves yet.

## 1.8.0 — 2026-12-10

Dynamic content, social circle core, clear Free vs Pro. College
inventory (160) now lives in the database (`public.colleges`) with
source/cycle/verified freshness fields; UI shows freshness labels and
merges DB rows over the static fallback; students suggest corrections
(moderated, never auto-applied). College Scorecard importer ready
(`tools/import-college-scorecard.py`, free api.data.gov key) +
`docs/DATA-FRESHNESS.md` pipeline and daily freshness check. Lecturer
directory structure per college: students add lecturers (pending
review), fictional examples labeled, never scraped/fabricated.
Social core: circles by college/major/course/class year/interest with
member-only realtime feed (posts/questions/wins/resources), help
board (ask/offer), kudos shout-outs, study streaks + circle
challenges (personal progress, no toxic leaderboards). Marketplace
"Pass it on": used books, materials, dorm stuff and free giveaways
(price-0 by DB check, no fee) for students moving up a year. Free vs
Pro clarity review: single feature matrix (`FEATURE_MATRIX`) drives
the pricing page — Free = belong + basics (circles/help/streaks/full
inventory), Pro = AI depth, unlimited applications, reminders,
analytics, 5% seller fee; every Pro tag has a real gate. Migration
12 applied live: 10 new tables, RLS everywhere, minors gates in
join/post/help/kudos, report auto-hide at 3. 176 tests green.

## 1.7.0 — 2026-12-10

Freemium model + signup capture (docs/PRICING.md). Feature routes
now require a free account — guests get a signup wall that preserves
their destination through signup/onboarding; landing, pilot and
pricing stay public. Pricing page (`#/pricing`): Free forever vs
Pro $4.99/month or $39/year (founding pilot offer, monthly/yearly
toggle, FAQ), honest founding waitlist — no fake checkout, payments
launch with Stripe + Vercel Pro. Free Pro path for low-income /
fee-waiver students and high-schoolers through application season;
Pro never sold directly to minors; safety/belonging never paywalled.
Migration 11: `profiles.plan`/`plan_expires` (not user-writable),
`pro_waitlist` (RLS own-rows), free application cap 5 (UI + DB
trigger, grandfathered), Circle AI cap by plan (Free 10/day, Pro
100/day), marketplace earnings fee by seller plan (10% free, 5%
Pro). Upgrade prompts at natural moments (AI cap, 6th application);
Pro badge on profiles; plan card on profile page.

## 1.6.1 — 2026-12-10

Search/inventory UX fix: no more dead ends. College aliases in the
160-college dataset (GSU, GT, UGA, OSU, UCLA…), subject synonyms
(math finds calculus/statistics), fuzzy matching ignoring case and
punctuation across marketplace, tutors, buddies, colleges, questions,
and courses. Inventory-backed autocomplete on every college/subject
search (marketplace, tutors, buddies, colleges, questions, courses,
onboarding, application workspace, profile) — picking sets the
canonical name. Marketplace defaults to all listings with
browse-by-college/subject chips with counts; zero results shows
closest matches plus "Request this help" (recorded demand) and sell
CTAs instead of a dead end; human count copy. Migration 10 adds the
marketplace_wanted feedback category and 12 more labeled sample
listings across popular colleges/subjects (incl. Georgia State
statistics/biology).

## 1.6.0 — 2026-12-10

Same-college Course Marketplace (`#/marketplace`) + Semester
Autopilot. Scholars sell tutoring, notes, study guides, and project
help for courses registered at their own college; same-college
listings first, course search, sell/request/accept/complete/rate
flow mirroring the session minors gates. Minors cannot sell;
own-work and integrity attestations enforced in UI and DB checks;
no completed assignments or exam answers; reports auto-hide a
listing at 3 distinct reporters. Commission published: seller
keeps 90%, platform 10% — earnings ledger records completed value
and platform share as pending; no money moves until Stripe Connect
+ Vercel Pro. Migration 9 adds `marketplace_listings`,
`marketplace_requests`, `marketplace_ratings`,
`marketplace_reports`, `my_marketplace_earnings()` RPC, RLS,
column grants, partial browse indexes, labeled sample seed.
Semester Autopilot in `#/semester`: paste a syllabus, client parser
extracts dates/types/grading weights without inventing dates,
editable preview, unified calendar, weekly plan, grade simulator,
persisted to the semester plan; Circle AI parse assist only when
configured, honest parser fallback otherwise.

## 1.5.0 — 2026-12-10

Circle AI woven through the product. Secure Vercel Function
(`api/ai.js`): Supabase JWT verified against project JWKS, Gemini
key only from Vercel environment, honest not-configured state
until the owner adds `GEMINI_API_KEY` (exact steps in DEPLOY.md),
no fake AI. Models: gemini-4-hydrogen (thinking low) default,
gemini-3.5-flash-lite for match explanations. Features: Circle AI
advisor (`#/ai`) grounded in consented profile/journey context and
ClassCircle datasets; essay coach in application workspaces
(feedback only, never ghostwriting); study/exam coach with
Socratic hints and labeled AI-generated practice; smart buddy/
tutor match explanations with deterministic fallback; deadline
assistant from real applications/components/exams. Guardrails:
input/history/context/output caps, PII stripping, prompt-injection
resistance, minors safety unchanged, self-harm safe completion,
general-info-only regulated advice, no prompt/response storage.
Migration 8 adds `ai_usage` + `record_ai_usage` RPC (RLS,
hard-coded 30/day/user cap; burst limit 6/minute in function).
124 tests green (95 Node + 29 Python).

## 1.4.1 — 2026-12-10

Fix generated data wrapper: hyphenated dataset keys now use bracket notation (`window.CC_DATA["past-questions"]`), so `assets/js/data.js` is valid JavaScript and all datasets load. Regression covered by syntax/data tests.

## 1.4.0 — 2026-12-10

College Application Command Center (`#/apply`, `#/applications`
alias). Research in `docs/APPLICATIONS.md`: Common App, Coalition/
Scoir, UC, ApplyTexas, Cal State Apply, SUNY/CUNY and direct systems;
components, rounds, aid forms and the cross-system tracking gap.
College inventory expanded 33 → 160 with approximate sourced bands
(acceptance, tuition, net price, SAT/ACT, systems, typical deadlines,
supplements, fees/waivers, notable programs). Course inventory
(`#/courses`): 101 searchable courses plus typical eight-semester
maps for 10 majors. Profile-driven one-shot reach/match/safety
curation with fit reasons and one-tap add; per-college workspaces
with generated component checklists, status pipeline, notes,
deadline calendar, fee/net-price snapshot and private document
vault. Migration 7 extends applications and adds owner-only
`application_components`, `application_documents` and a private
`application-documents` Storage bucket (10 MiB, mime allowlist,
owner-folder policies, no anon access), applied and verified live
including authenticated upload/signed-download/delete with a
disposable test user (cleaned up). UI states students submit on
official portals. 112 tests green (83 Node + 29 Python).

## 1.3.0 — 2026-12-10

Four features, decluttered design kept. **Past questions bank**
(#/questions): browse/search/filter by subject/course/exam
type/year, 12 labeled original sample questions, timed practice
with reveal + self-check, moderated share flow (rights attestation
required in UI and DB check, submissions start pending, contributor
never identifiable, no contact info), report/takedown action with
auto-hide at 3 distinct reports. **Lecturer ratings** (#/lecturers):
verified-student-only structured ratings (clarity/fairness/support/
workload, guided tags, moderated optional comment, one per
lecturer/course/term); raw rows never public, aggregates publish
only at 3+ ratings via RPC; fictional examples carry labeled sample
aggregates including a below-threshold case. **Professions explorer**
(#/professions): 12 professions from majors — day in life, skills,
entry path, mentor CTA, approximate US salary bands with BLS source
note. **Semester journey** (#/semester + dashboard ring): courses,
credits, GPA goal, milestones, projected GPA; owner-only
`semester_plans` persistence with honest guest/local fallback.
Migration 6 adds the four tables with RLS, column grants, rate caps
and indexes; frontend degrades honestly until it is applied live
(samples show, community areas say unavailable — nothing faked).
104 tests green (75 Node + 29 Python).

## 1.2.2 — 2026-12-10

Declutter polish (owner feedback: page busy; footer showed version
+ sample-data boilerplate). Landing: trust rows cut on home/pilot/
earn (hero badge carries it), stat row cut (repeated badge + earn
section), "Honest by design" grid cut (FAQ covers it), section
eyebrows cut, hero floating chips 3→1, bento visual chips stripped,
earn copy trimmed; mesh gradient intensity halved (color kept, noise
cut), section spacing and card gaps widened. App cards: subject chips
capped at 3 + "+n". Footer: version number and sample-data text
removed from user-facing chrome — version now in <meta name="version">
(asset ?v= test reads it there); sample labels remain in context on
sample cards. 91 tests green (65 Node + 26 Python).

## 1.2.1 — 2026-12-10

Cache + mobile overflow fix. Owner's phone showed the old
cream/plum theme after v1.2.0: unversioned CSS/JS refs were
cached `max-age=3600, stale-while-revalidate=86400`, so stale
assets could serve for a day. All asset refs in index.html now
carry `?v=<version>` (test-enforced against the footer version,
bump every release); vercel.json: HTML (`/` + `/index.html`)
`no-cache, must-revalidate`, versioned `/assets/*` immutable
1-year, `/data/*` revalidate. Mobile: hero/final CTA buttons
stack full-width ≤640px with wrapping text (nowrap text in a
shared flex row clipped at 360-430px); trust items/badge wrap,
bottom-nav items shrink, feedback FAB capped to viewport.
90 tests green (64 Node + 26 Python).

## 1.2.0 — 2026-12-10

Design theme v3 (specs/design-theme-v3-genz.md): owner rejected the
v1.1.0 plum/coral theme as bland and picked direction A + C-dark
from mockups. Light: vibrant gradient identity violet #6d28d9 →
pink #db2777 → amber #f59e0b on white/light surfaces, gradient
primary buttons (AA-checked --grad-btn stops; white text ≥4.5:1),
colorful cards/chips/avatars/match rings, bold Plus Jakarta Sans
display (Fraunces retired, single font family). Dark: bold
near-black blue #070b14, cyan #22d3ee glow accents and neon
primary buttons, gradient identity retained — first-class dark,
not inverted light. Every screen and component rethemed; zero
plum/coral/cream tokens remain (test-enforced). AA contrast
verified numerically in both themes; focus rings and reduced
motion kept; CSS-first per docs/SCALE.md. Minors gates, auth,
flows and data untouched. Through the stack honestly: osf spec
gate passed, factory build quota-blocked (Gemini 429) and held
needs-human — retheme hand-built and labeled as such in
TESTBED.md; osf v0.5.5 terminal-state fix verified in the process.
87 tests green (64 Node + 23 Python).

## 1.1.0 — 2026-12-10

Design theme v2 (specs/design-theme-v2.md): premium product feel.
Richer confident palette (deep plum/ink, coral primary, amber/teal
with discipline), glass/glow/mesh design tokens in both themes,
ambient mesh background, elevated glass cards. Landing rebuilt:
hero with CSS product-preview mock (buddy match, tutor card, deadline
countdown), trust row, feature bento grid, earn section with 90/10
split visual vs marketplace 18–33%, student voices labeled
illustrative (not testimonials), 5-question FAQ (native details),
final CTA, polished footer grid. Micro-interactions, reveal
animations, avatar rings, gradient match ring; dark mode equally
polished; AA contrast, focus rings, reduced motion. CSS-first
visuals, no image payload growth (100k rules).

Testbed honesty: the bounded FAQ/voices factory item passed the osf
spec gate (factory.yaml + rules now in repo) but the live build hit
Gemini free-tier quota (429) on the first model call, so that item
stays pending for the next quota window and this release's design
work was hand-built, labeled as such in TESTBED.md. The quota death
exposed an osf bug (run left dangling in `running`), fixed in
OpenSoftwareFactory v0.5.5. 81 tests (58 Node + 23 Python).

## 1.0.2 — 2026-12-10

Owner/admin email switched to tallurisangeeth38@gmail.com (owner's
Vercel email) as the single owner. Migration 5 applied live:
private.is_owner() (gates admin_stats) now matches only that address,
replacing the two earlier owner emails; UI admin gate updated to
match. The new owner account is pre-claimed in Supabase Auth with a
random password against autoconfirm impersonation; owner claims it
via "Forgot password".

## 1.0.1 — 2026-12-10

Scale readiness for 100,000 users (owner directive). Migration 4
applied live: indexes on every FK/policy/list column, public tutor
policy reads a trigger-maintained client-unwritable owner_adult flag
instead of a per-row function call (minors gate identical, fail-safe
default), RLS policies in (select auth.uid()) initplan form, feedback
rate cap trigger. Frontend: every list query bounded and paginated,
server-side subject/school filters, realtime subscriptions filtered
per user (were table-wide). docs/SCALE.md maps what breaks at
1k/10k/100k and upgrade triggers; TESTBED.md formalizes the
build-with-our-stack loop (oah/osf/eval) and the 100k design
constraint; four new specs queued with scale notes.

## 1.0.0 — 2026-12-10

Full product rebuild after the owner rejected the v0.2 UI. New design
system (Fraunces + Plus Jakarta Sans, ink-plum/coral/teal/amber tokens,
dark mode, app shell with sidebar/bottom-nav, landing + pilot pages,
skeletons, empty states, toasts, modals). Real authentication on
Supabase Auth: email sign-up/sign-in (autoconfirm enabled for the pilot
because built-in SMTP rate limits would block 100 signups; custom SMTP
is the production step), password reset, Google OAuth wired in UI
(provider needs owner credentials — see DEPLOY.md). Onboarding with
role/level/college/subjects and DOB-driven minor flag (DB trigger).
Real flows: dashboard (deadlines, requests, sessions, earnings,
invites, profile completeness), buddy matching on live profiles with
realtime, tutor listings + session requests/accept/complete + ratings
after completion, synced applications/exams, invite links with
tracking, feedback table, owner-gated admin stats. Earning: 10%
published platform fee, earnings tracked, no payment moves until
Stripe Connect + Vercel Pro. Migration 3 applied live; end-to-end live
verification with test accounts (signup → profile → listing → buddy +
session lifecycle → rating → feedback), minors gates re-proven
(private profile, blocked contact both directions, no minor listings),
test data cleaned up. 70 tests.

## 0.2.3 — 2026-12-10

Backend bug fix, found by the first live anon read: `tutor_listings`
returned 401 `permission denied for function profile_flags`, because
migration 1 granted EXECUTE on the policy helper to `authenticated`
only while the public-read policy also applies to `anon`. Migration 2
moves `profile_flags` to a `private` schema (not exposed by PostgREST,
so nobody can RPC-probe `is_minor`/`guardian_consent`) and grants
EXECUTE there to `anon, authenticated`; both policies recreated
unchanged otherwise. Applied live and verified: anon read of
`tutor_listings` returns the labeled sample rows (200), anon read of
`profiles` returns no rows, and `/rest/v1/rpc/profile_flags` is 404.

## 0.2.2 — 2026-12-10

Backend live: the Layer 3 schema and labeled sample seed are applied to
the owner's Supabase project (us-east-1; Row Level Security verified on
all five tables), and `assets/js/config.js` now carries the real Project
URL + publishable key, so the deployed site runs in Connected mode.
Hygiene test strengthened for the `sb_publishable_` key format; secret
keys remain banned repo-wide.

## 0.2.1 — 2026-12-10

Option A wiring fix (owner-approved): the publishable Supabase config
is committed, not gitignored. Vercel deploys from GitHub, so the
v0.2.0 gitignored `assets/js/config.js` could never reach the site and
the footer could never flip to "Connected mode".

- `.gitignore` no longer lists `assets/js/config.js` (`.env`/`.vercel`
  stay ignored). `config.js` will hold only the Project URL + anon
  (publishable) key — public by design, with Row Level Security on
  every table protecting the data. It is not committed yet: until the
  owner supplies the real values, missing/placeholder config keeps
  the honest local-mode footer.
- Secret-hygiene tests rewritten for the split: a committed config
  may contain only an `anon`-role key (JWT role claim checked);
  `service_role` keys, `sb_secret_` keys, and private-key blocks are
  banned anywhere in the repo. Verified both ways with crafted keys.
- DEPLOY.md, `config.example.js`, `.env.example`, and client comments
  corrected to match; runbook notes the owner has created both
  projects.
- 39 tests (22 Python incl. 1 skip until config lands, 17 Node).

## 0.2.0 — 2026-12-10

Deploy stack chosen and prepared: **Vercel + Supabase, free tiers**
(runbook in `DEPLOY.md`). No account was created by an agent; the two
one-time sign-in steps are the owner's, and until then the app runs
exactly as v0.1 in honest local mode.

- `vercel.json`: clean URLs, cache + security headers. Additive —
  GitHub Pages and `file://` keep working, no build step.
- `supabase/`: config plus the Layer 3 foundation migration —
  profiles, buddy_requests (request-only contact, no messages table),
  tutor_listings, applications, exam_plans. RLS on every table;
  minors' profiles never publicly readable; a minor cannot receive a
  request from an unverified adult or send one without guardian
  consent; safety flags are service-role-only. Realtime enabled for
  buddy-request status only. Sample seed labeled `is_sample`.
- Frontend wiring with graceful fallback (`assets/js/supabase-client.js`):
  config from gitignored `assets/js/config.js` (example committed);
  absent config = local mode, stated in the footer; Supabase client
  loads from CDN only when configured. No accounts UI pretending to
  work — that is Layer 3, behind its verification/moderation gates.
- Secret hygiene: `.gitignore` covers config/`.env`/`.vercel`;
  `.env.example` placeholders only.
- README committed (it was missing from the v0.1.0 commit) with deploy
  section; stack decision recorded in docs/PRODUCT.md and TESTBED.md.
- 15 new tests (38 total): deploy config, schema safety invariants,
  secret hygiene, backend-mode fallback.

## 0.1.0 — 2026-12-10

First release. A free, no-accounts, mobile-first static web app for
high-school and college students, and the standing testbed product for
OpenAgentHarness and OpenSoftwareFactory.

- College explorer over an open seed dataset (33 colleges, cost/acceptance
  bands, filters by major/cost/region/size/selectivity).
- Application tracker with deadlines, countdowns, and checklists
  (localStorage only).
- Study buddy finder with explainable matching against labeled sample
  profiles and copyable intro messages (no backend, no stranger contact).
- Tutor & mentor directory (sample profiles) with subject/level/rate
  filters; earning layer designed in docs, not faked in UI.
- Lecturer insights: structured how-to-choose guidance plus fictional
  example cards; no anonymous ratings of real people.
- Exam planner: confidence-aware revision plans with milestones.
- Subject/major guide: interests to subjects to careers with honest notes.
- Product design with researched student pain points (docs/PRODUCT.md),
  testbed loop (TESTBED.md), six Layer-2 specs in specs/, open datasets
  in data/ with a sync tool, 23 tests (10 Python + 13 Node).
