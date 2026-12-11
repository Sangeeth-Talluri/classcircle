"""Dataset schema + honesty-label tests. Run: python3 -m unittest discover tests"""
import json
import pathlib
import subprocess
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent


def load(name):
    return json.loads((ROOT / "data" / f"{name}.json").read_text(encoding="utf-8"))


class TestColleges(unittest.TestCase):
    def setUp(self):
        self.data = load("colleges")

    def test_seed_size_and_unique_ids(self):
        colleges = self.data["colleges"]
        self.assertGreaterEqual(len(colleges), 30)
        self.assertEqual(len({c["id"] for c in colleges}), len(colleges))

    def test_required_fields_and_bands(self):
        for c in self.data["colleges"]:
            for field in ("id", "name", "city", "region", "country", "type",
                          "size", "costBand", "acceptanceBand", "strengths", "vibe"):
                self.assertIn(field, c, c.get("id"))
            self.assertIn(c["costBand"], self.data["costBands"])
            self.assertIn(c["acceptanceBand"], self.data["acceptanceBands"])
            self.assertIn(c["size"], ("small", "medium", "large"))
            self.assertTrue(c["strengths"])

    def test_honesty_note_present(self):
        self.assertIn("BANDS", self.data["note"])


class TestSamplePeople(unittest.TestCase):
    def test_buddies_labeled_sample(self):
        data = load("buddies")
        self.assertIn("SAMPLE", data["note"])
        for b in data["buddies"]:
            self.assertIn("(sample)", b["name"])
            for field in ("id", "level", "subjects", "goals", "style",
                          "timezone", "languages", "about"):
                self.assertIn(field, b)

    def test_tutors_labeled_sample(self):
        data = load("tutors")
        self.assertIn("SAMPLE", data["note"])
        for t in data["tutors"]:
            self.assertIn("(sample)", t["name"])
            self.assertIn(t["rateBand"], ("$", "$$", "$$$"))
            self.assertGreaterEqual(t["rating"], 0)
            self.assertLessEqual(t["rating"], 5)

    def test_lecturer_examples_fictional(self):
        data = load("lecturers")
        self.assertIn("FICTIONAL", data["note"])
        for e in data["examples"]:
            self.assertIn("fictional", e["name"])
        self.assertGreaterEqual(len(data["howToChoose"]), 4)


class TestMajors(unittest.TestCase):
    def test_major_cards_complete(self):
        for m in load("majors")["majors"]:
            for field in ("id", "name", "interests", "subjects", "careers",
                          "honestNote", "tryFirst"):
                self.assertIn(field, m, m.get("id"))
            self.assertTrue(m["careers"])


class TestSyncAndSpecs(unittest.TestCase):
    def test_data_js_in_sync(self):
        result = subprocess.run(
            [sys.executable, str(ROOT / "tools" / "sync-data.py"), "--check"],
            capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_specs_have_osf_frontmatter(self):
        specs = sorted((ROOT / "specs").glob("*.md"))
        self.assertGreaterEqual(len(specs), 5)
        for spec in specs:
            text = spec.read_text(encoding="utf-8")
            self.assertTrue(text.startswith("---\n"), spec.name)
            for key in ("id:", "title:", "areas:", "acceptance:"):
                self.assertIn(key, text.split("---")[1], spec.name)

    def test_no_fake_backend_claims_in_html(self):
        # v1.0.0: accounts are real; honesty = sample data labeled in
        # context where sample cards render (v1.2.2: not footer boilerplate)
        # and no claim that payments have launched.
        app = (ROOT / "assets/js/app.js").read_text(encoding="utf-8")
        self.assertIn("badge--sample", app)
        self.assertIn("no money has moved yet", app)
        self.assertIn("Credentials not verified yet", app)
        self.assertNotIn("Verification pending", app)


class TestV13Datasets(unittest.TestCase):
    def test_past_questions_labeled_sample_originals(self):
        data = load("past-questions")
        self.assertIn("SAMPLE", data["note"])
        self.assertIn("NOT real exam papers", data["note"])
        self.assertGreaterEqual(len(data["questions"]), 10)
        ids = [q["id"] for q in data["questions"]]
        self.assertEqual(len(set(ids)), len(ids))
        for q in data["questions"]:
            self.assertTrue(q["isSample"], q["id"])
            self.assertIn("(sample)", q["title"])
            for field in ("subject", "course", "examType", "year", "body", "answer"):
                self.assertIn(field, q, q["id"])
            self.assertIn(q["examType"],
                          ("midterm", "final", "quiz", "practice", "other"))

    def test_professions_salary_bands_labeled_approximate(self):
        data = load("professions")
        self.assertIn("APPROXIMATE", data["note"])
        self.assertIn("bls.gov/ooh", data["note"])
        major_ids = {m["id"] for m in load("majors")["majors"]}
        self.assertGreaterEqual(len(data["professions"]), 10)
        for prof in data["professions"]:
            for field in ("id", "title", "majorIds", "dayInLife", "skills",
                          "salaryBand", "entryPath", "mentorSubject"):
                self.assertIn(field, prof, prof.get("id"))
            self.assertTrue(set(prof["majorIds"]) <= major_ids, prof["id"])
            self.assertIn("$", prof["salaryBand"])

    def test_lecturer_sample_aggregates_labeled_and_thresholded(self):
        data = load("lecturers")
        self.assertIn("FICTIONAL SAMPLE", data["note"])
        under = 0
        for e in data["examples"]:
            agg = e["sampleAggregate"]
            if agg["count"] < 3:
                under += 1
                self.assertIsNone(agg["clarity"], e["id"])
            else:
                for k in ("clarity", "fairness", "support", "workload"):
                    self.assertGreaterEqual(agg[k], 1)
                    self.assertLessEqual(agg[k], 5)
        self.assertGreaterEqual(under, 1,
                                "one example must show the below-threshold state")


if __name__ == "__main__":
    unittest.main()
