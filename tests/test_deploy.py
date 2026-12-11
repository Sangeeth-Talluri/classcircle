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

    def test_profile_flags_execute_for_anon_via_private_schema(self):
        # Regression (v0.2.3): migration 1 granted EXECUTE on
        # public.profile_flags to authenticated only, but the
        # tutor_listings public-read policy applies to anon too, so
        # anonymous reads failed 401/42501. The fix moves the helper
        # to a private schema (not PostgREST-exposed, so anon cannot
        # RPC-probe is_minor/guardian_consent) and grants EXECUTE
        # there to anon + authenticated for policy evaluation.
        fix = (ROOT / "supabase" / "migrations" /
               "20261210000002_profile_flags_execute.sql")
        sql = fix.read_text(encoding="utf-8").lower()
        self.assertIn("create schema if not exists private", sql)
        self.assertIn(
            "grant execute on function private.profile_flags(uuid)",
            sql)
        self.assertIn("to anon, authenticated", sql)
        self.assertIn("private.profile_flags(profile_id)", sql)
        self.assertIn("drop function public.profile_flags(uuid)", sql)
        # The unsafe shortcut must not creep back in.
        self.assertNotIn(
            "grant execute on function public.profile_flags", sql)

    def test_seed_is_labeled_sample(self):
        seed = (ROOT / "supabase" / "seed.sql").read_text(encoding="utf-8")
        self.assertIn("is_sample", seed)
        self.assertIn("(sample)", seed)


class TestSecretHygiene(unittest.TestCase):
    """Option A (2026-12-10): the publishable Supabase config is committed.

    assets/js/config.js may hold the Project URL + anon (publishable) key:
    the anon key is public by design (every visitor's browser receives it)
    and Row Level Security on every table protects the data. Real secrets
    - service_role keys, private keys - remain banned anywhere in the repo.
    """

    JWT_RE = re.compile(r"eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}")
    # A real secret key, not the bare prefix named in docs/changelog.
    SECRET_KEY_RE = re.compile(r"sb_secret_[A-Za-z0-9_-]{10,}")

    def _repo_text_files(self):
        for path in ROOT.rglob("*"):
            if not path.is_file():
                continue
            parts = set(path.relative_to(ROOT).parts)
            if parts & {".git", "__pycache__", ".vercel"}:
                continue
            if path == pathlib.Path(__file__).resolve():
                continue  # this file names the banned patterns themselves
            if path.suffix in (".png", ".jpg", ".jpeg", ".gif", ".ico",
                               ".pyc", ".woff", ".woff2"):
                continue
            yield path

    def _jwt_role(self, token):
        import base64
        payload = token.split(".")[1]
        payload += "=" * (-len(payload) % 4)
        try:
            claims = json.loads(base64.urlsafe_b64decode(payload))
        except Exception:
            return None
        return claims.get("role")

    def test_gitignore_covers_real_secrets_not_publishable_config(self):
        lines = [ln.strip() for ln in
                 (ROOT / ".gitignore").read_text(encoding="utf-8").splitlines()]
        for entry in (".env", ".vercel"):
            self.assertIn(entry, lines)
        # config.js must be committable, or Vercel (deploys from GitHub)
        # never receives it and the footer can never flip.
        self.assertNotIn("assets/js/config.js", lines)

    def test_example_files_are_placeholders_only(self):
        for name in ("assets/js/config.example.js", ".env.example"):
            text = (ROOT / name).read_text(encoding="utf-8")
            self.assertIn("YOUR-", text, name)
            self.assertNotRegex(text, self.JWT_RE, name)

    def test_committed_config_is_publishable_only(self):
        config = ROOT / "assets/js/config.js"
        if not config.exists():
            self.skipTest("config.js not committed yet - local mode is honest")
        text = config.read_text(encoding="utf-8")
        self.assertRegex(text, r"https://[a-z0-9-]+\.supabase\.co")
        # A real publishable key must be present: the new sb_publishable_
        # format, or a legacy anon-role JWT (checked below).
        self.assertTrue(
            "sb_publishable_" in text or self.JWT_RE.search(text),
            "config.js holds no publishable key")
        for token in self.JWT_RE.findall(text):
            self.assertEqual(self._jwt_role(token), "anon",
                             "only the anon (publishable) key may be committed")
        self.assertNotRegex(text, self.SECRET_KEY_RE)

    def test_no_real_secrets_anywhere_in_repo(self):
        for path in self._repo_text_files():
            text = path.read_text(encoding="utf-8", errors="ignore")
            rel = path.relative_to(ROOT)
            self.assertNotIn("-----BEGIN", text, f"private key block in {rel}")
            self.assertNotRegex(text, self.SECRET_KEY_RE,
                                f"Supabase secret key in {rel}")
            for token in self.JWT_RE.findall(text):
                self.assertNotEqual(
                    self._jwt_role(token), "service_role",
                    f"service_role key committed in {rel}")

    def test_frontend_wiring_present(self):
        index = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn("assets/js/api.js", index)
        self.assertIn("assets/css/app.css", index)
        self.assertIn('id="cc-mode"', index)
        client = (ROOT / "assets/js/api.js").read_text(encoding="utf-8")
        self.assertIn("signInWithOAuth", client)
        app = (ROOT / "assets/js/app.js").read_text(encoding="utf-8")
        self.assertIn("Local mode", app)
        self.assertTrue((ROOT / "DEPLOY.md").exists())


if __name__ == "__main__":
    unittest.main()


class TestCacheBustingAndMobileOverflow(unittest.TestCase):
    """Regression (v1.2.1): stale cached CSS showed the old theme after
    v1.2.0 shipped; hero button text clipped on phones."""

    def setUp(self):
        self.html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.css = (ROOT / "assets/css/app.css").read_text(encoding="utf-8")
        self.cfg = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))

    def test_asset_refs_carry_current_version(self):
        version = re.search(r'<meta name="version" content="([\d.]+)">', self.html).group(1)
        refs = re.findall(r'(?:href|src)="(assets/[^"]+)"', self.html)
        self.assertGreaterEqual(len(refs), 6)
        for ref in refs:
            self.assertTrue(ref.endswith(f"?v={version}"), ref)

    def test_html_revalidates_versioned_assets_immutable(self):
        rules = {r["source"]: {h["key"]: h["value"] for h in r["headers"]}
                 for r in self.cfg["headers"]}
        for src in ("/", "/index.html"):
            self.assertIn("no-cache", rules[src]["Cache-Control"], src)
            self.assertIn("must-revalidate", rules[src]["Cache-Control"], src)
        self.assertIn("immutable", rules["/assets/(.*)"]["Cache-Control"])

    def test_hero_cta_stacks_on_mobile(self):
        guard = self.css.split("Mobile overflow guard", 1)[1]
        self.assertIn(".hero-cta { flex-direction: column", guard)
        self.assertIn("white-space: normal", guard)
