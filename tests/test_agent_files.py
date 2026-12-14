"""Agent context file hygiene: AGENTS.md stays lean and pointed.

The context file an agent reads every session is a per-session tax.
It must hold only what cannot be inferred from the code —
boundaries, commands, pointers to real docs — and stay under the
200-line budget. Must-hold rules belong in tests like this one,
not only in prose. Run: python3 -m unittest discover tests
"""
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
AGENTS = ROOT / "AGENTS.md"

# Generic advice and lint/format rules a model or a linter already
# covers; their presence means the file is leaking cost.
LEAKAGE = (
    "write clean code",
    "follow best practices",
    "use meaningful variable names",
    "indent with",
    "semicolons",
    "trailing whitespace",
)


class TestAgentFiles(unittest.TestCase):
    def setUp(self):
        self.text = AGENTS.read_text(encoding="utf-8")

    def test_exists_and_lean(self):
        lines = self.text.splitlines()
        self.assertLessEqual(
            len(lines), 200,
            f"AGENTS.md is {len(lines)} lines; audit and cut, "
            "archive before deleting")

    def test_points_at_real_docs(self):
        for doc in ("TESTBED.md", "docs/PRODUCT.md", "docs/SCALE.md",
                    "docs/DECLUTTER.md"):
            self.assertIn(doc, self.text)
            self.assertTrue((ROOT / doc).exists(), doc)

    def test_no_generic_or_lint_leakage(self):
        lowered = self.text.lower()
        for phrase in LEAKAGE:
            self.assertNotIn(phrase, lowered)

    def test_no_duplicate_lines(self):
        seen = {}
        for line in self.text.splitlines():
            stripped = line.strip()
            if len(stripped) < 20:
                continue
            self.assertNotIn(stripped, seen,
                             f"duplicated line: {stripped!r}")
            seen[stripped] = True


if __name__ == "__main__":
    unittest.main()
