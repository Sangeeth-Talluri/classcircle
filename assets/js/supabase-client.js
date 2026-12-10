/* ClassCircle backend wiring with graceful fallback.
 *
 * Two honest modes:
 *  - "local": no config (GitHub Pages, file://, fresh clone). The app
 *    runs exactly as v0.1 - everything in localStorage, nothing leaves
 *    the device. The footer says so.
 *  - "supabase": window.CLASSCIRCLE_CONFIG holds a project URL + anon
 *    key (assets/js/config.js, committed on purpose - the anon key is
 *    publishable and RLS protects the data; see config.example.js and
 *    DEPLOY.md). Only then is the Supabase JS client loaded from CDN.
 *
 * Accounts UI is Layer 3 and does not exist yet; this module exposes
 * the client and mode so features can adopt it one at a time without
 * pretending a backend exists when it does not. */
(function (global) {
  "use strict";

  var CDN = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";

  /* Pure: decide the mode from a config object. Placeholder values from
     config.example.js count as "not configured". */
  function resolveMode(config) {
    if (!config || typeof config !== "object") return "local";
    var url = config.supabaseUrl;
    var key = config.supabaseAnonKey;
    if (!url || !key) return "local";
    if (String(url).indexOf("YOUR-") !== -1) return "local";
    if (String(key).indexOf("YOUR-") !== -1) return "local";
    if (!/^https:\/\/.+\.supabase\.co\/?$/.test(String(url))) return "local";
    return "supabase";
  }

  function setFooter(mode) {
    var el = global.document && global.document.getElementById("cc-mode");
    if (!el) return;
    el.textContent = mode === "supabase"
      ? "Connected mode - accounts arrive with Layer 3; your tracker still " +
        "lives on this device for now."
      : "Local mode - connect Supabase for accounts (see DEPLOY.md). " +
        "Your data stays on this device.";
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = global.document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      global.document.head.appendChild(s);
    });
  }

  /* Try to load config.js (absent until the owner commits real values,
     and unreachable from file:// - that failure means local mode).
     Placeholder values also resolve to local mode, never a fake
     "Connected" footer. */
  function loadConfig() {
    if (global.CLASSCIRCLE_CONFIG) return Promise.resolve(global.CLASSCIRCLE_CONFIG);
    if (!global.document || !global.location ||
        !/^https?:$/.test(global.location.protocol)) {
      return Promise.resolve(null);
    }
    return loadScript("assets/js/config.js")
      .then(function () { return global.CLASSCIRCLE_CONFIG || null; })
      .catch(function () { return null; });
  }

  var backend = { mode: "local", client: null, ready: null };

  backend.ready = loadConfig().then(function (config) {
    backend.mode = resolveMode(config);
    setFooter(backend.mode);
    if (backend.mode !== "supabase") return backend;
    return loadScript(CDN).then(function () {
      backend.client = global.supabase.createClient(
        config.supabaseUrl, config.supabaseAnonKey);
      return backend;
    }).catch(function () {
      /* CDN unreachable: fall back honestly instead of breaking the app. */
      backend.mode = "local";
      backend.client = null;
      setFooter("local");
      return backend;
    });
  });

  global.CCBackend = backend;

  /* Node test hook (tests/test_backend.mjs); inert in the browser. */
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { resolveMode: resolveMode };
  }
})(typeof window !== "undefined" ? window : globalThis);
