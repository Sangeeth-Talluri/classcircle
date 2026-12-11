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
| `majors.json` | Interests → subjects → careers guidance cards | Editorial guidance, not statistics |
| `past-questions.json` | Practice questions by subject/course/exam type/year | **Sample** originals written for ClassCircle — not real exam papers |
| `scholarships.json` | 42 curated well-known US scholarship/grant programs: levels, states, major families, need/merit basis, first-gen focus, typical GPA minimum, typical amount + deadline labels, official URL | Amounts/deadlines are **typical/approximate labels only** — verify on the official program site; see `../docs/ADMISSIONS.md` |
| `professions.json` | Professions from majors: day in life, skills, entry path, salary band | Salary bands **approximate** US, summarized from BLS Occupational Outlook Handbook — verify at bls.gov/ooh |

Rules for contributors (human or agent):

- Never add real people's data without their consent and verification.
- Bands over fake precision: if a figure is approximate, say so in the data.
- After editing any JSON, run `python3 tools/sync-data.py` so the app's
  generated `assets/js/data.js` stays in sync (tests enforce this).
- A real, sourced college dataset import is queued in
  `../specs/real-college-dataset.md`.
