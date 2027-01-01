"""v1.53 Commuter Student Planner: shipped files,
wiring, and honest labels. Logic behaviour is
covered by tests/test_v153_commute_plan.mjs; this
checks the release surfaces agree with each other
and nothing claims live transit data or sending.
Run: python3 -m unittest discover tests"""
import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


class TestCommutePlanRelease(unittest.TestCase):
    def test_spec_exists_with_scale_note(self):
        spec = read("specs/commuter-planner.md")
        self.assertIn("id: commuter-planner", spec)
        self.assertIn("## What the change does", spec)
        self.assertIn("## How we will know it works", spec)
        self.assertIn("## What it must not break", spec)
        self.assertIn("Scale note:", spec)
        self.assertIn("100k", spec)
        self.assertIn("no live transit data", spec.lower())

    def test_doc_exists_and_is_honest(self):
        doc = read("docs/COMMUTE-PLAN.md")
        self.assertIn("Commuter Student Planner (v1.53.0)", doc)
        self.assertIn("#/commute-plan", doc)
        self.assertIn("thinking aid", doc)
        self.assertIn("no live transit data", doc.lower())
        self.assertIn("nothing is sent", doc.lower())
        self.assertIn("Hand-built", doc)

    def test_route_wired_local_only(self):
        app = read("assets/js/app.js")
        logic = read("assets/js/logic.js")
        self.assertIn('"commute-plan": vCommutePlan', app)
        self.assertIn("cc-commute-plan", app)
        self.assertIn("data-cp-action", app)
        self.assertIn("will not store it", app)
        self.assertIn('"commute-plan"', logic)
        self.assertNotIn("cc-commute-plan-send", app)

    def test_version_everywhere(self):
        index = read("index.html")
        self.assertIn(
            '<meta name="version" content="1.53.0">', index)
        refs = re.findall(r"\?v=[0-9.]+", index)
        self.assertGreaterEqual(len(refs), 6)
        self.assertTrue(
            all(r == "?v=1.53.0" for r in refs), refs)
        self.assertIn("v1.53.0", read("assets/js/app.js"))
        self.assertIn("## 1.53.0", read("CHANGELOG.md"))
        self.assertIn("#/commute-plan", read("README.md"))


if __name__ == "__main__":
    unittest.main()
