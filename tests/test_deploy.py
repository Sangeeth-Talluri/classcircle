"""Deploy-stack tests: Vercel config, Supabase schema safety, secret hygiene.
Run: python3 -m unittest discover tests"""
import json
import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
MIGRATION = ROOT / "supabase" / "migrations" / "20261210000001_layer3_foundation.sql"
TABLES = ["profiles", "buddy_requests", "tutor_listings",
          "applications", "exam_plans"]


class TestVercelConfig(unittest.TestCase):
    def setUp(self):
        self.cfg = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))

    def test_clean_urls_and_security_headers(self):
        self.assertTrue(self.cfg["cleanUrls"])
        flat = {h["key"] for rule in self.cfg["headers"] for h in rule["headers"]}
        for key in ("X-Content-Type-Options", "Referrer-Policy",
                    "X-Frame-Options", "Cache-Control"):
            self.assertIn(key, flat)


class TestSupabaseSchema(unittest.TestCase):
    def setUp(self):
        self.sql = MIGRATION.read_text(encoding="utf-8").lower()

    def test_all_tables_created_with_rls(self):
        for table in TABLES:
            self.assertIn(f"create table public.{table}", self.sql, table)
            self.assertIn(
                f"alter table public.{table} enable row level security",
                self.sql, table)

    def test_no_open_messaging_table(self):
        self.assertNotIn("create table public.messages", self.sql)

    def test_minors_gate_encoded(self):
        self.assertIn("buddy_requests: send with minors gate", self.sql)
        self.assertIn("guardian_consent", self.sql)
        self.assertIn("is_minor = false", self.sql)  # public profile read

    def test_safety_flags_not_user_settable(self):
        # The authenticated UPDATE grant must not include safety flags.
        grant = re.search(
            r"grant update \(([^)]*)\)\s*on public\.profiles", self.sql)
        self.assertIsNotNone(grant)
        for flag in ("verified_student", "guardian_consent", "is_minor"):
            self.assertNotIn(flag, grant.group(1))

    def test_realtime_only_for_buddy_requests(self):
        self.assertIn(
            "alter publication supabase_realtime add table "
            "public.buddy_requests", self.sql)
        self.assertEqual(self.sql.count("alter publication"), 1)

    def test_seed_is_labeled_sample(self):
        seed = (ROOT / "supabase" / "seed.sql").read_text(encoding="utf-8")
        self.assertIn("is_sample", seed)
        self.assertIn("(sample)", seed)


class TestSecretHygiene(unittest.TestCase):
    def test_gitignore_covers_secrets(self):
        ignore = (ROOT / ".gitignore").read_text(encoding="utf-8")
        for entry in ("assets/js/config.js", ".env", ".vercel"):
            self.assertIn(entry, ignore)

    def test_only_placeholders_committed(self):
        for name in ("assets/js/config.example.js", ".env.example"):
            text = (ROOT / name).read_text(encoding="utf-8")
            self.assertIn("YOUR-", text, name)
            self.assertNotRegex(text, r"eyJ[A-Za-z0-9_-]{20,}")  # JWT shape

    def test_no_real_config_committed(self):
        self.assertFalse((ROOT / "assets/js/config.js").exists())

    def test_frontend_wiring_present(self):
        index = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn("assets/js/supabase-client.js", index)
        self.assertIn('id="cc-mode"', index)
        client = (ROOT / "assets/js/supabase-client.js").read_text(
            encoding="utf-8")
        self.assertIn("Local mode", client)
        self.assertTrue((ROOT / "DEPLOY.md").exists())


if __name__ == "__main__":
    unittest.main()
