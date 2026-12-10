// Backend-mode fallback tests. Run: node --test tests/test_backend.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { resolveMode } = require("../assets/js/supabase-client.js");

test("no config means local mode", () => {
  assert.equal(resolveMode(null), "local");
  assert.equal(resolveMode(undefined), "local");
  assert.equal(resolveMode({}), "local");
});

test("placeholder config means local mode", () => {
  assert.equal(resolveMode({
    supabaseUrl: "https://YOUR-PROJECT-REF.supabase.co",
    supabaseAnonKey: "YOUR-ANON-KEY",
  }), "local");
});

test("real-looking config means supabase mode", () => {
  assert.equal(resolveMode({
    supabaseUrl: "https://abcdefghijkl.supabase.co",
    supabaseAnonKey: "anon-key-value",
  }), "supabase");
});

test("non-supabase URL is rejected to local mode", () => {
  assert.equal(resolveMode({
    supabaseUrl: "https://example.com",
    supabaseAnonKey: "anon-key-value",
  }), "local");
});
