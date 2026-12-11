# ClassCircle datasets

Open data products (MIT, same as the repo). Reuse them in your own tools;
keep the honesty notes attached.

| File | Contents | Status |
|---|---|---|
| `colleges.json` | 160 colleges: region/state, type, size, cost + acceptance bands, acceptance-rate / tuition / net-price / SAT / ACT bands, application systems, typical deadlines by round, supplement + fee bands, fee waiver, notable programs | Bands are **approximate 2024-25 / 2025-26 guidance** summarized from IPEDS / College Scorecard patterns and Common App / Coalition / UC / state-system member patterns - verify on the college's own site before applying; see `../docs/APPLICATIONS.md` |
| `courses.json` | Course inventory: searchable catalog (101 courses with subject, level, credits, prerequisites, major links) + typical 8-semester major maps for the 10 majors | **Typical curriculum only** - titles, order, credits and prerequisites vary by college/catalog year; a planning map for advisor conversations, not a degree audit |
| `buddies.json` | Study-buddy profiles for matching | **Sample/fictional** - shows the schema |
| `tutors.json` | Tutor & mentor profiles | **Sample/fictional** - shows the schema |
| `lecturers.json` | How-to-choose guidance + example lecturer cards | Examples are **fictional** |
| `majors.json` | Interests → subjects → careers guidance cards + RIASEC codes, strengths/work styles, workload/math levels, outcomes labels, minor pairings (v1.1.0) | Editorial guidance, not statistics; outcomes are typical labels — verify at bls.gov/ooh |
| `past-questions.json` | Practice questions by subject/course/exam type/year | **Sample** originals written for ClassCircle — not real exam papers |
| `scholarships.json` | 42 curated well-known US scholarship/grant programs: levels, states, major families, need/merit basis, first-gen focus, typical GPA minimum, typical amount + deadline labels, official URL | Amounts/deadlines are **typical/approximate labels only** — verify on the official program site; see `../docs/ADMISSIONS.md` |
| `professions.json` | Professions from majors: day in life, skills, entry path, salary band, growth-outlook label, typical courses, 5-step roadmap, official BLS link (v1.1.0) | Salary bands + outlook **approximate** US, summarized from BLS Occupational Outlook Handbook — verify at bls.gov/ooh; never precise current figures |
| `books.json` | 26 curated open educational resources (OpenStax, MIT OCW, Khan Academy, LibreTexts, CK-12, PhET, Saylor, Open Textbook Library, Project Gutenberg) by subject/level/type with provider URL + license label | License labels are the provider's **usual terms, summarized** — verify the exact license on the provider page before reuse; links only, no hosted copies; see `../docs/BOOKS.md` |
| `career.json` | 16 curated internship program types (federal Pathways, NSF REU, NASA OSTEM, NIH SIP, industry student programs, campus/Handshake, nonprofit, AmeriCorps, apprenticeships): fields, eligibility notes, where to find real openings, official link, typical window (v1.0.0) | Program types only — **never listings**; windows are typical planning patterns, not current deadlines; verify on the official page; see `../docs/CAREER.md` |
| `deals.json` | 19 curated student programs (software, tech, transport, food aggregators, media): benefit, eligibility, typical-expiry label, official provider link, sponsored/sponsor fields (v1.0.0) | Curated programs only — **never coupons**, none sponsored; verify terms on the provider; see `../docs/MARKETPLACE.md` |
| `discovery.json` | 24 curated certifications (IT/health/business/trades: provider, level, typical cost range, official URL) + 12 open online courses (v1.0.0) | Costs are **typical ranges only** — verify current fee/terms on the official provider page; see `../docs/DISCOVERY.md` |

Rules for contributors (human or agent):

- Never add real people's data without their consent and verification.
- Bands over fake precision: if a figure is approximate, say so in the data.
- After editing any JSON, run `python3 tools/sync-data.py` so the app's
  generated `assets/js/data.js` stays in sync (tests enforce this).
- A real, sourced college dataset import is queued in
  `../specs/real-college-dataset.md`.
