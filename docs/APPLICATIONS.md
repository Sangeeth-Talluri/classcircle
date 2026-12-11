# College applications: research for ClassCircle v1.4.0

_Researched December 10, 2026. Every system below changes each cycle:
deadlines, fees, prompts, and test policies must be verified on the official
site and on each college's own admissions page before a student acts on them.
This document is guidance for building a student-owned command center, not
admissions advice for any individual student, and it never asks a student
(especially a minor) to share portal passwords, essays, or financial
documents with ClassCircle._

## 1. The application systems a student actually faces

There is no single US college application. A typical list of 8–12 colleges can
span three or four different systems, each with its own account, essay set,
deadline calendar, fee, and post-submit portal. That fragmentation — not any
one form — is the core problem ClassCircle can solve.

### Common App (the largest shared system)

- Common App says more than 1 million students a year apply to more than
  1,200 member colleges through its platform: one profile (coursework,
  activities, personal essay) is reused, then each college adds its own
  member questions and supplements. Its own how-to page frames the work as:
  create a profile, add colleges, gather each college's requirements, submit
  ([Common App, "How to apply"](http://www.commonapp.org/apply/), accessed
  Dec 10, 2026).
- The shared core typically includes profile/family/education sections, an
  activities list, a personal essay (recent cycles: 250–650 words, one of
  several prompts), self-reported testing where a college uses scores, and
  recommender invitations (teachers/counselor) with a FERPA release.
  Per-college supplements range from none to many short essays — which is why
  `data/colleges.json` carries a `supplementBand` (none/few/several/many)
  instead of a fake exact count.
- Transcripts and the school report usually come from the counselor/school,
  not the student; some colleges instead ask for self-reported grades
  (SRAR-style) and only verify after admission. A tracker must therefore show
  "waiting on school" as a different state from "waiting on me."
- Fees are set per college (commonly in the $50–$90 band for private
  colleges, lower for many publics, sometimes free). Fee waivers exist for
  eligible students and are typically confirmed with counselor involvement;
  the dataset stores only a fee band plus `feeWaiver: yes/varies`.

### Coalition for College, via Scoir

- Coalition for College is a membership group of colleges with graduation /
  affordability commitments; students apply to participating members through
  Scoir ("Apply Coalition with Scoir"), and many members also accept Common
  App — so a student must check which route a given college actually takes
  ([Coalition member schools](https://www.coalitionforcollegeaccess.org/our-members),
  accessed Dec 10, 2026).
- Its fee-waiver design is a model worth copying in spirit: answer a few
  eligibility questions (e.g. free/reduced-price lunch, Pell eligibility,
  TRIO participation, an existing College Board/ACT/NACAC waiver) and eligible
  students can apply to member schools for free without extra documentation
  ([Coalition, value of your fee waiver](https://www.coalitionforcollegeaccess.org/mycoalition-counselor-all/value-of-your-fee-waiver);
  [Scoir help, requesting fee waivers](https://help.scoir.com/article/8f7qpfawng-for-students-requesting-a-fee-waiver),
  accessed Dec 10, 2026). ClassCircle should surface "ask about a waiver"
  early, before a student quietly drops colleges over fees.

### University of California (UC) application

- The nine UC undergraduate campuses use **only** the UC application — no
  Common App, no early decision/action round. UC says students can start
  working August 1 and submit in the fall filing period, October 1–November
  30; writing is the Personal Insight Questions (first-year applicants answer
  4 of 8 prompts, short responses), and UC does not use SAT/ACT scores for
  admission (test-free; verify each cycle)
  ([UC Admissions, applying as a first year](https://admission.universityofcalifornia.edu/how-to-apply/applying-as-a-first-year/),
  accessed Dec 10, 2026).
- One UC application can cover several campuses, but the fee is per campus
  (dataset band: $75–90 per campus) and each campus/major decides separately.
  Product lesson: "one application, many decisions" must be modelled, or
  students think submitting once means they are done everywhere.

### State and direct systems

- **ApplyTexas**: one account and shared "Core Questions" can be sent to any
  Texas public university or community college and many private universities;
  each school then adds its own questions, deadlines, fees, and essay
  requirements, shown in its school search
  ([ApplyTexas application guide](https://www.applytexas.org/application-guide/#create-an-account-7),
  accessed Dec 10, 2026). Several Texas flagships also accept Common App, so
  the dataset lists both routes where that is broadly true.
- **Cal State Apply (CSU)**: the California State University campuses use
  their own system; CSU publishes priority filing periods (fall: typically
  submit October 1–November 30, after opening for work August 1), notes that
  some campuses/majors accept applications after the priority period, and
  automatically considers applicants for a fee waiver from application data.
  CSU admission is test-free in recent cycles and usually has no essays
  ([CSU application dates & deadlines](https://www.calstate.edu/apply/Pages/application-dates-deadlines.aspx),
  accessed Dec 10, 2026).
- **applySUNY / CUNY**: SUNY lets a student apply to multiple campuses with a
  single application (fee per campus selection, some campuses add
  supplemental applications, transcript sent via counselor), and many SUNY
  campuses also accept Common App; CUNY runs its own application for its New
  York City campuses
  ([SUNY, how to apply](https://www.suny.edu/attend/apply-to-suny/how-to-apply/),
  accessed Dec 10, 2026).
- **Direct / institutional applications**: some colleges (e.g. MIT,
  Georgetown) and most community colleges run their own application.
  Community-college admission is typically open/rolling by term, cheap or
  free to apply, and built around placement, orientation, and transfer
  planning rather than essays and recommendations. The dataset labels these
  `Direct / institutional` and gives rolling/term deadline labels.
- **International routes** (the 6 non-US seed colleges): country systems
  (e.g. UCAS-style, entrance-exam, or direct university applications) differ
  enough that the dataset deliberately says "varies by country/program
  (verify official)" instead of inventing a deadline.

## 2. Components checklist (what a tracker must hold per college)

For each college on a student's list, the real work items are:

1. **Application form** in the right system (above), submitted by the round
   deadline.
2. **Essays**: one shared personal essay where the system has one, plus
   per-college supplements (band: none/few/several/many), plus system-specific
   writing (UC Personal Insight Questions; ApplyTexas school essays).
3. **Recommendations**: typically 0–2 teacher letters plus a counselor school
   report at selective colleges; often none at publics, CSU/UC, and community
   colleges. Students invite and remind — they cannot submit these
   themselves, so status ("asked / invited / submitted") matters.
4. **Transcript / grades**: counselor-sent transcript, or self-reported grades
   verified later; final transcript after graduation; transfer students send
   college transcripts from every college attended.
5. **Test scores**: policies now span test-required, test-optional, and
   test-free (UC/CSU). Where scores are used, students may self-report and
   only send official scores when required or after enrolling — the tracker
   should record the *policy per college*, not just a score.
6. **Fees and waivers**: per-college/per-campus fee bands, waiver eligibility,
   and free-application windows some states/colleges run. Total list cost is
   a real constraint: 10 applications at $50–$90 is $500–$900 before score
   sends, which is exactly why waiver prompts belong in the product.
7. **Financial aid forms** (separate from admission, separate deadlines):
   - **FAFSA** (Free Application for Federal Student Aid) at StudentAid.gov:
     free, required for federal grants/loans/work-study and much state aid.
     Federal Student Aid stresses three different deadlines — college, state,
     and federal — with college/state priority deadlines far earlier than the
     federal June 30 cutoff, and some aid first-come, first-served; a new
     FAFSA is filed every year
     ([Federal Student Aid, FAFSA deadlines](https://studentaid.gov/apply-for-aid/fafsa/fafsa-deadlines),
     accessed Dec 10, 2026).
   - **CSS Profile** (College Board): used by a subset of (mostly private)
     colleges to award their own institutional aid; it asks deeper financial
     questions than FAFSA, costs $25 for the first school plus $16 per
     additional school, and is free for domestic undergraduates whose family
     adjusted gross income is up to $100,000 (and some other eligible
     students); each college sets its own CSS deadline, often aligned with
     its admission round
     ([College Board, CSS Profile fee waivers](https://cssprofile.collegeboard.org/fee-waivers);
     [CSS Profile, complete the application](https://cssprofile.collegeboard.org/complete-application),
     accessed Dec 10, 2026).
   - Some colleges add their own aid forms or document uploads (e.g. IDOC-style
     tax document submission). Aid deadlines can fall **before** the admission
     deadline for early rounds — a classic missed-deadline trap.
8. **After submitting**: a new portal account per college (status, missing
   items, decision, aid offer), possible interviews or portfolio/audition
   uploads for special programs, then deposit/enrollment, housing, and
   orientation deadlines. The portal sprawl after submission is where items
   silently go missing.

## 3. Rounds: ED / EA / RD / rolling (NACAC definitions)

Common App's admission-plan definitions are based on NACAC's, and NACAC's
Guide to Ethical Practice (2026 edition) is the reference counselors use
([Common App, admission plan definitions](https://membersupport.commonapp.org/membersupport/s/article/Admission-plan-definitions);
[NACAC Guide to Ethical Practice in College Admission](https://www.nacacnet.org/wp-content/uploads/NACAC-Guide-to-Ethical-Practice-in-College-Admission.pdf),
accessed Dec 10, 2026):

- **Early Decision (ED I / ED II)** — *binding and restrictive*: apply early
  (typically Nov 1 for ED I, Jan 1–15 for ED II), commit to enroll if
  admitted, withdraw other applications, deposit before May 1. Only sensible
  for a clear first choice **after** running the net price calculator,
  because the student cannot compare aid offers.
- **Restrictive / Single-Choice Early Action (REA/SCEA)** — non-binding early
  answer, but restricts other early applications; decide by May 1.
- **Early Action (EA)** — non-binding: apply early (typically Nov 1–15), hear
  early, still decide by May 1. Often tied to merit-scholarship and honors
  priority deadlines at publics.
- **Regular Decision (RD)** — non-binding: apply by a set deadline (typically
  Jan 1–Feb 1 for selective colleges; earlier, e.g. Nov 30, for UC/CSU
  filing), decision in a stated window (often March).
- **Rolling admission** — non-binding: colleges review as applications arrive
  until a closing date; applying early still matters because seats, housing,
  majors, and aid can fill. Most community colleges and many regionals work
  this way, by term.

Dataset rule: `deadlines` in `data/colleges.json` stores **typical month/day
labels by round** (e.g. "typical Nov 1 (verify)"), never a specific year, so
the data cannot silently become false next cycle.

## 4. Where students struggle (the product gap)

Synthesis of the systems above — each struggle maps to a concrete feature:

| Struggle | Why it happens | Command-center answer |
|---|---|---|
| Portal sprawl | 3–4 application systems + a status portal per college after submitting | One student-owned list: per college, system, round, deadline, status, next action. No password storage, ever. |
| Deadline collisions | ED/EA (Nov), UC/CSU filing (Nov 30), RD (Jan), aid forms sometimes before admission deadlines | One calendar across systems, with aid deadlines as first-class items next to admission deadlines. |
| Supplement surprise | "One application" still means many per-college essays | `supplementBand` per college; total writing load shown before a student finalises a list. |
| Cost creep | Per-college/per-campus fees + CSS Profile per-school fees + score sends | Fee bands, running total for the list, waiver prompts (Common App / Coalition / NACAC / college-direct) before payment. |
| Waiting-on-others items | Counselor transcript/report, teacher letters, parent FAFSA contributor steps | Status states that distinguish "I must act" from "asked, waiting", with gentle reminder dates. |
| Test-policy confusion | Required vs optional vs test-free, self-report vs official send | Per-college policy flag and score-band context (`satBand`/`actBand`), never a promise of admission. |
| Sticker-price fear | Published tuition vs actual net price differ hugely, especially private colleges with strong aid | `tuitionBand` next to `netPriceBand`, plus "run the net price calculator" as a checklist item; bands only, no invented precision. |
| List imbalance | All reaches, no affordable likely option; ED without aid check | Reach/match/likely bands (`acceptanceBand`, `acceptanceRateBand`) and cost bands shown together; affordable gems and community-college transfer routes in the same inventory. |
| First-gen / low-income overload | No one at home has done this; counselor caseloads are large | Plain-language checklist, fee-waiver and FAFSA/CSS guidance, decluttered one-next-step view. |
| Minor safety | Applicants are often 16–17; essays/finances are sensitive | Student-owned data, no credential collection, no essay/financial-document uploads required to use the tracker, guardian-aware design. |

**The gap:** application systems each optimise their own submission funnel;
school platforms (Scoir/Naviance-style) serve the school. Nobody gives the
*student* one calm, cross-system command center — college inventory, course
inventory, application inventory — with honest bands instead of fake
precision. That is the ClassCircle v1.4.0 wedge: curation and tracking the
student owns, linking out to official systems to actually apply.

## 5. How the datasets support this

- `data/colleges.json` (160 colleges): identity/location/type/size plus
  `state`, `acceptanceRateBand`, `tuitionBand`, `netPriceBand`, `satBand`,
  `actBand`, `applicationSystems`, typical `deadlines` by round,
  `supplementBand`, `applicationFeeBand`, `feeWaiver`, `notablePrograms`.
  Bands are approximate 2024-25 / 2025-26 guidance summarized from IPEDS /
  College Scorecard patterns and application-system member patterns
  ([NCES College Navigator / IPEDS](https://nces.ed.gov/collegenavigator/?cx=1),
  accessed Dec 10, 2026); the file's `note`, `sources`, and `bandDefinitions`
  say so in the data itself.
- `data/courses.json`: a searchable course catalog plus typical 8-semester
  major maps for the 10 existing majors, so "what would I actually study?"
  sits next to "where can I apply?" — labelled typical, varies by college.
- Curation rule for both: if a figure cannot be stated honestly as a band
  with a source/year note, it does not go in. Verify on the official college
  site before applying — always.
