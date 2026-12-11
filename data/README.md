# ClassCircle datasets

Open data products (MIT, same as the repo). Reuse them in your own tools;
keep the honesty notes attached.

| File | Contents | Status |
|---|---|---|
| `colleges.json` | Colleges with region, type, size, cost band, acceptance band, strengths | Seed (33 colleges); bands are approximate - verify before applying |
| `buddies.json` | Study-buddy profiles for matching | **Sample/fictional** - shows the schema |
| `tutors.json` | Tutor & mentor profiles | **Sample/fictional** - shows the schema |
| `lecturers.json` | How-to-choose guidance + example lecturer cards | Examples are **fictional** |
| `majors.json` | Interests → subjects → careers guidance cards | Editorial guidance, not statistics |
| `past-questions.json` | Practice questions by subject/course/exam type/year | **Sample** originals written for ClassCircle — not real exam papers |
| `professions.json` | Professions from majors: day in life, skills, entry path, salary band | Salary bands **approximate** US, summarized from BLS Occupational Outlook Handbook — verify at bls.gov/ooh |

Rules for contributors (human or agent):

- Never add real people's data without their consent and verification.
- Bands over fake precision: if a figure is approximate, say so in the data.
- After editing any JSON, run `python3 tools/sync-data.py` so the app's
  generated `assets/js/data.js` stays in sync (tests enforce this).
- A real, sourced college dataset import is queued in
  `../specs/real-college-dataset.md`.
