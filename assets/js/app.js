/* ClassCircle v1.27.0 — real product app.
   Hash routing, Supabase auth + data, guest exploration, pilot cohort. */
(function () {
  "use strict";
  var L = window.CCLogic, API = window.CCApi, AI = window.CCAI, DATA = window.CC_DATA || {};
  var view = document.getElementById("view");
  var state = { session: null, profile: null, ready: false, invite: null, demoIds: {} };
  /* Demo members (v1.13): real accounts, real activity, always
     badged — never presented as real students. */
  function isDemoId(id) { return !!(id && state.demoIds[id]); }
  function demoBadge(id) {
    return isDemoId(id)
      ? '<span class="badge badge--demo" title="Demo member of the pilot community — not a real student">Demo member</span>'
      : "";
  }
  function loadDemoIds() {
    return API.demoProfileIds().then(function (r) {
      (r.data || []).forEach(function (row) { state.demoIds[row.id] = true; });
    }).catch(function () {});
  }
  var SUBJECTS = ["Mathematics","Calculus","Statistics","Physics","Chemistry","Biology",
    "Computer Science","English","History","Economics","Business","Psychology",
    "Spanish","Hindi","Art","Music","Engineering","Pre-med","Nursing","Law"];
  var STYLES = ["Quiet focus, then discuss","Group problem-solving","Teach-back / explain aloud",
    "Flashcards & spaced repetition","Past papers first","Early-morning sessions","Late-night sessions"];
  var OWNER_EMAILS = ["tallurisangeeth38@gmail.com"];

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]; }); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function go(route) { location.hash = "#/" + route; }

  /* ---------- Icon system (v1.12) ----------
     One consistent inline-SVG set: Lucide-style stroke paths on a
     24x24 grid, stroke-width 1.75, round caps/joins, currentColor.
     No emoji as UI anywhere. icon(name, size, cls) returns an
     aria-hidden svg; icon-only buttons carry their own aria-label.
     Add icons here only — never inline ad-hoc paths in views. */
  var ICON_PATHS = {
    "sparkles": '<path d="M11 4l1.8 4.7L17.5 10.5l-4.7 1.8L11 17l-1.8-4.7L4.5 10.5l4.7-1.8Z"/><path d="M18.5 15l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9Z"/>',
    "graduation-cap": '<path d="M2.5 9.5 12 5l9.5 4.5L12 14Z"/><path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5"/><path d="M21.5 9.5V15"/>',
    "check-circle": '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.2 2.4 2.4 4.6-5"/>',
    "target": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
    "shield": '<path d="M12 3l7 2.5V11c0 4.8-3 8.2-7 10-4-1.8-7-5.2-7-10V5.5Z"/><path d="m9 11.5 2 2 4-4.5"/>',
    "hand": '<path d="M8 12V6.5a1.4 1.4 0 0 1 2.8 0V11m0-6.5v-1a1.4 1.4 0 0 1 2.8 0V11m0-6.5a1.4 1.4 0 0 1 2.8 0V12m0-4.5a1.4 1.4 0 0 1 2.8 0V14a7 7 0 0 1-7 7h-.9c-2.7 0-4.4-1.1-5.9-3.4L4.4 14c-.6-1 .7-2.1 1.7-1.4L8 14"/>',
    "users": '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5"/><circle cx="17.5" cy="9" r="2.8"/><path d="M16.2 15.2c2.5.3 4.4 2 5 4.8"/>',
    "school": '<path d="M4 21V5.5A1.5 1.5 0 0 1 5.5 4h7A1.5 1.5 0 0 1 14 5.5V21"/><path d="M14 9h4.5A1.5 1.5 0 0 1 20 10.5V21"/><path d="M2.5 21h19"/><path d="M8 21v-4h3v4"/><path d="M7 8h.01M11 8h.01M7 11.5h.01M17 13h.01M17 16.5h.01"/>',
    "wallet": '<path d="M19 7V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2H5a2 2 0 0 1-2-2"/><circle cx="16.5" cy="14" r="1.1" fill="currentColor" stroke="none"/>',
    "lightbulb": '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 1 3.5 10.9c-.7.5-1 1.2-1 2.1h-5c0-.9-.3-1.6-1-2.1A6 6 0 0 1 12 3Z"/>',
    "pen-line": '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    "star": '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9Z"/>',
    "book-open": '<path d="M12 6C10.2 4.5 7.8 4 4 4v14c3.8 0 6.2.5 8 2 1.8-1.5 4.2-2 8-2V4c-3.8 0-6.2.5-8 2Zm0 0v14"/>',
    "book": '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5Z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    "flame": '<path d="M12 3s5.5 4.6 5.5 9.5a5.5 5.5 0 0 1-11 0C6.5 9.7 8 7.5 9.5 6c.3 1.2 1 2.2 2 2.8C11.3 6.8 11.5 4.8 12 3Z"/>',
    "compass": '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/>',
    "message": '<path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5Z"/>',
    "calendar": '<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    "gift": '<rect x="3.5" y="8" width="17" height="4"/><path d="M5.5 12v9h13v-9M12 8v13"/><path d="M12 8a3 3 0 1 1 3-3c0 2-3 3-3 3Zm0 0a3 3 0 1 0-3-3c0 2 3 3 3 3Z"/>',
    "trophy": '<path d="M7 4h10v5a5 5 0 0 1-10 0Z"/><path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 4.9M17 6h2.5a2.5 2.5 0 0 1-2.6 4.9"/><path d="M12 14v3M8.5 21h7M12 17c-1.8 0-3 1.8-3 4h6c0-2.2-1.2-4-3-4Z"/>',
    "backpack": '<path d="M6 21v-8.5A6 6 0 0 1 18 12.5V21"/><path d="M4.5 21h15"/><rect x="9" y="13.5" width="6" height="4.5" rx="1.8"/><path d="M9.5 6.8a2.8 2.8 0 0 1 5 0"/>',
    "shopping-bag": '<path d="M5 8h14l-1.2 12a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8Z"/><path d="M8.5 10.5V6a3.5 3.5 0 0 1 7 0v4.5"/>',
    "globe": '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/>',
    "file-text": '<path d="M6 2.5h8L19 7.5V20a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20V4A1.5 1.5 0 0 1 6.5 2.5Z"/><path d="M14 2.5v5h5M9 13h6M9 17h6"/>',
    "pencil": '<path d="M17 3.5 20.5 7 8.5 19 3.5 20.5 5 15.5Z"/><path d="m14.5 6 3.5 3.5"/>',
    "puzzle": '<path d="M10 3.5a2 2 0 1 1 4 0H20v6h-2.5a2 2 0 1 0 0 4H20v6.5h-6v-2.5a2 2 0 1 0-4 0V20H4v-6h2.5a2 2 0 1 0 0-4H4V3.5Z"/>',
    "heart": '<path d="M12 20.5s-7.5-4.7-9.3-9.2C1.3 7.9 3.4 4.5 6.8 4.5c2 0 3.9 1.1 5.2 3 1.3-1.9 3.2-3 5.2-3 3.4 0 5.5 3.4 4.1 6.8-1.8 4.5-9.3 9.2-9.3 9.2Z"/>',
    "check": '<path d="m4.5 12.5 5 5L19.5 7"/>',
    "search": '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.8-4.8"/>',
    "home": '<path d="m3 10.5 9-7.5 9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    "arrow-right": '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    "arrow-left": '<path d="M20 12H5m6-6-6 6 6 6"/>',
    "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    "alarm-clock": '<circle cx="12" cy="13" r="8"/><path d="M12 9.5V13l2.5 1.5M5 3 2.5 5.5M19 3l2.5 2.5"/>',
    "map-pin": '<path d="M12 21s-6.5-5.3-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.7 12 21 12 21Z"/><circle cx="12" cy="10.5" r="2.3"/>',
    "dollar": '<path d="M12 2.5v19"/><path d="M16.5 6.2c-.8-1-2.4-1.6-4.5-1.6-2.8 0-4.5 1.4-4.5 3.4 0 4.8 9.3 2.6 9.3 7 0 2.1-2 3.5-4.8 3.5-2.3 0-4-.9-4.8-2.2"/>',
    "banknote": '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5h.01M18 14.5h.01"/>',
    "x": '<path d="M5 5l14 14M19 5 5 19"/>',
    "rings": '<circle cx="9" cy="12" r="6"/><circle cx="16" cy="12" r="6"/>',
    "briefcase": '<rect x="3" y="7.5" width="18" height="12" rx="2.5"/><path d="M9 7.5V6a3 3 0 0 1 3-3 3 3 0 0 1 3 3v1.5M3 13h18"/>',
    "mic": '<rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
    "languages": '<path d="m4 6 6.5 13M13 6 6.5 19M5.5 14h7"/><path d="M13.5 5.5c1.8 2.8 4.2 5.2 7 7M20.5 5.5c-1 2.4-2.6 4.6-4.8 6.6M14 21l3-6 3 6M15.2 18.5h3.6"/>',
    "music": '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    "palette": '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.4 1-2 2.4-2H18a3.5 3.5 0 0 0 3.5-3.5C21.5 7.6 17.2 3 12 3Z"/><circle cx="7.5" cy="10.5" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="16.5" cy="10.5" r="1" fill="currentColor" stroke="none"/>',
    "camera": '<path d="M4 8h3l2-2.5h6L17 8h3a1.5 1.5 0 0 1 1.5 1.5V19A1.5 1.5 0 0 1 20 20.5H4A1.5 1.5 0 0 1 2.5 19V9.5A1.5 1.5 0 0 1 4 8Z"/><circle cx="12" cy="13.5" r="3.5"/>',
    "truck": '<path d="M2.5 6h12v11h-12Z"/><path d="M14.5 10h4l3 3.5V17h-7"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/><path d="M8.3 17.5h7.4"/>',
    "flask": '<path d="M10 3h4M10.5 3v5.5L5 18a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5.5-9.5V3"/><path d="M7.5 14.5h9"/>',
    "wrench": '<path d="M14.5 6.5a4.5 4.5 0 0 1 5.6-4.4l-3 3 1.4 2.9 3.2-.6a4.5 4.5 0 0 1-6 4.6L8 19.7a2.1 2.1 0 0 1-3-3l7.7-7.7a4.5 4.5 0 0 1 1.8-2.5Z"/>',
    "sofa": '<path d="M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3"/><path d="M3 13a2 2 0 0 1 4 0v1h10v-1a2 2 0 0 1 4 0v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M6 18v2M18 18v2"/>',
    "armchair": '<path d="M7 11V7a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v4"/><path d="M5 13a2 2 0 0 1 4 0v1h6v-1a2 2 0 0 1 4 0v3a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z"/><path d="M7 18v2M17 18v2"/>',
    "bike": '<circle cx="6" cy="17" r="3.5"/><circle cx="18" cy="17" r="3.5"/><path d="M6 17 10 8h5l3 9M10 8 8.5 5H6M15 8l-1.5-3H11"/>',
    "package": '<path d="M12 3 4 7v10l8 4 8-4V7Z"/><path d="M4 7l8 4 8-4M12 11v10"/>',
    "link": '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    "help-circle": '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3A2.6 2.6 0 1 1 12 12.5V14"/><path d="M12 17.5h.01"/>',
    "clipboard-list": '<rect x="5.5" y="4.5" width="13" height="17" rx="2"/><path d="M9.5 4.5a2.5 2.5 0 0 1 5 0M9 11h6M9 15h4"/>',
    "flag": '<path d="M5 21.5v-17"/><path d="M5 4.5c4-2 7 2 11 0v9c-4 2-7-2-11 0"/>',
    "alert-circle": '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5h.01"/>',
    "info": '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>',
    "bar-chart": '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    "trending-up": '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    "layers": '<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
    "refresh": '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v4h-4"/>',
    "upload": '<path d="M12 16V4m0 0 4 4m-4-4L8 8"/><path d="M4 16v3a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-3"/>',
    "bell": '<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z"/><path d="M10 19a2.2 2.2 0 0 0 4 0"/>',
    "moon": '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
    "play": '<path d="M7 4.5v15l13-7.5Z"/>',
    "key": '<circle cx="8" cy="15" r="4.5"/><path d="m11.2 11.8 8.3-8.3M17 6l3 3M14 9l2.5 2.5"/>',
    "tag": '<path d="M3.5 12.5v-9h9L21 12l-8.5 8.5Z"/><circle cx="8" cy="8" r="1.4"/>',
    "eye": '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>'
  };
  function icon(name, size, cls) {
    var s = size || 18;
    return '<svg class="icon' + (cls ? " " + cls : "") + '" width="' + s +
      '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true" focusable="false">' + (ICON_PATHS[name] || ICON_PATHS.sparkles) + "</svg>";
  }
  /* icon + text label, for badges/chips/headings */
  function iconLabel(name, label, size) {
    return icon(name, size || 15) + "<span>" + esc(label) + "</span>";
  }
  function toast(msg, kind) {
    var t = document.createElement("div");
    t.className = "toast" + (kind ? " toast--" + kind : "");
    t.innerHTML = icon(kind === "error" ? "alert-circle" :
      kind === "success" ? "check-circle" : "info", 18) +
      "<span>" + esc(msg) + "</span>";
    document.getElementById("toasts").appendChild(t);
    setTimeout(function () { t.remove(); }, 4200);
  }
  function avatar(name, size) {
    return '<span class="avatar avatar--' + L.avatarVariant(name || "?") +
      (size ? " avatar--" + size : "") + '" aria-hidden="true">' +
      esc(L.initials(name || "?")) + "</span>";
  }
  function chips(list) {
    var items = list || [];
    var shown = items.slice(0, 3).map(function (x) {
      return '<span class="chip">' + esc(x) + "</span>"; }).join("");
    if (items.length > 3) shown += '<span class="chip chip--more">+' + (items.length - 3) + "</span>";
    return '<div class="tag-list">' + shown + "</div>";
  }
  function skeleton(n) {
    var h = '<div class="page"><div class="skeleton skeleton-line" style="width:40%"></div><div class="grid grid--3">';
    for (var i = 0; i < (n || 6); i++) h += '<div class="skeleton skeleton-card"></div>';
    return h + "</div></div>";
  }
  function emptyState(title, sub, ctaRoute, ctaLabel) {
    return '<div class="empty-state"><div class="empty-art" aria-hidden="true">' +
      '<svg viewBox="0 0 120 90" width="120"><circle cx="42" cy="45" r="26" fill="none" stroke="currentColor" stroke-width="5" opacity=".45"/>' +
      '<circle cx="78" cy="45" r="26" fill="none" stroke="currentColor" stroke-width="5"/></svg></div>' +
      '<div class="empty-title">' + esc(title) + '</div><p class="empty-sub">' + esc(sub) + "</p>" +
      (ctaRoute ? '<a class="btn btn--primary" href="#/' + ctaRoute + '">' + esc(ctaLabel) + "</a>" : "") + "</div>";
  }
  function modal(html) {
    var root = document.getElementById("modal-root");
    root.innerHTML = '<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">' + html + "</div></div>";
    $(".modal-backdrop", root).addEventListener("click", function (e) {
      if (e.target === e.currentTarget) closeModal();
    });
    var f = $("input,textarea,select,button", root); if (f) f.focus();
  }
  function closeModal() { document.getElementById("modal-root").innerHTML = ""; }
  function localGet(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function localSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function isOwner() {
    return state.session && OWNER_EMAILS.indexOf(
      (state.session.user.email || "").toLowerCase()) !== -1;
  }
  function pageHead(eyebrow, title, sub) {
    return '<div class="page-head"><div class="eyebrow">' + esc(eyebrow) +
      '</div><h1 class="page-title">' + esc(title) + '</h1><p class="page-sub">' +
      esc(sub) + "</p></div>";
  }
  function requireAuth(next) {
    if (state.session) return true;
    toast("Log in to continue — it takes a minute.");
    go("login?next=" + encodeURIComponent(next || "dashboard"));
    return false;
  }
  function isPro() { return L.isProPlan(state.profile); }
  function planName() {
    if (!state.profile || !isPro()) return "Free";
    return state.profile.plan === "founding" ? "Founding Pro" : "Pro";
  }
  function feePct() { return Math.round(L.feeRateForPlan(state.profile) * 100); }
  function keepPct() { return 100 - feePct(); }
  function proBadge(profile) {
    return profile && L.isProPlan(profile)
      ? ' <span class="badge badge--pro">' + icon("sparkles", 13) +
        (profile.plan === "founding" ? "Founding Pro" : "Pro") + "</span>" : "";
  }
  function upgradeBanner(reason) {
    if (isPro()) return "";
    return '<div class="banner banner--pro">' + icon("sparkles", 18) +
      '<span><strong>' + esc(reason) + '</strong> ' +
      'Pro is $4.99/month or $39/year when payments launch — founding pilot members ' +
      'lock the founding offer. <a href="#/pricing">See Free vs Pro</a></span></div>';
  }

  /* Persona-aware chrome (v1.14): nav shows only what makes sense
     for who you are. A college student has no Apply/Colleges in
     their nav unless they opted into transfer/grad/scholarships;
     a high schooler has no Earn/Lecturers/Semester. Guests keep
     full discovery. Matrix lives in logic.js (docs/PERSONAS.md). */
  function applyPersonaNav() {
    var allowed = L.navForPersona(state.profile);
    $all("[data-route]").forEach(function (a) {
      a.style.display = allowed.indexOf(a.dataset.route) === -1 ? "none" : "";
    });
    /* Mobile bottom bar = the 5 doors (v1.16): Home/My Day,
       Learn, Circle, Explore, Profile. */
    var bottomDoors = ["home", "learn", "mycircle", "explore", "profile"];
    $all("#bottomnav [data-route]").forEach(function (a) {
      a.style.display = bottomDoors.indexOf(a.dataset.route) === -1
        ? "none" : "";
    });
    $all('[data-route="apply"]').forEach(function (a) {
      var span = a.querySelector("span");
      if (span) span.textContent = L.applyLabel(state.profile);
      else if (a.childNodes.length && a.lastChild.nodeType === 3)
        a.lastChild.textContent = L.applyLabel(state.profile);
    });
  }
  function renderChrome() {
    applyPersonaNav();
    var area = document.getElementById("auth-area");
    if (state.session) {
      var name = (state.profile && state.profile.display_name) ||
        state.session.user.email.split("@")[0];
      area.innerHTML =
        '<a class="btn btn--ghost btn--sm" href="#/dashboard">Dashboard</a>' +
        '<a class="row" href="#/profile" aria-label="Your profile">' + avatar(name, "sm") + "</a>" +
        '<button class="btn btn--soft btn--sm" id="signout">Sign out</button>';
      $("#signout").addEventListener("click", function () {
        API.signOut().then(function () {
          state.session = null; state.profile = null;
          toast("Signed out. See you soon!", "success"); renderChrome(); route();
        });
      });
    } else {
      area.innerHTML =
        '<a class="btn btn--ghost btn--sm" href="#/login">Log in</a>' +
        '<a class="btn btn--primary btn--sm" href="#/signup">Join free</a>';
    }
    var promo = document.getElementById("side-promo");
    if (promo) {
      promo.innerHTML = state.profile
        ? (L.personaOf(state.profile) === "high_school"
          ? '<strong>Your college list</strong><p class="small muted">Reach, match and safety — deadlines in one calm list.</p>' +
            '<a class="btn btn--primary btn--sm btn--block" href="#/apply">Open my applications</a>'
          : (L.personaOf(state.profile) === "tutor" ||
             L.personaOf(state.profile) === "mentor")
          ? '<strong>Your earning</strong><p class="small muted">Listings, requests and tracked earnings in one place.</p>' +
            '<a class="btn btn--primary btn--sm btn--block" href="#/earn">Manage listings</a>'
          : '<strong>Invite your circle</strong><p class="small muted">Bring classmates in — your circle gets better with every friend.</p>' +
            '<button class="btn btn--primary btn--sm btn--block" id="side-invite">Copy invite link</button>')
        : '<strong>Earn as a tutor</strong><p class="small muted">Teach what you know. Keep 90% — we publish our fee.</p>' +
          '<a class="btn btn--primary btn--sm btn--block" href="#/earn">Start earning</a>';
      var inv = $("#side-invite");
      if (inv) inv.addEventListener("click", copyInvite);
    }
    var mode = document.getElementById("cc-mode");
    if (mode) mode.textContent = API.connected
      ? "Connected — accounts, requests and sync are live."
      : "Local mode — your data stays on this device.";
  }
  function inviteLink() {
    var code = state.profile && state.profile.invite_code;
    return location.origin + location.pathname + (code ? "#/join/" + code : "#/pilot");
  }
  function copyInvite() {
    var link = inviteLink();
    if (navigator.share) {
      navigator.share({ title: "Join my ClassCircle", url: link }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(link).then(function () {
        toast("Invite link copied: " + link, "success");
      });
    } else { toast(link); }
  }
  document.getElementById("theme-toggle").addEventListener("click", function () {
    var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", cur);
    try { localStorage.setItem("cc-theme", cur); } catch (e) {}
  });

  function bentoCard(iconName, title, body, routeName, modifier, visual) {
    return '<a class="bento-card' + (modifier ? " " + modifier : "") + '" href="#/' + routeName + '">' +
      '<div class="bento-icon" aria-hidden="true">' + icon(iconName, 24) + '</div>' +
      '<h3 class="card-title">' + title + '</h3><p class="muted">' + body + "</p>" +
      (visual || "") + "</a>";
  }
  function voiceCard(quote, role) {
    return '<article class="voice-card"><p>' + quote + "</p>" +
      '<p class="small muted">' + role + "</p></article>";
  }
  function faqItem(question, answer) {
    return '<details class="faq-item"><summary>' + question + "</summary><p>" + answer + "</p></details>";
  }
  function step(n, title, body) {
    return '<div class="step"><div class="step-num">' + n + '</div><h3 class="card-title">' +
      title + '</h3><p class="muted">' + body + "</p></div>";
  }


  /* ---------- vision blueprint: 5 doors, My Day, Ask (v1.16) ----------
     Home/My Day · Learn · Circle · Explore · Profile. Existing
     routes live under doors (logic.js DOOR_ROUTES); persona rules
     still decide what each student sees inside a door. */
  var focusTimer = null;
  function stopFocusTimer() {
    if (focusTimer) { clearInterval(focusTimer); focusTimer = null; }
  }
  function askBarHtml() {
    return '<form class="ask-bar" id="ask-form" role="search">' +
      '<label class="sr-only" for="ask-input">Ask Class Circle</label>' +
      icon("sparkles", 20) +
      '<input class="input ask-input" id="ask-input" type="search" ' +
      'placeholder="Ask Class Circle — a college, a tutor, a subject, your week…" ' +
      'autocomplete="off">' +
      '<button class="btn btn--primary" type="submit">Ask</button></form>' +
      '<p class="small muted ask-hint">One entry for everything: search colleges, ' +
      'courses, listings and people — or ask Circle AI. It remembers your journey, ' +
      'with your consent, and you can turn context off anytime.</p>';
  }
  function wireAskBar() {
    var form = $("#ask-form");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = $("#ask-input").value.trim();
      var target = L.askRoute(q, state.profile);
      var qs = Object.keys(target.params).map(function (k) {
        return k + "=" + encodeURIComponent(target.params[k]);
      }).join("&");
      go(target.route + (qs ? "?" + qs : ""));
    });
  }
  function goalsKey() {
    return "cc-goals-" + new Date().toISOString().slice(0, 10);
  }
  function myDayHtml(day) {
    var first = state.profile.display_name.split(" ")[0];
    return '<section class="section myday reveal" aria-label="My Day">' +
      '<div class="section-head"><div><div class="eyebrow">My Day</div>' +
      '<h2>Hey, ' + esc(first) + ' — here is today.</h2>' +
      '<p class="muted">' + esc(state.profile.school || "Your circle") + " · " +
      esc(L.personaLabel(state.profile)) +
      (day.streak && day.streak.current
        ? " · " + day.streak.current + "-day study streak" : "") +
      '</p></div><a class="btn btn--soft" href="#/dashboard">Full dashboard</a></div>' +
      askBarHtml() +
      '<div class="dash-grid">' +
      '<section class="widget"><h3 class="widget-title">Your next step</h3>' +
      '<p><strong>' + esc(day.nextStep.title) + '</strong></p>' +
      '<p class="small muted">' + esc(day.nextStep.detail) + '</p>' +
      '<a class="btn btn--primary btn--sm" href="#/' + day.nextStep.route + '">' +
      esc(day.nextStep.action) + '</a></section>' +
      '<section class="widget"><h3 class="widget-title">Coming up</h3>' +
      (day.items.length ? day.items.map(function (item) {
        return '<div class="list-item"><span class="icon-line">' +
          icon(item.icon, 16) + '<strong>' + esc(item.title) + '</strong></span>' +
          '<span class="small muted">' + esc(item.detail) + '</span>' +
          '<a class="small" href="#/' + item.route + '">Open</a></div>';
      }).join("") : '<p class="muted">Nothing urgent in the next two weeks. ' +
        'A calm day is a good day to get ahead.</p>') + '</section>' +
      '<section class="widget"><h3 class="widget-title">' +
      icon("calendar", 18) + ' Today in class</h3>' +
      ((day.todayClasses || []).length ? day.todayClasses.map(function (c) {
        return '<div class="list-item"><span class="icon-line">' +
          icon("clock", 16) + '<strong>' + esc(c.course) + '</strong></span>' +
          '<span class="small muted">' + esc(fmtTime(c.start_time)) + '–' +
          esc(fmtTime(c.end_time)) +
          (c.location ? ' · ' + esc(c.location) : '') + '</span></div>';
      }).join("") : '<p class="muted">No classes on your timetable today.</p>') +
      '<p class="small">' +
      (day.overdueCount ? '<strong class="due--overdue">' + day.overdueCount +
        ' overdue</strong> · ' : '') +
      (day.dueTodayCount || 0) + ' due today · ' +
      '<a href="#/academic">Open Academic Hub</a></p></section>' +
      '<section class="widget"><h3 class="widget-title">' +
      icon("target", 18) + ' Today\'s goals</h3><div id="myday-goals"></div>' +
      '<form id="goal-form" class="row"><label class="sr-only" for="goal-input">Add a goal for today</label>' +
      '<input class="input" id="goal-input" maxlength="120" placeholder="One small win for today…">' +
      '<button class="btn btn--soft btn--sm" type="submit">Add</button></form>' +
      '<p class="small muted">Up to five. Small wins, daily — synced to your account.</p></section>' +
      '<section class="widget"><h3 class="widget-title">' +
      icon("clock", 18) + ' Focus timer</h3>' +
      '<div class="focus-clock" id="focus-clock" aria-live="polite">25:00</div>' +
      '<div class="row"><button class="btn btn--primary btn--sm" type="button" data-focus="25">25 min</button>' +
      '<button class="btn btn--soft btn--sm" type="button" data-focus="50">50 min deep</button>' +
      '<button class="btn btn--ghost btn--sm" type="button" id="focus-stop">Stop</button></div>' +
      '<p class="small muted" id="focus-note">Pomodoro: focus, then a real break. ' +
      'Pair it with a study room to stay accountable. Completed sessions log to your focus analytics.</p></section>' +
      myDayFocusHtml(day) +
      '</div></section>';
  }
  function myDayFocusHtml(day) {
    var f = day.focus;
    if (!f) return "";
    var q = f.dailyQuestion;
    return '<section class="widget"><h3 class="widget-title">' +
      icon("bell", 18) + ' Reminder center' +
      (f.reminderCount
        ? ' <span class="badge badge--sample">' + f.reminderCount +
          "</span>" : "") + "</h3>" +
      (f.reminders.length ? f.reminders.slice(0, 3).map(function (r) {
        return '<div class="list-item"><span class="icon-line">' +
          icon(r.icon, 15) + "<span><strong>" + esc(r.title) +
          '</strong><br><span class="small muted">' + esc(r.detail) +
          "</span></span></span></div>";
      }).join("")
        : '<p class="muted">All clear — nothing needs you right now.</p>') +
      '<a class="btn btn--soft btn--sm" href="#/focus">Open reminder center</a>' +
      (f.planToday.length
        ? '<p class="small muted">Planned today: ' +
          f.planToday.map(function (b) {
            return esc((b.start_time
              ? fmtTime(b.start_time) + " " : "") + b.title);
          }).join(" · ") + "</p>"
        : '<p class="small muted">No plan blocks today — ' +
          '<a href="#/focus?tab=planner">plan your day</a>.</p>') +
      "</section>" +
      '<section class="widget"><h3 class="widget-title">' +
      icon("help-circle", 18) + " Daily question" +
      ' <span class="badge">' + esc(q.subject) + "</span></h3>" +
      "<p><strong>" + esc(q.prompt) + "</strong></p>" +
      (f.dailyAnswered
        ? '<p class="small">' + icon("check-circle", 15) +
          " Answered today. " + esc(q.explanation) + "</p>"
        : '<div class="focus-choices">' + q.choices.map(
            function (c, i) {
              return '<button class="btn btn--soft btn--sm" type="button" ' +
                'data-myday-dq="' + i + '">' + esc(c) + "</button>";
            }).join("") + "</div>") +
      '<p class="small muted">' + icon("flame", 14) + " Answer streak: " +
      f.answerStreak.current + " day(s)</p></section>" +
      '<section class="widget"><h3 class="widget-title">' +
      icon("target", 18) + " Today's challenge</h3>" +
      "<p><strong>" + esc(f.todaysChallenge.title) + "</strong> " +
      '<span class="badge">' + f.todaysChallenge.minutes +
      " min</span></p>" +
      '<p class="small muted">' + esc(f.todaysChallenge.detail) +
      '</p><a class="btn btn--soft btn--sm" href="#/' +
      f.todaysChallenge.route + '">Start it</a></section>' +
      '<section class="widget"><h3 class="widget-title">' +
      icon("trending-up", 18) + " Weekly progress</h3>" +
      "<p><strong>" + esc(f.weekly.headline) + "</strong></p>" +
      '<p class="small muted">Habits on target: ' + f.weekly.habitsMet +
      "/" + f.weekly.habitsTotal + " · challenge check-ins: " +
      f.weekly.challengeCheckins + " · daily streak: " +
      f.weekly.dailyStreak + " day(s)</p>" +
      '<a class="btn btn--soft btn--sm" href="#/focus?tab=insights">' +
      "Focus insights</a></section>" +
      (f.burnout.signals.length
        ? '<section class="widget focus-burnout"><h3 class="widget-title">' +
          icon("moon", 18) + " A gentle rest nudge</h3>" +
          f.burnout.signals.map(function (s) {
            return '<p class="small"><strong>' + esc(s.title) +
              ".</strong> " + esc(s.suggestion) + "</p>";
          }).join("") +
          '<p class="small muted">Pattern nudges from your own logs — ' +
          'not a diagnosis. <a href="#/help">Wellbeing support</a></p>' +
          "</section>"
        : "");
  }
  function wireMyDay(day, ctx) {
    wireAskBar();
    ctx = ctx || {};
    var uid = state.profile.id;
    var today = todayStr();
    var goalRows = (ctx.goalRows || []).slice();
    function renderGoals() {
      var box = $("#myday-goals");
      if (!box) return;
      box.innerHTML = goalRows.length ? goalRows.map(function (g) {
        return '<div class="list-item"><label class="check-row">' +
          '<input type="checkbox" data-goal-id="' + g.id + '"' +
          (g.done ? " checked" : "") + "> <span" +
          (g.done ? ' class="goal-done"' : "") + ">" + esc(g.text) +
          '</span></label><button class="btn btn--ghost btn--sm" ' +
          'type="button" data-goal-delete="' + g.id +
          '" aria-label="Delete goal">Delete</button></div>';
      }).join("")
        : '<p class="small muted">No goals yet — add one small win.</p>';
      $all("[data-goal-id]", box).forEach(function (cb) {
        cb.addEventListener("change", function () {
          var row = goalRows.filter(function (g) {
            return g.id === cb.dataset.goalId;
          })[0];
          if (!row) return;
          API.saveDailyGoal(Object.assign({}, row,
            { done: cb.checked })).then(function (r) {
            if (r.error) {
              toast(L.authErrorMessage(r.error), "error");
              renderGoals(); return;
            }
            row.done = cb.checked;
            renderGoals();
          });
        });
      });
      $all("[data-goal-delete]", box).forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteDailyGoal(b.dataset.goalDelete).then(function (r) {
            if (r.error) {
              toast(L.authErrorMessage(r.error), "error"); return;
            }
            goalRows = goalRows.filter(function (g) {
              return g.id !== b.dataset.goalDelete;
            });
            renderGoals();
          });
        });
      });
    }
    renderGoals();
    var gf = $("#goal-form");
    if (gf) gf.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = $("#goal-input").value.trim();
      if (!text) return;
      if (goalRows.length >= 5) {
        toast("Five goals is a full day — finish one first."); return;
      }
      API.saveDailyGoal({ profile_id: uid, day: today, text: text,
        done: false, position: goalRows.length }).then(function (r) {
        if (r.error) {
          toast(L.authErrorMessage(r.error), "error"); return;
        }
        goalRows.push(r.data);
        $("#goal-input").value = "";
        renderGoals();
      });
    });
    $all("[data-myday-dq]").forEach(function (b) {
      b.addEventListener("click", function () {
        var q = L.dailyQuestion(state.profile, today);
        var correct = Number(b.dataset.mydayDq) === q.answerIndex;
        API.saveDailyAnswer({ profile_id: uid, day: today,
          question_id: q.id, subject: q.subject,
          correct: correct }).then(function (r) {
          if (r.error) {
            toast(L.authErrorMessage(r.error), "error"); return;
          }
          toast(correct ? "Correct — streak alive."
            : "Answered — " + q.explanation,
            correct ? "success" : "info");
          loadMyDay();
        });
      });
    });
    $all("[data-focus]").forEach(function (b) {
      b.addEventListener("click", function () {
        stopFocusTimer();
        var plan = L.focusPlan(Number(b.dataset.focus));
        var left = plan.focusMinutes * 60;
        var clock = $("#focus-clock"), note = $("#focus-note");
        function tick() {
          if (!document.body.contains(clock)) { stopFocusTimer(); return; }
          var mm = Math.floor(left / 60), ss = left % 60;
          clock.textContent = mm + ":" + (ss < 10 ? "0" : "") + ss;
          if (left <= 0) {
            stopFocusTimer();
            clock.textContent = "Done";
            note.textContent = "Focus complete. Take your " +
              plan.breakMinutes +
              "-minute break — walk, water, look far away.";
            toast("Focus session complete. Break time.", "success");
            /* Log the completed Pomodoro so analytics, streaks and
               rest nudges run on real rows (v1.20). */
            API.logFocusSession({ profile_id: uid, day: todayStr(),
              minutes: plan.focusMinutes,
              break_minutes: plan.breakMinutes, kind: "pomodoro",
              subject: "", end_hour: new Date().getHours() })
              .then(function (r) {
                if (!r.error)
                  note.textContent += " Session logged to your " +
                    "focus analytics.";
              });
            return;
          }
          left--;
        }
        note.textContent = plan.label +
          " — phone down, one subject, you have got this.";
        tick();
        focusTimer = setInterval(tick, 1000);
      });
    });
    var stop = $("#focus-stop");
    if (stop) stop.addEventListener("click", function () {
      stopFocusTimer();
      var clock = $("#focus-clock");
      if (clock) clock.textContent = "25:00";
    });
  }
  function loadMyDay() {
    var slot = document.getElementById("myday-slot");
    if (!slot || !state.profile) return;
    var uid = state.profile.id;
    var today = todayStr();
    Promise.all([
      API.myApplications(uid), API.myExams(uid), API.mySessions(uid),
      API.mySemesterPlans(uid), API.myCheckins(uid),
      API.myAssignments(uid), API.myClasses(uid),
      API.myDailyGoals(uid), API.myHabits(uid),
      API.myHabitCheckins(uid), API.myPlanBlocks(uid),
      API.myFocusSessions(uid), API.myDistractions(uid),
      API.myChallenges(uid), API.myChallengeParticipations(uid),
      API.myChallengeCheckins(uid), API.myDailyAnswers(uid),
      API.myReminderPrefs(uid), API.myReminderStates(uid),
      API.myStudySessionsAll(uid)
    ]).then(function (res) {
      if (!document.body.contains(slot)) return;
      var dailyGoals = res[7].data || [];
      var goalRows = dailyGoals.filter(function (g) {
        return String(g.day).slice(0, 10) === today;
      });
      /* One-time import of pre-v1.20 device-local goals so nobody
         loses today's list in the move to synced goals. */
      var localGoals = L.normalizeDailyGoals(localGet(goalsKey(), []));
      var importKey = "cc-goals-imported-" + today;
      if (!goalRows.length && localGoals.length &&
          !localGet(importKey, null)) {
        localSet(importKey, true);
        return Promise.all(localGoals.map(function (g, i) {
          return API.saveDailyGoal({ profile_id: uid, day: today,
            text: g.text, done: g.done, position: i });
        })).then(function () { loadMyDay(); });
      }
      var joined = {};
      (res[14].data || []).forEach(function (p) {
        if (p.status === "active") joined[p.challenge_id] = true;
      });
      var focus = {
        habits: res[8].data || [], habitCheckins: res[9].data || [],
        planBlocks: res[10].data || [],
        focusSessions: res[11].data || [],
        distractions: res[12].data || [],
        challenges: (res[13].data || []).filter(function (c) {
          return joined[c.id]; }),
        challengeCheckins: res[15].data || [],
        dailyAnswers: res[16].data || [],
        dailyAnswered: (res[16].data || []).some(function (a) {
          return String(a.day).slice(0, 10) === today; }),
        reminderPrefs: res[17].data || null,
        reminderStates: res[18].data || [],
        studySessions: res[19].data || [],
        dailyGoals: dailyGoals,
        checkins: res[4].data || []
      };
      var sessions = res[2].data || [];
      var day = L.myDay(state.profile, {
        apps: res[0].data || [], exams: res[1].data || [],
        sessions: sessions,
        semesterPlan: (res[3].data && res[3].data[0]) || {},
        pendingRequests: sessions.filter(function (s) {
          return s.tutor_id === uid && s.status === "requested";
        }).length,
        goals: goalRows,
        assignments: res[5].data || [], classes: res[6].data || [],
        streak: L.studyStreak(res[4].data || []),
        focus: focus
      }, today);
      slot.innerHTML = myDayHtml(day);
      wireMyDay(day, { goalRows: goalRows });
    }).catch(function () {
      slot.innerHTML = '<section class="section"><div class="banner banner--info">' +
        "My Day could not load your data just now — your dashboard still has everything. " +
        '<a href="#/dashboard">Open dashboard</a></div></section>';
    });
  }
  /* Door pages: Learn / Circle / Explore — persona-aware contents. */
  function vDoor(doorId) {
    var door = L.DOORS.filter(function (d) { return d.id === doorId; })[0];
    var items = L.doorItems(state.profile, doorId);
    view.innerHTML = '<div class="page">' +
      pageHead(door.label, door.tagline,
        "Everything under " + door.label + ", shaped for you as a " +
        L.personaLabel(state.profile).toLowerCase() + ".") +
      askBarHtml() +
      (doorId === "circle"
        ? '<section class="card senior-card"><h2 class="card-title">' +
          icon("lightbulb", 20) + ' Ask a Senior</h2>' +
          '<p class="muted">Stuck on a course, a college choice, or what to do next? ' +
          'Seniors and mentors in your circle already walked this path. ' +
          'Contact starts with a request — never open stranger messaging, ' +
          'and minors stay protected by guardian-consent rules.</p>' +
          '<div class="row"><a class="btn btn--primary" href="#/tutors">Find a mentor</a>' +
          '<a class="btn btn--soft" href="#/help">Ask on the help board</a></div></section>'
        : "") +
      '<div class="doors">' + items.map(function (item) {
        return '<a class="door" href="#/' + item.route + '">' +
          '<span class="door-icon" aria-hidden="true">' + icon(item.icon, 22) +
          '</span><strong>' + esc(item.title) + '</strong>' +
          '<span class="small muted">' + esc(item.body) + '</span></a>';
      }).join("") + '</div>' +
      (doorId === "learn"
        ? '<section class="section"><div class="banner banner--info">' +
          '<strong>Study With Me:</strong> see who is studying your subject right now ' +
          'in a study room for your course and exam date. ' +
          '<a href="#/rooms">Open study rooms</a></div></section>' : "") +
      '</div>';
    wireAskBar();
  }

  function vHome() {
    var colleges = (DATA.colleges && DATA.colleges.colleges) || [];
    view.innerHTML =
    '<div class="page">' +
    (state.invite ? '<div class="banner banner--info"><strong>' + esc(state.invite.display_name) +
      '</strong> invited you to ClassCircle' +
      (state.invite.school ? " at " + esc(state.invite.school) : "") +
      '. <a href="#/signup">Join free</a> and find your circle.</div>' : "") +
    (state.profile ? '<div id="myday-slot"><section class="section">' +
      '<p class="small muted">Loading My Day…</p></section></div>' : "") +
    /* ---- hero v2 with CSS product-preview illustration ---- */
    '<section class="hero hero--v2 reveal"><div class="hero-copy">' +
      '<span class="hero-badge">Free for students · No targeted ads</span>' +
      '<h1 class="hero-title">College is hard.<br>Your <span class="accent">circle</span> makes it lighter.</h1>' +
      '<p class="hero-sub">Find study buddies in your classes, tutors who actually get it, ' +
      'deadlines that never sneak up on you — and earn by teaching what you know.</p>' +
      '<div class="hero-cta">' +
        (state.session
          ? '<a class="btn btn--primary btn--lg btn--glow" href="#/dashboard">Go to my dashboard</a>' +
            '<a class="btn btn--ghost btn--lg" href="#/buddies">Find a study buddy</a>'
          : '<a class="btn btn--primary btn--lg btn--glow" href="#/signup">Join free — 2 minutes</a>' +
            '<a class="btn btn--ghost btn--lg" href="#/tour">See how it works</a>') +
      '</div>' +
      '<div class="preview" aria-hidden="true">' +
        '<div class="preview-bar"><span class="preview-dot"></span><span class="preview-dot"></span>' +
          '<span class="preview-dot"></span><span class="preview-title">Your circle · Today</span>' +
          '<span class="preview-chip">Illustration</span></div>' +
        '<div class="preview-body">' +
          '<div class="preview-row"><span class="avatar-ring">' + avatar("Asha Patel") + '</span>' +
            '<div style="flex:1"><strong>Study buddy match</strong>' +
            '<div class="small muted">Biology · same dorm, same exam</div></div>' +
            '<span class="match-ring" style="--p:92"><span class="match-score">92<small>match</small></span></span></div>' +
          '<div class="preview-row"><span class="avatar-ring">' + avatar("Marcus Lee") + '</span>' +
            '<div style="flex:1"><strong>Calculus tutor</strong>' +
            '<div class="small muted">Your college · evenings · step-by-step</div></div>' +
            '<span class="preview-stat"><strong>$25</strong><small>per hour</small></span></div>' +
          '<div class="preview-row preview-row--deadline">' +
            '<div style="flex:1"><strong>Application deadline</strong>' +
            '<div class="progress"><div class="progress-bar" style="--w:72%"></div></div>' +
            '<div class="small muted">Essays done · recommendations pending</div></div>' +
            '<span class="preview-stat"><strong>6</strong><small>days left</small></span></div>' +
        '</div>' +
        '<span class="preview-float preview-float--a">' + icon("check", 15) + ' Matched</span>' +
      '</div></section>' +
    /* ---- persona doors (v1.10; persona-aware v1.14): guests pick
       a door; signed-in members see only their own journey. ---- */
    (function () {
      function doors(persona) {
        return '<div class="doors">' + L.personaDoors(persona).map(function (d) {
          return '<a class="door" href="#/' + d.route + '"><span class="door-icon" aria-hidden="true">' +
            icon(d.icon, 22) + '</span><strong>' + d.title + '</strong><span class="small muted">' + d.body + '</span></a>';
        }).join("") + '</div>';
      }
      if (state.profile) {
        var persona = L.personaOf(state.profile);
        var group = persona === "high_school" ? "highschool" : "college";
        return '<section class="section reveal"><div class="section-head"><div>' +
          '<h2>Your next doors</h2>' +
          '<p class="muted">Built for you as a ' +
          esc(L.personaLabel(state.profile).toLowerCase()) +
          ' — nothing that does not apply to you.</p></div></div>' +
          doors(group) + '</section>';
      }
      return '<section class="section reveal"><div class="section-head"><div>' +
        '<h2>Where are you right now?</h2>' +
        '<p class="muted">Pick your door. Every painful problem has a place here.</p></div></div>' +
        '<h3 class="door-group">' + icon("backpack", 20) + ' I\'m in high school</h3>' +
        doors("highschool") +
        '<h3 class="door-group">' + icon("school", 20) + ' I\'m in college</h3>' +
        doors("college") + '</section>';
    })() +
    /* ---- bento features ---- */
    '<section class="section reveal"><div class="section-head"><div>' +
    '<h2>Everything student life throws at you</h2>' +
    '<p class="muted">One trusted circle — not ten apps, not an ad feed.</p></div></div>' +
    '<div class="bento">' +
      bentoCard("rings", "Your circle, growing together",
        "Circles by college, major, course and class year — feed, help board, shout-outs, streaks. Belonging is free.",
        "circles") +
      bentoCard("users", "Study buddies that match",
        "Matched by subject, goal and study style — with the reasons shown, never a mystery score. " +
        "Requests only, never open stranger messaging.",
        "buddies", "bento-card--wide",
        '<div class="bento-visual" aria-hidden="true">' +
          '<span class="avatar-ring">' + avatar("Asha Patel") + '</span>' +
          '<span class="avatar-ring">' + avatar("Marcus Lee") + '</span>' +
          '<span class="avatar-ring">' + avatar("Priya Nair") + '</span>' +
          '<span class="avatar-ring">' + avatar("Jordan Kim") + '</span>' +
          '</div>') +
      bentoCard("sparkles", "Circle AI advisor &amp; coach",
        "College fit, essay feedback (never ghostwriting), study hints, practice questions and a calm deadline plan — grounded in your journey.",
        "ai", "bento-card--wide",
        '<div class="bento-visual" aria-hidden="true"><span class="preview-stat"><strong>AI</strong><small>coach</small></span></div>') +
      (!L.showsEarn(state.profile) ? "" :
      bentoCard("wallet", "Teach &amp; earn — keep 90%",
        "Turn the subject you already aced into income. One published 10% fee when payments launch; " +
        "listing is free today.",
        "earn", "bento-card--tall",
        '<div class="bento-visual" aria-hidden="true"><span class="preview-stat"><strong>90%</strong><small>kept</small></span></div>')) +
      bentoCard("shopping-bag", "Course marketplace",
        "Scholars sell tutoring, notes and study guides for your exact courses — and pass on books, materials and dorm stuff when they move up a year. Sellers keep 90%; free giveaways are always $0.",
        "marketplace") +
      (state.profile && !L.showsApply(state.profile) ? "" :
      bentoCard("graduation-cap", "Choose your college",
        "Search 154 US colleges, save your favorites, compare side by side — then start applications when you are ready.",
        "colleges")) +
      bentoCard("lightbulb", "Tutors &amp; mentors",
        "Real students and lecturers, honest rates, ratings only from completed sessions.",
        "tutors") +
      bentoCard("calendar", "Exam planner",
        "Tell us the date and your confidence — get a revision plan that fits the time you actually have.",
        "exams") +
      bentoCard("compass", "Majors, decoded",
        "Interests to subjects to careers, with the honest note nobody puts in the brochure.",
        "majors") +
      (L.personaOf(state.profile) === "high_school" ? "" :
      bentoCard("school", "Pick lecturers wisely",
        "How to read a syllabus, grading split and teaching style before you commit a semester.",
        "lecturers")) +
      bentoCard("pen-line", "Past questions, honest practice",
        "Timed practice from labeled samples and moderated student-shared questions — rights-checked, never leaked exams.",
        "questions") +
    "</div></section>" +
    /* ---- how it works ---- */
    '<section class="section reveal"><div class="section-head"><div>' +
    '<h2>How it works</h2></div></div>' +
    '<div class="steps">' +
      step(1, "Join in 2 minutes", "Google or email. Tell us your college, subjects and goals — skip anything, finish later.") +
      step(2, "Meet your circle", "Buddies and tutors from your college surface first. Send a request with a real intro.") +
      step(3, "Learn — and earn", "Book sessions, hit deadlines, and when you are ready, teach others and keep 90%.") +
    "</div></section>" +
    /* ---- earn visual (not shown to high schoolers, v1.14) ---- */
    (!L.showsEarn(state.profile) ? "" :
    '<section class="section reveal"><div class="section-head"><div>' +
    '<h2>Teach what you know. Keep 90%.</h2>' +
    '<p class="muted">Other platforms take 18–33% and bury it in the small print. ' +
    'ClassCircle publishes one honest fee — 10%.</p></div>' +
    '<a class="btn btn--primary btn--lg btn--glow" href="#/earn">Become a tutor</a></div>' +
    '<div class="earn-visual">' +
      '<div class="row row--between"><strong>ClassCircle</strong>' +
        '<span class="small muted">$50 session</span></div>' +
      '<div class="earn-bar" role="img" aria-label="ClassCircle: on a 50 dollar session the tutor keeps 45 dollars and the published fee is 5 dollars">' +
        '<span class="earn-split earn-split--tutor" style="--w:90%;width:90%">You keep $45</span>' +
        '<span class="earn-split earn-split--platform" style="--w:10%;width:10%">$5 fee</span></div>' +
      '<div class="row row--between"><strong>Typical marketplace</strong>' +
        '<span class="small muted">$50 session</span></div>' +
      '<div class="earn-bar" role="img" aria-label="Typical marketplace: platforms take 18 to 33 percent, so on a 50 dollar session the tutor keeps between 33 dollars 50 and 41 dollars">' +
        '<span class="earn-split earn-split--tutor" style="--w:67%;width:67%">You keep $33.50</span>' +
        '<span class="earn-split earn-split--platform" style="--w:33%;width:33%">Up to $16.50 taken</span></div>' +
      '<p class="small muted">Marketplaces take 18–33% — bar shown at 33%; even at 18% you would keep only $41</p>' +
      '<p class="small muted">Honest note: payments are not live yet. Listing as a tutor is free today, ' +
      'sessions are tracked, and no money moves until payments launch.</p>' +
    "</div></section>") +
    /* ---- student voices (illustrative, labeled) ---- */
    '<section class="section reveal"><div class="section-head"><div>' +
    '<h2>What students tell us they need</h2></div></div>' +
    '<p class="voice-label">Illustrative examples from student research themes — not real testimonials.</p>' +
    '<div class="voices">' +
      voiceCard("I don’t need another app. I need two people in my actual class who will show up on Tuesday.",
        "First-year · Biology") +
      voiceCard("Every tutoring site takes a third of what I earn and won’t say so up front. Just publish the fee.",
        "Junior · Calculus tutor") +
      voiceCard("My deadlines live in five different portals. I want one calm list that warns me early.",
        "Transfer student · Pre-med") +
    "</div></section>" +
    /* ---- FAQ ---- */
    '<section class="section reveal"><div class="section-head"><div>' +
    '<h2>Questions, answered</h2></div></div>' +
    '<div class="faq">' +
      faqItem("Is ClassCircle really free?",
        "Yes — free for students, forever: colleges, buddies, tutors, applications and exam planning. " +
        "No card to join, and no targeted ads. The only planned charge is the published 10% tutor fee, " +
        "and only when payments launch.") +
      faqItem("How does tutor earning work?",
        "List your subject free today and get booked. When payments launch, you keep 90% of every " +
        "session and ClassCircle takes one published 10% fee — marketplaces take 18–33%. " +
        "Payments are not live yet, so no money moves today; sessions and earnings are tracked meanwhile.") +
      faqItem("Is it safe for under-18 students?",
        "Under-18 profiles are never public, and contact needs guardian consent on record — enforced " +
        "in the database, not just promised in the interface. Buddy contact starts with a request, " +
        "never open stranger messaging, and tutor earning opens at 18.") +
      faqItem("Do you sell my data or show ads?",
        "No targeted ads, and no selling your data to recruiters or lead buyers — that is how college-search " +
        "sites elsewhere make money, and it is exactly what we refuse to do. Sample data is labeled " +
        "wherever it appears.") +
      faqItem("Which colleges are supported?",
        "We are starting with one campus pilot so circles form around real classes first, but any " +
        "student can join today and explore colleges, majors and lecturers. Add your college when you " +
        "join and your campus circle surfaces first as it grows.") +
    "</div></section>" +
    /* ---- final CTA ---- */
    '<section class="cta-band final-cta reveal"><div><h2>Your circle is waiting.</h2>' +
    '<p>Join free in two minutes. Find your people, calm your deadlines, ' +
    'and teach what you know — keeping 90%.</p></div>' +
    (state.session
      ? '<a class="btn btn--primary btn--lg btn--glow" href="#/dashboard">Go to my dashboard</a>'
      : '<a class="btn btn--primary btn--lg btn--glow" href="#/signup">Join free — 2 minutes</a>') +
    "</section></div>";
    loadMyDay();
  }

  /* ---------- guided tour with the living demo community (v1.13) ---------- */
  function vTour() {
    view.innerHTML = '<div class="page">' +
      '<section class="hero hero--v2 reveal"><div class="hero-copy">' +
      '<span class="hero-badge">See how ClassCircle works</span>' +
      '<h1 class="hero-title">A living circle, <span class="accent">not dummy pages</span>.</h1>' +
      '<p class="hero-sub">Every feature below runs on real accounts and real data. ' +
      'To prove it before the pilot fills up, we seeded a small demo community — ' +
      '12 demo members across Georgia State, Georgia Tech, UGA and Kennesaw State, ' +
      'always badged <strong>Demo member</strong>, never presented as real students. ' +
      'Real students replace them as the pilot grows, and the owner can purge demo ' +
      'data at any time.</p>' +
      '<div class="hero-cta"><a class="btn btn--primary btn--lg btn--glow" href="#/signup">Join free — 2 minutes</a>' +
      '<a class="btn btn--ghost btn--lg" href="#/pilot">Campus pilot</a></div>' +
      '<div id="tour-stats" class="tour-stats" aria-live="polite">' +
      '<p class="small muted">Loading live demo-community numbers…</p></div>' +
      '</div></section>' +
      '<section class="section reveal"><div class="section-head"><div>' +
      '<h2>Follow one student through everything</h2>' +
      '<p class="muted">Jordan is a demo freshman at Georgia State. This is his actual ' +
      'activity in the product right now — open each page and see it.</p></div></div>' +
      '<div class="steps">' +
      step(1, "Finds a study buddy", "Jordan matched with Daniel, a GSU finance sophomore. Both accepted, so healthy study chat opened — text only, filtered, report and block always available.") +
      step(2, "Books a tutor", "He requested Marcus, a demo calculus tutor at his own college. Session accepted, completed, and rated 5 stars — ratings only exist after completed sessions.") +
      step(3, "Buys from the marketplace", "Priya's organized chemistry notes, requested and completed in-app. Sellers keep 90% (95% on Pro) when payments launch; free pass-it-on items are always $0.") +
      step(4, "Joins a circle", "The GSU First-Gen Circle: wins, questions and resources from members, with kudos and study streaks keeping momentum.") +
      step(5, "Plans the semester", "Courses, milestones and an exam plan in one calm place — deadlines that never sneak up.") +
      "</div></section>" +
      '<section class="section reveal"><div class="section-head"><div>' +
      '<h2>And a high schooler applying</h2>' +
      '<p class="muted">Maya, a demo senior, tracks four applications with essay drafts, ' +
      'transcript and recommendation checklists, fees and deadlines grouped by urgency — ' +
      'plus honest essay feedback from a writing coach. Feedback only, never ghostwriting.</p></div></div>' +
      '<div class="grid grid--3">' +
      '<div class="card"><h3 class="card-title">Tutors who teach</h3><p class="muted">Demo tutors in math, chemistry, computer science, English and statistics — with completed-session ratings, labeled as demo.</p><a class="btn btn--soft" href="#/tutors">See tutors</a></div>' +
      '<div class="card"><h3 class="card-title">Marketplace that moves</h3><p class="muted">Notes, study guides, textbooks, dorm stuff and free giveaways — plus a wanted board where buyers post demand.</p><a class="btn btn--soft" href="#/marketplace">See marketplace</a></div>' +
      '<div class="card"><h3 class="card-title">Circles that grow</h3><p class="muted">College, major, course and class-year circles with a member feed, help board and shout-outs.</p><a class="btn btn--soft" href="#/circles">See circles</a></div>' +
      "</div></section>" +
      '<section class="section reveal"><div class="banner banner--info">' +
      '<strong>Labeled, always:</strong> demo members are labeled everywhere they appear — ' +
      'buddies, tutors, marketplace, circles, help board and storefronts. Their ratings come ' +
      'from real completed demo sessions and are never shown as real-student reviews. ' +
      'No fake users, no fake testimonials, no money moving until payments launch.</div></section>' +
      '<section class="cta-band final-cta reveal"><div><h2>Your circle is waiting.</h2>' +
      '<p>Join free, send one buddy request or list one thing you can teach — that is how a real circle starts.</p></div>' +
      '<a class="btn btn--primary btn--lg btn--glow" href="#/signup">Join free — 2 minutes</a></section></div>';
    API.demoStats().then(function (r) {
      var el = document.getElementById("tour-stats");
      if (!el) return;
      var d = r.data;
      if (!d) { el.innerHTML = ""; return; }
      function stat(n, label) {
        return '<div class="tour-stat"><strong>' + n + '</strong><span>' + label + "</span></div>";
      }
      el.innerHTML = stat(d.demo_members, "demo members") +
        stat(d.tutor_listings, "tutor listings") +
        stat(d.marketplace_listings, "marketplace listings") +
        stat(d.circles, "circles") +
        stat(d.completed_sessions + d.completed_marketplace, "completed sessions & orders") +
        stat(d.ratings, "ratings from completed work");
    });
  }

  function vPilot() {
    var school = (state.profile && state.profile.school) || "Your College";
    view.innerHTML = '<div class="page">' +
      '<section class="hero hero--v2 reveal"><div class="hero-copy">' +
      '<span class="hero-badge">Campus pilot · First 100 students</span>' +
      '<h1 class="hero-title">ClassCircle at <span class="accent">' + esc(school) + "</span></h1>" +
      '<p class="hero-sub">We are bringing ClassCircle to one campus first — study buddies in your ' +
      'actual classes, tutors from your own college, and deadlines under control. ' +
      'The first 100 students shape what it becomes.</p>' +
      '<div class="hero-cta"><a class="btn btn--primary btn--lg btn--glow" href="#/signup">Claim your spot</a>' +
      '<button class="btn btn--ghost btn--lg" id="pilot-share">Share with classmates</button></div>' +
      '<p class="small muted">Short link for posters &amp; QR codes: <strong>' +
      esc(location.host + location.pathname) + '#/pilot</strong></p></div>' +
      '<div class="hero-art" aria-hidden="true"><div class="hero-card hero-card--a">' +
      '<strong>Why join the pilot?</strong><div class="small muted">Founding members get tutor listings ' +
      'featured first, a direct feedback line to the builder, and a circle that starts with people you will actually meet.</div></div></div></section>' +
      '<section class="section reveal"><div class="grid grid--3">' +
      '<div class="card"><h3 class="card-title">1 · Join</h3><p class="muted">2 minutes with Google or email. Add your college so your campus circle finds you.</p></div>' +
      '<div class="card"><h3 class="card-title">2 · Send one request</h3><p class="muted">One buddy request or one tutor listing — that is activation. Everything else can wait.</p></div>' +
      '<div class="card"><h3 class="card-title">3 · Tell us what is missing</h3><p class="muted">Feedback button on every page. Pilot feedback decides the roadmap.</p></div>' +
      "</div></section>" +
      '<section class="cta-band final-cta reveal"><div><h2>Bring your class group</h2>' +
      '<p>ClassCircle works when your people are here. Share your invite link in the group chat.</p></div>' +
      '<button class="btn btn--primary btn--lg btn--glow" id="pilot-invite">Copy invite link</button></section></div>';
    $("#pilot-share").addEventListener("click", copyInvite);
    $("#pilot-invite").addEventListener("click", copyInvite);
  }

  /* ---------- auth ---------- */
  function googleBtn() {
    return '<button class="btn btn-google btn--block" id="google-btn" type="button">' +
      '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.8-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>' +
      'Continue with Google</button><div class="divider-or"><span>or with email</span></div>';
  }
  function wireGoogle() {
    var b = $("#google-btn");
    if (!b) return;
    b.addEventListener("click", function () {
      b.disabled = true;
      API.signInGoogle().then(function (r) {
        if (r.error) {
          b.disabled = false;
          toast(L.authErrorMessage(r.error), "error");
        }
      });
    });
  }
  function authShell(title, sub, inner) {
    return '<div class="page auth-wrap"><div class="auth-card">' +
      '<div class="eyebrow">ClassCircle</div><h1 class="page-title">' + esc(title) + "</h1>" +
      '<p class="page-sub">' + esc(sub) + "</p>" + inner + "</div></div>";
  }
  function vSignup(params) {
    var next = (params && params.next) || localGet("cc-next", "dashboard");
    localSet("cc-next", next);
    if (state.session) { go(state.profile ? "dashboard" : "onboarding"); return; }
    view.innerHTML = authShell("Join your circle",
      "Free forever for students. Two minutes, no card, no targeted ads.",
      (state.invite ? '<div class="banner banner--info">Invited by <strong>' +
        esc(state.invite.display_name) + "</strong>" +
        (state.invite.school ? " · " + esc(state.invite.school) : "") + "</div>" : "") +
      googleBtn() +
      '<form id="signup-form" novalidate>' +
      '<div class="field"><label class="label" for="su-name">Your name</label>' +
      '<input class="input" id="su-name" autocomplete="name" required placeholder="Alex Rivera"></div>' +
      '<div class="field"><label class="label" for="su-email">Email</label>' +
      '<input class="input" id="su-email" type="email" autocomplete="email" required placeholder="you@college.edu"></div>' +
      '<div class="field"><label class="label" for="su-pass">Password</label>' +
      '<input class="input" id="su-pass" type="password" autocomplete="new-password" required minlength="8" placeholder="8+ characters">' +
      '<div class="field-hint">Use your college email if you have one — it helps your campus find you.</div></div>' +
      '<div class="field-error hidden" id="su-err" role="alert"></div>' +
      '<button class="btn btn--primary btn--block btn--lg" type="submit">Create my account</button></form>' +
      '<p class="small muted">Already have an account? <a href="#/login">Log in</a></p>' +
      '<p class="small muted">Under 18? You can join with guardian consent — your profile stays private.</p>');
    wireGoogle();
    $("#signup-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var name = $("#su-name").value.trim(), email = $("#su-email").value.trim(),
          pass = $("#su-pass").value, err = $("#su-err");
      err.classList.add("hidden");
      API.signUp(email, pass, name).then(function (r) {
        if (r.error) {
          err.textContent = L.authErrorMessage(r.error);
          err.classList.remove("hidden"); return;
        }
        if (r.data && r.data.session) {
          state.session = r.data.session;
          toast("Welcome to ClassCircle!", "success");
          go("onboarding?next=" + encodeURIComponent(next));
        } else {
          view.innerHTML = authShell("Check your inbox",
            "We sent a confirmation link to " + email + ". Tap it, then log in — your circle is waiting.",
            '<a class="btn btn--primary btn--block" href="#/login?next=' +
            encodeURIComponent(next) + '">Go to log in</a>' +
            '<p class="small muted">No email after a minute? Check spam, or sign up again with the same address to resend.</p>');
        }
      });
    });
  }
  function vLogin(params) {
    if (state.session) { go(state.profile ? "dashboard" : "onboarding"); return; }
    var next = (params && params.next) || "dashboard";
    view.innerHTML = authShell("Welcome back", "Your circle missed you.",
      googleBtn() +
      '<form id="login-form" novalidate>' +
      '<div class="field"><label class="label" for="li-email">Email</label>' +
      '<input class="input" id="li-email" type="email" autocomplete="email" required></div>' +
      '<div class="field"><label class="label" for="li-pass">Password</label>' +
      '<input class="input" id="li-pass" type="password" autocomplete="current-password" required></div>' +
      '<div class="field-error hidden" id="li-err" role="alert"></div>' +
      '<button class="btn btn--primary btn--block btn--lg" type="submit">Log in</button></form>' +
      '<p class="small muted"><a href="#/forgot">Forgot password?</a> · New here? <a href="#/signup?next=' + encodeURIComponent(next) + '">Join free</a></p>');
    wireGoogle();
    $("#login-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var err = $("#li-err"); err.classList.add("hidden");
      API.signIn($("#li-email").value.trim(), $("#li-pass").value).then(function (r) {
        if (r.error) {
          err.textContent = L.authErrorMessage(r.error);
          err.classList.remove("hidden"); return;
        }
        state.session = r.data.session;
        loadProfile().then(function () {
          renderChrome();
          go(state.profile ? next : "onboarding");
        });
      });
    });
  }
  function vForgot() {
    view.innerHTML = authShell("Reset your password",
      "We will email you a secure reset link.",
      '<form id="forgot-form"><div class="field"><label class="label" for="fp-email">Email</label>' +
      '<input class="input" id="fp-email" type="email" required autocomplete="email"></div>' +
      '<button class="btn btn--primary btn--block" type="submit">Email me a reset link</button></form>' +
      '<p class="small muted"><a href="#/login">Back to log in</a></p>');
    $("#forgot-form").addEventListener("submit", function (e) {
      e.preventDefault();
      API.resetPassword($("#fp-email").value.trim()).then(function (r) {
        if (r.error) toast(L.authErrorMessage(r.error), "error");
        else toast("Reset link sent — check your inbox.", "success");
      });
    });
  }
  function vReset() {
    view.innerHTML = authShell("Set a new password", "Choose something strong and memorable.",
      '<form id="reset-form"><div class="field"><label class="label" for="rp-pass">New password</label>' +
      '<input class="input" id="rp-pass" type="password" minlength="8" required autocomplete="new-password"></div>' +
      '<button class="btn btn--primary btn--block" type="submit">Save password</button></form>');
    $("#reset-form").addEventListener("submit", function (e) {
      e.preventDefault();
      API.updatePassword($("#rp-pass").value).then(function (r) {
        if (r.error) toast(L.authErrorMessage(r.error), "error");
        else { toast("Password updated.", "success"); go("dashboard"); }
      });
    });
  }

  /* ---------- onboarding ---------- */
  function subjectPicker(selected) {
    return '<div class="subject-picker" id="subject-picker">' + SUBJECTS.map(function (s) {
      return '<button type="button" class="chip' + (selected.indexOf(s) !== -1 ? " chip--active" : "") +
        '" data-subject="' + esc(s) + '" aria-pressed="' + (selected.indexOf(s) !== -1) + '">' + esc(s) + "</button>";
    }).join("") + "</div>";
  }
  function wireSubjectPicker() {
    $all("#subject-picker .chip").forEach(function (c) {
      c.addEventListener("click", function () {
        c.classList.toggle("chip--active");
        c.setAttribute("aria-pressed", c.classList.contains("chip--active"));
      });
    });
  }
  function pickedSubjects() {
    return $all("#subject-picker .chip--active").map(function (c) { return c.dataset.subject; });
  }
  function collegeNames() {
    return ((DATA.colleges && DATA.colleges.colleges) || []).map(function (c) { return c.name; });
  }

  /* ---------- autocomplete (v1.6.1): inventory-backed suggestions ----------
     Every college/subject search suggests from the real inventory as
     you type — "Gsu" offers Georgia State University, "math" offers
     Mathematics and Calculus courses. Picking sets the canonical
     value; free text still works and matches fuzzily. */
  function collegesData() {
    return (DATA.colleges && DATA.colleges.colleges) || [];
  }
  function allSubjects() {
    var set = {};
    SUBJECTS.forEach(function (x) { set[x] = 1; });
    ((DATA.courses && DATA.courses.catalog) || []).forEach(function (c) {
      if (c.subject) set[c.subject] = 1;
    });
    return Object.keys(set).sort();
  }
  function attachAutocomplete(input, getSuggestions) {
    if (!input || input.dataset.acWired) return;
    input.dataset.acWired = "1";
    input.setAttribute("autocomplete", "off");
    input.removeAttribute("list");
    var wrap = document.createElement("span");
    wrap.className = "ac-wrap";
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    var menu = document.createElement("div");
    menu.className = "ac-menu hidden";
    menu.setAttribute("role", "listbox");
    wrap.appendChild(menu);
    var items = [], active = -1;
    function close() { menu.classList.add("hidden"); active = -1; }
    function pick(item) {
      input.value = item.value;
      close();
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    }
    function render() {
      items = getSuggestions(input.value.trim()) || [];
      if (!items.length) { close(); return; }
      menu.innerHTML = items.map(function (it, i) {
        return '<button type="button" class="ac-item' +
          (i === active ? " ac-item--active" : "") + '" data-ac="' + i +
          '" role="option"><span class="ac-label">' + esc(it.label) +
          '</span>' + (it.detail
            ? '<span class="ac-detail">' + esc(it.detail) + "</span>" : "") +
          "</button>";
      }).join("");
      menu.classList.remove("hidden");
      $all("[data-ac]", menu).forEach(function (b) {
        b.addEventListener("mousedown", function (e) {
          e.preventDefault(); pick(items[Number(b.dataset.ac)]);
        });
      });
    }
    input.addEventListener("input", render);
    input.addEventListener("focus", render);
    input.addEventListener("blur", function () { setTimeout(close, 150); });
    input.addEventListener("keydown", function (e) {
      if (menu.classList.contains("hidden")) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        active = e.key === "ArrowDown"
          ? Math.min(items.length - 1, active + 1)
          : Math.max(0, active - 1);
        render();
      } else if (e.key === "Enter" && active >= 0 && items[active]) {
        e.preventDefault(); pick(items[active]);
      } else if (e.key === "Escape") close();
    });
  }
  function collegeAC(input) {
    attachAutocomplete(input, function (q) {
      return L.collegeSuggestions(q, collegesData(), 8);
    });
  }
  function subjectAC(input) {
    attachAutocomplete(input, function (q) {
      return L.subjectSuggestions(q, allSubjects(),
        (DATA.courses && DATA.courses.catalog) || [], 8);
    });
  }

  function vOnboarding(params) {
    var next = (params && params.next) || localGet("cc-next", "dashboard");
    if (!requireAuth("onboarding")) return;
    if (state.profile) { go("dashboard"); return; }
    var meta = state.session.user.user_metadata || {};
    /* Persona first (v1.14): who you are decides what the product
       shows you. Applications belong to high schoolers; college
       students opt into transfer/grad/scholarship paths below. */
    var persona = "college";
    var PERSONA_CARDS = [
      { id: "high_school", icon: "backpack", title: "High school student",
        body: "Find colleges, build my list, essays and deadlines." },
      { id: "college", icon: "school", title: "College student",
        body: "Subjects, buddies, semester, sell & earn, career." },
      { id: "tutor", icon: "lightbulb", title: "Tutor (earn)",
        body: "Teach what you know and keep 90%." },
      { id: "mentor", icon: "compass", title: "Mentor",
        body: "Guide students through the journey you finished." },
      { id: "alumni", icon: "graduation-cap", title: "Alumni",
        body: "Graduated — give back: mentor, office hours, career guidance." }
    ];
    view.innerHTML = '<div class="page auth-wrap"><div class="auth-card auth-card--wide">' +
      '<div class="eyebrow">Almost there</div><h1 class="page-title">Set up your circle</h1>' +
      '<p class="page-sub">Under two minutes. Tell us who you are and we will ' +
      'show you only what applies to you.</p>' +
      '<form id="ob-form" novalidate>' +
      '<div class="field"><label class="label">I am a…</label>' +
      '<div class="grid grid--2" id="ob-persona" role="group" aria-label="Who are you">' +
      PERSONA_CARDS.map(function (c) {
        return '<button type="button" class="door' +
          (c.id === persona ? ' door--active' : "") + '" data-persona="' + c.id +
          '" aria-pressed="' + (c.id === persona) + '">' +
          '<span class="door-icon" aria-hidden="true">' + icon(c.icon, 22) + "</span>" +
          "<strong>" + c.title + '</strong><span class="small muted">' + c.body +
          "</span></button>";
      }).join("") + "</div></div>" +
      '<div class="grid grid--2">' +
      '<div class="field"><label class="label" for="ob-name">Display name</label>' +
      '<input class="input" id="ob-name" value="' + esc(meta.display_name || meta.full_name || "") + '" required></div>' +
      '<div class="field"><label class="label" for="ob-dob">Date of birth</label>' +
      '<input class="input" id="ob-dob" type="date" required>' +
      '<div class="field-hint">Used only for safety: under-18 profiles stay private.</div></div>' +

      '<div class="field"><label class="label" for="ob-school">Your college / school</label>' +
      '<input class="input" id="ob-school" list="college-list" placeholder="Start typing…" value="' +
      esc((state.invite && state.invite.school) || "") + '">' +
      '<datalist id="college-list">' + collegeNames().map(function (n) {
        return '<option value="' + esc(n) + '">'; }).join("") + "</datalist>" +
      '<div class="field-hint">Your campus circle surfaces first.</div></div></div>' +
      '<div class="field hidden" id="ob-paths"><label class="label">' +
      'Applying to anything next? (optional)</label>' +
      '<div class="field-hint">Off by default. Turn on only what applies ' +
      'to you — you can change this anytime in your profile.</div>' +
      L.APPLICATION_PATHS.map(function (path) {
        return '<label class="label"><input type="checkbox" data-ob-path="' +
          path.id + '"> ' + esc(path.label) + '</label>' +
          '<div class="field-hint">' + esc(path.body) + "</div>";
      }).join("") + "</div>" +
      '<div class="field"><label class="label">Subjects you study or teach</label>' +
      subjectPicker([]) + "</div>" +
      '<div class="grid grid--2">' +
      '<div class="field"><label class="label" for="ob-major">Major (optional)</label>' +
      '<input class="input" id="ob-major" maxlength="80" placeholder="Computer Science, Nursing…"></div>' +
      '<div class="field"><label class="label" for="ob-goals">Your goal this term (optional)</label>' +
      '<input class="input" id="ob-goals" placeholder="Pass calculus, transfer, pre-med…"></div>' +
      '<div class="field"><label class="label" for="ob-style">Study style (optional)</label>' +
      '<select class="select" id="ob-style"><option value="">Choose later</option>' +
      STYLES.map(function (s) { return '<option>' + esc(s) + "</option>"; }).join("") + "</select></div></div>" +
      '<div class="field-error hidden" id="ob-err" role="alert"></div>' +
      '<button class="btn btn--primary btn--block btn--lg" type="submit">' + iconLabel("arrow-right", "Enter my circle") + '</button>' +
      "</form></div></div>";
    wireSubjectPicker();
    collegeAC($("#ob-school"));
    function syncPersona() {
      $all("#ob-persona button").forEach(function (x) {
        var on = x.dataset.persona === persona;
        x.classList.toggle("door--active", on);
        x.setAttribute("aria-pressed", on);
      });
      /* Application paths are a college-and-up opt-in; major is a
         college concept. High schoolers see neither. */
      $("#ob-paths").classList.toggle("hidden", persona === "high_school");
      var majorField = $("#ob-major").closest(".field");
      if (majorField) majorField.classList.toggle("hidden",
        persona === "high_school");
      var schoolLabel = document.querySelector('label[for="ob-school"]');
      if (schoolLabel) schoolLabel.textContent = persona === "high_school"
        ? "Your high school" : "Your college";
    }
    $all("#ob-persona button").forEach(function (b) {
      b.addEventListener("click", function () {
        persona = b.dataset.persona; syncPersona();
      });
    });
    syncPersona();
    $("#ob-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var role = persona === "tutor" || persona === "mentor" ||
        persona === "alumni" ? persona : "student";
      var input = {
        displayName: $("#ob-name").value.trim(), role: role,
        level: persona === "high_school" ? "high_school" : "college",
        birthDate: $("#ob-dob").value,
        subjects: pickedSubjects(), school: $("#ob-school").value.trim()
      };
      var v = L.validateOnboarding(input);
      var err = $("#ob-err");
      if (!v.ok) {
        err.textContent = Object.keys(v.errors).map(function (k) { return v.errors[k]; }).join(" ");
        err.classList.remove("hidden"); return;
      }
      var row = {
        id: state.session.user.id, display_name: input.displayName, role: role,
        level: input.level, birth_date: input.birthDate, school: input.school || null,
        subjects: input.subjects, major: $("#ob-major").value.trim() || null,
        goals: $("#ob-goals").value.trim() || null,
        study_style: $("#ob-style").value || null,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
        languages: ["English"],
        application_paths: persona === "high_school" ? [] :
          $all("[data-ob-path]").filter(function (c) { return c.checked; })
            .map(function (c) { return c.dataset.obPath; })
      };
      if (state.invite && state.invite.id) row.invited_by = state.invite.id;
      API.createProfile(row).then(function (r) {
        if (r.error) {
          err.textContent = L.authErrorMessage(r.error);
          err.classList.remove("hidden"); return;
        }
        if (state.invite && state.invite.id)
          API.recordReferral(state.invite.id, null, "invite_link")
            .catch(function () {});
        loadProfile().then(function () {
          renderChrome();
          processPendingClassInvite().then(function (handled) {
            if (handled) return;
          if (L.isMinor(input.birthDate)) {
            toast("Welcome! Your profile is private until guardian consent is recorded.", "success");
          } else toast("Welcome to your circle!", "success");
          localSet("cc-next", "dashboard");
          go(next && next !== "dashboard" ? next : (role === "tutor" ? "earn" : role === "alumni" ? "career?tab=alumni" : "dashboard"));
          });
        });
      });
    });
  }

  /* ---------- colleges (v1.11: USA first, search that works) ---------- */
  function vColleges() {
    var all = (DATA.colleges && DATA.colleges.colleges) || [];
    var bands = (DATA.colleges && DATA.colleges.acceptanceBands) || {};
    var saved = localGet("cc-saved-colleges", []);
    var compare = [];
    var shownLimit = 60;
    var scope = "us"; /* USA first; international is an explicit toggle */
    var savedOnly = false;
    function usCount() { return all.filter(L.isUSCollege).length; }
    function intlCount() { return all.length - usCount(); }
    function stateOptions() {
      var seen = {};
      all.filter(L.isUSCollege).forEach(function (c) {
        if (c.state) seen[c.state] = 1; });
      return Object.keys(seen).sort();
    }
    function majorOptions() {
      var seen = {};
      all.forEach(function (c) {
        (c.strengths || []).forEach(function (m) { seen[m] = 1; }); });
      return Object.keys(seen).sort();
    }
    view.innerHTML = '<div class="page">' +
      pageHead("Colleges", "Find a college that fits your life",
        "Search yours by name, abbreviation (GSU, GT, UGA), city, state " +
        "or major. Save colleges to your list, compare them side by " +
        "side, and start an application only when you are ready.") +
      '<div class="row row--between"><div class="segmented" id="f-scope" role="group" aria-label="Where">' +
      '<button type="button" data-scope="us" class="active">' + iconLabel("flag", "USA") + '</button>' +
      '<button type="button" data-scope="international">' + iconLabel("globe", "International") + '</button></div>' +
      '<button type="button" class="btn btn--soft btn--sm" id="f-saved">' + icon("heart", 15) + ' My list (<span id="saved-count">' +
      saved.length + '</span>)</button></div>' +
      '<p class="small muted" id="scope-line"></p>' +
      '<div class="card filter-bar">' +
      '<div class="field"><label class="label" for="f-q">Search colleges</label>' +
      '<input class="input" id="f-q" placeholder="Try GSU, Atlanta, Georgia, nursing…"></div>' +
      '<div class="grid grid--3">' +
      '<div class="field" id="f-region-wrap"><label class="label" for="f-region">US region</label>' +
      '<select class="select" id="f-region"><option value="">Anywhere in the USA</option>' +
      L.US_REGIONS.map(function (r) { return "<option>" + r + "</option>"; }).join("") +
      "</select></div>" +
      '<div class="field" id="f-state-wrap"><label class="label" for="f-state">State</label>' +
      '<select class="select" id="f-state"><option value="">Any state</option>' +
      stateOptions().map(function (st) {
        return '<option value="' + st + '">' + st + " · " +
          esc(L.US_STATE_NAMES[st] || st) + "</option>"; }).join("") +
      "</select></div>" +
      '<div class="field"><label class="label" for="f-major">Major / strength</label>' +
      '<select class="select" id="f-major"><option value="">Any major</option>' +
      majorOptions().map(function (m) { return "<option>" + esc(m) + "</option>"; }).join("") +
      "</select></div>" +
      '<div class="field"><label class="label" for="f-cost">Cost</label><select class="select" id="f-cost">' +
      '<option value="">Any cost</option><option value="$">$ · most affordable</option>' +
      '<option value="$$">$$ · mid</option><option value="$$$">$$$ · premium</option>' +
      '<option value="$$$$">$$$$ · highest</option></select></div>' +
      '<div class="field"><label class="label" for="f-band">How hard to get in</label>' +
      '<select class="select" id="f-band"><option value="">Any</option>' +
      Object.keys(bands).map(function (b) {
        return '<option value="' + b + '">' + b + "</option>"; }).join("") +
      "</select></div></div></div>" +
      '<p class="small muted" id="college-count" aria-live="polite"></p>' +
      '<div id="college-note"></div><div id="compare-bar"></div>' +
      '<div class="grid grid--3" id="college-grid"></div>' +
      '<div class="row" id="college-more"></div>' +
      freshnessLine(datasetFreshness("colleges")) +
      '<p class="small muted">Costs and acceptance are honest ranges, not promises — ' +
      'always confirm on the college\'s own site. Missing your college, or spot ' +
      'something wrong? <button type="button" class="btn btn--ghost btn--sm" ' +
      'id="college-request">Request a college</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" id="college-correction">' +
      'Suggest a correction</button></p></div>';

    function collegeCard(c) {
      var isSaved = saved.indexOf(c.id) !== -1;
      var comparing = compare.indexOf(c.id) !== -1;
      return '<article class="card card--hover college-card">' +
        '<div class="row row--between"><span class="badge">' + esc(c.acceptanceBand) + "</span>" +
        '<span class="price">' + esc(c.costBand) + "</span></div>" +
        '<h3 class="card-title">' + esc(c.name) + "</h3>" +
        '<p class="muted small">' + esc(c.city) + (c.state ? ", " + esc(c.state) : "") +
        (L.isUSCollege(c) ? "" : " · " + esc(c.country)) +
        " · " + esc(c.type) + " · " + esc(c.size) + "</p>" +
        '<p class="small"><strong>Acceptance:</strong> ' +
        esc(c.acceptanceRateBand || c.acceptanceBand || "verify") +
        '<br><strong>Real yearly cost:</strong> ' +
        esc(c.netPriceBand || c.costBand || "verify") +
        '<br><strong>Apply via:</strong> ' +
        esc((c.applicationSystems || ["Direct"]).join(", ")) + "</p>" +
        "<p>" + esc(c.vibe || "") + "</p>" + chips(c.strengths) +
        '<p class="small muted freshness">' + icon("clock", 14) + " " + esc(L.freshnessLabel({
          source: c._source || (datasetFreshness("colleges").source),
          cycleYear: c._cycle || datasetFreshness("colleges").cycleYear,
          verifiedAt: c._verifiedAt })) + "</p>" +
        '<div class="row">' +
        (L.showsApply(state.profile)
          ? '<button class="btn btn--soft btn--sm" data-save="' +
            esc(c.id) + '">' + (isSaved ? iconLabel("heart", "On my list") : iconLabel("heart", "Save to my list")) + "</button>"
          : "") +
        '<button class="btn btn--ghost btn--sm" data-compare="' + esc(c.id) + '">' +
        (comparing ? iconLabel("check", "Comparing") : "Compare") + "</button>" +
        (isSaved && L.showsApply(state.profile)
          ? '<button class="btn btn--primary btn--sm" data-start="' + esc(c.id) +
            '">Start application</button>'
          : "") +
        "</div></article>";
    }

    function render() {
      var q = $("#f-q").value;
      $("#scope-line").textContent = scope === "us"
        ? usCount() + " US colleges to explore — search yours. " +
          "International colleges (" + intlCount() + ") live under the " +
          "International toggle, so they never mix into your results."
        : intlCount() + " international colleges. Switch back to USA " +
          "for the " + usCount() + " US colleges.";
      $("#f-region-wrap").style.display = scope === "us" ? "" : "none";
      $("#f-state-wrap").style.display = scope === "us" ? "" : "none";
      var list = L.filterColleges(all, {
        query: q, scope: scope,
        region: scope === "us" ? $("#f-region").value : "",
        state: scope === "us" ? $("#f-state").value : "",
        major: $("#f-major").value,
        costBand: $("#f-cost").value, acceptanceBand: $("#f-band").value
      });
      if (savedOnly) list = list.filter(function (c) {
        return saved.indexOf(c.id) !== -1; });
      $("#saved-count").textContent = saved.length;
      $("#college-count").textContent = savedOnly
        ? list.length + " college(s) on your list"
        : list.length + (scope === "us" ? " US college(s)" :
            " international college(s)") +
          (q ? ' matching "' + q + '"' : "") +
          " · showing " + Math.min(list.length, shownLimit);
      /* No dead ends: a search that only matches the other scope, or
         nothing at all, still offers the next step. */
      var note = "";
      if (!list.length && q) {
        var resolved = L.resolveCollege(q, all);
        if (resolved && L.isUSCollege(resolved) !== (scope === "us")) {
          note = '<div class="banner banner--info"><strong>' +
            esc(resolved.name) + "</strong> is " +
            (L.isUSCollege(resolved) ? "a US college" :
              "outside the USA (" + esc(resolved.country) + ")") +
            '. <button type="button" class="btn btn--soft btn--sm" ' +
            'id="note-switch">Show ' +
            (L.isUSCollege(resolved) ? "USA" : "international") +
            " colleges</button></div>";
        }
      }
      $("#college-note").innerHTML = note;
      var switchBtn = $("#note-switch");
      if (switchBtn) switchBtn.addEventListener("click", function () {
        setScope(scope === "us" ? "international" : "us");
      });
      if (list.length) {
        $("#college-grid").innerHTML =
          list.slice(0, shownLimit).map(collegeCard).join("");
      } else {
        var closest = q ? L.collegeClosest(q,
          all.filter(function (c) {
            return scope === "us" ? L.isUSCollege(c) : !L.isUSCollege(c);
          }), 6) : [];
        $("#college-grid").innerHTML =
          '<div class="empty-state"><div class="empty-title">' +
          (savedOnly ? "Nothing saved matches that yet"
                     : "No college matches that yet") + "</div>" +
          '<p class="empty-sub">Try an abbreviation like GSU or GT, a ' +
          "city, a state, or a major — or loosen a filter." +
          (closest.length ? " Closest matches we do have:" : "") + "</p>" +
          (closest.length
            ? '<div class="row">' + closest.map(function (c) {
                return '<button type="button" class="btn btn--soft btn--sm" ' +
                  'data-closest="' + esc(c.name) + '">' + esc(c.name) +
                  "</button>"; }).join("") + "</div>"
            : "") +
          '<div class="row"><button type="button" class="btn btn--primary" ' +
          'id="empty-request">Request this college</button>' +
          '<a class="btn btn--ghost" href="#/apply">Get a curated list</a></div></div>';
        $all("[data-closest]").forEach(function (b) {
          b.addEventListener("click", function () {
            $("#f-q").value = b.dataset.closest; shownLimit = 60; render();
          });
        });
        var reqBtn = $("#empty-request");
        if (reqBtn) reqBtn.addEventListener("click", function () {
          correctionModal("college", q.trim() || "College request",
            "Request a college");
        });
      }
      $all("[data-save]").forEach(function (b) {
        b.addEventListener("click", function () {
          var id = b.dataset.save;
          var adding = saved.indexOf(id) === -1;
          saved = adding ? saved.concat(id)
            : saved.filter(function (x) { return x !== id; });
          localSet("cc-saved-colleges", saved);
          if (adding) toast("Saved to your list. Start an application " +
            "from the card whenever you are ready.", "success");
          render();
        });
      });
      $all("[data-compare]").forEach(function (b) {
        b.addEventListener("click", function () {
          var id = b.dataset.compare;
          compare = compare.indexOf(id) !== -1
            ? compare.filter(function (x) { return x !== id; })
            : compare.concat(id).slice(-3);
          render(); renderCompare();
        });
      });
      $all("[data-start]").forEach(function (b) {
        b.addEventListener("click", function () {
          localSet("cc-track-college-id", b.dataset.start); go("apply");
        });
      });
      var more = $("#college-more");
      more.innerHTML = list.length > shownLimit
        ? '<button class="btn btn--soft" id="college-show-more">' +
          "Show more colleges</button>" : "";
      var moreBtn = $("#college-show-more");
      if (moreBtn) moreBtn.addEventListener("click", function () {
        shownLimit += 60; render();
      });
    }

    function renderCompare() {
      var bar = $("#compare-bar");
      if (compare.length < 2) {
        bar.innerHTML = compare.length
          ? '<div class="banner banner--info">Pick one more college ' +
            "to compare side by side.</div>" : "";
        return;
      }
      var picks = compare.map(function (id) {
        return all.filter(function (c) { return c.id === id; })[0];
      }).filter(Boolean);
      bar.innerHTML = '<div class="card"><div class="row row--between">' +
        '<h3 class="card-title">Side by side</h3>' +
        '<button type="button" class="btn btn--ghost btn--sm" ' +
        'id="compare-clear">Clear</button></div>' +
        '<div class="grid grid--' + picks.length + '">' + picks.map(function (c) {
          return "<div><strong>" + esc(c.name) + '</strong>' +
            '<p class="small muted">' + esc(c.city) +
            (c.state ? ", " + esc(c.state) : "") + "</p>" +
            '<p class="small"><strong>Acceptance:</strong> ' +
            esc(c.acceptanceRateBand || c.acceptanceBand || "verify") +
            '<br><strong>Real yearly cost:</strong> ' +
            esc(c.netPriceBand || c.costBand || "verify") +
            '<br><strong>Size:</strong> ' + esc(c.size || "") +
            '<br><strong>Apply via:</strong> ' +
            esc((c.applicationSystems || ["Direct"]).join(", ")) + "</p>" +
            chips(c.strengths) +
            '<p class="small">' + esc(c.vibe || "") + "</p></div>";
        }).join("") + "</div></div>";
      $("#compare-clear").addEventListener("click", function () {
        compare = []; render(); renderCompare();
      });
    }

    function setScope(next) {
      scope = next; shownLimit = 60;
      $all("#f-scope button").forEach(function (b) {
        b.classList.toggle("active", b.dataset.scope === scope);
      });
      render();
    }
    $all("#f-scope button").forEach(function (b) {
      b.addEventListener("click", function () { setScope(b.dataset.scope); });
    });
    $("#f-saved").addEventListener("click", function () {
      savedOnly = !savedOnly;
      $("#f-saved").classList.toggle("btn--primary", savedOnly);
      shownLimit = 60; render();
    });
    collegeAC($("#f-q"));
    $("#college-request").addEventListener("click", function () {
      correctionModal("college",
        $("#f-q").value.trim() || "College request", "Request a college");
    });
    $("#college-correction").addEventListener("click", function () {
      correctionModal("college", $("#f-q").value.trim() || "College list");
    });
    /* Fresh data from the database overrides the built-in list when
       reachable; the built-in list is the offline fallback. Colleges
       that exist only in the database are included too. */
    API.listColleges({ limit: 500 }).then(function (r) {
      if (r.error || !r.data || !r.data.length) return;
      var bySlug = {};
      r.data.forEach(function (row) { bySlug[row.slug] = row; });
      var merged = all.map(function (c) {
        var row = bySlug[c.id];
        if (!row) return c;
        var d = Object.assign({}, row.data || {});
        d._source = row.source; d._cycle = row.cycle_year;
        d._verifiedAt = row.verified_at; d._updatedAt = row.updated_at;
        return Object.assign({}, c, d,
          { id: c.id, name: row.name, city: row.city || c.city,
            state: row.state || c.state, country: row.country || c.country });
      });
      r.data.forEach(function (row) {
        if (!merged.some(function (c) { return c.id === row.slug; })) {
          var d = Object.assign({}, row.data || {});
          d._source = row.source; d._cycle = row.cycle_year;
          d._verifiedAt = row.verified_at;
          merged.push(Object.assign({}, d, { id: row.slug, name: row.name,
            city: row.city, state: row.state, country: row.country }));
        }
      });
      if (JSON.stringify(merged) !== JSON.stringify(all)) {
        all = merged; render();
      }
    });
    ["f-q", "f-region", "f-state", "f-major", "f-cost", "f-band"]
      .forEach(function (id) {
        document.getElementById(id).addEventListener("input", function () {
          shownLimit = 60; render();
        });
      });
    render();
  }

  /* ---------- study buddies + healthy chat (v1.11) ----------
     Purpose, plainly: study partners for your courses, accountability
     and exam prep together — grow together. Not dating, not open
     social chat. Chat opens only after both people accept, is text
     only, study-focused, filtered, and report/block always works. */
  function vBuddies() {
    view.innerHTML = skeleton(6);
    var sample = (DATA.buddies && DATA.buddies.buddies) || [];
    var me = state.profile;
    if (!me) {
      view.innerHTML = '<div class="page">' +
        pageHead("Study buddies", "Grow together, one study session at a time",
          "Study partners for your courses, accountability, and exam " +
          "prep together. Not dating. Not open social chat.") +
        emptyState("Finish your profile to meet buddies",
          "Matching uses your college, major, subjects and goals.",
          state.session ? "onboarding" : "signup",
          state.session ? "Finish profile" : "Join free") +
        sampleBuddiesHtml(sample) + "</div>";
      return;
    }
    Promise.all([
      API.listProfiles({ limit: 60 }),
      API.myBuddyRequests(me.id),
      API.myBlocks(me.id)
    ]).then(function (res) {
      var real = (res[0].data || []).filter(function (p) { return p.id !== me.id; });
      var requests = res[1].data || [];
      var blockedIds = (res[2].data || []).map(function (b) { return b.blocked_id; });
      var presence = {};
      var filters = { query: "", onlineOnly: false, sameCollegeOnly: false,
                      verifiedOnly: false };
      var chatChannel = null, heartbeat = null;

      function profileById(id) {
        return real.filter(function (p) { return p.id === id; })[0] || null;
      }
      function otherId(req) {
        return req.from_profile === me.id ? req.to_profile : req.from_profile;
      }
      function presenceOf(p) {
        return L.presenceLabel({ presence: presence[p.id] });
      }
      function presenceHtml(p) {
        var label = presenceOf(p);
        if (!label) return "";
        return '<span class="presence' +
          (label === "Online now" ? " presence--online" : "") +
          '"><span class="presence-dot" aria-hidden="true"></span>' +
          esc(label) + "</span>";
      }

      var lastRanked = [];
      function personCard(x, xi) {
        var p = x.profile;
        var existing = requests.filter(function (r) {
          return otherId(r) === p.id && r.status !== "declined";
        })[0];
        var action;
        if (existing && existing.status === "accepted") {
          action = '<button class="btn btn--primary btn--block" data-open-chat="' +
            esc(existing.id) + '">' + iconLabel("message", "Open study chat") + '</button>';
        } else if (existing && existing.status === "pending") {
          action = '<button class="btn btn--soft btn--block" disabled>' +
            (existing.from_profile === me.id
              ? "Request sent — waiting" : "They requested you — see above") +
            "</button>";
        } else {
          action = '<button class="btn btn--primary btn--block" data-buddy="' +
            esc(p.id) + '" data-name="' + esc(p.display_name) +
            '">Send buddy request</button>';
        }
        return '<article class="card card--hover person-card">' +
          '<div class="row">' + avatar(p.display_name, "lg") + "<div>" +
          '<h3 class="card-title">' + esc(p.display_name) + "</h3>" +
          '<p class="small muted">' +
          esc(p.headline || ((p.major ? p.major + " · " : "") +
            (p.level === "high_school" ? "High school" : "College"))) +
          "</p>" + presenceHtml(p) + "</div>" +
          (x.score != null ? '<span class="match-ring" style="--p:' + x.score + '">' +
            '<span class="match-score">' + x.score + "</span></span>" : "") +
          "</div>" +
          (p.school ? '<p class="small muted icon-line">' + icon("graduation-cap", 15) + esc(p.school) + "</p>" : "") +
          (p.bio ? "<p>" + esc(p.bio) + "</p>" : "") + chips(p.subjects) +
          (p.goals ? '<p class="small icon-line">' + icon("target", 15) + esc(p.goals) + "</p>" : "") +
          (x.reasons.length
            ? '<p class="small muted">Why you match: ' +
              esc(x.reasons.join(" · ")) + "</p>" : "") +
          (p.is_demo ? demoBadge(p.id) : "") +
          (p.verified_student && !p.is_demo
            ? '<span class="badge badge--verified">Verified student</span>' : "") +
          action +
          '<button class="btn btn--ghost btn--sm" data-ai-match="' + xi +
          '">' + iconLabel("sparkles", "Why this match?") + '</button>' +
          '<div class="ai-inline" data-ai-match-out="' + xi + '" aria-live="polite"></div>' +
          '<button class="btn btn--ghost btn--sm" data-block="' + esc(p.id) +
          '" data-name="' + esc(p.display_name) + '">Block</button></article>';
      }

      function myBuddiesHtml() {
        var incoming = requests.filter(function (r) {
          return r.to_profile === me.id && r.status === "pending"; });
        var accepted = requests.filter(function (r) {
          return r.status === "accepted" &&
            blockedIds.indexOf(otherId(r)) === -1; });
        var outgoing = requests.filter(function (r) {
          return r.from_profile === me.id && r.status === "pending"; });
        if (!incoming.length && !accepted.length && !outgoing.length) return "";
        var html = '<div class="section-head"><h2>Your buddies</h2>' +
          '<p class="muted">Chat opens only after both of you accept.</p></div>';
        html += incoming.map(function (r) {
          var p = profileById(r.from_profile);
          var name = p ? p.display_name : "A student";
          return '<div class="list-item"><span>' + avatar(name, "sm") +
            " <strong>" + esc(name) + "</strong>" +
            (p ? " " + presenceHtml(p) : "") +
            '<br><span class="small muted">' + esc(r.intro_message || "") +
            '</span></span><span class="row">' +
            '<button class="btn btn--primary btn--sm" data-accept="' + esc(r.id) +
            '">Accept</button><button class="btn btn--ghost btn--sm" data-decline="' +
            esc(r.id) + '">Decline</button></span></div>';
        }).join("");
        html += accepted.map(function (r) {
          var p = profileById(otherId(r));
          var name = p ? p.display_name : "Your buddy";
          return '<div class="list-item"><span>' + avatar(name, "sm") +
            " <strong>" + esc(name) + "</strong>" +
            (p ? " " + presenceHtml(p) : "") +
            (p && p.school ? '<br><span class="small muted icon-line">' + icon("graduation-cap", 14) +
              esc(p.school) + "</span>" : "") +
            '</span><button class="btn btn--primary btn--sm" data-open-chat="' +
            esc(r.id) + '">' + iconLabel("message", "Study chat") + '</button></div>';
        }).join("");
        html += outgoing.map(function (r) {
          var p = profileById(r.to_profile);
          return '<div class="list-item"><span class="small muted">' +
            "Waiting for " + esc(p ? p.display_name : "a student") +
            ' to accept</span><button class="btn btn--ghost btn--sm" ' +
            'data-withdraw="' + esc(r.id) + '">Withdraw</button></div>';
        }).join("");
        return html;
      }

      function renderPeople() {
        var visible = L.filterBuddies(me, real, {
          query: filters.query, onlineOnly: filters.onlineOnly,
          sameCollegeOnly: filters.sameCollegeOnly,
          verifiedOnly: filters.verifiedOnly,
          blockedIds: blockedIds, colleges: collegesData()
        });
        var ranked = L.rankProfiles(me, visible).map(function (x) {
          x.profile = Object.assign({}, x.profile,
            { presence: presence[x.profile.id] });
          return x;
        });
        /* Online buddies first, then best match. */
        ranked.sort(function (a, b) {
          var ao = presence[a.profile.id] === "online" ? 1 : 0;
          var bo = presence[b.profile.id] === "online" ? 1 : 0;
          return bo - ao || b.score - a.score;
        });
        var box = $("#buddy-people");
        if (!box) return;
        lastRanked = ranked;
        box.innerHTML = ranked.length
          ? '<div class="grid grid--3">' + ranked.map(personCard).join("") + "</div>"
          : emptyState(
              filters.onlineOnly ? "Nobody is online right now"
                                 : "No buddies match that yet",
              filters.onlineOnly
                ? "Turn off “Online now” to see everyone, or invite a classmate."
                : "Try a subject like math, your college (GSU), or loosen a filter. " +
                  "Your campus circle grows with every invite.",
              "pilot", "Invite classmates");
        wirePeople();
      }

      function wirePeople() {
        $all("[data-buddy]").forEach(function (b) {
          b.addEventListener("click", function () {
            requestModal(b.dataset.buddy, b.dataset.name);
          });
        });
        $all("[data-block]").forEach(function (b) {
          b.addEventListener("click", function () {
            blockModal(b.dataset.block, b.dataset.name);
          });
        });
        $all("[data-ai-match]").forEach(function (b) {
          b.addEventListener("click", function () {
            var x = lastRanked[Number(b.dataset.aiMatch)];
            if (!x) return;
            var out = $("[data-ai-match-out='" + b.dataset.aiMatch + "']");
            var fallback = AI.fallbackMatchExplanation(x.reasons, x.score);
            b.disabled = true;
            out.innerHTML = '<p class="small muted">Circle AI is thinking…</p>';
            API.aiAsk({ mode: "match_explain",
              message: "Explain why this study-buddy match may work and suggest a respectful first study topic.",
              context: { candidate: {
                display_name: x.profile.display_name, school: x.profile.school,
                major: x.profile.major, subjects: x.profile.subjects,
                goals: x.profile.goals, verified_student: x.profile.verified_student },
                ruleScore: x.score, ruleReasons: x.reasons }
            }).then(function (r) {
              b.disabled = false;
              out.innerHTML = '<div class="ai-answer ai-answer--inline">' +
                AI.formatAiText(r.error ? fallback : r.data.text) + "</div>";
            });
          });
        });
        wireChatButtons();
      }
      function wireChatButtons() {
        $all("[data-open-chat]").forEach(function (b) {
          b.addEventListener("click", function () {
            openChat(b.dataset.openChat);
          });
        });
        $all("[data-accept]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.respondBuddy(b.dataset.accept, "accepted").then(function (r) {
              if (r.error) toast(L.authErrorMessage(r.error), "error");
              else { toast("Buddy accepted. Chat is open.", "success"); vBuddies(); }
            });
          });
        });
        $all("[data-decline]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.respondBuddy(b.dataset.decline, "declined").then(vBuddies);
          });
        });
        $all("[data-withdraw]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.withdrawBuddy(b.dataset.withdraw).then(vBuddies);
          });
        });
      }

      function requestModal(toId, name) {
        var intro = L.introMessage(
          { subjects: me.subjects, goals: [me.goals], level: me.level },
          { name: name }, "buddy");
        modal('<div class="modal-head"><h3>Buddy request to ' + esc(name) +
          "</h3></div>" +
          '<p class="small muted">Say what you want to study together. ' +
          "Chat opens only if they accept — no open messaging, ever.</p>" +
          '<div class="field"><label class="label" for="intro">Your intro</label>' +
          '<textarea class="textarea" id="intro" rows="4" maxlength="500">' +
          esc(intro) + "</textarea>" +
          '<div class="field-hint">Keep it study-focused and kind. ' +
          "No contact details — you talk inside ClassCircle.</div></div>" +
          '<p class="small muted" id="intro-warn" role="alert"></p>' +
          '<div class="row"><button class="btn btn--primary" id="send-req">' +
          'Send request</button><button class="btn btn--ghost" id="cancel-req">' +
          "Cancel</button></div>");
        $("#cancel-req").addEventListener("click", closeModal);
        $("#send-req").addEventListener("click", function () {
          var text = $("#intro").value;
          var check = L.moderateMessage(text);
          if (!check.ok) {
            $("#intro-warn").textContent =
              "That intro needs a rewrite — keep it study-focused, " +
              "kind, and free of contact details.";
            return;
          }
          API.sendBuddyRequest(me.id, toId, text).then(function (r) {
            closeModal();
            if (r.error) toast(L.authErrorMessage(r.error), "error");
            else { toast("Request sent to " + name + "!", "success"); vBuddies(); }
          });
        });
      }

      function blockModal(otherId, name) {
        modal('<div class="modal-head"><h3>Block ' + esc(name) + "?</h3></div>" +
          '<p class="small muted">They will not be able to message you, ' +
          "propose study sessions, or send you buddy requests. You will " +
          "not see them here. You can unblock later from this page.</p>" +
          '<div class="row"><button class="btn btn--primary" id="block-yes">' +
          'Block</button><button class="btn btn--ghost" id="block-no">' +
          "Cancel</button></div>");
        $("#block-no").addEventListener("click", closeModal);
        $("#block-yes").addEventListener("click", function () {
          API.blockBuddy(me.id, otherId).then(function (r) {
            closeModal();
            if (r.error) toast(L.authErrorMessage(r.error), "error");
            else { toast(name + " blocked. You are in control here.", "success"); vBuddies(); }
          });
        });
      }

      /* ----- healthy chat panel ----- */
      function openChat(requestId) {
        var req = requests.filter(function (r) { return r.id === requestId; })[0];
        if (!req) return;
        var other = profileById(otherId(req)) ||
          { id: otherId(req), display_name: "Your buddy" };
        var gate = L.canChat(
          { id: me.id, is_minor: me.is_minor,
            guardian_consent: me.guardian_consent,
            verified_student: me.verified_student },
          { id: other.id, is_minor: false, guardian_consent: true,
            verified_student: other.verified_student },
          req, blockedIds);
        var panel = $("#chat-panel");
        panel.innerHTML = '<div class="card chat-card">' +
          '<div class="row row--between"><span class="row">' +
          avatar(other.display_name, "sm") + "<strong>" +
          esc(other.display_name) + "</strong> " + presenceHtml(other) +
          '</span><span class="row">' +
          '<button class="btn btn--soft btn--sm" id="chat-kudos">' + iconLabel("star", "Send kudos") + '</button>' +
          '<button class="btn btn--ghost btn--sm" id="chat-block">Block</button>' +
          '<button class="btn btn--ghost btn--sm" id="chat-close">Close</button>' +
          "</span></div>" +
          '<p class="small muted">Study chat — text only, kind words, ' +
          "no contact details. Flagged messages are held for review " +
          "and never reach your buddy. Report or block anytime.</p>" +
          '<div id="pair-progress" class="small"></div>' +
          '<div class="chat-log" id="chat-log" aria-live="polite">' +
          '<p class="small muted">Loading…</p></div>' +
          (gate.ok
            ? '<div class="chat-starters">' + L.CHAT_STARTERS.slice(0, 4)
                .map(function (s) {
                  return '<button type="button" class="chip" data-starter="' +
                    esc(s) + '">' + esc(s) + "</button>";
                }).join("") + "</div>" +
              '<div class="field"><label class="label" for="chat-input">' +
              'Message your buddy</label><textarea class="textarea" ' +
              'id="chat-input" rows="2" maxlength="1000" ' +
              'placeholder="What are we studying today?"></textarea></div>' +
              '<p class="small muted" id="chat-warn" role="alert"></p>' +
              '<button class="btn btn--primary" id="chat-send">Send</button>'
            : '<div class="banner banner--warn">' +
              (gate.reason === "guardian_consent_needed"
                ? "Chat needs guardian consent on record first. Ask a " +
                  "parent or guardian to confirm with us."
                : gate.reason === "counterpart_not_verified"
                  ? "For safety, chat with a student under 18 needs a " +
                    "verified-student counterpart."
                  : "Chat is not open for this pair.") + "</div>") +
          '<div class="section-head"><h3>Study together</h3></div>' +
          '<div id="session-list"></div>' +
          (gate.ok
            ? '<form id="session-form"><div class="grid grid--3">' +
              '<div class="field"><label class="label" for="ss-topic">Topic</label>' +
              '<input class="input" id="ss-topic" maxlength="160" required ' +
              'placeholder="Calculus — chain rule practice"></div>' +
              '<div class="field"><label class="label" for="ss-when">When</label>' +
              '<input class="input" id="ss-when" type="datetime-local" required></div>' +
              '<div class="field"><label class="label" for="ss-mins">Minutes</label>' +
              '<select class="select" id="ss-mins">' +
              [25, 45, 60, 90].map(function (m) {
                return "<option" + (m === 45 ? " selected" : "") + ">" + m +
                  "</option>"; }).join("") + "</select></div></div>" +
              '<div class="field"><label class="label" for="ss-goal">' +
              'Shared goal (optional)</label><input class="input" id="ss-goal" ' +
              'maxlength="200" placeholder="Both pass the midterm"></div>' +
              '<button class="btn btn--soft" type="submit">' +
              "Propose study session</button></form>" +
              '<div class="row"><button class="btn btn--ghost btn--sm" ' +
              'id="chat-checkin">' + iconLabel("check", "I studied today — check in") + '</button>' +
              '<span class="small muted" id="streak-line"></span></div>'
            : "") +
          "</div>";
        panel.scrollIntoView({ behavior: "smooth", block: "start" });
        $("#chat-close").addEventListener("click", function () {
          panel.innerHTML = "";
          if (chatChannel) { API.unsubscribe(chatChannel); chatChannel = null; }
        });
        $("#chat-block").addEventListener("click", function () {
          blockModal(other.id, other.display_name);
        });
        $("#chat-kudos").addEventListener("click", function () {
          var notes = ["Great study session — thank you!",
            "You explained that so clearly.",
            "Proud of our streak — keep going!",
            "Thanks for holding me accountable this week."];
          modal('<div class="modal-head"><h3>Send kudos to ' +
            esc(other.display_name) + '</h3></div><div class="stack">' +
            notes.map(function (n) {
              return '<button type="button" class="btn btn--soft" data-kudos="' +
                esc(n) + '">' + esc(n) + "</button>";
            }).join("") + "</div>");
          $all("[data-kudos]").forEach(function (b) {
            b.addEventListener("click", function () {
              API.sendKudos({ from_id: me.id, to_id: other.id,
                context: "study buddy", message: b.dataset.kudos })
                .then(function (r) {
                  closeModal();
                  toast(r.error ? L.authErrorMessage(r.error)
                                : "Kudos sent.",
                        r.error ? "error" : "success");
                });
            });
          });
        });

        function messageHtml(m) {
          var mine = m.sender_id === me.id;
          return '<div class="chat-msg' + (mine ? " chat-msg--mine" : "") + '">' +
            '<p>' + esc(m.body) + "</p>" +
            '<p class="small muted">' +
            new Date(m.created_at).toLocaleString() +
            (m.status === "held"
              ? " · held for review — your buddy has not seen this" : "") +
            (!mine && m.status === "visible"
              ? ' · <button type="button" class="btn btn--ghost btn--sm" ' +
                'data-report="' + esc(m.id) + '">Report</button>' : "") +
            "</p></div>";
        }
        function wireReports() {
          $all("[data-report]").forEach(function (b) {
            b.addEventListener("click", function () {
              API.reportMessage(b.dataset.report, me.id, "other")
                .then(function (r) {
                  if (r.error) toast(L.authErrorMessage(r.error), "error");
                  else {
                    toast("Reported and hidden. Our team will review it.",
                      "success");
                    loadMessages();
                  }
                });
            });
          });
        }
        function loadMessages() {
          return API.buddyMessages(requestId).then(function (r) {
            var log = $("#chat-log");
            if (!log) return;
            var msgs = r.data || [];
            log.innerHTML = msgs.length ? msgs.map(messageHtml).join("")
              : '<p class="small muted">No messages yet. Start with a ' +
                "study goal — a starter below helps.</p>";
            log.scrollTop = log.scrollHeight;
            wireReports();
          });
        }
        function loadSessions() {
          return API.studySessions(requestId).then(function (r) {
            var box = $("#session-list");
            if (!box) return;
            var sessions = r.data || [];
            var prog = L.pairProgress(sessions);
            $("#pair-progress").innerHTML =
              "<strong>Together so far:</strong> " + prog.completed +
              " session(s) done · " + prog.minutesStudied +
              " minutes studied" +
              (prog.sharedGoal ? ' · <span class="icon-line">' + icon("target", 14) + esc(prog.sharedGoal) + "</span>" : "") +
              (prog.upcoming ? " · next: " + esc(prog.upcoming.topic) +
                " (" + new Date(prog.upcoming.starts_at).toLocaleString() + ")"
                : "");
            box.innerHTML = sessions.length ? sessions.map(function (s) {
              var mine = s.proposer_id === me.id;
              var actions = "";
              if (s.status === "proposed" && !mine) {
                actions = '<button class="btn btn--primary btn--sm" data-ss="accepted" data-id="' +
                  esc(s.id) + '">Accept</button>' +
                  '<button class="btn btn--ghost btn--sm" data-ss="declined" data-id="' +
                  esc(s.id) + '">Decline</button>';
              } else if (s.status === "accepted") {
                actions = '<button class="btn btn--soft btn--sm" data-ss="completed" data-id="' +
                  esc(s.id) + '">' + iconLabel("check", "Mark done") + '</button>' +
                  '<button class="btn btn--ghost btn--sm" data-ss="cancelled" data-id="' +
                  esc(s.id) + '">Cancel</button>';
              } else if (s.status === "proposed" && mine) {
                actions = '<button class="btn btn--ghost btn--sm" data-ss="cancelled" data-id="' +
                  esc(s.id) + '">Cancel proposal</button>';
              }
              return '<div class="list-item"><span><strong>' + esc(s.topic) +
                '</strong><br><span class="small muted">' +
                new Date(s.starts_at).toLocaleString() + " · " + s.minutes +
                " min · " + esc(s.status) +
                (s.shared_goal ? ' · <span class="icon-line">' + icon("target", 14) + esc(s.shared_goal) + "</span>" : "") +
                '</span></span><span class="row">' + actions + "</span></div>";
            }).join("")
              : '<p class="small muted">No study sessions yet — propose ' +
                "one below and grow together.</p>";
            $all("[data-ss]").forEach(function (b) {
              b.addEventListener("click", function () {
                API.updateStudySession(b.dataset.id, b.dataset.ss)
                  .then(function (r2) {
                    if (r2.error) toast(L.authErrorMessage(r2.error), "error");
                    loadSessions();
                  });
              });
            });
          });
        }
        loadMessages(); loadSessions();
        if (chatChannel) API.unsubscribe(chatChannel);
        chatChannel = API.subscribeMessages(requestId, function () {
          loadMessages();
        });
        window.addEventListener("hashchange", function cleanup() {
          if (chatChannel) { API.unsubscribe(chatChannel); chatChannel = null; }
          window.removeEventListener("hashchange", cleanup);
        });

        if (!gate.ok) return;
        var pendingFlagged = false;
        function send(kind) {
          var input = $("#chat-input");
          var text = input.value.trim();
          if (!text) return;
          var check = L.moderateMessage(text);
          if (!check.ok && !pendingFlagged) {
            pendingFlagged = true;
            $("#chat-warn").textContent =
              "This looks like it breaks our healthy-chat rules " +
              "(kind, study-focused, no contact details). Edit it, or " +
              "send it for review — your buddy will not see it unless " +
              "our team approves it.";
            $("#chat-send").textContent = "Send for review anyway";
            return;
          }
          API.sendBuddyMessage({ request_id: requestId, sender_id: me.id,
            recipient_id: other.id, kind: kind || "text", body: text })
            .then(function (r) {
              pendingFlagged = false;
              $("#chat-send").textContent = "Send";
              $("#chat-warn").textContent = "";
              if (r.error) {
                toast(L.authErrorMessage(r.error), "error");
                return;
              }
              input.value = "";
              if (r.data && r.data.status === "held")
                toast("Held for review — your buddy has not seen it.");
              loadMessages();
            });
        }
        $("#chat-send").addEventListener("click", function () { send("text"); });
        $all("[data-starter]").forEach(function (b) {
          b.addEventListener("click", function () {
            $("#chat-input").value = b.dataset.starter;
            pendingFlagged = false;
            send("starter");
          });
        });
        $("#session-form").addEventListener("submit", function (e) {
          e.preventDefault();
          var input = { topic: $("#ss-topic").value.trim(),
            startsAt: $("#ss-when").value,
            minutes: Number($("#ss-mins").value) };
          var v = L.validateStudySession(input);
          if (!v.ok) {
            toast(Object.keys(v.errors).map(function (k) {
              return v.errors[k]; }).join(" "), "error");
            return;
          }
          API.proposeStudySession({ request_id: requestId,
            proposer_id: me.id, partner_id: other.id,
            topic: input.topic,
            shared_goal: $("#ss-goal").value.trim() || null,
            starts_at: new Date(input.startsAt).toISOString(),
            minutes: input.minutes }).then(function (r) {
              if (r.error) toast(L.authErrorMessage(r.error), "error");
              else { toast("Session proposed.", "success"); loadSessions(); }
            });
        });
        function streakLine() {
          API.myCheckins(me.id).then(function (r) {
            var el = $("#streak-line");
            if (el) el.textContent = "Your streak: " +
              L.studyStreak(r.data || []).current + " day(s)";
          });
        }
        streakLine();
        $("#chat-checkin").addEventListener("click", function () {
          var today = new Date().toISOString().slice(0, 10);
          API.checkIn(me.id, today, 0).then(function (r) {
            if (r.error) toast(L.authErrorMessage(r.error), "error");
            else { toast("Checked in — streak protected.", "success"); streakLine(); }
          });
        });
      }

      /* ----- page ----- */
      view.innerHTML = '<div class="page">' +
        pageHead("Study buddies", "Grow together, one study session at a time",
          "Study partners for your courses, accountability, and exam " +
          "prep together — matched by college, major, subjects and " +
          "goals, with reasons shown. Not dating. Not open social chat.") +
        (me.is_minor ? '<div class="banner banner--warn">Your profile is private. ' +
          "Buddy requests and chat need guardian consent on record, and " +
          "your counterpart must be a verified student.</div>" : "") +
        '<div class="grid grid--3">' +
        '<article class="card"><h3 class="card-title">1 · Find your people</h3>' +
        '<p class="small muted">Same college and courses first. ' +
        "“Online now” shows who opted in to be seen studying.</p></article>" +
        '<article class="card"><h3 class="card-title">2 · Both say yes</h3>' +
        '<p class="small muted">Send a request with a study intro. ' +
        "Chat opens only after both of you accept.</p></article>" +
        '<article class="card"><h3 class="card-title">3 · Grow together</h3>' +
        '<p class="small muted">Plan sessions, set a shared goal, ' +
        "check in daily, send kudos. Progress belongs to the pair.</p></article></div>" +
        '<div class="banner banner--info">' + icon("shield", 18) + '<span><strong>Healthy chat by design:</strong> ' +
        "text only · study-focused starters · unkind or unsafe messages " +
        "are held for review and never delivered · report hides a " +
        "message at once · block ends all contact · no contact details, " +
        "so nobody can pull you off-platform.</span></div>" +
        '<div class="card filter-bar">' +
        '<div class="field"><label class="label" for="b-q">' +
        'Search subject, college, major, or name</label>' +
        '<input class="input" id="b-q" placeholder="Math, GSU, biology…"></div>' +
        '<div class="row">' +
        '<button type="button" class="chip" id="b-online" aria-pressed="false"><span class="presence-dot" aria-hidden="true"></span> Online now</button>' +
        '<button type="button" class="chip" id="b-college" aria-pressed="false">' + iconLabel("graduation-cap", "Same college") + '</button>' +
        '<button type="button" class="chip" id="b-verified" aria-pressed="false">' + iconLabel("check", "Verified students") + '</button>' +
        "</div>" +
        '<div class="field"><label class="label" for="b-presence">' +
        '<input type="checkbox" id="b-presence"' +
        (me.is_online_optin ? " checked" : "") +
        (me.is_minor ? " disabled" : "") +
        "> Show me as online when I am studying</label>" +
        '<div class="field-hint">' +
        (me.is_minor
          ? "Presence is never shown for students under 18."
          : "Opt-in only. Others see a coarse label (Online now / " +
            "Active today) — never your exact times. Turn it off anytime.") +
        "</div></div></div>" +
        '<div id="my-buddies">' + myBuddiesHtml() + "</div>" +
        '<div id="chat-panel"></div>' +
        '<div class="section-head"><h2>Find a study buddy</h2>' +
        '<p class="muted">Best matches first; online buddies surface at the top.</p></div>' +
        '<div id="buddy-people"></div>' +
        (blockedIds.length
          ? '<p class="small muted">You have blocked ' + blockedIds.length +
            ' student(s). <button type="button" class="btn btn--ghost btn--sm" ' +
            'id="b-unblock">Unblock all</button></p>' : "") +
        sampleBuddiesHtml(sample) + "</div>";

      attachAutocomplete($("#b-q"), function (q) {
        return L.collegeSuggestions(q, collegesData(), 4)
          .concat(L.subjectSuggestions(q, allSubjects(),
            (DATA.courses && DATA.courses.catalog) || [], 4));
      });
      $("#b-q").addEventListener("input", function (e) {
        filters.query = e.target.value; renderPeople();
      });
      [["b-online", "onlineOnly"], ["b-college", "sameCollegeOnly"],
       ["b-verified", "verifiedOnly"]].forEach(function (pair) {
        $("#" + pair[0]).addEventListener("click", function () {
          filters[pair[1]] = !filters[pair[1]];
          this.classList.toggle("chip--active", filters[pair[1]]);
          this.setAttribute("aria-pressed", String(filters[pair[1]]));
          renderPeople();
        });
      });
      var presenceToggle = $("#b-presence");
      if (presenceToggle && !me.is_minor) {
        presenceToggle.addEventListener("change", function () {
          var on = presenceToggle.checked;
          API.updateProfile(me.id, { is_online_optin: on }).then(function (r) {
            if (r.error) {
              toast(L.authErrorMessage(r.error), "error");
              presenceToggle.checked = !on;
              return;
            }
            me.is_online_optin = on;
            if (state.profile) state.profile.is_online_optin = on;
            toast(on ? "You will show as online while studying."
                     : "Presence off — you are invisible again.", "success");
            if (on) API.touchPresence();
          });
        });
      }
      var unblockBtn = $("#b-unblock");
      if (unblockBtn) unblockBtn.addEventListener("click", function () {
        Promise.all(blockedIds.map(function (id) {
          return API.unblockBuddy(me.id, id);
        })).then(vBuddies);
      });
      wireChatButtons();
      renderPeople();
      /* Presence buckets + heartbeat while this page is open. */
      API.presenceFor(real.map(function (p) { return p.id; }))
        .then(function (r) {
          (r.data || []).forEach(function (row) {
            presence[row.id] = row.presence; });
          renderPeople();
          var mine = $("#my-buddies");
          if (mine) { mine.innerHTML = myBuddiesHtml(); wireChatButtons(); }
        });
      if (me.is_online_optin && !me.is_minor) {
        API.touchPresence();
        heartbeat = setInterval(function () { API.touchPresence(); }, 60000);
        window.addEventListener("hashchange", function stopBeat() {
          clearInterval(heartbeat);
          window.removeEventListener("hashchange", stopBeat);
        });
      }
    });
  }

  function sampleBuddiesHtml(sample) {
    return '<div class="section-head"><h2>How matching feels</h2>' +
      '<p class="muted">Sample profiles — labeled and fictional, just ' +
      "to show the idea. Real buddies appear above as students join.</p></div>" +
      '<div class="grid grid--3">' + (sample || []).slice(0, 6).map(function (b) {
        return '<article class="card person-card"><div class="row">' +
          avatar(b.name, "lg") + "<div><h3 class=\"card-title\">" + esc(b.name) +
          '</h3><p class="small muted">' + esc(b.level) + "</p></div>" +
          '<span class="badge badge--sample">Sample</span></div>' +
          "<p>" + esc(b.about) + "</p>" + chips(b.subjects) +
          '<p class="small muted">' + esc(b.style) + " · " + esc(b.timezone) +
          "</p></article>";
      }).join("") + "</div>";
  }

  /* ---------- tutors ---------- */
  /* ---------- tutors complete (v1.22): booking, group, history --- */
  function fmtWhen(iso) {
    if (!iso) return "Time to agree";
    var d = new Date(iso);
    return isNaN(d.getTime()) ? "Time to agree"
      : d.toLocaleString([], { weekday: "short", month: "short",
          day: "numeric", hour: "numeric", minute: "2-digit" });
  }
  function verificationBadgeHtml(row) {
    var b = L.verificationBadge(row);
    return '<span class="badge ' +
      (b.verified ? "badge--verified" : "badge--pending") + '">' +
      icon(b.verified ? "shield" : "info", 13) + " " + esc(b.label) +
      "</span>";
  }
  function pricingHtml(rateCents, packages, profile) {
    var p = L.tutorPricing(rateCents, packages, profile);
    return '<div class="pricing-note"><p class="small"><strong>' +
      (rateCents ? L.formatMoney(rateCents) + "/hour" : "Free") +
      "</strong> · tutor keeps " + (100 - p.hourly.feePct) +
      "% (" + p.hourly.feePct + "% fee; Free 10%, Pro 5%)</p>" +
      (p.packages.length
        ? '<ul class="reason-list">' + p.packages.map(function (pk) {
            return "<li>" + esc(pk.title) + ": " +
              L.formatMoney(pk.priceCents) + " for " + pk.sessionsCount +
              " sessions (" + L.formatMoney(pk.perSessionCents) +
              "/session" +
              (pk.savingPct ? ", save " + pk.savingPct + "%" : "") +
              ")</li>";
          }).join("") + "</ul>"
        : "") +
      '<p class="small muted">' + esc(p.note) + "</p></div>";
  }
  function sessionCard(s, otherName) {
    var uid = state.profile && state.profile.id;
    var asTutor = s.tutor_id === uid;
    var cancel = L.bookingCancelState(s);
    var move = L.bookingRescheduleState(s);
    var actions = "";
    if (asTutor && s.status === "requested")
      actions += '<button class="btn btn--primary btn--sm" data-book-confirm="' +
        s.id + '">Confirm</button>' +
        '<button class="btn btn--ghost btn--sm" data-book-decline="' +
        s.id + '">Decline</button>';
    if (asTutor && s.status === "accepted")
      actions += '<button class="btn btn--primary btn--sm" data-book-complete="' +
        s.id + '">Mark completed</button>';
    if (move.ok)
      actions += '<button class="btn btn--soft btn--sm" data-book-move="' +
        s.id + '">Reschedule</button>';
    if (cancel.ok)
      actions += '<button class="btn btn--ghost btn--sm" data-book-cancel="' +
        s.id + '">Cancel</button>';
    if (s.status === "completed")
      actions += '<button class="btn btn--soft btn--sm" data-book-notes="' +
        s.id + '">' + (s.needsNotes ? "Add session notes" : "Session notes") +
        "</button>";
    if (s.needsRating)
      actions += '<button class="btn btn--primary btn--sm" data-book-rate="' +
        s.id + '">' + iconLabel("star", "Rate this session", 14) + "</button>";
    var place = s.meeting_url
      ? '<a href="' + esc(s.meeting_url) +
        '" target="_blank" rel="noopener noreferrer">Join meeting link</a>'
      : s.location_label ? esc(s.location_label) : "Place not set yet";
    return '<article class="card session-card"><div class="row row--between">' +
      "<div><h3 class=\"card-title\">" + esc(s.subject) + "</h3>" +
      '<p class="small muted">' + (asTutor ? "Teaching " : "With ") +
      esc(otherName || "student") + " · " + esc(fmtWhen(s.proposed_time)) +
      " · " + (s.duration_min || 60) + " min · " +
      (s.rate_cents ? L.formatMoney(s.rate_cents) + "/hr" : "free") +
      "</p></div>" +
      '<span class="badge status-chip">' + esc(s.status) +
      (s.late_cancel ? " · late cancel" : "") + "</span></div>" +
      '<p class="small">' + icon("map-pin", 14) + " " + place + "</p>" +
      (s.message ? '<p class="small muted">' + esc(s.message) + "</p>" : "") +
      (s.tutor_notes ? '<p class="small"><strong>Tutor notes:</strong> ' +
        esc(s.tutor_notes) + "</p>" : "") +
      (s.student_notes ? '<p class="small"><strong>Student notes:</strong> ' +
        esc(s.student_notes) + "</p>" : "") +
      (actions ? '<div class="row">' + actions + "</div>" : "") +
      "</article>";
  }
  function sessionHistoryHtml(sessions, names, ratedIds) {
    if (!state.profile) return "";
    var h = L.sessionHistory(sessions, state.profile.id, null, ratedIds);
    function list(items, empty) {
      return items.length ? '<div class="stack">' + items.map(function (s) {
        var other = s.asTutor ? names[s.student_id] : names[s.tutor_id];
        return sessionCard(s, other);
      }).join("") + "</div>"
        : '<p class="muted">' + empty + "</p>";
    }
    return '<section class="section" id="my-sessions">' +
      '<div class="section-head"><h2>My sessions</h2>' +
      '<p class="muted">Upcoming first, then history. Reminders ' +
      "appear in your in-app reminder center.</p></div>" +
      "<h3>Upcoming</h3>" +
      list(h.upcoming, "Nothing booked yet — pick an open slot above.") +
      "<h3>History</h3>" +
      list(h.past, "Completed and past sessions will live here.") +
      "</section>";
  }
  function wireSessionActions(sessions, refresh) {
    var byId = {};
    (sessions || []).forEach(function (s) { byId[s.id] = s; });
    function done(r, msg) {
      closeModal();
      if (r.error) toast(L.authErrorMessage(r.error), "error");
      else { toast(msg, "success"); refresh(); }
    }
    $all("[data-book-confirm]").forEach(function (b) {
      b.addEventListener("click", function () {
        var s = byId[b.dataset.bookConfirm];
        modal('<div class="modal-head"><h3>Confirm session</h3></div>' +
          '<p class="muted small">' + esc(s.subject) + " · " +
          esc(fmtWhen(s.proposed_time)) +
          ". Paste your own https meeting link, or name a campus " +
          "public place. ClassCircle has no built-in video.</p>" +
          '<div class="field"><label class="label" for="bk-url">' +
          "Meeting link (https)</label>" +
          '<input class="input" id="bk-url" placeholder="https://meet.example.com/your-room" value="' +
          esc(s.meeting_url || "") + '"></div>' +
          '<div class="field"><label class="label" for="bk-place">' +
          "Or campus place</label>" +
          '<input class="input" id="bk-place" maxlength="160" ' +
          'placeholder="Library, main floor" value="' +
          esc(s.location_label || "") + '"></div>' +
          '<div class="row"><button class="btn btn--primary" id="bk-go">' +
          "Confirm booking</button>" +
          '<button class="btn btn--ghost" id="bk-no">Back</button></div>');
        $("#bk-no").addEventListener("click", closeModal);
        $("#bk-go").addEventListener("click", function () {
          var input = { meeting_url: $("#bk-url").value.trim(),
                        location_label: $("#bk-place").value.trim() };
          var v = L.validateMeetingDetails(input);
          if (!v.ok) {
            toast(Object.values(v.errors)[0], "error"); return;
          }
          API.updateSessionBooking(s.id, {
            status: "accepted",
            meeting_url: input.meeting_url || null,
            location_label: input.location_label || null,
            location_kind: v.locationKind
          }).then(function (r) { done(r, "Session confirmed."); });
        });
      });
    });
    $all("[data-book-decline]").forEach(function (b) {
      b.addEventListener("click", function () {
        API.updateSessionBooking(b.dataset.bookDecline,
          { status: "declined" })
          .then(function (r) { done(r, "Request declined."); });
      });
    });
    $all("[data-book-complete]").forEach(function (b) {
      b.addEventListener("click", function () {
        API.updateSessionBooking(b.dataset.bookComplete,
          { status: "completed" })
          .then(function (r) {
            done(r, "Completed — the student can rate it now.");
          });
      });
    });
    $all("[data-book-cancel]").forEach(function (b) {
      b.addEventListener("click", function () {
        var s = byId[b.dataset.bookCancel];
        var state2 = L.bookingCancelState(s);
        modal('<div class="modal-head"><h3>Cancel this session?</h3></div>' +
          '<p class="muted small">' + esc(state2.reason) + "</p>" +
          '<div class="row"><button class="btn btn--primary" id="bk-go">' +
          "Yes, cancel</button>" +
          '<button class="btn btn--ghost" id="bk-no">Keep it</button></div>');
        $("#bk-no").addEventListener("click", closeModal);
        $("#bk-go").addEventListener("click", function () {
          API.updateSessionBooking(s.id, { status: "cancelled" })
            .then(function (r) { done(r, "Session cancelled."); });
        });
      });
    });
    $all("[data-book-move]").forEach(function (b) {
      b.addEventListener("click", function () {
        var s = byId[b.dataset.bookMove];
        modal('<div class="modal-head"><h3>Reschedule</h3></div>' +
          '<p class="muted small">' +
          esc(L.bookingRescheduleState(s).reason) +
          " At least 12 hours notice, at most twice.</p>" +
          '<div class="field"><label class="label" for="bk-when">' +
          "New time</label>" +
          '<input class="input" id="bk-when" type="datetime-local"></div>' +
          '<div class="row"><button class="btn btn--primary" id="bk-go">' +
          "Move session</button>" +
          '<button class="btn btn--ghost" id="bk-no">Back</button></div>');
        $("#bk-no").addEventListener("click", closeModal);
        $("#bk-go").addEventListener("click", function () {
          if (!$("#bk-when").value) {
            toast("Pick a new time.", "error"); return;
          }
          API.updateSessionBooking(s.id, {
            proposed_time: new Date($("#bk-when").value).toISOString()
          }).then(function (r) { done(r, "Session moved."); });
        });
      });
    });
    $all("[data-book-notes]").forEach(function (b) {
      b.addEventListener("click", function () {
        var s = byId[b.dataset.bookNotes];
        var asTutor = s.tutor_id === state.profile.id;
        modal('<div class="modal-head"><h3>Session notes</h3></div>' +
          '<p class="muted small">What you covered and what to ' +
          "practice next. Visible to you both.</p>" +
          '<div class="field"><textarea class="textarea" id="bk-notes" ' +
          'rows="4" maxlength="2000">' +
          esc(asTutor ? s.tutor_notes || "" : s.student_notes || "") +
          "</textarea></div>" +
          '<div class="row"><button class="btn btn--primary" id="bk-go">' +
          "Save notes</button>" +
          '<button class="btn btn--ghost" id="bk-no">Back</button></div>');
        $("#bk-no").addEventListener("click", closeModal);
        $("#bk-go").addEventListener("click", function () {
          var patch = {};
          patch[asTutor ? "tutor_notes" : "student_notes"] =
            $("#bk-notes").value.trim() || null;
          API.updateSessionBooking(s.id, patch)
            .then(function (r) { done(r, "Notes saved."); });
        });
      });
    });
    $all("[data-book-rate]").forEach(function (b) {
      b.addEventListener("click", function () {
        var s = byId[b.dataset.bookRate];
        modal('<div class="modal-head"><h3>Rate this session</h3></div>' +
          '<p class="muted small">Ratings only come from completed ' +
          "sessions, exactly once.</p>" +
          '<div class="field"><label class="label" for="bk-stars">' +
          "Stars</label><select class=\"select\" id=\"bk-stars\">" +
          [5, 4, 3, 2, 1].map(function (n) {
            return '<option value="' + n + '">' + n + " stars</option>";
          }).join("") + "</select></div>" +
          '<div class="field"><label class="label" for="bk-review">' +
          "Review (optional)</label>" +
          '<textarea class="textarea" id="bk-review" rows="3" ' +
          'maxlength="500"></textarea></div>' +
          '<div class="row"><button class="btn btn--primary" id="bk-go">' +
          "Save rating</button>" +
          '<button class="btn btn--ghost" id="bk-no">Later</button></div>');
        $("#bk-no").addEventListener("click", closeModal);
        $("#bk-go").addEventListener("click", function () {
          API.rateSession({ session_id: s.id,
            student_id: state.profile.id, tutor_id: s.tutor_id,
            stars: Number($("#bk-stars").value),
            review: $("#bk-review").value.trim() || null
          }).then(function (r) { done(r, "Thanks for rating."); });
        });
      });
    });
  }
  function groupCard(g, myJoin) {
    var seat = L.groupSeatState(g, myJoin);
    var mine = state.profile && g.tutor_id === state.profile.id;
    var place = g.meeting_url
      ? (seat.joined || mine
          ? '<a href="' + esc(g.meeting_url) +
            '" target="_blank" rel="noopener noreferrer">Join meeting link</a>'
          : "Online — link shared when you reserve a seat")
      : esc(g.location_label || "Campus place to confirm");
    return '<article class="card group-card"><div class="row row--between">' +
      "<div><h3 class=\"card-title\">" + esc(g.topic) + "</h3>" +
      '<p class="small muted">' + esc(g.subject) + " with " +
      esc(g.display_name || "tutor") + demoBadge(g.tutor_id) + " · " +
      esc(fmtWhen(g.starts_at)) + " · " + g.duration_min + " min</p></div>" +
      '<span class="price">' +
      (g.price_per_seat_cents
        ? L.formatMoney(g.price_per_seat_cents) +
          '<span class="price-note">/seat</span>' : "Free") +
      "</span></div>" +
      (g.description ? "<p>" + esc(g.description) + "</p>" : "") +
      '<p class="small">' + icon("users", 14) + " " + esc(seat.label) +
      " · " + icon("map-pin", 14) + " " + place + "</p>" +
      '<p class="small muted">Seat price is ledger-only today — ' +
      "no payment moves until payments launch.</p>" +
      (mine
        ? '<span class="badge badge--verified">Your group session</span>'
        : seat.joined
          ? '<button class="btn btn--ghost btn--block" data-group-leave="' +
            myJoin.id + '">Leave group session</button>'
          : '<button class="btn btn--primary btn--block" data-group-join="' +
            g.id + '"' + (seat.canJoin ? "" : " disabled") + ">" +
            (seat.full ? "Full" : "Reserve a seat") + "</button>") +
      "</article>";
  }
  function wireGroupActions(refresh) {
    $all("[data-group-join]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!requireAuth("tutors")) return;
        if (!state.profile) { go("onboarding"); return; }
        API.joinGroupSession(state.profile.id, b.dataset.groupJoin)
          .then(function (r) {
            if (r.error) toast(L.authErrorMessage(r.error), "error");
            else { toast("Seat reserved.", "success"); refresh(); }
          });
      });
    });
    $all("[data-group-leave]").forEach(function (b) {
      b.addEventListener("click", function () {
        API.leaveGroupSession(b.dataset.groupLeave).then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error");
          else { toast("Seat released.", "success"); refresh(); }
        });
      });
    });
  }

  function tutorCard(t, sample, extraHtml) {
    var name = t.display_name || t.name || "Tutor";
    var rate = sample ? esc(t.rateBand)
      : (t.rate_cents ? L.formatMoney(t.rate_cents) + '<span class="price-note">/hour</span>' : "Free");
    return '<article class="card card--hover tutor-card">' +
      '<div class="row">' + avatar(name, "lg") + "<div>" +
      '<h3 class="card-title">' + esc(name) + "</h3>" +
      '<p class="small muted">' + esc(t.headline || t.subject || (t.subjects || []).join(", ")) + "</p></div>" +
      '<span class="price">' + rate + "</span></div>" +
      (t.about ? "<p>" + esc(t.about) + "</p>" : "") +
      chips(sample ? t.subjects : [t.subject].concat(t.languages || [])) +
      '<div class="row">' +
      (sample ? '<span class="badge badge--sample">Sample</span>' +
        (t.rating ? '<span class="rating">' + icon("star", 14, "icon--filled") + t.rating + "</span>" : "")
       : t.is_sample ? '<span class="badge badge--sample">Sample</span>'
       : demoBadge(t.profile_id) + verificationBadgeHtml(t)) +
      "</div>" +
      (sample || t.is_sample
        ? '<p class="small muted">Sample listing — real tutors appear here as they join.</p>'
        : '<button class="btn btn--soft btn--block" data-ai-tutor="1" data-name="' + esc(name) +
          '" data-subject="' + esc(t.subject || "") + '" data-headline="' + esc(t.headline || "") +
          '" data-about="' + esc(t.about || "") + '" data-languages="' + esc((t.languages || []).join(", ")) +
          '">' + iconLabel("sparkles", "Why this tutor may fit") + '</button><div class="ai-inline" aria-live="polite"></div>' +
          '<button class="btn btn--primary btn--block" data-session="' + t.id +
          '" data-tutor="' + t.profile_id + '" data-name="' + esc(name) +
          '" data-subject="' + esc(t.subject) + '" data-rate="' + (t.rate_cents || 0) +
          '">See open slots &amp; book</button>') + (extraHtml || "") +
      "</article>";
  }
  function vTutors() {
    view.innerHTML = skeleton(6);
    var sample = (DATA.tutors && DATA.tutors.tutors) || [];
    var uid = state.profile && state.profile.id;
    Promise.all([
      API.listTutorListings(),
      uid ? API.listAvailability() : Promise.resolve({ data: [] }),
      uid ? API.listAvailabilityExceptions() : Promise.resolve({ data: [] }),
      uid ? API.listTutorPackages() : Promise.resolve({ data: [] }),
      uid ? API.listGroupSessions() : Promise.resolve({ data: [] }),
      uid ? API.mySessions(uid) : Promise.resolve({ data: [] }),
      uid ? API.mySessionRatings(uid) : Promise.resolve({ data: [] }),
      uid ? API.myGroupJoins(uid) : Promise.resolve({ data: [] }),
      uid ? API.listProfiles({ limit: 100 }) : Promise.resolve({ data: [] })
    ]).then(function (res) {
      var real = (res[0].data || []).filter(function (t) { return !t.is_sample; });
      var seeded = (res[0].data || []).filter(function (t) { return t.is_sample; });
      var availability = res[1].data || [];
      var exceptions = res[2].data || [];
      var packages = res[3].data || [];
      var groups = res[4].data || [];
      var sessions = res[5].data || [];
      var ratedIds = (res[6].data || []).map(function (r) {
        return r.session_id;
      });
      var joins = {};
      (res[7].data || []).forEach(function (j) {
        joins[j.group_session_id] = j;
      });
      var names = {};
      (res[8].data || []).forEach(function (p) {
        names[p.id] = p.display_name;
      });
      real.forEach(function (t) { names[t.profile_id] = t.display_name; });
      if (state.profile) names[uid] = state.profile.display_name;
      function slotsFor(tutorId, duration) {
        return L.openSlots(
          availability.filter(function (a) { return a.tutor_id === tutorId; }),
          exceptions.filter(function (e) { return e.tutor_id === tutorId; }),
          sessions.filter(function (s) { return s.tutor_id === tutorId; }),
          null, { days: 14, durationMin: duration || 60 });
      }
      function packagesFor(tutorId) {
        return packages.filter(function (p) { return p.tutor_id === tutorId; });
      }
      view.innerHTML = '<div class="page">' +
        pageHead("Tutors & mentors", "Help from people who have been there",
          "See real open slots, book, and meet by the tutor's own link " +
          "or on campus. Honest rates, verified-credential badges only " +
          "after review, ratings only from completed sessions.") +
        '<div class="row row--between"><div class="field" style="flex:1">' +
        '<label class="label" for="t-q">Search subject or name</label>' +
        '<input class="input" id="t-q" placeholder="Calculus, Spanish, nursing…"></div>' +
        '<a class="btn btn--soft" href="#/earn">' +
        iconLabel("arrow-right", "Teach & earn") + "</a></div>" +
        '<section class="card pricing-card"><h2 class="card-title">' +
        "How tutor pricing works</h2>" +
        '<p class="small">Tutors set an hourly rate and optional ' +
        "bundle packs. ClassCircle's published commission is " +
        "<strong>10% on Free, 5% on Pro</strong> — tutors keep 90% " +
        "or 95%. Today every amount is a <strong>ledger entry " +
        "only: no money moves</strong> until payments launch, and " +
        "booking never asks for a card.</p></section>" +
        '<div class="section-head"><h2>Real tutors in your circle</h2></div>' +
        '<div class="grid grid--3" id="tutor-grid">' +
        (real.length ? real.map(function (t) {
            var next = slotsFor(t.profile_id)[0];
            return tutorCard(t, false,
              pricingHtml(t.rate_cents, packagesFor(t.profile_id),
                state.profile) +
              '<p class="small muted">' + icon("calendar", 14) + " " +
              (next ? "Next open slot: " + esc(fmtWhen(next.start))
                    : uid ? "No open slots in the next 14 days — " +
                        "you can still send a request."
                      : "Join free to see open slots.") + "</p>");
          }).join("")
          : emptyState("No real tutors yet — be the first",
              "List a subject you are great at. Free to list, you set the rate.",
              "earn", "Become a tutor")) +
        "</div>" +
        '<section class="section"><div class="section-head">' +
        "<h2>Group tutoring</h2>" +
        '<p class="muted">Small groups, one topic, a seat price ' +
        "shown up front. Capacity is enforced by the database.</p></div>" +
        (uid
          ? groups.length
            ? '<div class="grid grid--3">' + groups.map(function (g) {
                return groupCard(g, joins[g.id]);
              }).join("") + "</div>"
            : emptyState("No group sessions yet",
                "Tutors can create one from Teach & earn.",
                "earn", "Create a group session")
          : '<p class="muted">Join free to see and reserve group seats.</p>') +
        "</section>" +
        (uid ? sessionHistoryHtml(sessions, names, ratedIds) : "") +
        '<div class="section-head"><h2>Sample listings</h2>' +
        '<p class="muted">Labeled examples of how tutor cards look.</p></div>' +
        '<div class="grid grid--3" id="sample-grid">' +
        seeded.map(function (t) { return tutorCard(t, true); }).join("") +
        sample.slice(0, 6).map(function (t) { return tutorCard(t, true); }).join("") +
        '<div class="empty-state hidden" id="tutor-empty-note">' +
        '<div class="empty-title">No tutors for that yet</div>' +
        '<p class="empty-sub">Try a broader subject — math finds calculus and statistics tutors too — or teach it yourself and earn.</p>' +
        '<a class="btn btn--primary" href="#/earn">Teach &amp; earn</a></div></div>';
      subjectAC($("#t-q"));
      $("#t-q").addEventListener("input", function (e) {
        var q = e.target.value;
        var visible = 0;
        $all("#tutor-grid .tutor-card, #sample-grid .tutor-card")
          .forEach(function (c) {
            var show = L.textMatchesQuery(q, c.textContent);
            c.style.display = show ? "" : "none";
            if (show) visible++;
          });
        var note = $("#tutor-empty-note");
        if (note) note.classList.toggle("hidden", visible > 0);
      });
      $all("[data-ai-tutor]").forEach(function (b) {
        b.addEventListener("click", function () {
          var out = b.nextElementSibling;
          var reasons = [];
          if (state.profile && state.profile.subjects &&
              state.profile.subjects.indexOf(b.dataset.subject) !== -1)
            reasons.push("teaches " + b.dataset.subject +
              ", one of your subjects");
          if (b.dataset.languages)
            reasons.push("languages: " + b.dataset.languages);
          if (b.dataset.headline) reasons.push(b.dataset.headline);
          var fallback = AI.fallbackMatchExplanation(reasons, null);
          if (!state.session) {
            out.innerHTML = '<p class="small muted">' + esc(fallback) + "</p>";
            return;
          }
          b.disabled = true;
          out.innerHTML = '<p class="small muted">Circle AI is thinking…</p>';
          API.aiAsk({ mode: "match_explain",
            message: "Explain why this tutor may fit me and suggest a respectful first question.",
            context: { me: AI.profileContext(state.profile), tutor: {
              display_name: b.dataset.name, subject: b.dataset.subject,
              headline: b.dataset.headline, about: b.dataset.about,
              languages: b.dataset.languages }, ruleReasons: reasons }
          }).then(function (r) {
            b.disabled = false;
            out.innerHTML = '<div class="ai-answer ai-answer--inline">' +
              AI.formatAiText(r.error ? fallback : r.data.text) + "</div>";
          });
        });
      });
      $all("[data-session]").forEach(function (b) {
        b.addEventListener("click", function () {
          if (!requireAuth("tutors")) return;
          if (!state.profile) { go("onboarding"); return; }
          if (state.profile.id === b.dataset.tutor) {
            toast("That is your own listing.", "error"); return;
          }
          var packs = packagesFor(b.dataset.tutor);
          function openBooking(duration) {
            var slots = slotsFor(b.dataset.tutor, duration);
            modal('<div class="modal-head"><h3>Book ' +
              esc(b.dataset.name) + "</h3></div>" +
              '<p class="muted small">' + esc(b.dataset.subject) + " · " +
              (Number(b.dataset.rate)
                ? L.formatMoney(Number(b.dataset.rate)) + "/hour" : "Free") +
              ". Pick an open slot — the tutor confirms with a " +
              "meeting link or campus place. No payment is taken today.</p>" +
              '<div class="field"><label class="label" for="s-dur">' +
              'Length</label><select class="select" id="s-dur">' +
              [30, 60, 90].map(function (n) {
                return '<option value="' + n + '"' +
                  (n === duration ? " selected" : "") + ">" + n +
                  " min</option>";
              }).join("") + "</select></div>" +
              '<div class="field"><label class="label" for="s-slot">' +
              "Open slots (next 14 days)</label>" +
              (slots.length
                ? '<select class="select" id="s-slot">' + slots.map(
                    function (slot) {
                      return '<option value="' + esc(slot.start) +
                        '" data-availability="' +
                        esc(slot.availabilityId || "") + '">' +
                        esc(fmtWhen(slot.start)) + "</option>";
                    }).join("") + "</select>"
                : '<p class="small muted">No open slots — send a ' +
                  "request with a preferred time instead.</p>" +
                  '<input class="input" id="s-when" type="datetime-local">') +
              "</div>" +
              (packs.length
                ? '<div class="field"><label class="label" for="s-pack">' +
                  'Bundle pack (optional)</label><select class="select" id="s-pack">' +
                  '<option value="">Single session at hourly rate</option>' +
                  packs.map(function (p) {
                    return '<option value="' + p.id + '">' +
                      esc(p.title) + " — " + L.formatMoney(p.price_cents) +
                      " / " + p.sessions_count + " sessions</option>";
                  }).join("") + "</select></div>"
                : "") +
              '<div class="field"><label class="label" for="s-msg">' +
              "What do you need help with?</label>" +
              '<textarea class="textarea" id="s-msg" rows="3" ' +
              'maxlength="500" placeholder="Derivatives before Friday\'s quiz…">' +
              "</textarea></div>" +
              '<div class="row"><button class="btn btn--primary" id="s-send">' +
              (slots.length ? "Request this slot" : "Send request") +
              '</button><button class="btn btn--ghost" id="s-cancel">' +
              "Cancel</button></div>");
            $("#s-dur").addEventListener("change", function (e) {
              openBooking(Number(e.target.value));
            });
            $("#s-cancel").addEventListener("click", closeModal);
            $("#s-send").addEventListener("click", function () {
              var slotEl = $("#s-slot");
              var whenEl = $("#s-when");
              var packEl = $("#s-pack");
              API.requestSession({
                student_id: state.profile.id, tutor_id: b.dataset.tutor,
                listing_id: b.dataset.session, subject: b.dataset.subject,
                message: $("#s-msg").value || null,
                proposed_time: slotEl ? slotEl.value
                  : whenEl && whenEl.value
                    ? new Date(whenEl.value).toISOString() : null,
                availability_id: slotEl
                  ? slotEl.options[slotEl.selectedIndex]
                      .dataset.availability || null : null,
                package_id: packEl && packEl.value ? packEl.value : null,
                duration_min: Number($("#s-dur").value),
                rate_cents: Number(b.dataset.rate) || 0
              }).then(function (r2) {
                closeModal();
                if (r2.error) toast(L.authErrorMessage(r2.error), "error");
                else {
                  toast("Booking requested — the tutor confirms with " +
                    "a meeting place.", "success");
                  vTutors();
                }
              });
            });
          }
          openBooking(60);
        });
      });
      wireGroupActions(vTutors);
      var history = L.sessionHistory(sessions, uid, null, ratedIds);
      wireSessionActions(history.upcoming.concat(history.past), vTutors);
    });
  }

  /* ---------- guided college applications (v1.10) ---------- */
  function collegeById(id) {
    return ((DATA.colleges && DATA.colleges.colleges) || [])
      .filter(function (c) { return c.id === id; })[0] || null;
  }
  function collegeByName(name) {
    return ((DATA.colleges && DATA.colleges.colleges) || [])
      .filter(function (c) { return c.name.toLowerCase() === String(name || "").toLowerCase(); })[0] || null;
  }
  function money(cents) {
    return cents == null ? "—" : L.formatMoney(cents);
  }
  function feeEstimateCents(college) {
    var n = L.moneyBandMidpoint(college && (college.applicationFeeBand || college.feeBand));
    return n == null ? null : Math.round(n * 100);
  }
  function netEstimateCents(college) {
    var n = L.moneyBandMidpoint(college && college.netPriceBand);
    return n == null ? null : Math.round(n * 100);
  }
  function typicalDeadline(college) {
    var d = (college && college.deadlines) || {};
    return d.regular || d.rd || d.rolling || d.early || d.ea || d.ed || "";
  }
  function vApplications() {
    view.innerHTML = skeleton(3);
    var colleges = (DATA.colleges && DATA.colleges.colleges) || [];
    var majors = (DATA.majors && DATA.majors.majors) || [];
    var savedProfile = localGet("cc-apply-profile", {});
    if (!savedProfile.majors && state.profile && state.profile.subjects) {
      savedProfile.majors = state.profile.subjects;
    }
    var loadApps = state.profile ? API.myApplications(state.profile.id)
      : Promise.resolve({ data: localGet("cc-apps", []), error: null });
    function loadAllComponents(offset, acc) {
      return API.myApplicationComponents(state.profile.id,
        { limit: 100, offset: offset }).then(function (r) {
          if (r.error) return r;
          var rows = acc.concat(r.data || []);
          return (r.data || []).length === 100 && rows.length < 500
            ? loadAllComponents(offset + 100, rows)
            : { data: rows, error: null };
        });
    }
    var loadComponents = state.profile && API.myApplicationComponents
      ? loadAllComponents(0, [])
      : Promise.resolve({ data: [], error: null });
    var loadDocs = state.profile && API.myApplicationDocuments
      ? API.myApplicationDocuments(state.profile.id, { limit: 100, offset: 0 })
      : Promise.resolve({ data: [], error: null });
    /* v1.23: scholarship + recommender deadlines join this
       calendar (and the reminder center). */
    var loadSavedSch = state.profile && API.mySavedScholarships
      ? API.mySavedScholarships(state.profile.id)
      : Promise.resolve({ data: [], error: null });
    var loadRecs = state.profile && API.myRecommenders
      ? API.myRecommenders(state.profile.id)
      : Promise.resolve({ data: [], error: null });
    Promise.all([loadApps, loadComponents, loadDocs,
      loadSavedSch, loadRecs]).then(function (results) {
      var apps = L.sortApplications(results[0].data || []);
      var components = results[1].data || [];
      var documents = results[2].data || [];
      if (state.profile && results[1].error) components = [];
      if (state.profile && results[2].error) documents = [];
      var trackId = localGet("cc-track-college-id", null);
      var trackName = localGet("cc-track-college", null);
      var trackCollege = collegeById(trackId) || collegeByName(trackName);
      var summary = L.applicationCostSummary(apps);
      var calendar = L.admissionsCalendar(apps, components.concat(
        apps.reduce(function (all, a) {
          return all.concat((a.components || []).map(function (c) {
            return Object.assign({}, c, { application_id: a.id || a.college_name });
          }));
        }, [])), results[3].data || [], results[4].data || []);
      var upcoming = calendar.filter(function (e) { return L.daysUntil(e.date) >= -7; }).slice(0, 12);

      function componentsFor(app) {
        if (app.components && app.components.length) return app.components;
        return components.filter(function (c) { return c.application_id === app.id; });
      }
      function docsFor(app) {
        return documents.filter(function (d) { return d.application_id === app.id; });
      }
      function statusOptions(current) {
        return ["researching", "drafting", "ready", "submitted", "decision"].map(function (s) {
          return '<option value="' + s + '"' + (s === current ? " selected" : "") + ">" +
            L.applicationStatusLabel(s) + "</option>";
        }).join("");
      }
      function componentStatusOptions(current) {
        return ["todo", "drafting", "ready", "submitted", "waived"].map(function (s) {
          return '<option value="' + s + '"' + (s === current ? " selected" : "") + ">" +
            L.componentStatusLabel(s) + "</option>";
        }).join("");
      }
      function curatedCard(item) {
        var c = item.college;
        var already = apps.some(function (a) {
          return a.college_id === c.id || a.college_name === c.name;
        });
        return '<article class="card card--hover apply-fit-card">' +
          '<div class="row row--between"><span class="badge badge--' + item.category + '">' +
          item.category + '</span><span class="match-score-sm">' + item.score + ' fit</span></div>' +
          '<h3 class="card-title">' + esc(c.name) + '</h3>' +
          '<p class="small muted">' + esc(c.city) + (c.state ? ", " + esc(c.state) : "") +
          " · " + esc(c.type) + " · " + esc(c.size) + "</p>" +
          '<p class="small"><strong>Acceptance:</strong> ' + esc(c.acceptanceRateBand || c.acceptanceBand || "verify") +
          '<br><strong>Net price:</strong> ' + esc(c.netPriceBand || c.costBand || "verify") +
          '<br><strong>Apply via:</strong> ' + esc((c.applicationSystems || ["Direct"]).join(", ")) + "</p>" +
          '<ul class="reason-list">' + item.reasons.slice(0, 4).map(function (r) {
            return "<li>" + esc(r) + "</li>";
          }).join("") + "</ul>" + chips(c.strengths) +
          '<button class="btn ' + (already ? "btn--soft" : "btn--primary") +
          ' btn--sm btn--block" data-add-curated="' + esc(c.id) + '"' +
          (already ? " disabled" : "") + ">" +
          (already ? iconLabel("check", "On my list") : "Add to my list") + "</button></article>";
      }

      var journey = L.applicationJourney(apps, components);
      var nextStep = L.nextApplicationStep(apps, components);
      var deadlineGroups = L.groupDeadlines(upcoming);
      view.innerHTML = '<div class="page apply-page">' +
        pageHead("Your college applications", "One next step at a time.",
          L.personaOf(state.profile) === "high_school" || !state.profile
            ? "Find colleges, build your list, write essays, watch deadlines and money — calmly, in one place."
            : "Your " + L.applyLabel(state.profile).toLowerCase() +
              " applications — deadlines, essays and money in one calm place. " +
              "Turn paths on or off in your profile.") +
        '<section class="next-step card"><span class="match-ring" style="--p:' + journey.percent +
        '"><span class="match-score">' + journey.percent + '<small>% there</small></span></span>' +
        '<div style="flex:1"><p class="small muted">Your next step</p><h2>' + esc(nextStep.title) + '</h2>' +
        '<p class="muted">' + esc(nextStep.detail) + '</p>' +
        '<div class="journey-steps">' + journey.stages.map(function (st) {
          return '<span class="journey-step' + (st.done ? " journey-step--done" : "") + '">' +
            (st.done ? icon("check", 13) + " " : "") + esc(st.label) + '</span>';
        }).join('<span class="journey-arrow" aria-hidden="true">' + icon("arrow-right", 14) + '</span>') + '</div></div>' +
        '<button class="btn btn--primary btn--lg btn--glow" data-scroll-to="' + esc(nextStep.target) + '">' +
        esc(nextStep.action) + '</button></section>' +
        '<nav class="doors doors--apply" aria-label="Application doors">' +
        [["graduation-cap", "Find colleges", "colleges"], ["clipboard-list", "Build my list", "build-list"],
         ["pen-line", "Essays", "my-colleges"], ["alarm-clock", "Deadlines", "deadlines"],
         ["banknote", "Money & aid", "money"], ["trophy", "Scholarships & extras", "admissions"], ["check-circle", "Decide", "money"]].map(function (d) {
          return d[2] === "admissions"
            ? '<a class="door" href="#/admissions"><span class="door-icon" aria-hidden="true">' + icon(d[0], 22) +
              '</span><strong>' + d[1] + '</strong></a>'
            : d[2] === "colleges"
            ? '<a class="door" href="#/colleges"><span class="door-icon" aria-hidden="true">' + icon(d[0], 22) +
              '</span><strong>' + d[1] + '</strong></a>'
            : '<button class="door" data-scroll-to="' + d[2] + '"><span class="door-icon" aria-hidden="true">' +
              icon(d[0], 22) + '</span><strong>' + d[1] + '</strong></button>';
        }).join("") + '</nav>' +

        '<section class="apply-hero card" id="build-list"><div><h2>Build my list</h2>' +
        '<p class="muted">Tell us the basics once. Get a balanced list — reach, match and safety — with honest reasons. No recruiter spam, no fake admissions promises.</p></div>' +
        '<form id="curate-form" class="apply-profile-form">' +
        '<div class="grid grid--4">' +
        '<div class="field"><label class="label" for="ap-gpa">GPA (optional)</label><input class="input" id="ap-gpa" type="number" min="0" max="4.5" step="0.01" placeholder="3.6" value="' + esc(savedProfile.gpa || "") + '"></div>' +
        '<div class="field"><label class="label" for="ap-sat">SAT (optional)</label><input class="input" id="ap-sat" type="number" min="400" max="1600" step="10" placeholder="1320" value="' + esc(savedProfile.sat || "") + '"></div>' +
        '<div class="field"><label class="label" for="ap-budget">Yearly budget $</label><input class="input" id="ap-budget" type="number" min="0" step="1000" placeholder="25000" value="' + esc(savedProfile.budget || "") + '"></div>' +
        '<div class="field"><label class="label" for="ap-major">Major interest</label><select class="select" id="ap-major"><option value="">Any major</option>' +
        majors.map(function (m) {
          return '<option value="' + esc(m.name) + '"' +
            ((savedProfile.majors || []).indexOf(m.name) !== -1 ? " selected" : "") + ">" + esc(m.name) + "</option>";
        }).join("") + '</select></div>' +
        '<div class="field"><label class="label" for="ap-region">Preferred region</label><select class="select" id="ap-region"><option value="">Anywhere</option>' +
        ["South", "Northeast", "Midwest", "West"].map(function (r) {
          return '<option' + ((savedProfile.regions || []).indexOf(r) !== -1 ? " selected" : "") + ">" + r + "</option>";
        }).join("") + '</select></div>' +
        '<div class="field"><label class="label" for="ap-size">Campus size</label><select class="select" id="ap-size"><option value="">Any size</option>' +
        ["small", "medium", "large"].map(function (s) {
          return '<option value="' + s + '"' + (savedProfile.size === s ? " selected" : "") + ">" + s + "</option>";
        }).join("") + '</select></div>' +
        '<div class="field"><label class="label" for="ap-type">College type</label><select class="select" id="ap-type"><option value="">Any type</option>' +
        ["Public", "Private", "Community", "Liberal arts", "HBCU"].map(function (t) {
          return '<option' + (savedProfile.type === t ? " selected" : "") + ">" + t + "</option>";
        }).join("") + '</select></div>' +
        '<label class="check-row apply-check"><input type="checkbox" id="ap-firstgen"' +
        (savedProfile.firstGen ? " checked" : "") + "> First-generation student</label>" +
        '</div><button class="btn btn--primary btn--lg btn--glow" type="submit">Show my balanced list</button>' +
        '<p class="small muted">Bands are approximate guidance from public datasets — verify official figures before applying.</p></form>' +
        '<div id="curated-results"></div></section>' +

        '<section class="apply-summary grid grid--4">' +
        '<div class="card stat-card"><strong>' + apps.length + '</strong><span>colleges on my list</span></div>' +
        '<div class="card stat-card"><strong>' + money(summary.feeTotalCents) + '</strong><span>estimated fees' +
        (summary.waivedCount ? " · " + summary.waivedCount + " waived" : "") + '</span></div>' +
        '<div class="card stat-card"><strong>' + money(summary.averageNetPriceCents) + '</strong><span>average est. net price / yr</span></div>' +
        '<div class="card stat-card"><strong>' + upcoming.length + '</strong><span>deadlines coming up</span></div></section>' +

        '<section class="section apply-section" id="my-colleges"><div class="section-head"><div><h2>My colleges</h2>' +
        '<p class="muted">One card per college: what is done, what is next, and your private documents. You submit on each college’s official portal — we keep you calm and ready.</p></div></div>' +
        '<div class="section-head"><div>' +
        '<p class="muted">' + (state.profile ? "Synced to your account. Documents are private to you." :
          "Saved on this device. Join free to sync and use the private document vault.") + '</p></div>' +
        '<a class="btn btn--soft" href="#/colleges">Browse ' + colleges.length + ' colleges</a></div>' +
        '<form class="card form-card" id="app-form"><div class="grid grid--4">' +
        '<div class="field"><label class="label" for="a-name">College</label>' +
        '<input class="input" id="a-name" list="college-list" required value="' + esc(trackCollege ? trackCollege.name : "") + '">' +
        '<datalist id="college-list">' + collegeNames().map(function (n) {
          return '<option value="' + esc(n) + '">';
        }).join("") + '</datalist></div>' +
        '<div class="field"><label class="label" for="a-deadline">Deadline</label><input class="input" id="a-deadline" type="date"></div>' +
        '<div class="field"><label class="label" for="a-round">Round</label><select class="select" id="a-round">' +
        '<option value="regular">Regular</option><option value="early">Early</option><option value="ea">Early Action</option>' +
        '<option value="ed">Early Decision</option><option value="rea">Restrictive Early</option><option value="rolling">Rolling</option><option value="transfer">Transfer</option></select></div>' +
        '<div class="field"><label class="label">&nbsp;</label><button class="btn btn--primary btn--block" type="submit">Add this college</button></div>' +
        '</div></form><div class="stack" id="app-list">' +
        (apps.length ? apps.map(function (a, i) {
          var college = collegeById(a.college_id) || collegeByName(a.college_name);
          var comps = componentsFor(a);
          var pct = comps.length ? L.componentProgress(comps) :
            Math.round(appSteps(a).filter(Boolean).length / L.APP_STEPS.length * 100);
          var days = a.deadline ? L.daysUntil(a.deadline) : null;
          var urg = L.deadlineUrgency(days);
          return '<article class="card application-card" data-app-card="' + i + '">' +
            '<div class="row row--between row--top"><div><h3 class="card-title">' + esc(a.college_name) + '</h3>' +
            '<p class="small muted">' + esc(a.application_system || (college && (college.applicationSystems || []).join(", ")) || "Official portal") +
            " · " + esc(L.plainRound(a.round)) +
            (a.deadline ? " · due " + esc(a.deadline) : typicalDeadline(college) ? " · typical deadline " + esc(typicalDeadline(college)) + " (verify)" : " · set your deadline") +
            '</p></div>' +
            (days != null ? '<span class="countdown' + (["soon", "today", "overdue"].indexOf(urg) !== -1 ? " countdown--soon" : "") + '">' +
              (days < 0 ? Math.abs(days) + "d overdue" : days === 0 ? "Due today" : days + " days left") + "</span>" : "") +
            '</div><span class="badge status-chip">' + esc(L.applicationStatusLabel(a.status || "researching")) + '</span>' +
            '<div class="progress"><div class="progress-bar" style="--w:' + pct + '%"></div></div>' +
            '<p class="small muted">' + pct + '% ready — ' + esc(L.applicationStatusLabel(a.status || "researching")) + '</p>' +
            '<div class="grid grid--4 apply-controls">' +
            '<div class="field"><label class="label">Status</label><select class="select" data-app-status="' + i + '">' + statusOptions(a.status || "researching") + '</select></div>' +
            '<div class="field"><label class="label">Deadline</label><input class="input" type="date" data-app-deadline="' + i + '" value="' + esc(a.deadline || "") + '"></div>' +
            '<div class="field"><label class="label">Fee $</label><input class="input" type="number" min="0" step="1" data-app-fee="' + i + '" value="' + esc(a.fee_cents != null ? a.fee_cents / 100 : "") + '"></div>' +
            '<label class="check-row apply-check"><input type="checkbox" data-app-waiver="' + i + '"' + (a.fee_waiver ? " checked" : "") + "> Fee waiver</label>" +
            '</div>' +
            '<div class="field"><label class="label">Notes</label><textarea class="textarea apply-notes" data-app-notes="' + i + '" placeholder="Essay angle, recommender names, portal login reminder (never passwords)…">' + esc(a.notes || "") + '</textarea></div>' +
            '<details class="apply-details" open><summary>What this college needs (' + comps.length + ')</summary>' +
            (comps.length ? '<div class="component-list">' + comps.map(function (c, j) {
              return '<div class="component-row"><div><strong>' + esc(c.title) + '</strong>' +
                '<p class="small muted">' + esc(c.kind.replace(/_/g, " ")) +
                (c.due_date ? " · due " + esc(c.due_date) : "") + '</p></div>' +
                '<select class="select component-status" data-component-status="' + i + ':' + j + '" aria-label="Status for ' + esc(c.title) + '">' +
                componentStatusOptions(c.status || "todo") + '</select></div>';
            }).join("") + '</div>' :
              '<p class="muted">Nothing listed yet.</p><button class="btn btn--soft btn--sm" data-generate-components="' + i + '">Show me what they need</button>') +
            '<form class="row apply-add-component" data-add-component="' + i + '">' +
            '<input class="input" name="title" placeholder="Add something — e.g. Interview prep" required>' +
            '<button class="btn btn--ghost btn--sm" type="submit">Add</button></form></details>' +
            '<details class="apply-details"><summary>' + icon("sparkles", 16) + ' Essay coach — feedback, never ghostwriting</summary>' +
            '<div class="stack stack--sm"><p class="small muted">Paste your own draft. Circle AI gives structure, clarity, voice and prompt-fit feedback — it will not write or rewrite your essay. Check each college\'s AI policy; your ideas and final words must be yours.</p>' +
            '<div class="field"><label class="label">Essay prompt</label><input class="input" data-essay-prompt="' + i + '" placeholder="Paste the prompt here"></div>' +
            '<div class="field"><label class="label">Your draft</label><textarea class="textarea" data-essay-draft="' + i + '" rows="7" maxlength="12000" placeholder="Paste your draft here — only sent when you tap Get feedback"></textarea></div>' +
            '<button class="btn btn--soft btn--sm" data-essay-coach="' + i + '">Get essay feedback</button>' +
            '<div class="ai-inline" data-essay-out="' + i + '" aria-live="polite"></div></div></details>' +
            '<details class="apply-details"><summary>Private documents (' + docsFor(a).length + ')</summary>' +
            (state.profile ? '<div class="stack stack--sm">' +
              (docsFor(a).length ? docsFor(a).map(function (d) {
                return '<div class="row row--between document-row"><span class="icon-line">' + icon("file-text", 16) + esc(d.file_name) +
                  ' <span class="small muted">' + esc(d.document_kind || "document") + '</span></span>' +
                  '<span class="row"><button class="btn btn--ghost btn--sm" data-download-doc="' + esc(d.id) + '">Download</button>' +
                  '<button class="btn btn--ghost btn--sm" data-delete-doc="' + esc(d.id) + '">Delete</button></span></div>';
              }).join("") : '<p class="muted">No documents yet. Essay drafts, resume and transcript copies stay private.</p>') +
              '<form class="row" data-upload-doc="' + i + '"><select class="select" name="kind">' +
              '<option value="essay">Essay draft</option><option value="resume">Resume</option>' +
              '<option value="transcript">Transcript copy</option><option value="recommendation">Recommendation</option>' +
              '<option value="other">Other</option></select>' +
              '<input class="input" type="file" name="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.docx" required>' +
              '<button class="btn btn--soft btn--sm" type="submit">Upload privately</button></form>' +
              '<p class="small muted">PDF/image/text/Word · max 10 MB · only your account can access these files.</p></div>'
              : '<p class="muted">Join free to upload documents into your private vault. Guests never upload files.</p>') +
            '</details>' +
            '<div class="row"><button class="btn btn--soft btn--sm" data-save-app="' + i + '">Save</button>' +
            '<button class="btn btn--ghost btn--sm" data-del-app="' + i + '">Remove</button></div></article>';
        }).join("") : emptyState("No applications yet", "Curate a balanced list above, or add your first college — future you says thanks.")) +
        '</div></section>' +

        '<section class="section apply-section" id="deadlines"><div class="section-head"><div><h2>Deadlines</h2>' +
        '<p class="muted">Simple and calm: what needs you this week, this month, and later.</p></div>' +
        '<a class="btn btn--soft" href="#/ai?mode=deadline_plan&auto=1">' + iconLabel("sparkles", "Plan my week with AI") + '</a></div>' +
        (upcoming.length ? [["overdue", "Needs you now"], ["thisWeek", "This week"],
          ["thisMonth", "This month"], ["later", "Later"]].map(function (g) {
          var items = deadlineGroups[g[0]];
          if (!items.length) return "";
          return '<h3 class="door-group">' + g[1] + '</h3><div class="stack stack--sm">' + items.map(function (e) {
            var d = L.daysUntil(e.date);
            return '<div class="deadline-item"><span class="date-chip">' + esc(e.date.slice(5)) + '</span>' +
              '<div style="flex:1"><strong>' + esc(e.title) + '</strong><p class="small muted">' +
              esc(e.kind.replace(/_/g, " ")) + " · " + esc(e.kind === "scholarship" ? L.savedScholarshipStatusLabel(e.status) : e.kind === "recommendation" ? L.recommenderStatusLabel(e.status) : L.componentStatusLabel(e.status)) + '</p></div>' +
              '<span class="countdown' + (d <= 7 ? " countdown--soon" : "") + '">' +
              (d < 0 ? Math.abs(d) + "d overdue" : d === 0 ? "Today" : d + " days") + '</span></div>';
          }).join("") + '</div>';
        }).join("") : emptyState("No deadlines yet", "Add a college above and its deadlines line up here — this week, this month, later.")) +
        '</section>' +

        '<section class="section apply-section" id="money"><div class="section-head"><div><h2>Money &amp; aid</h2>' +
        '<p class="muted">Know the real cost before you fall in love with a sticker price.</p></div></div>' +
        '<div class="grid grid--3">' +
        '<div class="card"><h3 class="card-title">Application fees</h3><p class="muted">Estimated total <strong>' +
          money(summary.feeTotalCents) + '</strong>' + (summary.waivedCount ? " · " + summary.waivedCount + " waived" : "") +
          '. Many colleges waive fees for low-income students — ask your counselor, it is normal and free to ask.</p></div>' +
        '<div class="card"><h3 class="card-title">Real yearly cost</h3><p class="muted">Average estimated net price on your list: <strong>' +
          money(summary.averageNetPriceCents) + '</strong>. Net price is what families like yours actually pay after aid — compare that, not tuition.</p></div>' +
        '<div class="card"><h3 class="card-title">Aid forms</h3><p class="muted">FAFSA opens the door to federal aid; some colleges also want the CSS Profile. ' +
          'File early, keep copies in your private documents, and confirm each college’s aid deadline on its official site.</p></div>' +
        '</div><div class="row"><a class="btn btn--soft btn--sm" href="#/admissions?tab=cost">Net-price calculator</a>' +
        '<a class="btn btn--soft btn--sm" href="#/admissions?tab=scholarships">Find scholarships</a>' +
        '<a class="btn btn--soft btn--sm" href="#/admissions?tab=aid">Compare aid offers</a></div>' +
        '<p class="small muted">Estimates are guidance from public bands — always confirm fees, aid and deadlines on the official college site. ClassCircle prepares you; you submit on the official portal.</p></section>' +

        '<section class="section apply-section"><div class="section-head"><div><h2>What you will study</h2>' +
        '<p class="muted">Curious what a major actually looks like, semester by semester? Peek before you pick.</p></div>' +
        '<a class="btn btn--soft" href="#/courses">See what you will study</a></div></section>' +
        '</div>';

      localSet("cc-track-college", null);
      localSet("cc-track-college-id", null);

      function persistLocal() { localSet("cc-apps", apps); }
      function appPayload(app) {
        return { id: app.id || undefined, profile_id: state.profile.id,
          college_id: app.college_id || null, college_name: app.college_name,
          deadline: app.deadline || null, round: app.round || "regular",
          checklist: app.checklist || {}, status: app.status || "researching",
          application_system: app.application_system || null, notes: app.notes || null,
          fee_cents: app.fee_cents == null ? null : app.fee_cents,
          fee_waiver: !!app.fee_waiver,
          estimated_net_price_cents: app.estimated_net_price_cents == null ? null : app.estimated_net_price_cents };
      }
      function persistApp(app) {
        if (!state.profile) { persistLocal(); return Promise.resolve({ data: app, error: null }); }
        return API.saveApplication(appPayload(app));
      }
      function createComponents(app, college) {
        var generated = L.applicationComponentsFor(college || {}, { deadline: app.deadline || null });
        if (!state.profile) {
          app.components = generated;
          persistLocal();
          return Promise.resolve({ error: null });
        }
        return generated.reduce(function (chain, c) {
          return chain.then(function () {
            return API.saveApplicationComponent(Object.assign({}, c, {
              application_id: app.id, profile_id: state.profile.id
            }));
          });
        }, Promise.resolve());
      }
      function addCollege(college, round) {
        if (!college) return;
        if (!L.canAddApplication(apps.length, state.profile)) {
          toast("Free tracks up to 5 colleges — Pro removes the limit.", "error");
          go("pricing"); return;
        }
        if (apps.some(function (a) { return a.college_id === college.id || a.college_name === college.name; })) {
          toast(college.name + " is already on your list."); return;
        }
        var app = { college_id: college.id, college_name: college.name, deadline: null,
          round: round || "regular", checklist: {}, status: "researching",
          application_system: (college.applicationSystems || [])[0] || null,
          notes: typicalDeadline(college) ? "Typical deadline: " + typicalDeadline(college) + " — verify official date." : null,
          fee_cents: feeEstimateCents(college), fee_waiver: false,
          estimated_net_price_cents: netEstimateCents(college), components: [] };
        persistApp(app).then(function (r) {
          if (r.error) { toast(L.authErrorMessage(r.error), "error"); return; }
          var saved = state.profile ? r.data : app;
          if (!state.profile) apps.push(app);
          return createComponents(saved, college).then(function () {
            toast(college.name + " added with its checklist.", "success");
            vApplications();
          });
        });
      }
      function renderCurated(profile) {
        var curated = L.curateCollegeList(profile, colleges, 4);
        $("#curated-results").innerHTML = ["reach", "match", "safety"].map(function (cat) {
          return '<div class="curated-group"><h3>' + cat.charAt(0).toUpperCase() + cat.slice(1) +
            ' <span class="small muted">(' + curated[cat].length + ')</span></h3>' +
            (curated[cat].length ? '<div class="grid grid--2">' + curated[cat].map(curatedCard).join("") + "</div>"
              : '<p class="muted">No strong ' + cat + ' fits with these preferences — loosen budget or region.</p>') + "</div>";
        }).join("");
        $all("[data-add-curated]").forEach(function (b) {
          b.addEventListener("click", function () { addCollege(collegeById(b.dataset.addCurated)); });
        });
      }
      if (Object.keys(savedProfile).length) renderCurated(savedProfile);
      $("#curate-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var major = $("#ap-major").value;
        var profile = { gpa: Number($("#ap-gpa").value) || null,
          sat: Number($("#ap-sat").value) || null,
          budget: Number($("#ap-budget").value) || null,
          majors: major ? [major] : [], regions: $("#ap-region").value ? [$("#ap-region").value] : [],
          size: $("#ap-size").value || null, type: $("#ap-type").value || null,
          firstGen: $("#ap-firstgen").checked };
        localSet("cc-apply-profile", profile);
        renderCurated(profile);
        $("#curated-results").scrollIntoView({ behavior: "smooth", block: "start" });
      });
      $all("[data-scroll-to]").forEach(function (b) { b.addEventListener("click", function () {
        var el = document.getElementById(b.dataset.scrollTo);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }); });
      collegeAC($("#a-name"));
    $("#app-form").addEventListener("submit", function (e) {
        e.preventDefault();
        if (!L.canAddApplication(apps.length, state.profile)) {
          toast("Free tracks up to 5 colleges — Pro removes the limit.", "error");
          go("pricing"); return;
        }
        var name = $("#a-name").value.trim();
        var college = collegeByName(name) || { id: null, name: name, applicationSystems: [] };
        var app = { college_id: college.id, college_name: name,
          deadline: $("#a-deadline").value || null, round: $("#a-round").value,
          checklist: {}, status: "researching",
          application_system: (college.applicationSystems || [])[0] || null,
          fee_cents: feeEstimateCents(college), fee_waiver: false,
          estimated_net_price_cents: netEstimateCents(college), components: [] };
        persistApp(app).then(function (r) {
          if (r.error) { toast(L.authErrorMessage(r.error), "error"); return; }
          var saved = state.profile ? r.data : app;
          if (!state.profile) apps.push(app);
          return createComponents(saved, college).then(function () {
            toast("College added — here is what they need.", "success"); vApplications();
          });
        });
      });
      function readCollegeCard(i) {
        var app = apps[i];
        app.status = $("[data-app-status='" + i + "']").value;
        app.deadline = $("[data-app-deadline='" + i + "']").value || null;
        var fee = $("[data-app-fee='" + i + "']").value;
        app.fee_cents = fee === "" ? null : Math.round(Number(fee) * 100);
        app.fee_waiver = $("[data-app-waiver='" + i + "']").checked;
        app.notes = $("[data-app-notes='" + i + "']").value || null;
        return app;
      }
      $all("[data-save-app]").forEach(function (b) { b.addEventListener("click", function () {
        var app = readCollegeCard(Number(b.dataset.saveApp));
        persistApp(app).then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error");
          else { toast("Saved.", "success"); vApplications(); }
        });
      }); });
      $all("[data-del-app]").forEach(function (b) { b.addEventListener("click", function () {
        var app = apps[Number(b.dataset.delApp)];
        if (state.profile && app.id) {
          docsFor(app).reduce(function (chain, doc) {
            return chain.then(function () { return API.deleteApplicationDocumentFile(doc); });
          }, Promise.resolve()).then(function () {
            return API.deleteApplication(app.id);
          }).then(vApplications);
        }
        else { apps.splice(Number(b.dataset.delApp), 1); persistLocal(); vApplications(); }
      }); });
      $all("[data-generate-components]").forEach(function (b) { b.addEventListener("click", function () {
        var app = apps[Number(b.dataset.generateComponents)];
        createComponents(app, collegeById(app.college_id) || collegeByName(app.college_name))
          .then(vApplications);
      }); });
      $all("[data-component-status]").forEach(function (sel) { sel.addEventListener("change", function () {
        var parts = sel.dataset.componentStatus.split(":");
        var app = apps[Number(parts[0])];
        var comps = componentsFor(app);
        var comp = comps[Number(parts[1])];
        comp.status = sel.value;
        if (!state.profile) { app.components = comps; persistLocal(); vApplications(); return; }
        API.saveApplicationComponent(comp).then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error"); else vApplications();
        });
      }); });
      $all("[data-add-component]").forEach(function (form) { form.addEventListener("submit", function (e) {
        e.preventDefault();
        var app = apps[Number(form.dataset.addComponent)];
        var comp = { kind: "other", title: form.title.value.trim(), status: "todo",
          due_date: app.deadline || null, sort_order: 90 };
        if (!comp.title) return;
        if (!state.profile) {
          app.components = componentsFor(app).concat(comp); persistLocal(); vApplications(); return;
        }
        API.saveApplicationComponent(Object.assign({}, comp, {
          application_id: app.id, profile_id: state.profile.id
        })).then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error"); else vApplications();
        });
      }); });
      $all("[data-essay-coach]").forEach(function (b) { b.addEventListener("click", function () {
        var i = Number(b.dataset.essayCoach);
        var app = apps[i];
        var prompt = $("[data-essay-prompt='" + i + "']").value.trim();
        var draft = $("[data-essay-draft='" + i + "']").value.trim();
        var out = $("[data-essay-out='" + i + "']");
        if (!requireAuth("apply")) return;
        if (!draft) { toast("Paste your draft first — Circle AI coaches your words, it does not invent them."); return; }
        b.disabled = true; out.innerHTML = '<p class="small muted">Circle AI is reading for structure, clarity and voice…</p>';
        API.aiAsk({ mode: "essay_coach",
          message: "Coach this essay draft. Prompt: " + (prompt || "(not supplied)") +
            "\n\nMy draft:\n" + draft,
          context: { college: app.college_name, applicationSystem: app.application_system,
            round: app.round, deadline: app.deadline,
            profile: AI.profileContext(state.profile) }
        }).then(function (r) {
          b.disabled = false;
          out.innerHTML = r.error
            ? '<div class="banner banner--warn">' + esc(r.error.message) + '</div>'
            : '<div class="ai-answer">' + AI.formatAiText(r.data.text) + '</div>';
        });
      }); });
      $all("[data-upload-doc]").forEach(function (form) { form.addEventListener("submit", function (e) {
        e.preventDefault();
        var app = apps[Number(form.dataset.uploadDoc)];
        var file = form.file.files[0];
        if (!file) return;
        API.uploadApplicationDocument(state.profile.id, file, {
          application_id: app.id, document_kind: form.kind.value
        }).then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error");
          else { toast("Document saved privately.", "success"); vApplications(); }
        });
      }); });
      $all("[data-download-doc]").forEach(function (b) { b.addEventListener("click", function () {
        var doc = documents.filter(function (d) { return String(d.id) === b.dataset.downloadDoc; })[0];
        API.downloadApplicationDocument(doc).then(function (r) {
          var url = r.data && (r.data.signedUrl || r.data.signedURL || r.data.url);
          if (r.error || !url) toast(L.authErrorMessage(r.error || "Download unavailable"), "error");
          else window.open(url, "_blank", "noopener");
        });
      }); });
      $all("[data-delete-doc]").forEach(function (b) { b.addEventListener("click", function () {
        var doc = documents.filter(function (d) { return String(d.id) === b.dataset.deleteDoc; })[0];
        API.deleteApplicationDocumentFile(doc).then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error"); else vApplications();
        });
      }); });
    });
  }

  /* ---------- admissions extras (v1.23, pillar 7 complete) ----------
     Scholarships + eligibility matching, net-price calculator,
     interview prep, resume builder, recommendation tracker and
     aid-offer comparison. Persona rule matches Apply: high
     schoolers always; college students only via an opt-in path
     (transfer / grad school / scholarships). Income band and
     eligibility inputs stay in this browser only. */
  var interviewTimer = null;
  function stopInterviewTimer() {
    if (interviewTimer) { clearInterval(interviewTimer);
      interviewTimer = null; }
  }
  var ADMISSIONS_TABS = [
    { id: "scholarships", label: "Scholarships", icon: "trophy" },
    { id: "cost", label: "Cost calculator", icon: "banknote" },
    { id: "interview", label: "Interview prep", icon: "mic" },
    { id: "resume", label: "Resume", icon: "file-text" },
    { id: "recommenders", label: "Recommenders", icon: "pen-line" },
    { id: "aid", label: "Aid offers", icon: "wallet" }
  ];
  function vAdmissions(params) {
    params = params || {};
    if (!state.profile) {
      view.innerHTML = '<div class="page">' +
        pageHead("Admissions extras", "Finish your profile first",
          "Scholarships, cost, interviews, resume, recommenders " +
          "and aid offers live with your applications.") +
        '<a class="btn btn--primary" href="#/onboarding">' +
        "Finish profile</a></div>";
      return;
    }
    var tab = ADMISSIONS_TABS.some(function (t) {
      return t.id === params.tab; }) ? params.tab : "scholarships";
    var uid = state.profile.id;
    var colleges = (DATA.colleges && DATA.colleges.colleges) || [];
    var majors = (DATA.majors && DATA.majors.majors) || [];
    var dataset = DATA.scholarships || {};
    var scholarships = dataset.scholarships || [];
    /* Eligibility inputs: device-only, seeded from the Apply
       profile the student already filled in. */
    var applyProfile = localGet("cc-apply-profile", {});
    var elig = localGet("cc-admissions-profile", null) || {
      level: L.personaOf(state.profile) === "high_school"
        ? "high_school" : "college",
      gpa: applyProfile.gpa || "", state: "",
      major: (applyProfile.majors || [])[0] || "",
      firstGen: !!applyProfile.firstGen, incomeBand: ""
    };
    view.innerHTML = skeleton(3);
    Promise.all([
      API.myApplications(uid), API.mySavedScholarships(uid),
      API.myInterviewPractice(uid), API.myResumes(uid),
      API.myRecommenders(uid), API.myAidOffers(uid)
    ]).then(function (res) {
      var D = {
        apps: res[0].data || [], saved: res[1].data || [],
        practice: res[2].data || [], resumes: res[3].data || [],
        recommenders: res[4].data || [], offers: res[5].data || [],
        failed: res.some(function (r) { return r.error; })
      };
      render(D);
    }).catch(function () {
      view.innerHTML = '<div class="page">' +
        pageHead("Admissions extras", "Could not load just now",
          "Your records are safe — try again in a moment.") +
        '<a class="btn btn--primary" href="#/admissions">' +
        "Try again</a></div>";
    });

    function fail(r) {
      toast((r && r.error && r.error.message) ||
        "That did not save. Try again.", "error");
    }
    function reload(nextTab) {
      vAdmissions({ tab: nextTab || tab });
    }
    function dollars(centsValue) { return money(centsValue); }
    function dollarsPlain(n) {
      return n == null ? "—" : "$" + Number(n).toLocaleString("en-US");
    }
    function savedFor(id) {
      return D_saved.filter(function (s) {
        return s.scholarship_id === id; })[0] || null;
    }
    var D_saved = [];

    function render(D) {
      D_saved = D.saved;
      var calendar = L.admissionsCalendar(D.apps, [], D.saved,
        D.recommenders).filter(function (e) {
          return L.daysUntil(e.date) >= -7; }).slice(0, 5);
      view.innerHTML = '<div class="page admissions-page">' +
        pageHead("Admissions extras",
          "Money, interviews and the people who vouch for you.",
          "Scholarships matched to you, honest cost estimates, " +
          "interview practice, a clean resume, recommender " +
          "tracking and aid-offer comparison — next to your " +
          "applications, never instead of the official portals.") +
        (D.failed ? '<div class="banner banner--warn">' +
          icon("alert-circle", 16) +
          "<span>Some of your records could not load. What you " +
          "see may be incomplete — refresh in a moment.</span></div>"
          : "") +
        '<nav class="segmented admissions-tabs" role="tablist" ' +
        'aria-label="Admissions extras">' +
        ADMISSIONS_TABS.map(function (t) {
          return '<button type="button" role="tab" data-adm-tab="' +
            t.id + '"' + (t.id === tab ? ' class="active" ' +
            'aria-selected="true"' : ' aria-selected="false"') +
            ">" + iconLabel(t.icon, t.label, 15) + "</button>";
        }).join("") + "</nav>" +
        (calendar.length && tab === "scholarships"
          ? '<section class="card"><h2 class="card-title">' +
            icon("alarm-clock", 18) +
            " Coming up across admissions</h2>" +
            '<div class="stack stack--sm">' +
            calendar.map(function (e) {
              var d = L.daysUntil(e.date);
              return '<div class="deadline-item">' +
                '<span class="date-chip">' + esc(e.date.slice(5)) +
                '</span><div style="flex:1"><strong>' +
                esc(e.title) + '</strong><p class="small muted">' +
                esc(e.kind.replace(/_/g, " ")) + "</p></div>" +
                '<span class="countdown' +
                (d <= 7 ? " countdown--soon" : "") + '">' +
                (d < 0 ? Math.abs(d) + "d overdue"
                  : d === 0 ? "Today" : d + " days") +
                "</span></div>";
            }).join("") + "</div>" +
            '<p class="small muted">These also appear in your ' +
            '<a href="#/apply">application deadlines</a> and ' +
            'reminder center.</p></section>' : "") +
        '<div id="adm-body"></div></div>';
      $all("[data-adm-tab]").forEach(function (b) {
        b.addEventListener("click", function () {
          go("admissions?tab=" + b.dataset.admTab);
        });
      });
      ({ scholarships: renderScholarships, cost: renderCost,
         interview: renderInterview, resume: renderResume,
         recommenders: renderRecommenders, aid: renderAid
       })[tab](D);
    }

    /* ---------- 1. scholarships ---------- */
    function renderScholarships(D) {
      var body = $("#adm-body");
      var states = Array.from(new Set(colleges.map(function (c) {
        return c.state; }).filter(Boolean))).sort();
      var filters = { query: "", level: elig.level || "",
        state: elig.state || "", major: elig.major || "",
        basis: "", firstGenOnly: false };
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("target", 18) + " Match scholarships to you</h2>" +
        '<p class="muted">Tell us the basics once. Matching is ' +
        "guidance from typical published rules — the official " +
        "program site decides eligibility. Your income band is " +
        "optional and <strong>stays on this device</strong>; it " +
        "is never sent to our servers.</p>" +
        '<form id="elig-form"><div class="grid grid--4">' +
        '<div class="field"><label class="label" for="el-level">' +
        'I am a</label><select class="select" id="el-level">' +
        L.SCHOLARSHIP_LEVELS.map(function (l) {
          return '<option value="' + l.id + '"' +
            (elig.level === l.id ? " selected" : "") + ">" +
            esc(l.label) + "</option>"; }).join("") +
        "</select></div>" +
        '<div class="field"><label class="label" for="el-gpa">' +
        'GPA (optional)</label><input class="input" id="el-gpa" ' +
        'type="number" min="0" max="4.5" step="0.01" ' +
        'placeholder="3.6" value="' + esc(elig.gpa || "") +
        '"></div>' +
        '<div class="field"><label class="label" for="el-state">' +
        'Home state</label><select class="select" id="el-state">' +
        '<option value="">Any / not set</option>' +
        states.map(function (s) {
          return "<option" + (elig.state === s ? " selected" : "") +
            ">" + esc(s) + "</option>"; }).join("") +
        "</select></div>" +
        '<div class="field"><label class="label" for="el-major">' +
        'Major</label><select class="select" id="el-major">' +
        '<option value="">Any major</option>' +
        majors.map(function (m) {
          return "<option" +
            (elig.major === m.name ? " selected" : "") + ">" +
            esc(m.name) + "</option>"; }).join("") +
        "</select></div>" +
        '<div class="field"><label class="label" for="el-income">' +
        "Family income band (optional, device-only)</label>" +
        '<select class="select" id="el-income">' +
        '<option value="">Prefer not to say</option>' +
        L.INCOME_BANDS.map(function (b) {
          return '<option value="' + b.id + '"' +
            (elig.incomeBand === b.id ? " selected" : "") + ">" +
            esc(b.label) + "</option>"; }).join("") +
        "</select></div>" +
        '<label class="check-row apply-check">' +
        '<input type="checkbox" id="el-firstgen"' +
        (elig.firstGen ? " checked" : "") +
        "> First-generation student</label>" +
        "</div>" +
        '<button class="btn btn--primary" type="submit">' +
        "Update my matches</button></form></section>" +

        '<section class="card filter-bar"><div class="grid grid--4">' +
        '<div class="field"><label class="label" for="sch-q">' +
        'Search</label><input class="input" id="sch-q" ' +
        'type="search" placeholder="Gates, engineering, Georgia…">' +
        "</div>" +
        '<div class="field"><label class="label" for="sch-basis">' +
        'Basis</label><select class="select" id="sch-basis">' +
        '<option value="">Need or merit</option>' +
        L.SCHOLARSHIP_BASES.map(function (b) {
          return '<option value="' + b.id + '">' + esc(b.label) +
            "</option>"; }).join("") + "</select></div>" +
        '<label class="check-row apply-check">' +
        '<input type="checkbox" id="sch-firstgen"> ' +
        "First-generation focus only</label>" +
        "</div>" +
        '<p class="small muted" id="sch-count"></p></section>' +
        '<div class="grid grid--2" id="sch-grid"></div>' +

        '<section class="section"><div class="section-head"><div>' +
        "<h2>My scholarship tracker</h2>" +
        '<p class="muted">Save programs, set the deadline YOU ' +
        "verified on the official site, and they join your " +
        "application deadlines and reminders.</p></div></div>" +
        '<div class="stack" id="sch-saved"></div></section>' +
        '<p class="small muted">' +
        esc(L.freshnessLabel(dataset.freshness || {})) +
        " · dataset v" + esc(dataset.version || "?") + ". " +
        esc(dataset.note || "") + "</p>";

      function matchProfile() {
        return { level: elig.level,
          gpa: Number(elig.gpa) || null, state: elig.state || null,
          major: elig.major || null, firstGen: !!elig.firstGen,
          incomeBand: elig.incomeBand || null };
      }
      function card(item) {
        var s = item.scholarship;
        var saved = savedFor(s.id);
        var fitLabel = { likely: "Likely fit", check: "Check rules",
          unlikely: "Probably not" }[item.fit];
        return '<article class="card card--hover">' +
          '<div class="row row--between"><span class="badge">' +
          esc(fitLabel) + ' · ' + item.score + ' match</span>' +
          '<span class="small muted">' +
          esc(L.SCHOLARSHIP_BASES.filter(function (b) {
            return b.id === s.basis; })[0].label) +
          (s.firstGen === "preferred" ? " · first-gen focus" : "") +
          "</span></div>" +
          '<h3 class="card-title">' + esc(s.name) + "</h3>" +
          '<p class="small muted">' + esc(s.sponsor) + " · " +
          esc((s.levels || []).join(", ").replace(/_/g, " ")) +
          ((s.states || ["any"])[0] !== "any"
            ? " · " + esc(s.states.join("/")) + " only" : "") +
          "</p>" +
          '<p class="muted">' + esc(s.summary) + "</p>" +
          '<p class="small"><strong>Amount (typical):</strong> ' +
          esc(s.amountLabel) + "<br><strong>Deadline (typical):" +
          "</strong> " + esc(s.deadlineLabel) +
          (s.minGpaTypical != null
            ? "<br><strong>Typical GPA minimum:</strong> " +
              s.minGpaTypical : "") + "</p>" +
          '<ul class="reason-list">' +
          item.reasons.slice(0, 3).map(function (r) {
            return "<li>" + esc(r) + "</li>"; }).join("") +
          item.blockers.map(function (r) {
            return '<li class="reason-blocker">' + esc(r) +
              "</li>"; }).join("") + "</ul>" +
          '<div class="row">' +
          '<button class="btn ' + (saved ? "btn--soft"
            : "btn--primary") + ' btn--sm" data-save-sch="' +
          esc(s.id) + '"' + (saved ? " disabled" : "") + ">" +
          (saved ? iconLabel("check", "Tracking")
            : "Save & track") + "</button>" +
          '<a class="btn btn--ghost btn--sm" href="' +
          esc(s.officialUrl) + '" target="_blank" ' +
          'rel="noopener noreferrer">Official site ' +
          icon("arrow-right", 13) + "</a></div>" +
          '<p class="small muted">Verify amount, eligibility ' +
          "and deadline on the official site before applying. " +
          "Never pay anyone to apply.</p></article>";
      }
      function draw() {
        var list = L.filterScholarships(scholarships, filters);
        var ranked = L.rankScholarships(matchProfile(), list);
        $("#sch-count").textContent = ranked.length +
          " programs · ranked by fit for your profile · " +
          "amounts/deadlines are typical labels, verify official";
        $("#sch-grid").innerHTML = ranked.map(card).join("") ||
          emptyState("No programs match those filters",
            "Loosen a filter — national programs and your state " +
            "programs are all in the full list.");
        $all("[data-save-sch]").forEach(function (b) {
          b.addEventListener("click", function () {
            var s = scholarships.filter(function (x) {
              return x.id === b.dataset.saveSch; })[0];
            API.saveSavedScholarship({ profile_id: uid,
              scholarship_id: s.id, scholarship_name: s.name,
              status: "saved", deadline: null,
              amount_label: s.amountLabel,
              official_url: s.officialUrl, notes: null
            }).then(function (r) {
              if (r.error) fail(r);
              else { toast(s.name + " saved — set your verified " +
                "deadline below.", "success"); reload("scholarships"); }
            });
          });
        });
      }
      function drawSaved() {
        $("#sch-saved").innerHTML = D.saved.length
          ? D.saved.map(function (s, i) {
              var d = s.deadline ? L.daysUntil(s.deadline) : null;
              return '<article class="card"><div class="row ' +
                'row--between row--top"><div><h3 class="card-title">' +
                esc(s.scholarship_name) + '</h3><p class="small ' +
                'muted">' + esc(s.amount_label || "") + "</p></div>" +
                (d != null ? '<span class="countdown' +
                  (d <= 14 ? " countdown--soon" : "") + '">' +
                  (d < 0 ? Math.abs(d) + "d overdue"
                    : d === 0 ? "Due today" : d + " days left") +
                  "</span>" : "") + "</div>" +
                '<div class="grid grid--4 apply-controls">' +
                '<div class="field"><label class="label">Status' +
                '</label><select class="select" data-sch-status="' +
                i + '">' + L.SAVED_SCHOLARSHIP_STATUSES.map(
                  function (st) {
                    return '<option value="' + st.id + '"' +
                      (st.id === s.status ? " selected" : "") + ">" +
                      esc(st.label) + "</option>"; }).join("") +
                "</select></div>" +
                '<div class="field"><label class="label">Deadline ' +
                'you verified</label><input class="input" ' +
                'type="date" data-sch-deadline="' + i + '" value="' +
                esc(s.deadline || "") + '"></div>' +
                '<div class="field"><label class="label">Notes' +
                '</label><input class="input" data-sch-notes="' + i +
                '" value="' + esc(s.notes || "") +
                '" placeholder="Essay angle, documents…"></div>' +
                '<div class="field"><label class="label">&nbsp;' +
                '</label><span class="row">' +
                '<button class="btn btn--soft btn--sm" ' +
                'data-sch-save="' + i + '">Save</button>' +
                '<button class="btn btn--ghost btn--sm" ' +
                'data-sch-del="' + i + '">Remove</button>' +
                (s.official_url
                  ? '<a class="btn btn--ghost btn--sm" href="' +
                    esc(s.official_url) + '" target="_blank" ' +
                    'rel="noopener noreferrer">Official</a>' : "") +
                "</span></div></div></article>";
            }).join("")
          : emptyState("Nothing tracked yet",
              "Save a program above and its deadline joins your " +
              "application calendar and reminders.");
        $all("[data-sch-save]").forEach(function (b) {
          b.addEventListener("click", function () {
            var i = Number(b.dataset.schSave);
            var s = D.saved[i];
            var row = Object.assign({}, s, {
              status: $("[data-sch-status='" + i + "']").value,
              deadline: $("[data-sch-deadline='" + i + "']").value ||
                null,
              notes: $("[data-sch-notes='" + i + "']").value || null
            });
            var v = L.validateSavedScholarship(row);
            if (!v.ok) { toast(Object.values(v.errors)[0], "error");
              return; }
            API.saveSavedScholarship(row).then(function (r) {
              if (r.error) fail(r);
              else { toast("Saved.", "success");
                reload("scholarships"); }
            });
          });
        });
        $all("[data-sch-del]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.deleteSavedScholarship(
              D.saved[Number(b.dataset.schDel)].id)
              .then(function (r) {
                if (r.error) fail(r); else reload("scholarships");
              });
          });
        });
      }
      $("#elig-form").addEventListener("submit", function (e) {
        e.preventDefault();
        elig = { level: $("#el-level").value,
          gpa: $("#el-gpa").value, state: $("#el-state").value,
          major: $("#el-major").value,
          firstGen: $("#el-firstgen").checked,
          incomeBand: $("#el-income").value };
        localSet("cc-admissions-profile", elig);
        filters.level = elig.level; filters.state = elig.state;
        filters.major = elig.major;
        draw();
        toast("Matches updated.", "success");
      });
      $("#sch-q").addEventListener("input", function () {
        filters.query = this.value; draw(); });
      $("#sch-basis").addEventListener("change", function () {
        filters.basis = this.value; draw(); });
      $("#sch-firstgen").addEventListener("change", function () {
        filters.firstGenOnly = this.checked; draw(); });
      draw(); drawSaved();
    }

    /* ---------- 2. tuition / net-price calculator ---------- */
    function renderCost(D) {
      var body = $("#adm-body");
      var savedIds = localGet("cc-saved-colleges", []);
      var compareIds = {};
      D.apps.forEach(function (a) {
        if (a.college_id) compareIds[a.college_id] = true; });
      savedIds.forEach(function (id) { compareIds[id] = true; });
      var income = elig.incomeBand || "";
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("banknote", 18) + " Sticker price vs estimated net " +
        "price</h2>" +
        '<p class="muted">Sticker tuition is not what most ' +
        "families pay. This calculator estimates a net-price " +
        "range from each college's cost bands" +
        (income ? " for your income band" : "") +
        " — an <strong>estimate for comparing colleges, not an " +
        "offer</strong>. The college's own net price calculator " +
        "and your real aid letter are the truth.</p>" +
        '<div class="grid grid--4">' +
        '<div class="field"><label class="label" for="cost-income">' +
        "Family income band (optional, device-only)</label>" +
        '<select class="select" id="cost-income">' +
        '<option value="">Prefer not to say</option>' +
        L.INCOME_BANDS.map(function (b) {
          return '<option value="' + b.id + '"' +
            (income === b.id ? " selected" : "") + ">" +
            esc(b.label) + "</option>"; }).join("") +
        "</select></div>" +
        '<div class="field"><label class="label" for="cost-college">' +
        'Add a college to compare</label><input class="input" ' +
        'id="cost-college" list="cost-college-list" ' +
        'placeholder="Start typing a college name">' +
        '<datalist id="cost-college-list">' +
        collegeNames().map(function (n) {
          return '<option value="' + esc(n) + '">'; }).join("") +
        "</datalist></div>" +
        '<div class="field"><label class="label">&nbsp;</label>' +
        '<button class="btn btn--primary btn--block" ' +
        'id="cost-add" type="button">Add to comparison</button>' +
        "</div></div>" +
        '<p class="small muted">Your application list and saved ' +
        "colleges are compared automatically. Four-year totals " +
        "assume costs rise 3% a year.</p></section>" +
        '<div id="cost-table"></div>' +
        '<section class="card"><h2 class="card-title">' +
        icon("wallet", 18) + " Fee waivers, plainly</h2>" +
        '<ul class="reason-list" id="cost-waivers"></ul></section>';

      function draw() {
        var list = colleges.filter(function (c) {
          return compareIds[c.id]; });
        var rows = L.compareNetPrice(list, income || null);
        $("#cost-table").innerHTML = rows.length
          ? '<section class="card"><div class="table-wrap">' +
            '<table class="matrix"><thead><tr><th>College</th>' +
            "<th>Sticker tuition band</th>" +
            "<th>Estimated net / yr</th><th>4-year estimate</th>" +
            "<th>Application fee</th><th></th></tr></thead>" +
            "<tbody>" + rows.map(function (r) {
              return "<tr><td><strong>" + esc(r.collegeName) +
                '</strong><br><span class="small muted">net band ' +
                esc(r.netBandLabel) + "</span></td><td>" +
                esc(r.stickerBandLabel) + "<br>" +
                '<span class="small muted">mid ' +
                dollarsPlain(r.stickerMid) + "</span></td><td>" +
                "<strong>" + dollarsPlain(r.estNetLow) + "–" +
                dollarsPlain(r.estNetHigh) + "</strong><br>" +
                '<span class="small muted">mid ' +
                dollarsPlain(r.estNetMid) + " · " +
                esc(r.incomeLabel) + "</span></td><td>" +
                dollarsPlain(r.fourYearLow) + "–" +
                dollarsPlain(r.fourYearHigh) + "<br>" +
                '<span class="small muted">mid ' +
                dollarsPlain(r.fourYearMid) + "</span></td><td>" +
                esc(r.applicationFeeBand) + "<br>" +
                '<span class="small muted">waiver: ' +
                esc(r.feeWaiver) + "</span></td>" +
                '<td><button class="btn btn--ghost btn--sm" ' +
                'data-cost-remove="' + esc(r.collegeId) +
                '">Remove</button></td></tr>';
            }).join("") + "</tbody></table></div>" +
            '<p class="small muted">' + esc(rows[0].method) +
            "</p></section>"
          : emptyState("No colleges to compare yet",
              "Add colleges above, save colleges, or build your " +
              "application list — then compare real estimated " +
              "cost side by side.", "colleges", "Explore colleges");
        var first = list[0] || {};
        $("#cost-waivers").innerHTML = L.feeWaiverGuidance(
          { incomeBand: income || null, firstGen: !!elig.firstGen },
          first).map(function (g) {
            return "<li>" + esc(g) + "</li>"; }).join("");
        $all("[data-cost-remove]").forEach(function (b) {
          b.addEventListener("click", function () {
            delete compareIds[b.dataset.costRemove]; draw();
          });
        });
      }
      $("#cost-income").addEventListener("change", function () {
        income = this.value;
        elig.incomeBand = income;
        localSet("cc-admissions-profile", elig);
        draw();
      });
      collegeAC($("#cost-college"));
      $("#cost-add").addEventListener("click", function () {
        var c = collegeByName($("#cost-college").value.trim());
        if (!c) { toast("Pick a college from the list.", "error");
          return; }
        compareIds[c.id] = true;
        $("#cost-college").value = "";
        draw();
      });
      draw();
    }

    /* ---------- 3. interview prep ---------- */
    function renderInterview(D) {
      var body = $("#adm-body");
      var current = L.INTERVIEW_QUESTIONS[0];
      var startedAt = null, elapsed = 0;
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("mic", 18) + " Practice out loud, then type it</h2>" +
        '<p class="muted">Pick a question, start the timer, ' +
        "answer out loud, then type what you said. Self-review " +
        "checks structure honestly. Circle AI feedback coaches " +
        "your words — it will not script answers to memorize.</p>" +
        '<div class="grid grid--4">' +
        '<div class="field"><label class="label" for="iv-cat">' +
        'Category</label><select class="select" id="iv-cat">' +
        '<option value="">All categories</option>' +
        L.INTERVIEW_CATEGORIES.map(function (c) {
          return '<option value="' + c.id + '">' + esc(c.label) +
            "</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="iv-college">' +
        'College (optional)</label><input class="input" ' +
        'id="iv-college" list="iv-college-list" ' +
        'placeholder="College you are preparing for">' +
        '<datalist id="iv-college-list">' +
        collegeNames().map(function (n) {
          return '<option value="' + esc(n) + '">'; }).join("") +
        "</datalist></div></div>" +
        '<div class="stack stack--sm" id="iv-questions"></div>' +
        "</section>" +
        '<section class="card" id="iv-practice"></section>' +
        '<section class="card" id="iv-notes"></section>' +
        '<section class="section"><div class="section-head"><div>' +
        "<h2>Saved practice</h2>" +
        '<p class="muted">Your attempts, private to you.</p>' +
        '</div></div><div class="stack" id="iv-saved"></div>' +
        "</section>";

      function drawQuestions() {
        var cat = $("#iv-cat").value;
        $("#iv-questions").innerHTML =
          L.interviewQuestions(cat || null).map(function (q) {
            return '<button type="button" class="list-item ' +
              'iv-question' + (q.id === current.id
                ? " iv-question--active" : "") +
              '" data-iv-q="' + esc(q.id) + '"><span><strong>' +
              esc(q.question) + '</strong><br><span class="small ' +
              'muted">' + esc(q.tip) + " · aim " +
              Math.round(q.seconds / 60 * 10) / 10 +
              " min</span></span></button>";
          }).join("");
        $all("[data-iv-q]").forEach(function (b) {
          b.addEventListener("click", function () {
            current = L.INTERVIEW_QUESTIONS.filter(function (q) {
              return q.id === b.dataset.ivQ; })[0];
            stopInterviewTimer(); elapsed = 0; startedAt = null;
            drawQuestions(); drawPractice();
          });
        });
      }
      function drawNotes() {
        var c = collegeByName($("#iv-college").value.trim());
        $("#iv-notes").innerHTML = '<h2 class="card-title">' +
          icon("school", 18) + " Prep notes" +
          (c ? " for " + esc(c.name) : "") + "</h2>" +
          '<ul class="reason-list">' +
          L.collegeInterviewNotes(c || {}).map(function (n) {
            return "<li>" + esc(n) + "</li>"; }).join("") + "</ul>";
      }
      function drawPractice() {
        $("#iv-practice").innerHTML =
          '<h2 class="card-title">' + esc(current.question) +
          "</h2>" +
          '<p class="muted">' + esc(current.tip) + "</p>" +
          '<div class="row"><span class="countdown" ' +
          'id="iv-timer">0:00</span>' +
          '<button class="btn btn--soft btn--sm" id="iv-start" ' +
          'type="button">Start timer</button>' +
          '<button class="btn btn--ghost btn--sm" id="iv-stop" ' +
          'type="button">Stop</button>' +
          '<span class="small muted">Aim: about ' +
          Math.round(current.seconds / 60 * 10) / 10 +
          " minutes</span></div>" +
          '<div class="field"><label class="label" ' +
          'for="iv-answer">Your answer, as you said it</label>' +
          '<textarea class="textarea" id="iv-answer" rows="7" ' +
          'maxlength="6000" placeholder="Type your practice ' +
          'answer here"></textarea></div>' +
          '<div class="row">' +
          '<button class="btn btn--primary btn--sm" ' +
          'id="iv-review" type="button">Self-review</button>' +
          '<button class="btn btn--soft btn--sm" id="iv-ai" ' +
          'type="button">' + iconLabel("sparkles",
            "AI feedback", 14) + "</button>" +
          '<button class="btn btn--ghost btn--sm" id="iv-save" ' +
          'type="button">Save attempt</button></div>' +
          '<div id="iv-out" aria-live="polite"></div>';
        function fmt(sec) {
          return Math.floor(sec / 60) + ":" +
            ("0" + (sec % 60)).slice(-2);
        }
        $("#iv-start").addEventListener("click", function () {
          stopInterviewTimer();
          startedAt = Date.now() - elapsed * 1000;
          interviewTimer = setInterval(function () {
            elapsed = Math.floor((Date.now() - startedAt) / 1000);
            var el = $("#iv-timer");
            if (!el) { stopInterviewTimer(); return; }
            el.textContent = fmt(elapsed);
            el.classList.toggle("countdown--soon",
              elapsed > current.seconds);
          }, 500);
        });
        $("#iv-stop").addEventListener("click", function () {
          stopInterviewTimer();
        });
        function answer() { return $("#iv-answer").value.trim(); }
        function reviewHtml() {
          var r = L.interviewSelfReview(answer(), elapsed || null);
          return '<div class="stack stack--sm"><p><strong>' +
            r.ready + " of " + r.total + " checks</strong> · " +
            r.words + ' words</p><ul class="reason-list">' +
            r.checks.map(function (c) {
              return "<li>" + icon(c.ok ? "check-circle" : "info",
                14) + " <strong>" + esc(c.label) + "</strong> — " +
                esc(c.hint) + "</li>"; }).join("") + "</ul></div>";
        }
        $("#iv-review").addEventListener("click", function () {
          if (!answer()) { toast("Type your answer first.");
            return; }
          $("#iv-out").innerHTML = reviewHtml();
        });
        $("#iv-ai").addEventListener("click", function () {
          if (!answer()) { toast("Type your answer first.");
            return; }
          var btn = this;
          btn.disabled = true;
          $("#iv-out").innerHTML = reviewHtml() +
            '<p class="small muted">Circle AI is reading your ' +
            "practice answer…</p>";
          API.aiAsk({ mode: "interview_coach",
            message: "Interview question: " + current.question +
              "\n\nMy practice answer:\n" + answer(),
            context: { college: $("#iv-college").value.trim() ||
                null,
              profile: AI.profileContext(state.profile) }
          }).then(function (r) {
            btn.disabled = false;
            $("#iv-out").innerHTML = reviewHtml() + (r.error
              ? '<div class="banner banner--warn">' +
                esc(r.error.message) + "</div>"
              : '<div class="ai-answer">' +
                AI.formatAiText(r.data.text) + "</div>");
            if (!r.error) {
              var saveBtn = $("#iv-save");
              if (saveBtn) saveBtn.dataset.aiFeedback =
                r.data.text;
            }
          });
        });
        $("#iv-save").addEventListener("click", function () {
          var row = { profile_id: uid, question_id: current.id,
            question: current.question,
            college_name: $("#iv-college").value.trim() || null,
            answer: answer(), seconds_used: elapsed || null,
            self_review: L.interviewSelfReview(answer(),
              elapsed || null),
            ai_feedback: this.dataset.aiFeedback || null };
          var v = L.validateInterviewPractice(row);
          if (!v.ok) { toast(Object.values(v.errors)[0], "error");
            return; }
          API.saveInterviewPractice(row).then(function (r) {
            if (r.error) fail(r);
            else { toast("Practice saved.", "success");
              reload("interview"); }
          });
        });
      }
      function drawSaved() {
        $("#iv-saved").innerHTML = D.practice.length
          ? D.practice.map(function (p, i) {
              var r = p.self_review || {};
              return '<article class="card"><div class="row ' +
                'row--between"><h3 class="card-title">' +
                esc(p.question) + '</h3><span class="small muted">' +
                esc(String(p.created_at || "").slice(0, 10)) +
                (p.college_name ? " · " + esc(p.college_name) : "") +
                (p.seconds_used ? " · " + p.seconds_used + "s" : "") +
                (r.total ? " · " + r.ready + "/" + r.total +
                  " checks" : "") + "</span></div>" +
                '<p class="muted">' + esc(p.answer) + "</p>" +
                (p.ai_feedback ? '<details class="apply-details">' +
                  "<summary>AI feedback</summary>" +
                  '<div class="ai-answer">' +
                  AI.formatAiText(p.ai_feedback) +
                  "</div></details>" : "") +
                '<button class="btn btn--ghost btn--sm" ' +
                'data-iv-del="' + i + '">Delete</button></article>';
            }).join("")
          : emptyState("No saved practice yet",
              "One timed answer a day beats a panicked night " +
              "before the interview.");
        $all("[data-iv-del]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.deleteInterviewPractice(
              D.practice[Number(b.dataset.ivDel)].id)
              .then(function (r) {
                if (r.error) fail(r); else reload("interview");
              });
          });
        });
      }
      $("#iv-cat").addEventListener("change", drawQuestions);
      $("#iv-college").addEventListener("input", drawNotes);
      collegeAC($("#iv-college"));
      drawQuestions(); drawPractice(); drawNotes(); drawSaved();
    }

    /* ---------- 4. resume builder ---------- */
    function renderResume(D) {
      var body = $("#adm-body");
      var editing = D.resumes.filter(function (r) {
        return r.is_primary; })[0] || D.resumes[0] || null;
      var content = L.cleanResume(editing ? editing.content : {
        name: state.profile.display_name || "" });
      var sectionMeta = [
        { id: "education", label: "Education",
          hint: "School, graduation year, GPA if strong, relevant coursework" },
        { id: "activities", label: "Activities",
          hint: "Clubs, teams, faith/community roles — depth over list length" },
        { id: "awards", label: "Awards & honors", hint: "Name, level, year" },
        { id: "experience", label: "Experience",
          hint: "Work, volunteering, caregiving, projects — paid or not" }
      ];
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("file-text", 18) + " Your student resume</h2>" +
        '<p class="muted">One clean page for applications, ' +
        "scholarships, recommenders and (later) internships. " +
        "Saved versions stay private. Print or save as PDF " +
        "from your browser.</p>" +
        '<div class="grid grid--4">' +
        '<div class="field"><label class="label" for="rs-version">' +
        'Saved versions</label><select class="select" ' +
        'id="rs-version"><option value="">New version…</option>' +
        D.resumes.map(function (r) {
          return '<option value="' + esc(r.id) + '"' +
            (editing && r.id === editing.id ? " selected" : "") +
            ">" + esc(r.title) + (r.is_primary ? " (primary)" : "") +
            "</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="rs-title">' +
        'Version name</label><input class="input" id="rs-title" ' +
        'value="' + esc(editing ? editing.title
          : "College applications") + '"></div>' +
        '<div class="field"><label class="label" for="rs-template">' +
        'Template</label><select class="select" id="rs-template">' +
        L.RESUME_TEMPLATES.map(function (t) {
          return '<option value="' + t.id + '"' +
            (editing && editing.template === t.id ? " selected" : "") +
            ">" + esc(t.label) + "</option>"; }).join("") +
        "</select></div>" +
        '<div class="field"><label class="label">Completeness' +
        '</label><p id="rs-complete"></p></div></div>' +
        '<div class="grid grid--4">' +
        '<div class="field"><label class="label" for="rs-name">' +
        'Full name</label><input class="input" id="rs-name" ' +
        'value="' + esc(content.name) + '"></div>' +
        '<div class="field"><label class="label" for="rs-headline">' +
        'Headline</label><input class="input" id="rs-headline" ' +
        'placeholder="Senior · robotics captain · future engineer" ' +
        'value="' + esc(content.headline) + '"></div>' +
        '<div class="field"><label class="label" for="rs-email">' +
        'Email</label><input class="input" id="rs-email" ' +
        'type="email" value="' + esc(content.email) + '"></div>' +
        '<div class="field"><label class="label" for="rs-city">' +
        'City, state</label><input class="input" id="rs-city" ' +
        'value="' + esc(content.city) + '"></div></div>' +
        sectionMeta.map(function (sec) {
          return '<h3>' + esc(sec.label) + '</h3>' +
            '<p class="small muted">' + esc(sec.hint) +
            ". One entry per line: Title | Organization | Dates " +
            "| Detail</p>" +
            '<div class="field"><textarea class="textarea" ' +
            'id="rs-' + sec.id + '" rows="4" placeholder="' +
            esc(sec.id === "education"
              ? "Riverside High School | Class of 2027 | 2023–2027 | GPA 3.8, AP Calculus"
              : "Robotics Club Captain | Riverside HS | 2025–present | Led 14 students to state finals") +
            '">' + esc(content[sec.id].map(function (r) {
              return [r.title, r.org, r.dates, r.detail]
                .filter(Boolean).join(" | ");
            }).join("\n")) + "</textarea></div>";
        }).join("") +
        '<h3>Skills</h3><p class="small muted">Comma-separated: ' +
        "languages, tools, instruments, certifications.</p>" +
        '<div class="field"><input class="input" id="rs-skills" ' +
        'placeholder="Python, Spanish (fluent), CPR certified" ' +
        'value="' + esc(content.skills.join(", ")) + '"></div>' +
        '<div class="row">' +
        '<button class="btn btn--primary btn--sm" id="rs-save" ' +
        'type="button">Save version</button>' +
        '<button class="btn btn--soft btn--sm" id="rs-primary" ' +
        'type="button">Save as primary</button>' +
        '<button class="btn btn--soft btn--sm" id="rs-print" ' +
        'type="button">Print / PDF</button>' +
        '<button class="btn btn--ghost btn--sm" id="rs-copy" ' +
        'type="button">Copy plain text</button>' +
        (editing ? '<button class="btn btn--ghost btn--sm" ' +
          'id="rs-delete" type="button">Delete version</button>'
          : "") + "</div></section>" +
        '<section class="card resume-preview-card">' +
        '<h2 class="card-title">Preview</h2>' +
        '<div id="rs-preview"></div></section>';

      function readContent() {
        var out = { name: $("#rs-name").value,
          headline: $("#rs-headline").value,
          email: $("#rs-email").value, city: $("#rs-city").value,
          skills: $("#rs-skills").value.split(",")
            .map(function (s) { return s.trim(); }).filter(Boolean) };
        sectionMeta.forEach(function (sec) {
          out[sec.id] = $("#rs-" + sec.id).value.split("\n")
            .map(function (line) { return line.trim(); })
            .filter(Boolean).map(function (line) {
              var parts = line.split("|").map(function (p) {
                return p.trim(); });
              return { title: parts[0] || "", org: parts[1] || "",
                dates: parts[2] || "",
                detail: parts.slice(3).join(" | ") };
            });
        });
        return L.cleanResume(out);
      }
      function preview() {
        var c = readContent();
        var template = $("#rs-template").value;
        var comp = L.resumeCompleteness(c);
        $("#rs-complete").innerHTML = "<strong>" + comp.percent +
          "%</strong>" + (comp.done < comp.total
            ? " · add: " + comp.parts.filter(function (p) {
                return !p.done; }).map(function (p) {
                  return esc(p.label); }).join(", ")
            : " · complete");
        var titles = { education: "Education",
          activities: "Activities", awards: "Awards & honors",
          experience: "Experience", skills: "Skills" };
        $("#rs-preview").innerHTML =
          '<article class="resume-print resume--' +
          esc(template) + '"><h2>' +
          esc(c.name || "Your name") + "</h2>" +
          (c.headline ? '<p class="resume-headline">' +
            esc(c.headline) + "</p>" : "") +
          '<p class="resume-contact">' +
          esc([c.email, c.city].filter(Boolean).join(" · ")) +
          "</p>" +
          L.RESUME_SECTIONS.map(function (sec) {
            if (!c[sec].length) return "";
            if (sec === "skills")
              return "<h3>" + titles[sec] + "</h3><p>" +
                esc(c.skills.join(", ")) + "</p>";
            return "<h3>" + titles[sec] + "</h3>" +
              c[sec].map(function (r) {
                return '<div class="resume-entry"><div class="row ' +
                  'row--between"><strong>' + esc(r.title) +
                  (r.org ? " — " + esc(r.org) : "") +
                  '</strong><span>' + esc(r.dates) +
                  "</span></div>" +
                  (r.detail ? "<p>" + esc(r.detail) + "</p>" : "") +
                  "</div>";
              }).join("");
          }).join("") + "</article>";
      }
      function save(primary) {
        var row = { profile_id: uid,
          title: $("#rs-title").value.trim(),
          template: $("#rs-template").value,
          content: readContent(), is_primary: !!primary };
        var versionId = $("#rs-version").value;
        if (versionId && !primary) row.id = versionId;
        if (versionId && primary) row.id = versionId;
        var v = L.validateResume(row);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error");
          return; }
        row.content = v.content;
        function write() {
          API.saveResume(row).then(function (r) {
            if (r.error) fail(r);
            else { toast("Resume saved.", "success");
              reload("resume"); }
          });
        }
        if (primary) {
          /* One primary only (unique index): clear the old one. */
          var old = D.resumes.filter(function (r) {
            return r.is_primary && r.id !== row.id; })[0];
          if (old) {
            API.saveResume(Object.assign({}, old,
              { is_primary: false })).then(write);
            return;
          }
        }
        write();
      }
      $("#rs-version").addEventListener("change", function () {
        var r = D.resumes.filter(function (x) {
          return x.id === this.value; })[0];
        editing = r || null;
        content = L.cleanResume(r ? r.content : {
          name: state.profile.display_name || "" });
        renderResume(D);
      }.bind($("#rs-version")));
      $all("#adm-body input, #adm-body textarea, #rs-template")
        .forEach(function (el) {
          el.addEventListener("input", preview);
          el.addEventListener("change", preview);
        });
      $("#rs-save").addEventListener("click", function () {
        save(false); });
      $("#rs-primary").addEventListener("click", function () {
        save(true); });
      $("#rs-print").addEventListener("click", function () {
        preview();
        document.body.classList.add("printing-resume");
        window.print();
        setTimeout(function () {
          document.body.classList.remove("printing-resume");
        }, 500);
      });
      $("#rs-copy").addEventListener("click", function () {
        var text = L.resumePlainText(readContent());
        if (navigator.clipboard) {
          navigator.clipboard.writeText(text).then(function () {
            toast("Resume copied as plain text.", "success");
          });
        } else toast(text);
      });
      var del = $("#rs-delete");
      if (del) del.addEventListener("click", function () {
        API.deleteResume(editing.id).then(function (r) {
          if (r.error) fail(r); else reload("resume");
        });
      });
      preview();
    }

    /* ---------- 5. recommendation tracker ---------- */
    function renderRecommenders(D) {
      var body = $("#adm-body");
      var appDeadlines = D.apps.filter(function (a) {
        return a.deadline; }).map(function (a) {
          return a.college_name + " (" + a.deadline + ")"; });
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("pen-line", 18) + " Who is vouching for you?</h2>" +
        '<p class="muted">Ask early, make it easy, thank ' +
        "properly. Deadlines here join your application calendar " +
        "and reminders." +
        (appDeadlines.length ? " Your college deadlines: " +
          esc(appDeadlines.join(" · ")) + "." : "") + "</p>" +
        '<form id="rec-form"><div class="grid grid--4">' +
        '<div class="field"><label class="label" for="rec-name">' +
        'Recommender name</label><input class="input" ' +
        'id="rec-name" required placeholder="Ms. Johnson"></div>' +
        '<div class="field"><label class="label" for="rec-role">' +
        'Role / subject</label><input class="input" id="rec-role" ' +
        'placeholder="AP English teacher"></div>' +
        '<div class="field"><label class="label" for="rec-email">' +
        'Email (optional, private)</label><input class="input" ' +
        'id="rec-email" type="email"></div>' +
        '<div class="field"><label class="label" ' +
        'for="rec-deadline">Earliest deadline</label>' +
        '<input class="input" id="rec-deadline" type="date"></div>' +
        '<div class="field"><label class="label" ' +
        'for="rec-colleges">Colleges (comma-separated)</label>' +
        '<input class="input" id="rec-colleges" placeholder="' +
        esc(D.apps.map(function (a) {
          return a.college_name; }).join(", ")) + '"></div>' +
        '<div class="field"><label class="label">&nbsp;</label>' +
        '<button class="btn btn--primary btn--block" ' +
        'type="submit">Add recommender</button></div>' +
        "</div></form></section>" +
        '<div class="stack" id="rec-list"></div>';

      function draw() {
        $("#rec-list").innerHTML = D.recommenders.length
          ? D.recommenders.map(function (r, i) {
              var step = L.recommenderNextStep(r);
              var d = r.deadline ? L.daysUntil(r.deadline) : null;
              return '<article class="card"><div class="row ' +
                'row--between row--top"><div><h3 class="card-title">' +
                esc(r.name) + '</h3><p class="small muted">' +
                esc(r.role || "") +
                ((r.colleges || []).length
                  ? " · " + esc(r.colleges.join(", ")) : "") +
                "</p></div>" +
                '<span class="badge">' +
                esc(L.recommenderStatusLabel(r.status)) + "</span>" +
                "</div>" +
                '<p><strong>Next:</strong> ' + esc(step.action) +
                '</p><p class="muted">' + esc(step.detail) + "</p>" +
                '<div class="grid grid--4 apply-controls">' +
                '<div class="field"><label class="label">Status' +
                '</label><select class="select" data-rec-status="' +
                i + '">' + L.RECOMMENDER_STATUSES.map(function (s) {
                  return '<option value="' + s.id + '"' +
                    (s.id === r.status ? " selected" : "") + ">" +
                    esc(s.label) + "</option>"; }).join("") +
                "</select></div>" +
                '<div class="field"><label class="label">Asked on' +
                '</label><input class="input" type="date" ' +
                'data-rec-asked="' + i + '" value="' +
                esc(r.asked_on || "") + '"></div>' +
                '<div class="field"><label class="label">Remind on' +
                '</label><input class="input" type="date" ' +
                'data-rec-remind="' + i + '" value="' +
                esc(r.remind_on || "") + '"></div>' +
                '<div class="field"><label class="label">Deadline' +
                (d != null ? " (" + (d < 0 ? Math.abs(d) +
                  "d overdue" : d + " days") + ")" : "") +
                '</label><input class="input" type="date" ' +
                'data-rec-deadline="' + i + '" value="' +
                esc(r.deadline || "") + '"></div></div>' +
                '<div class="row">' +
                '<button class="btn btn--soft btn--sm" ' +
                'data-rec-save="' + i + '">Save</button>' +
                '<button class="btn btn--ghost btn--sm" ' +
                'data-rec-thanks="' + i + '">Thank-you note</button>' +
                '<button class="btn btn--ghost btn--sm" ' +
                'data-rec-del="' + i + '">Remove</button></div>' +
                '<div data-rec-note="' + i + '"></div></article>';
            }).join("")
          : emptyState("No recommenders yet",
              "Most selective colleges want 1–2 teacher letters " +
              "plus a counselor report. Ask 3–4 weeks early.");
        $all("[data-rec-save]").forEach(function (b) {
          b.addEventListener("click", function () {
            var i = Number(b.dataset.recSave);
            var row = Object.assign({}, D.recommenders[i], {
              status: $("[data-rec-status='" + i + "']").value,
              asked_on: $("[data-rec-asked='" + i + "']").value ||
                null,
              remind_on: $("[data-rec-remind='" + i + "']").value ||
                null,
              deadline: $("[data-rec-deadline='" + i + "']").value ||
                null,
              thank_you_sent:
                $("[data-rec-status='" + i + "']").value ===
                  "thanked"
            });
            var v = L.validateRecommender(row);
            if (!v.ok) { toast(Object.values(v.errors)[0], "error");
              return; }
            API.saveRecommender(row).then(function (r) {
              if (r.error) fail(r);
              else { toast("Saved.", "success");
                reload("recommenders"); }
            });
          });
        });
        $all("[data-rec-thanks]").forEach(function (b) {
          b.addEventListener("click", function () {
            var i = Number(b.dataset.recThanks);
            var r = D.recommenders[i];
            var note = L.thankYouNote(r,
              state.profile.display_name,
              (r.colleges || [])[0] || null);
            $("[data-rec-note='" + i + "']").innerHTML =
              '<div class="field"><label class="label">Your ' +
              "thank-you note — make it yours, then send it " +
              'yourself</label><textarea class="textarea" rows="8" ' +
              'data-rec-note-text="' + i + '">' + esc(note) +
              "</textarea></div>" +
              '<button class="btn btn--soft btn--sm" ' +
              'data-rec-copy="' + i + '">Copy note</button>';
            $("[data-rec-copy='" + i + "']")
              .addEventListener("click", function () {
                var text = $("[data-rec-note-text='" + i + "']")
                  .value;
                if (navigator.clipboard)
                  navigator.clipboard.writeText(text)
                    .then(function () {
                      toast("Note copied.", "success"); });
              });
          });
        });
        $all("[data-rec-del]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.deleteRecommender(
              D.recommenders[Number(b.dataset.recDel)].id)
              .then(function (r) {
                if (r.error) fail(r);
                else reload("recommenders");
              });
          });
        });
      }
      $("#rec-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var row = { profile_id: uid,
          name: $("#rec-name").value.trim(),
          role: $("#rec-role").value.trim() || null,
          email: $("#rec-email").value.trim() || null,
          status: "to_ask", asked_on: null, remind_on: null,
          deadline: $("#rec-deadline").value || null,
          colleges: $("#rec-colleges").value.split(",")
            .map(function (s) { return s.trim(); }).filter(Boolean),
          thank_you_sent: false, notes: null };
        var v = L.validateRecommender(row);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error");
          return; }
        API.saveRecommender(row).then(function (r) {
          if (r.error) fail(r);
          else { toast(row.name + " added.", "success");
            reload("recommenders"); }
        });
      });
      draw();
    }

    /* ---------- 6. financial-aid offer comparison ---------- */
    function renderAid(D) {
      var body = $("#adm-body");
      function moneyField(id, label) {
        return '<div class="field"><label class="label" for="' +
          id + '">' + label + ' ($/yr)</label>' +
          '<input class="input" id="' + id + '" type="number" ' +
          'min="0" step="100" placeholder="0"></div>';
      }
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("wallet", 18) + " Compare real aid offers</h2>" +
        '<p class="muted">Type the numbers from each offer ' +
        "letter exactly as written. Gift aid (grants + " +
        "scholarships) lowers your cost; <strong>loans and " +
        "work-study do not</strong> — they are shown separately " +
        "so a big loan never looks like a discount. Your numbers " +
        "stay private; we never contact colleges.</p>" +
        '<form id="aid-form"><div class="grid grid--4">' +
        '<div class="field"><label class="label" for="aid-college">' +
        'College</label><input class="input" id="aid-college" ' +
        'list="aid-college-list" required placeholder="College name">' +
        '<datalist id="aid-college-list">' +
        collegeNames().map(function (n) {
          return '<option value="' + esc(n) + '">'; }).join("") +
        "</datalist></div>" +
        moneyField("aid-cost", "Cost of attendance") +
        moneyField("aid-grants", "Grants (gift)") +
        moneyField("aid-scholarships", "Scholarships (gift)") +
        moneyField("aid-loans", "Loans offered") +
        moneyField("aid-work", "Work-study") +
        moneyField("aid-other", "Other gift aid") +
        '<div class="field"><label class="label">&nbsp;</label>' +
        '<button class="btn btn--primary btn--block" ' +
        'type="submit">Add / update offer</button></div>' +
        "</div></form></section>" +
        '<div id="aid-table"></div>' +
        '<section class="card"><h2 class="card-title">' +
        icon("info", 18) + " Reading an offer honestly</h2>" +
        '<ul class="reason-list">' +
        "<li>Compare <strong>net cost</strong> (cost minus gift " +
        "aid), not the biggest scholarship headline.</li>" +
        "<li>Ask what renews for four years and what GPA keeps " +
        "each scholarship.</li>" +
        "<li>Loans must be repaid with interest; a common guide " +
        "is to keep total borrowing near or below your expected " +
        "first-year salary.</li>" +
        "<li>Work-study is a job you must find and work — budget " +
        "it as earnings, not a discount.</li>" +
        "<li>You can politely ask a college to reconsider aid " +
        "with a better competing offer or changed family " +
        "circumstances — ask admissions how.</li>" +
        "<li>Confirm every figure on the official offer letter " +
        "and with the financial aid office before depositing." +
        "</li></ul></section>";

      function draw() {
        var rows = L.compareAidOffers(D.offers);
        $("#aid-table").innerHTML = rows.length
          ? '<section class="card"><div class="table-wrap">' +
            '<table class="matrix"><thead><tr><th>#</th>' +
            "<th>College</th><th>Cost</th><th>Gift aid</th>" +
            "<th>Net cost / yr</th><th>Loans / yr</th>" +
            "<th>Work-study</th><th>4-yr net</th>" +
            "<th>4-yr loans</th><th></th></tr></thead><tbody>" +
            rows.map(function (r) {
              var s = r.summary;
              return "<tr><td>" + r.rank + "</td><td><strong>" +
                esc(s.collegeName) + '</strong><br><span class=' +
                '"small muted">gift covers ' + s.giftShare +
                "%</span></td><td>" + dollars(s.costCents) +
                "</td><td>" + dollars(s.giftAidCents) +
                "</td><td><strong>" + dollars(s.netCostCents) +
                "</strong></td><td>" + dollars(s.loansCents) +
                "</td><td>" + dollars(s.workStudyCents) +
                "</td><td>" + dollars(s.fourYearNetCents) +
                "</td><td>" + dollars(s.fourYearLoansCents) +
                '</td><td><button class="btn btn--ghost btn--sm" ' +
                'data-aid-del="' + esc(r.offer.id) +
                '">Remove</button></td></tr>' +
                (s.flags.length
                  ? '<tr><td></td><td colspan="9">' +
                    '<ul class="reason-list">' +
                    s.flags.map(function (f) {
                      return "<li>" + esc(f) + "</li>"; }).join("") +
                    "</ul></td></tr>" : "");
            }).join("") + "</tbody></table></div>" +
            '<p class="small muted">Ranked by net cost, then ' +
            "four-year loans. Four-year figures assume the same " +
            "offer renews — verify renewability and GPA rules " +
            "with each aid office.</p></section>"
          : emptyState("No offers yet",
              "When decisions arrive, enter each offer letter " +
              "here and compare the real net cost — calmly, " +
              "side by side.");
        $all("[data-aid-del]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.deleteAidOffer(b.dataset.aidDel).then(function (r) {
              if (r.error) fail(r); else reload("aid");
            });
          });
        });
      }
      collegeAC($("#aid-college"));
      $("#aid-form").addEventListener("submit", function (e) {
        e.preventDefault();
        function centsOf(id) {
          return Math.round((Number($(id).value) || 0) * 100);
        }
        var name = $("#aid-college").value.trim();
        var college = collegeByName(name);
        var row = { profile_id: uid,
          college_id: college ? college.id : null,
          college_name: name,
          cost_of_attendance_cents: centsOf("#aid-cost"),
          grants_cents: centsOf("#aid-grants"),
          scholarships_cents: centsOf("#aid-scholarships"),
          loans_cents: centsOf("#aid-loans"),
          work_study_cents: centsOf("#aid-work"),
          other_cents: centsOf("#aid-other"), notes: null };
        var v = L.validateAidOffer(row);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error");
          return; }
        API.saveAidOffer(row).then(function (r) {
          if (r.error) fail(r);
          else { toast("Offer saved for " + name + ".", "success");
            reload("aid"); }
        });
      });
      draw();
    }
  }

  /* ---------- course & career discovery (v1.24, pillar 8) ----------
     Interest/skills assessment, degree-to-career mapping, career
     roadmaps, salary/demand labels, certifications, course
     discovery upgrade. Every persona: HS choosing a direction,
     college choosing/confirming a major, tutors/mentors guiding.
     Honest labels throughout: assessment = guidance not destiny,
     pay/growth/cost = typical ranges, verify on official sites. */
  var DISCOVER_TABS = [
    { id: "assessment", label: "Interest quiz", icon: "compass" },
    { id: "map", label: "Majors & careers", icon: "layers" },
    { id: "roadmaps", label: "Roadmaps", icon: "flag" },
    { id: "certifications", label: "Certifications", icon: "trophy" },
    { id: "courses", label: "Courses", icon: "book-open" }
  ];
  function vDiscover(params) {
    params = params || {};
    if (!state.profile) {
      view.innerHTML = '<div class="page">' +
        pageHead("Course & career discovery", "Finish your profile first",
          "Your quiz results and roadmaps save to your journey profile.") +
        '<a class="btn btn--primary" href="#/onboarding">Finish profile</a></div>';
      return;
    }
    var tab = DISCOVER_TABS.some(function (t) {
      return t.id === params.tab; }) ? params.tab : "assessment";
    var uid = state.profile.id;
    var persona = L.personaOf(state.profile);
    var majors = (DATA.majors && DATA.majors.majors) || [];
    var profs = (DATA.professions && DATA.professions.professions) || [];
    var catalog = (DATA.courses && DATA.courses.catalog) || [];
    var discovery = DATA.discovery || {};
    var certs = discovery.certifications || [];
    var online = discovery.onlineCourses || [];
    var majorName = {};
    majors.forEach(function (m) { majorName[m.id] = m.name; });
    view.innerHTML = skeleton(3);
    Promise.all([API.myCareerAssessments(uid), API.myRoadmapProgress(uid)])
      .then(function (res) {
        render({ assessments: res[0].data || [],
                 roadmaps: res[1].data || [],
                 failed: res.some(function (r) { return r.error; }) });
      }).catch(function () {
        view.innerHTML = '<div class="page">' +
          pageHead("Course & career discovery", "Could not load just now",
            "Your records are safe — try again in a moment.") +
          '<a class="btn btn--primary" href="#/discover">Try again</a></div>';
      });

    function fail(r) {
      toast((r && r.error && r.error.message) ||
        "That did not save. Try again.", "error");
    }
    function reload(nextTab, extra) {
      vDiscover(Object.assign({ tab: nextTab || tab }, extra || {}));
    }
    function salaryBadge(p) {
      return '<span class="badge" title="Approximate US range — verify at bls.gov/ooh">≈ ' +
        esc(p.salaryBand) + '/yr</span> <span class="badge">' +
        esc(L.growthOutlookLabel(p.growthOutlook)) + "</span>";
    }
    function careerCard(p, reasons) {
      return '<article class="card card--hover"><div class="row row--between">' +
        '<h3 class="card-title">' + esc(p.title) + "</h3>" + salaryBadge(p) +
        '</div><p class="small muted">From: ' +
        esc(L.majorsForCareer(majors, p).map(function (m) {
          return m.name; }).join(", ")) + "</p>" +
        (reasons && reasons.length
          ? '<ul class="reason-list">' + reasons.map(function (r) {
              return "<li>" + esc(r) + "</li>"; }).join("") + "</ul>" : "") +
        "<p><strong>Skills:</strong> " + esc((p.skills || []).join(", ")) +
        "</p><p class=\"small\"><strong>Typical courses:</strong> " +
        esc((p.typicalCourses || []).join(", ")) + "</p>" +
        '<p class="small muted">' + esc(p.demandNote || "") + "</p>" +
        '<div class="row"><a class="btn btn--soft btn--sm" href="#/discover?tab=roadmaps&career=' +
        esc(p.id) + '">' + iconLabel("flag", "See roadmap") + "</a>" +
        (p.blsUrl ? '<a class="btn btn--ghost btn--sm" href="' + esc(p.blsUrl) +
          '" target="_blank" rel="noopener noreferrer">Verify at BLS</a>' : "") +
        "</div></article>";
    }

    function render(D) {
      var framing = persona === "high_school"
        ? "Choosing what to study is a direction, not a life sentence. Explore majors, careers and the courses behind them — with honest labels."
        : persona === "tutor" || persona === "mentor"
          ? "Guide your students with the same honest map: interests to majors to careers, roadmaps and certifications."
          : "Confirm your major, add a minor, or pivot with evidence: interests, workload, outcomes and roadmaps in one place.";
      view.innerHTML = '<div class="page discover-page">' +
        pageHead("Course & career discovery",
          "What to study, where it leads, how to get there.", framing) +
        (D.failed ? '<div class="banner banner--warn">' +
          icon("alert-circle", 16) +
          "<span>Some of your records could not load. What you see may be incomplete — refresh in a moment.</span></div>" : "") +
        '<nav class="segmented discover-tabs" role="tablist" aria-label="Course and career discovery">' +
        DISCOVER_TABS.map(function (t) {
          return '<button type="button" role="tab" data-disc-tab="' + t.id + '"' +
            (t.id === tab ? ' class="active" aria-selected="true"'
                          : ' aria-selected="false"') + ">" +
            iconLabel(t.icon, t.label, 15) + "</button>";
        }).join("") + "</nav>" +
        '<div id="disc-body"></div></div>';
      $all("[data-disc-tab]").forEach(function (b) {
        b.addEventListener("click", function () {
          go("discover?tab=" + b.dataset.discTab);
        });
      });
      ({ assessment: renderAssessment, map: renderMap,
         roadmaps: renderRoadmaps,
         certifications: renderCertifications,
         courses: renderCourses })[tab](D);
    }

    /* ---------- 1. interest + skills assessment ---------- */
    function resultHtml(profile, savedAt) {
      var matches = L.assessmentMatches(profile, majors, profs);
      function bar(label, v) {
        return '<div class="agg-row"><span>' + esc(label) +
          '</span><span class="agg-track"><span class="agg-fill" style="width:' +
          v + '%"></span></span><strong>' + v + "</strong></div>";
      }
      return '<section class="card"><h2 class="card-title">' +
        icon("compass", 18) + " Your compass: " +
        esc(profile.topCodes.join(" · ")) + "</h2>" +
        '<p class="muted">Top interests: ' +
        esc(profile.topCodes.map(function (c) {
          return L.riasecLabel(c) + " (" + c + ")"; }).join(", ")) +
        ". Strengths: " + esc(profile.topStrengths.map(
          L.strengthLabel).join(", ")) + ". Work style: " +
        esc(profile.topWorkStyles.map(L.workStyleLabel).join(", ")) +
        (savedAt ? ". Saved to your journey profile " +
          esc(String(savedAt).slice(0, 10)) + "." : ".") + "</p>" +
        '<div class="agg-bars">' + L.RIASEC_TYPES.map(function (t) {
          return bar(t.label + " (" + t.code + ")",
                     profile.riasec[t.code] || 0);
        }).join("") + "</div>" +
        '<p class="small muted">' + esc(L.ASSESSMENT_GUIDANCE_NOTE) +
        "</p></section>" +
        '<section class="section"><div class="section-head"><div>' +
        "<h2>Majors worth exploring</h2>" +
        '<p class="muted">Ranked with reasons — a shortlist to test with real classes, not a verdict.</p></div></div>' +
        '<div class="grid grid--3">' + matches.majors.slice(0, 6)
          .map(function (r) {
            return '<article class="card card--hover"><h3 class="card-title">' +
              esc(r.major.name) + '</h3><ul class="reason-list">' +
              r.reasons.map(function (x) {
                return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
              '<p class="small"><strong>Try first:</strong> ' +
              esc(r.major.tryFirst) + "</p>" +
              '<a class="small" href="#/discover?tab=map&major=' +
              esc(r.major.id) + '">' +
              iconLabel("arrow-right", "Explore this major") +
              "</a></article>";
          }).join("") + "</div></section>" +
        '<section class="section"><div class="section-head"><div>' +
        "<h2>Careers those majors lead to</h2>" +
        '<p class="muted">' + esc(L.SALARY_SOURCE_NOTE) + "</p></div></div>" +
        '<div class="grid grid--3">' + matches.careers.slice(0, 6)
          .map(function (r) {
            return careerCard(r.profession, r.reasons);
          }).join("") + "</div></section>";
    }
    function renderAssessment(D) {
      var body = $("#disc-body");
      var latest = D.assessments[0] || null;
      var retake = params.retake === "1" || !latest;
      if (!retake && latest && latest.result && latest.result.profile) {
        body.innerHTML = resultHtml(latest.result.profile,
                                    latest.created_at) +
          '<div class="row"><button class="btn btn--primary" id="disc-retake">' +
          iconLabel("refresh", "Retake the quiz") + "</button>" +
          '<span class="small muted">' + D.assessments.length +
          " saved attempt(s) — retakes append, so you can see how your interests move.</span></div>";
        $("#disc-retake").addEventListener("click", function () {
          reload("assessment", { retake: "1" });
        });
        return;
      }
      var groups = [
        { kind: "riasec", title: "Interests — what pulls you in?" },
        { kind: "strength", title: "Strengths — what are you good at?" },
        { kind: "workStyle", title: "Work style — how do you work best?" }
      ];
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("compass", 18) + " Interest + skills quiz (about 3 minutes)</h2>" +
        '<p class="muted">Rate each statement 1 (not me) to 5 (very me). ' +
        esc(L.ASSESSMENT_GUIDANCE_NOTE) +
        " Results save privately to your journey profile — never shared, never used to rank you.</p>" +
        '<form id="disc-quiz">' + groups.map(function (g) {
          return "<h3>" + esc(g.title) + "</h3>" +
            L.ASSESSMENT_QUESTIONS.filter(function (q) {
              return q.kind === g.kind;
            }).map(function (q) {
              return '<fieldset class="disc-question"><legend>' +
                esc(q.text) + '</legend><div class="disc-scale">' +
                [1, 2, 3, 4, 5].map(function (n) {
                  return '<label class="disc-scale-opt">' +
                    '<input type="radio" name="q-' + q.id + '" value="' +
                    n + '"><span>' + n + "</span></label>";
                }).join("") +
                '<span class="small muted">1 = not me · 5 = very me</span>' +
                "</div></fieldset>";
            }).join("");
        }).join("") +
        '<div class="field-error hidden" id="disc-quiz-err" role="alert"></div>' +
        '<button class="btn btn--primary btn--lg" type="submit">See my directions</button>' +
        "</form></section>";
      $("#disc-quiz").addEventListener("submit", function (e) {
        e.preventDefault();
        var answers = {};
        L.ASSESSMENT_QUESTIONS.forEach(function (q) {
          var picked = $('input[name="q-' + q.id + '"]:checked', body);
          if (picked) answers[q.id] = Number(picked.value);
        });
        var v = L.validateAssessmentAnswers(answers);
        if (!v.ok) {
          var err = $("#disc-quiz-err");
          err.textContent = v.errors.answers;
          err.classList.remove("hidden");
          return;
        }
        var profile = L.scoreAssessment(answers);
        var matches = L.assessmentMatches(profile, majors, profs);
        var row = { profile_id: uid, answers: answers,
          result: { profile: profile,
            topMajors: matches.majors.slice(0, 6).map(function (r) {
              return { id: r.major.id, score: r.score }; }),
            topCareers: matches.careers.slice(0, 6).map(function (r) {
              return { id: r.profession.id, score: r.score }; }) },
          top_codes: profile.topCodes,
          dataset_version: (DATA.majors && DATA.majors.version) || null };
        var vr = L.validateAssessmentRow(row);
        if (!vr.ok) { toast(Object.values(vr.errors)[0], "error"); return; }
        API.saveCareerAssessment(row).then(function (r) {
          if (r.error) fail(r);
          else {
            toast("Saved to your journey profile.", "success");
            reload("assessment");
          }
        });
      });
    }

    /* ---------- 2. degree <-> career mapping explorer ---------- */
    function renderMap() {
      var body = $("#disc-body");
      var compareIds = params.major ? [params.major] : [];
      body.innerHTML =
        '<section class="card filter-bar"><div class="grid grid--4">' +
        '<div class="field"><label class="label" for="map-q">Search majors</label>' +
        '<input class="input" id="map-q" type="search" placeholder="Design, health, data…"></div>' +
        '<div class="field"><label class="label" for="map-riasec">Interest type</label>' +
        '<select class="select" id="map-riasec"><option value="">Any type</option>' +
        L.RIASEC_TYPES.map(function (t) {
          return '<option value="' + t.code + '">' + t.label +
            " (" + t.code + ")</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="map-math">Math intensity up to</label>' +
        '<select class="select" id="map-math"><option value="">Any level</option>' +
        [1, 2, 3, 4, 5].map(function (n) {
          return '<option value="' + n + '">' + n + " / 5</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="map-career">Career to majors</label>' +
        '<select class="select" id="map-career"><option value="">Pick a career…</option>' +
        profs.map(function (p) {
          return '<option value="' + esc(p.id) + '">' + esc(p.title) +
            "</option>"; }).join("") + "</select></div></div>" +
        '<p class="small muted">Workload, math and outcomes are typical-pattern labels (1 = light, 5 = heaviest) — your college will differ. ' +
        esc(L.SALARY_SOURCE_NOTE) + "</p></section>" +
        '<div id="map-career-detail"></div>' +
        '<div class="grid grid--3" id="map-grid"></div>' +
        '<section class="section" id="map-compare"></section>' +
        '<p class="small muted">' +
        esc(L.freshnessLabel(datasetFreshness("majors"))) +
        " · majors dataset v" + esc((DATA.majors || {}).version || "?") +
        "; professions v" + esc((DATA.professions || {}).version || "?") +
        ". " + esc((DATA.professions || {}).note || "") + "</p>";
      function drawCompare() {
        var rows = L.compareMajors(majors, profs, catalog, compareIds);
        $("#map-compare").innerHTML = rows.length
          ? '<div class="section-head"><div><h2>Compare majors</h2>' +
            '<p class="muted">Tick “Compare” on up to three majors. Labels are typical patterns, not promises.</p></div></div>' +
            '<div class="grid grid--3">' + rows.map(function (r) {
              return '<article class="card"><h3 class="card-title">' +
                esc(r.major.name) + "</h3>" +
                "<p><strong>Workload " + r.workloadLevel + "/5:</strong> " +
                esc(r.workloadLabel) + "</p>" +
                "<p><strong>Math " + r.mathLevel + "/5:</strong> " +
                esc(r.mathLabel) + "</p>" +
                "<p><strong>Outcomes (typical):</strong> " +
                esc(r.outcomesLabel) + "</p>" +
                "<p><strong>Careers:</strong> " +
                esc(r.careers.join(", ") || "See professions explorer") +
                "</p><p class=\"small\"><strong>Typical courses:</strong> " +
                esc(r.typicalCourses.join(", ")) + "</p></article>";
            }).join("") + "</div>"
          : "";
      }
      function draw() {
        var list = L.filterMajors(majors, {
          query: $("#map-q").value,
          riasec: $("#map-riasec").value || null,
          maxMath: Number($("#map-math").value) || null });
        $("#map-grid").innerHTML = list.length ? list.map(function (m) {
          var careers = L.careersForMajor(profs, m.id);
          return '<article class="card card--hover"><div class="row row--between">' +
            '<h3 class="card-title">' + esc(m.name) + '</h3><span class="badge">' +
            esc((m.riasec || []).join("·")) + "</span></div>" +
            '<p class="small muted">If you like: ' +
            esc((m.interests || []).join(", ")) + "</p>" +
            "<p><strong>Workload " + m.workloadLevel + "/5 · Math " +
            m.mathLevel + "/5</strong><br><span class=\"small muted\">" +
            esc(m.workloadLabel) + " " + esc(m.mathLabel) + "</span></p>" +
            "<p><strong>Outcomes (typical):</strong> " +
            esc(m.outcomesLabel) + "</p>" +
            '<p class="small"><strong>Typical courses:</strong> ' +
            esc(L.typicalCoursesForMajor(catalog, m.id, 5)
              .map(function (c) { return c.title; }).join(", ")) + "</p>" +
            '<p class="small"><strong>Leads to:</strong> ' +
            (careers.length ? careers.map(function (p) {
              return '<a href="#/discover?tab=roadmaps&career=' +
                esc(p.id) + '">' + esc(p.title) + "</a> (≈" +
                esc(p.salaryBand) + ", " +
                esc(L.growthOutlookLabel(p.growthOutlook).toLowerCase()) +
                ")"; }).join("; ")
              : esc((m.careers || []).join(", "))) + "</p>" +
            '<label class="check-row"><input type="checkbox" data-compare="' +
            esc(m.id) + '"' +
            (compareIds.indexOf(m.id) !== -1 ? " checked" : "") +
            "> Compare</label></article>";
        }).join("")
          : emptyState("No majors match", "Loosen the filters — your direction is in here.");
        $all("[data-compare]", body).forEach(function (box) {
          box.addEventListener("change", function () {
            var id = box.dataset.compare;
            if (box.checked) {
              if (compareIds.length >= 3) {
                box.checked = false;
                toast("Compare up to three majors at a time.");
                return;
              }
              compareIds.push(id);
            } else {
              compareIds = compareIds.filter(function (x) {
                return x !== id; });
            }
            drawCompare();
          });
        });
        drawCompare();
      }
      ["map-q", "map-riasec", "map-math"].forEach(function (id) {
        document.getElementById(id).addEventListener("input", draw);
      });
      $("#map-career").addEventListener("change", function () {
        var p = profs.filter(function (x) {
          return x.id === $("#map-career").value; })[0];
        $("#map-career-detail").innerHTML = p
          ? '<section class="section"><div class="section-head"><div>' +
            "<h2>" + esc(p.title) + " — which majors lead here?</h2>" +
            '<p class="muted">' + esc(p.entryPath) + "</p></div></div>" +
            '<div class="grid grid--3">' + careerCard(p, []) +
            L.majorsForCareer(majors, p).map(function (m) {
              return '<article class="card"><h3 class="card-title">' +
                esc(m.name) + '</h3><p class="small muted">Workload ' +
                m.workloadLevel + "/5 · Math " + m.mathLevel + "/5 · " +
                esc((m.riasec || []).join("·")) + "</p><p>" +
                esc(m.honestNote) + "</p>" +
                '<p class="small"><strong>Try first:</strong> ' +
                esc(m.tryFirst) + "</p></article>";
            }).join("") + "</div></section>"
          : "";
      });
      draw();
    }

    /* ---------- 3. career roadmaps ---------- */
    function renderRoadmaps(D) {
      var body = $("#disc-body");
      var careerId = params.career || (profs[0] && profs[0].id);
      var p = profs.filter(function (x) { return x.id === careerId; })[0]
        || profs[0];
      if (!p) { body.innerHTML = emptyState("No careers yet", "Check back soon."); return; }
      var saved = D.roadmaps.filter(function (r) {
        return r.career_id === p.id; })[0] || null;
      var done = saved ? (saved.done_steps || []) : [];
      var progress = L.roadmapProgress(p, done);
      var relatedCerts = L.filterCertifications(certs, {})
        .filter(function (c) {
          return (c.careerIds || []).indexOf(p.id) !== -1; });
      body.innerHTML =
        '<section class="card filter-bar"><div class="grid grid--2">' +
        '<div class="field"><label class="label" for="rm-career">Career roadmap</label>' +
        '<select class="select" id="rm-career">' + profs.map(function (x) {
          return '<option value="' + esc(x.id) + '"' +
            (x.id === p.id ? " selected" : "") + ">" + esc(x.title) +
            "</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label class="label">Your progress</label>' +
        '<p><strong>' + progress.done + " of " + progress.total +
        " steps (" + progress.percent + "%)</strong>" +
        (progress.nextStep ? " · Next: " + esc(progress.nextStep.title)
                           : " · Roadmap complete — keep going.") +
        "</p></div></div></section>" +
        '<article class="card"><div class="row row--between">' +
        '<h2 class="card-title">' + esc(p.title) + "</h2>" +
        salaryBadge(p) + "</div>" +
        '<p class="muted">' + esc(p.dayInLife) + "</p>" +
        "<p><strong>Skills needed:</strong> " +
        esc((p.skills || []).join(", ")) +
        "<br><strong>Typical courses:</strong> " +
        esc((p.typicalCourses || []).join(", ")) +
        "<br><strong>Getting in:</strong> " + esc(p.entryPath) + "</p>" +
        '<p class="small muted">' + esc(p.demandNote || "") + " " +
        esc(L.SALARY_SOURCE_NOTE) +
        (p.blsUrl ? ' <a href="' + esc(p.blsUrl) +
          '" target="_blank" rel="noopener noreferrer">Verify on the official BLS page</a>.' : "") +
        "</p>" +
        '<div class="stack">' + L.roadmapSteps(p).map(function (s) {
          var stage = L.ROADMAP_STAGES.filter(function (x) {
            return x.id === s.stage; })[0];
          return '<label class="check-row disc-step">' +
            '<input type="checkbox" data-step="' + esc(s.id) + '"' +
            (done.indexOf(s.id) !== -1 ? " checked" : "") + ">" +
            "<span><strong>" + esc(stage ? stage.label : s.stage) +
            " — " + esc(s.title.replace(/^[^:]+:\s*/, "")) +
            "</strong><br><span class=\"small muted\">" + esc(s.detail) +
            "</span></span></label>";
        }).join("") + "</div>" +
        '<div class="field"><label class="label" for="rm-notes">My notes (private)</label>' +
        '<textarea class="textarea" id="rm-notes" rows="2" maxlength="2000" ' +
        'placeholder="Counselor advice, deadlines, people to talk to…">' +
        esc(saved ? saved.notes || "" : "") + "</textarea></div>" +
        '<button class="btn btn--primary" id="rm-save">Save my roadmap</button>' +
        (relatedCerts.length
          ? '<p class="small"><strong>Certifications that can help:</strong> ' +
            relatedCerts.map(function (c) {
              return '<a href="#/discover?tab=certifications">' +
                esc(c.name) + "</a>"; }).join(", ") + "</p>" : "") +
        "</article>" +
        (D.roadmaps.length
          ? '<section class="section"><div class="section-head"><div>' +
            "<h2>My saved roadmaps</h2></div></div><div class=\"stack\">" +
            D.roadmaps.map(function (r) {
              var rp = profs.filter(function (x) {
                return x.id === r.career_id; })[0];
              var pr = rp ? L.roadmapProgress(rp, r.done_steps || [])
                          : { percent: 0, done: 0, total: 0 };
              return '<div class="card row row--between"><span><strong>' +
                esc(r.career_title) + "</strong> · " + pr.done + "/" +
                pr.total + " steps (" + pr.percent + "%)</span>" +
                '<a class="btn btn--soft btn--sm" href="#/discover?tab=roadmaps&career=' +
                esc(r.career_id) + '">Open</a></div>';
            }).join("") + "</div></section>" : "");
      $("#rm-career").addEventListener("change", function () {
        reload("roadmaps", { career: $("#rm-career").value });
      });
      $("#rm-save").addEventListener("click", function () {
        var doneSteps = $all("[data-step]", body)
          .filter(function (b) { return b.checked; })
          .map(function (b) { return b.dataset.step; });
        var row = { profile_id: uid, career_id: p.id,
          career_title: p.title,
          target_major_id: (p.majorIds || [])[0] || null,
          done_steps: doneSteps,
          notes: $("#rm-notes").value.trim() || null };
        if (saved && saved.id) row.id = saved.id;
        var v = L.validateRoadmapProgress(row);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        API.saveRoadmapProgress(row).then(function (r) {
          if (r.error) fail(r);
          else {
            toast("Roadmap saved to your journey profile.", "success");
            reload("roadmaps", { career: p.id });
          }
        });
      });
    }

    /* ---------- 4. certification discovery ---------- */
    function renderCertifications() {
      var body = $("#disc-body");
      body.innerHTML =
        '<section class="card filter-bar"><div class="grid grid--4">' +
        '<div class="field"><label class="label" for="cert-q">Search</label>' +
        '<input class="input" id="cert-q" type="search" placeholder="Security, nursing, welding…"></div>' +
        '<div class="field"><label class="label" for="cert-field">Field</label>' +
        '<select class="select" id="cert-field"><option value="">All fields</option>' +
        L.CERT_FIELDS.map(function (f) {
          return '<option value="' + f.id + '">' + f.label + "</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="cert-level">Level</label>' +
        '<select class="select" id="cert-level"><option value="">Any level</option>' +
        ["beginner", "intermediate", "advanced"].map(function (l) {
          return "<option>" + l + "</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="cert-major">Related major</label>' +
        '<select class="select" id="cert-major"><option value="">Any major</option>' +
        majors.map(function (m) {
          return '<option value="' + esc(m.id) + '">' + esc(m.name) +
            "</option>"; }).join("") + "</select></div></div>" +
        '<p class="small muted">Costs are typical ranges only — verify the current fee, discounts and eligibility on the official provider page before paying anyone. A certificate supports a path; it never guarantees a job.</p></section>' +
        '<p class="small muted" id="cert-count"></p>' +
        '<div class="grid grid--3" id="cert-grid"></div>' +
        '<p class="small muted">' +
        esc(L.freshnessLabel(discovery.freshness || {})) +
        " · discovery dataset v" + esc(discovery.version || "?") + ". " +
        esc(discovery.note || "") + "</p>";
      function draw() {
        var list = L.filterCertifications(certs, {
          query: $("#cert-q").value,
          field: $("#cert-field").value || null,
          level: $("#cert-level").value || null,
          majorId: $("#cert-major").value || null });
        $("#cert-count").textContent = list.length + " certifications";
        $("#cert-grid").innerHTML = list.length ? list.map(function (c) {
          return '<article class="card card--hover"><div class="row row--between">' +
            '<span class="badge">' + esc(L.certFieldLabel(c.field)) +
            '</span><span class="small muted">' + esc(c.level) +
            '</span></div><h3 class="card-title">' + esc(c.name) +
            '</h3><p class="small muted">' + esc(c.provider) + "</p>" +
            "<p><strong>Typical cost:</strong> " + esc(c.costLabel) + "</p>" +
            '<p class="muted">' + esc(c.note) + "</p>" +
            '<p class="small muted">Related: ' +
            esc((c.majorIds || []).map(function (id) {
              return majorName[id] || id; }).join(", ")) + "</p>" +
            '<a class="btn btn--soft btn--sm" href="' + esc(c.officialUrl) +
            '" target="_blank" rel="noopener noreferrer">' +
            iconLabel("arrow-right", "Official provider page") +
            "</a></article>";
        }).join("")
          : emptyState("No certifications match", "Loosen the filters.");
      }
      ["cert-q", "cert-field", "cert-level", "cert-major"]
        .forEach(function (id) {
          document.getElementById(id).addEventListener("input", draw);
        });
      draw();
    }

    /* ---------- 5. course discovery upgrade ---------- */
    function renderCourses() {
      var body = $("#disc-body");
      var sorted = catalog.slice().sort(function (a, b) {
        return String(a.title).localeCompare(String(b.title)); });
      var hsNote = persona === "high_school"
        ? "Preview what college courses build on each other — no pressure, just a map of what is ahead."
        : "Plan sequences before registration: what a course needs, what it unlocks, and what a minor adds.";
      body.innerHTML =
        '<p class="muted">' + esc(hsNote) +
        " Typical catalog patterns only — your college catalog and advisor decide.</p>" +
        '<section class="card"><h2 class="card-title">' +
        icon("layers", 18) + " Prerequisite chain</h2>" +
        '<div class="field"><label class="label" for="chain-course">Course</label>' +
        '<select class="select" id="chain-course">' + sorted.map(function (c) {
          return '<option value="' + esc(c.id) + '">' + esc(c.title) +
            " (" + esc(c.subject) + " " + esc(c.level) + ")</option>";
        }).join("") + "</select></div>" +
        '<div id="chain-out"></div></section>' +
        '<section class="card"><h2 class="card-title">' +
        icon("compass", 18) + " Major + minor comparison</h2>" +
        '<div class="grid grid--2">' +
        '<div class="field"><label class="label" for="mm-major">Major</label>' +
        '<select class="select" id="mm-major">' + majors.map(function (m) {
          return '<option value="' + esc(m.id) + '">' + esc(m.name) +
            "</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="mm-minor">Minor</label>' +
        '<select class="select" id="mm-minor">' + majors.map(function (m, i) {
          return '<option value="' + esc(m.id) + '"' +
            (i === 1 ? " selected" : "") + ">" + esc(m.name) + "</option>";
        }).join("") + "</select></div></div>" +
        '<div id="mm-out"></div></section>' +
        '<section class="section"><div class="section-head"><div>' +
        "<h2>Open online courses</h2>" +
        '<p class="muted">Free/open ways to test a field before committing — audit terms vary, verify on the provider page.</p></div></div>' +
        '<div class="card filter-bar"><div class="grid grid--3">' +
        '<div class="field"><label class="label" for="oc-q">Search</label>' +
        '<input class="input" id="oc-q" type="search" placeholder="Coding, math, design…"></div>' +
        '<div class="field"><label class="label" for="oc-major">Related major</label>' +
        '<select class="select" id="oc-major"><option value="">Any major</option>' +
        majors.map(function (m) {
          return '<option value="' + esc(m.id) + '">' + esc(m.name) +
            "</option>"; }).join("") + "</select></div>" +
        '<label class="check-row"><input type="checkbox" id="oc-free"> Free only</label>' +
        '</div></div><div class="grid grid--3" id="oc-grid"></div></section>' +
        '<p class="small muted">' +
        esc(L.freshnessLabel(datasetFreshness("courses"))) +
        " · courses dataset v" + esc((DATA.courses || {}).version || "?") +
        "; discovery v" + esc(discovery.version || "?") + ".</p>";
      function drawChain() {
        var res = L.prerequisiteChain(catalog, $("#chain-course").value);
        var unlocks = L.coursesUnlockedBy(catalog, $("#chain-course").value);
        $("#chain-out").innerHTML = res.course
          ? '<div class="disc-chain">' + res.chain.map(function (s, i) {
              return (i ? '<span class="disc-chain-arrow" aria-hidden="true">' +
                  icon("arrow-right", 16) + "</span>" : "") +
                '<span class="disc-chain-step' +
                (s.isTarget ? " disc-chain-step--target" : "") + '">' +
                "<strong>" + esc(s.course.title) + "</strong>" +
                '<span class="small muted">' + esc(s.course.subject) +
                " " + esc(s.course.level) + " · " +
                esc(s.course.credits) + " credits</span></span>";
            }).join("") + "</div>" +
            '<p class="small muted">' +
            (res.chain.length > 1
              ? "Take them left to right: each step unlocks the next."
              : "No prerequisites in the typical pattern — a good starting course.") +
            (unlocks.length ? " Unlocks: " + esc(unlocks.map(function (c) {
              return c.title; }).join(", ")) + "." : "") + "</p>"
          : emptyState("Course not found", "Pick another course.");
      }
      function drawMinor() {
        var majorId = $("#mm-major").value, minorId = $("#mm-minor").value;
        if (majorId === minorId) {
          $("#mm-out").innerHTML =
            '<p class="muted">Pick two different fields — a minor should add a second lens.</p>';
          return;
        }
        var r = L.majorMinorCompare(catalog, majorId, minorId);
        var major = majors.filter(function (m) {
          return m.id === majorId; })[0];
        var suggested = major && (major.minorPairings || [])
          .indexOf(minorId) !== -1;
        $("#mm-out").innerHTML =
          "<p><strong>" + esc(majorName[majorId]) + " + minor in " +
          esc(majorName[minorId]) + "</strong>" +
          (suggested ? ' <span class="badge">Common pairing</span>' : "") +
          "</p><p>" + esc(r.loadLabel) + " Overlap: " +
          r.overlap.length + " course(s) count toward both; added: " +
          r.added.length + " course(s), about " + r.addedCredits +
          " credits in the typical pattern.</p>" +
          (r.overlap.length ? '<p class="small"><strong>Counts for both:</strong> ' +
            esc(r.overlap.map(function (c) { return c.title; })
              .join(", ")) + "</p>" : "") +
          '<p class="small"><strong>Added by the minor:</strong> ' +
          esc(r.added.slice(0, 10).map(function (c) {
            return c.title; }).join(", ")) +
          (r.added.length > 10 ? "…" : "") + "</p>";
      }
      function drawOnline() {
        var list = L.filterOnlineCourses(online, {
          query: $("#oc-q").value,
          majorId: $("#oc-major").value || null,
          freeOnly: $("#oc-free").checked });
        $("#oc-grid").innerHTML = list.length ? list.map(function (c) {
          return '<article class="card card--hover"><div class="row row--between">' +
            '<span class="badge">' + esc(c.subject) +
            '</span><span class="small muted">' + esc(c.costLabel) +
            '</span></div><h3 class="card-title">' + esc(c.title) +
            '</h3><p class="small muted">' + esc(c.provider) + "</p>" +
            '<p class="muted">' + esc(c.note) + "</p>" +
            '<a class="btn btn--soft btn--sm" href="' + esc(c.officialUrl) +
            '" target="_blank" rel="noopener noreferrer">' +
            iconLabel("arrow-right", "Open course") + "</a></article>";
        }).join("")
          : emptyState("No open courses match", "Loosen the filters.");
      }
      $("#chain-course").addEventListener("change", drawChain);
      $("#mm-major").addEventListener("change", drawMinor);
      $("#mm-minor").addEventListener("change", drawMinor);
      ["oc-q", "oc-major", "oc-free"].forEach(function (id) {
        document.getElementById(id).addEventListener("input", drawOnline);
      });
      /* Sensible default chain: Algorithms shows a real chain. */
      if (catalog.some(function (c) { return c.id === "algorithms"; }))
        $("#chain-course").value = "algorithms";
      drawChain(); drawMinor(); drawOnline();
    }
  }

  /* ---------- books & resources (v1.25, pillar 9) ----------
     Textbook search (Open Library public API, no key, cached in
     book_cache with freshness; graceful local fallback offline),
     required reading lists, curated OER library, personal shelf,
     shared original notes, shelf-checked reviews. Integrity:
     metadata + links only - never unauthorized textbook copies. */
  var BOOKS_TABS = [
    { id: "search", label: "Find a book", icon: "search" },
    { id: "lists", label: "Reading lists", icon: "clipboard-list" },
    { id: "open", label: "Open resources", icon: "globe" },
    { id: "shelf", label: "My shelf", icon: "book" },
    { id: "notes", label: "Shared notes", icon: "pen-line" },
    { id: "reviews", label: "Reviews", icon: "star" }
  ];
  function vBooks(params) {
    params = params || {};
    if (!state.profile) {
      view.innerHTML = '<div class="page">' +
        pageHead("Books & resources", "Finish your profile first",
          "Your shelf, reading lists and reviews save to your profile.") +
        '<a class="btn btn--primary" href="#/onboarding">Finish profile</a></div>';
      return;
    }
    var tab = BOOKS_TABS.some(function (t) {
      return t.id === params.tab; }) ? params.tab : "search";
    var uid = state.profile.id;
    var persona = L.personaOf(state.profile);
    var booksDs = DATA.books || {};
    var oer = booksDs.oer || [];
    var oerSubjects = booksDs.subjects || [];
    view.innerHTML = skeleton(3);
    Promise.all([
      API.myShelf(uid), API.listReadingLists({ limit: 60 }),
      API.myReadingListMarks(uid), API.listSharedNotes({ limit: 60 }),
      API.mySharedNoteVotes(uid), API.mySharedNoteSaves(uid),
      API.listBookReviews({ limit: 60 }),
      API.listMarketplace({ limit: 100 })
    ]).then(function (res) {
      render({
        shelf: res[0].data || [], lists: res[1].data || [],
        marks: res[2].data || [], notes: res[3].data || [],
        votes: res[4].data || [], saves: res[5].data || [],
        reviews: res[6].data || [], listings: res[7].data || [],
        failed: res.some(function (r) { return r.error; })
      });
    }).catch(function () {
      view.innerHTML = '<div class="page">' +
        pageHead("Books & resources", "Could not load just now",
          "Your shelf is safe — try again in a moment.") +
        '<a class="btn btn--primary" href="#/books">Try again</a></div>';
    });

    function fail(r) {
      toast((r && r.error && r.error.message) ||
        "That did not save. Try again.", "error");
    }
    function reload(nextTab, extra) {
      vBooks(Object.assign({ tab: nextTab || tab }, extra || {}));
    }
    function displayName() {
      return state.profile.display_name || "Student";
    }
    function stars(rating) {
      var out = "";
      for (var i = 1; i <= 5; i++)
        out += '<span class="book-star' +
          (i <= rating ? " book-star--on" : "") + '">' +
          icon("star", 15) + "</span>";
      return '<span class="book-stars" role="img" aria-label="' +
        rating + ' of 5 stars">' + out + "</span>";
    }
    function sampleBadge(row) {
      return row && row.is_sample
        ? ' <span class="badge badge--demo" title="Sample content from the pilot demo community — not a real student">Sample</span>'
        : "";
    }
    function shelfRowFor(D, book) {
      var key = L.bookKey(book);
      return D.shelf.filter(function (s) {
        return s.book_key === key; })[0] || null;
    }
    function addToShelf(D, book, status, owned) {
      var row = {
        profile_id: uid, book_key: L.bookKey(book),
        title: String(book.title || "").slice(0, 300),
        author: (book.authors || []).join(", ") || book.author || "",
        isbn13: L.isbn13(book.isbn13 || book.isbn || ""),
        kind: book.kind || "book",
        resource_url: book.resource_url || book.url || "",
        subject: book.subject || (book.subjects || [])[0] || "",
        status: status || "want", owned: !!owned,
        progress_pct: L.normalizeShelfProgress(status || "want", 0),
        notes: ""
      };
      if (!row.book_key) { toast("That book has no usable title or ISBN.", "error"); return; }
      API.saveShelfItem(row).then(function (r) {
        if (r.error) return fail(r);
        toast(status === "want"
          ? "Saved to your wishlist on My shelf."
          : "Added to My shelf.", "success");
        reload(tab);
      });
    }
    function reportButton(type, id) {
      return '<button type="button" class="btn btn--ghost btn--sm" ' +
        'data-book-report="' + type + ":" + id + '">' +
        iconLabel("flag", "Report") + "</button>";
    }
    function wireReports(D) {
      $all("[data-book-report]").forEach(function (b) {
        b.addEventListener("click", function () {
          var parts = b.dataset.bookReport.split(":");
          API.reportBooksTarget(parts[0], parts[1], uid, "other")
            .then(function (r) {
              if (r.error) return fail(r);
              toast("Reported — thank you. Three reports hide it " +
                "pending human review.", "success");
              reload(tab);
            });
        });
      });
    }

    function render(D) {
      var framing = persona === "high_school"
        ? "Find required books without the bookstore markup: check the library, a used copy, or a free open edition first."
        : persona === "tutor" || persona === "mentor"
          ? "Point students at the right edition, share your reading lists and original notes, and review books you actually own."
          : "Your course books in one place: search by ISBN, track what you own, and never pay full price before checking the free options.";
      view.innerHTML = '<div class="page books-page">' +
        pageHead("Books & resources",
          "The right book, the honest way to get it.", framing) +
        (D.failed ? '<div class="banner banner--warn">' +
          icon("alert-circle", 16) +
          "<span>Some of your records could not load. What you see may be incomplete — refresh in a moment.</span></div>" : "") +
        '<div class="banner banner--info">' + icon("shield", 16) +
        "<span>" + esc(L.BOOKS_INTEGRITY_NOTE) + "</span></div>" +
        '<nav class="segmented books-tabs" role="tablist" aria-label="Books and resources">' +
        BOOKS_TABS.map(function (t) {
          return '<button type="button" role="tab" data-book-tab="' + t.id + '"' +
            (t.id === tab ? ' class="active" aria-selected="true"'
                          : ' aria-selected="false"') + ">" +
            iconLabel(t.icon, t.label, 15) + "</button>";
        }).join("") + "</nav>" +
        '<div id="books-body"></div></div>';
      $all("[data-book-tab]").forEach(function (b) {
        b.addEventListener("click", function () {
          go("books?tab=" + b.dataset.bookTab);
        });
      });
      ({ search: renderSearch, lists: renderLists,
         open: renderOpen, shelf: renderShelf,
         notes: renderNotes, reviews: renderReviews })[tab](D);
    }

    /* ---------- 1. textbook search ---------- */
    function bookCard(D, book, note) {
      var key = L.bookKey(book);
      var onShelf = shelfRowFor(D, book);
      var listings = L.matchListingsForBook(book, D.listings);
      var alts = L.oerAlternativesForBook(book, oer);
      var reviews = D.reviews.filter(function (r) {
        return r.book_key === key; });
      var summary = L.reviewSummary(reviews);
      return '<article class="card book-card">' +
        '<div class="book-card-main">' +
        (book.coverUrl
          ? '<img class="book-cover" src="' + esc(book.coverUrl) +
            '" alt="Cover of ' + esc(book.title) +
            '" loading="lazy" onerror="this.remove()">'
          : '<span class="book-cover book-cover--empty" aria-hidden="true">' +
            icon("book", 28) + "</span>") +
        "<div><h3 class=\"card-title\">" + esc(book.title) + "</h3>" +
        '<p class="small muted">' +
        esc((book.authors || []).join(", ") || book.author ||
            "Author not listed") +
        (book.year ? " · " + book.year : "") +
        (book.publisher ? " · " + esc(book.publisher) : "") +
        (book.pages ? " · " + book.pages + " pages" : "") + "</p>" +
        (book.isbn13
          ? '<p class="small">ISBN ' + esc(book.isbn13) + "</p>" : "") +
        (note ? '<p class="small muted">' + esc(note) + "</p>" : "") +
        '<p class="small muted">' + esc(summary.label) + "</p>" +
        "</div></div>" +
        '<div class="book-options">' +
        "<h4>Get it honestly</h4><ul>" +
        '<li><a href="' + esc(L.librarySearchUrl(book)) +
          '" target="_blank" rel="noopener noreferrer">' +
          "Check a library (WorldCat search)</a>" +
          ' <span class="small muted">— availability lives there and at your college library; we do not claim a copy is on the shelf.</span></li>' +
        (listings.length
          ? listings.slice(0, 3).map(function (l) {
              return "<li>Marketplace: <strong>" + esc(l.title) +
                "</strong> · " + esc(L.formatPrice(l.price_cents)) +
                " · " + esc(l.college) +
                (l.is_sample ? " (sample listing)" : "") +
                ' — <a href="#/marketplace?q=' +
                encodeURIComponent(l.title) + '">see listing</a></li>';
            }).join("")
          : '<li class="small muted">No marketplace copy matches yet — ' +
            '<a href="#/marketplace">post it on the Wanted board</a> or pass-it-on later.</li>') +
        (alts.length
          ? alts.map(function (r) {
              return "<li>Free open alternative to check: " +
                '<a href="' + esc(r.url) +
                '" target="_blank" rel="noopener noreferrer">' +
                esc(r.title) + "</a> (" + esc(r.provider) +
                ") — a different book on the same subject, not this edition.</li>";
            }).join("")
          : "") +
        (book.sourceUrl
          ? '<li><a href="' + esc(book.sourceUrl) +
            '" target="_blank" rel="noopener noreferrer">' +
            "Book details at Open Library</a></li>" : "") +
        "</ul></div>" +
        '<div class="row book-actions">' +
        (onShelf
          ? '<span class="badge">' + icon("check", 13) +
            " On your shelf (" + esc(onShelf.status) +
            (onShelf.owned ? ", owned" : "") + ")</span>" +
            '<a class="btn btn--soft btn--sm" href="#/books?tab=shelf">' +
            iconLabel("book", "Open My shelf") + "</a>"
          : '<button type="button" class="btn btn--soft btn--sm" data-shelf-want="' +
            esc(key) + '">' + iconLabel("heart", "Wishlist") + "</button>" +
            '<button type="button" class="btn btn--soft btn--sm" data-shelf-own="' +
            esc(key) + '">' + iconLabel("check", "I own it") + "</button>") +
        '<a class="btn btn--ghost btn--sm" href="#/books?tab=reviews&q=' +
        encodeURIComponent(book.title) + '">' +
        iconLabel("star", "Reviews") + "</a>" +
        "</div></article>";
    }
    function wireBookCards(D, books) {
      var byKey = {};
      books.forEach(function (b) { byKey[L.bookKey(b)] = b; });
      $all("[data-shelf-want]").forEach(function (b) {
        b.addEventListener("click", function () {
          addToShelf(D, byKey[b.dataset.shelfWant], "want", false);
        });
      });
      $all("[data-shelf-own]").forEach(function (b) {
        b.addEventListener("click", function () {
          addToShelf(D, byKey[b.dataset.shelfOwn], "reading", true);
        });
      });
    }
    function cacheRowToBook(row) {
      return { title: row.title, authors: row.authors || [],
        isbn13: row.isbn13, publisher: row.publisher,
        year: row.publish_year, pages: row.pages,
        subjects: row.subjects || [], coverUrl: row.cover_url,
        source: row.source, sourceUrl: row.source_url };
    }
    function cacheBook(book) {
      if (!book.isbn13) return;
      API.saveBookCache({
        isbn13: book.isbn13, title: book.title,
        authors: book.authors || [], publisher: book.publisher || "",
        publish_year: book.year || null, pages: book.pages || null,
        subjects: book.subjects || [], cover_url: book.coverUrl || "",
        source: "Open Library", source_url: book.sourceUrl || "",
        fetched_by: uid, fetched_at: new Date().toISOString()
      }).then(function () {});
    }
    function fetchJson(url) {
      var ctrl = typeof AbortController !== "undefined"
        ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 8000)
        : null;
      return fetch(url, ctrl ? { signal: ctrl.signal } : {})
        .then(function (r) {
          if (timer) clearTimeout(timer);
          if (!r.ok) throw new Error("Open Library " + r.status);
          return r.json();
        });
    }
    function renderSearch(D) {
      var body = $("#books-body");
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("search", 18) + " Search by title, author or ISBN</h2>" +
        '<p class="muted">Book details come from the Open Library ' +
        "public catalog (no account needed) and are cached here with " +
        "a freshness date. Offline? We search your shelf, cached " +
        "books, reading lists and open resources instead.</p>" +
        '<form id="book-search-form" class="book-search-form">' +
        '<div class="field"><label class="label" for="book-q">' +
        "Title, author or ISBN</label>" +
        '<input class="input" id="book-q" type="search" ' +
        'placeholder="e.g. Introduction to Algorithms, Cormen, or 9780262033848" value="' +
        esc(params.q || "") + '"></div>' +
        '<button class="btn btn--primary" type="submit">' +
        iconLabel("search", "Search") + "</button></form>" +
        '<div id="book-results"></div></section>';
      function showBooks(books, heading, note) {
        var out = $("#book-results");
        out.innerHTML = "<h3>" + esc(heading) + "</h3>" +
          (note ? '<p class="small muted">' + esc(note) + "</p>" : "") +
          (books.length
            ? '<div class="grid grid--2">' + books.map(function (b) {
                return bookCard(D, b, b._note || "");
              }).join("") + "</div>"
            : emptyState("No books matched",
                "Check the spelling or ISBN, or try the author name."));
        wireBookCards(D, books);
      }
      function localFallback(q, why) {
        var local = [];
        D.shelf.forEach(function (s) {
          local.push({ title: s.title,
            authors: s.author ? [s.author] : [], isbn13: s.isbn13,
            subject: s.subject, _note: "From your shelf." });
        });
        L.filterOer(oer, { query: q }).forEach(function (r) {
          local.push({ title: r.title, authors: [r.provider],
            kind: "oer", url: r.url, subject: r.subject,
            _note: "Free open resource at " + r.provider + "." });
        });
        API.searchBookCache(q).then(function (r) {
          (r.data || []).forEach(function (row) {
            var b = cacheRowToBook(row);
            b._note = L.bookCacheLabel(row);
            local.push(b);
          });
          showBooks(L.filterBooks(local, { query: q }),
            "Local results", why);
        });
      }
      function runSearch(q) {
        q = String(q || "").trim();
        if (!q) return;
        var out = $("#book-results");
        out.innerHTML = '<p class="muted">Searching Open Library…</p>';
        if (L.looksLikeIsbn(q)) {
          if (!L.isValidIsbn(q)) {
            showBooks([], "That ISBN does not check out",
              "ISBNs have a check digit — one wrong number fails it. " +
              "Retype it from the book's back cover or syllabus.");
            return;
          }
          var isbn = L.isbn13(q);
          API.bookCacheByIsbn(isbn).then(function (r) {
            var row = r.data;
            if (row && L.bookCacheFresh(row.fetched_at)) {
              var b = cacheRowToBook(row);
              b._note = L.bookCacheLabel(row);
              showBooks([b], "Found by ISBN", "");
              return;
            }
            fetchJson(L.openLibraryIsbnUrl(isbn)).then(function (json) {
              var book = L.parseOpenLibraryEdition(json, isbn);
              if (!book) {
                showBooks([], "Open Library has no edition for that ISBN",
                  "Try a title search, or check the ISBN on your syllabus.");
                return;
              }
              cacheBook(book);
              showBooks([book], "Found by ISBN",
                "Details from Open Library, just cached for next time.");
            }).catch(function () {
              if (row) {
                var b2 = cacheRowToBook(row);
                b2._note = L.bookCacheLabel(row);
                showBooks([b2], "Found by ISBN (cached)",
                  "Open Library could not be reached, so this is the cached copy.");
              } else {
                localFallback(q,
                  "Open Library could not be reached (offline?) and " +
                  "this ISBN is not cached yet — local results only.");
              }
            });
          });
          return;
        }
        fetchJson(L.openLibrarySearchUrl(q)).then(function (json) {
          var books = L.parseOpenLibrarySearch(json);
          books.forEach(cacheBook);
          if (!books.length) {
            localFallback(q,
              "Open Library found nothing for that search — local results:");
            return;
          }
          showBooks(books, "Results from Open Library",
            "Editions vary: match the ISBN on your syllabus before buying.");
        }).catch(function () {
          localFallback(q,
            "Open Library could not be reached (offline?) — local results only:");
        });
      }
      $("#book-search-form").addEventListener("submit", function (e) {
        e.preventDefault();
        runSearch($("#book-q").value);
      });
      if (params.q) runSearch(params.q);
    }

    /* ---------- 2. required reading lists ---------- */
    function renderLists(D) {
      var body = $("#books-body");
      var mine = D.lists.filter(function (l) {
        return l.owner_id === uid; });
      var shared = D.lists.filter(function (l) {
        return l.owner_id !== uid; });
      function listCard(l) {
        var own = l.owner_id === uid;
        return '<article class="card book-list-card" data-list-card="' +
          l.id + '">' +
          '<div class="row row--between"><h3 class="card-title">' +
          esc(l.title) + sampleBadge(l) + "</h3>" +
          '<span class="badge">' +
          (l.visibility === "shared" ? "Shared" : "Private") +
          "</span></div>" +
          '<p class="small muted">' +
          esc([l.subject, l.course_code, l.college]
            .filter(Boolean).join(" · ")) +
          (l.display_name ? " · by " + esc(l.display_name) : "") +
          demoBadge(l.owner_id) + "</p>" +
          (l.description ? "<p>" + esc(l.description) + "</p>" : "") +
          '<p class="small muted">' + (l.item_count || 0) +
          " book(s)</p>" +
          '<div class="row">' +
          '<button type="button" class="btn btn--soft btn--sm" data-list-open="' +
          l.id + '">' + iconLabel("book-open", "View books") + "</button>" +
          (own && !l.is_sample
            ? '<button type="button" class="btn btn--ghost btn--sm" data-list-vis="' +
              l.id + '">' +
              (l.visibility === "shared" ? "Make private" : "Share list") +
              "</button>" +
              '<button type="button" class="btn btn--ghost btn--sm" data-list-del="' +
              l.id + '">' + iconLabel("x", "Delete") + "</button>"
            : reportButton("reading_list", l.id)) +
          '</div><div class="book-list-items" id="list-items-' + l.id +
          '"></div></article>';
      }
      body.innerHTML =
        '<section class="section"><div class="section-head"><div>' +
        "<h2>Required reading lists</h2>" +
        '<p class="muted">Per course or college, created and shared by ' +
        "students. Mark each book owned or needed; shared lists are " +
        "moderated (report hides at three reports).</p></div></div>" +
        '<div class="card filter-bar"><div class="grid grid--2">' +
        '<div class="field"><label class="label" for="list-q">Search lists</label>' +
        '<input class="input" id="list-q" type="search" placeholder="Course, subject, college…"></div>' +
        '<div class="field"><label class="label" for="list-subject">Subject</label>' +
        '<select class="select" id="list-subject"><option value="">Any subject</option>' +
        oerSubjects.map(function (s) {
          return '<option value="' + esc(s) + '">' + esc(s) + "</option>";
        }).join("") + "</select></div></div></div>" +
        '<div id="lists-out"></div></section>' +
        '<section class="card"><h2 class="card-title">' +
        icon("clipboard-list", 18) + " Create a reading list</h2>" +
        '<form id="list-form"><div class="grid grid--2">' +
        '<div class="field"><label class="label" for="lf-title">Title</label>' +
        '<input class="input" id="lf-title" maxlength="160" placeholder="e.g. CS 201 Data Structures — required books"></div>' +
        '<div class="field"><label class="label" for="lf-subject">Subject</label>' +
        '<input class="input" id="lf-subject" maxlength="80" placeholder="Computer Science"></div>' +
        '<div class="field"><label class="label" for="lf-course">Course code</label>' +
        '<input class="input" id="lf-course" maxlength="40" placeholder="CS 201"></div>' +
        '<div class="field"><label class="label" for="lf-college">College</label>' +
        '<input class="input" id="lf-college" maxlength="160" value="' +
        esc(state.profile.school || "") + '"></div></div>' +
        '<div class="field"><label class="label" for="lf-desc">Description</label>' +
        '<textarea class="textarea" id="lf-desc" rows="2" maxlength="1000" ' +
        'placeholder="Which term, which professor, edition notes…"></textarea></div>' +
        '<label class="check-row"><input type="checkbox" id="lf-shared"> ' +
        "Share with other students (moderated; you can make it private again)</label>" +
        '<p class="small muted" id="lf-error" role="alert"></p>' +
        '<button class="btn btn--primary" type="submit">Create list</button>' +
        "</form></section>";
      function drawLists() {
        var q = $("#list-q").value.trim().toLowerCase();
        var subject = $("#list-subject").value;
        function keep(l) {
          if (subject && l.subject.toLowerCase() !==
              subject.toLowerCase()) return false;
          if (q && [l.title, l.subject, l.course_code, l.college]
              .join(" ").toLowerCase().indexOf(q) === -1) return false;
          return true;
        }
        var my = mine.filter(keep), sh = shared.filter(keep);
        $("#lists-out").innerHTML =
          (my.length ? "<h3>Your lists</h3>" +
            '<div class="grid grid--2">' + my.map(listCard).join("") +
            "</div>" : "") +
          "<h3>Shared by students</h3>" +
          (sh.length ? '<div class="grid grid--2">' +
            sh.map(listCard).join("") + "</div>"
            : emptyState("No shared lists match yet",
                "Create the first list for your course and share it."));
        wireListCards(D);
        wireReports(D);
      }
      function wireListCards(D2) {
        $all("[data-list-open]").forEach(function (b) {
          b.addEventListener("click", function () {
            openList(D2, b.dataset.listOpen);
          });
        });
        $all("[data-list-vis]").forEach(function (b) {
          b.addEventListener("click", function () {
            var l = D2.lists.filter(function (x) {
              return x.id === b.dataset.listVis; })[0];
            API.saveReadingList({ id: l.id,
              visibility: l.visibility === "shared"
                ? "private" : "shared" }).then(function (r) {
              if (r.error) return fail(r);
              toast("List is now " +
                (l.visibility === "shared" ? "private." : "shared."),
                "success");
              reload("lists");
            });
          });
        });
        $all("[data-list-del]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.deleteReadingList(b.dataset.listDel).then(function (r) {
              if (r.error) return fail(r);
              toast("Reading list deleted.", "success");
              reload("lists");
            });
          });
        });
      }
      function openList(D2, listId) {
        var l = D2.lists.filter(function (x) {
          return x.id === listId; })[0];
        var box = document.getElementById("list-items-" + listId);
        if (!box) return;
        box.innerHTML = '<p class="muted">Loading books…</p>';
        API.readingListItems(listId).then(function (r) {
          if (r.error) { box.innerHTML = ""; return fail(r); }
          var items = r.data || [];
          var progress = L.readingListProgress(items, D2.marks);
          var own = l && l.owner_id === uid && !l.is_sample;
          box.innerHTML =
            '<p class="small"><strong>Your progress:</strong> ' +
            esc(progress.label) + " (" + progress.pct + "%)</p>" +
            (items.length ? "<ul class=\"book-items\">" + items.map(
              function (it) {
                var mark = D2.marks.filter(function (m) {
                  return m.list_item_id === it.id; })[0];
                return "<li><div><strong>" + esc(it.title) +
                  "</strong>" + sampleBadge(it) +
                  '<span class="badge">' + esc(it.requirement) +
                  "</span>" +
                  '<div class="small muted">' +
                  esc([it.author, it.edition,
                    it.isbn13 ? "ISBN " + it.isbn13 : ""]
                    .filter(Boolean).join(" · ")) + "</div>" +
                  (it.note ? '<div class="small">' + esc(it.note) +
                    "</div>" : "") + "</div>" +
                  '<div class="row book-mark-row" role="group" aria-label="Mark ' +
                  esc(it.title) + '">' +
                  ["needed", "owned", "borrowed"].map(function (s) {
                    return '<button type="button" class="btn btn--sm ' +
                      (mark && mark.status === s
                        ? "btn--primary" : "btn--soft") +
                      '" data-mark="' + it.id + ":" + s + '">' +
                      s + "</button>";
                  }).join("") +
                  (own ? '<button type="button" class="btn btn--ghost btn--sm" data-item-del="' +
                    it.id + '">' + iconLabel("x", "Remove") + "</button>"
                    : "") +
                  "</div></li>";
              }).join("") + "</ul>"
              : '<p class="muted">No books on this list yet.</p>') +
            (own
              ? '<form class="book-add-item" data-add-item="' + listId +
                '"><div class="grid grid--2">' +
                '<div class="field"><label class="label">Book title</label>' +
                '<input class="input" name="title" maxlength="300" required></div>' +
                '<div class="field"><label class="label">Author</label>' +
                '<input class="input" name="author" maxlength="200"></div>' +
                '<div class="field"><label class="label">ISBN (optional)</label>' +
                '<input class="input" name="isbn" placeholder="978…"></div>' +
                '<div class="field"><label class="label">Requirement</label>' +
                '<select class="select" name="requirement">' +
                L.READING_REQUIREMENTS.map(function (x) {
                  return '<option value="' + x + '">' + x + "</option>";
                }).join("") + "</select></div></div>" +
                '<div class="field"><label class="label">Note (edition, chapters…)</label>' +
                '<input class="input" name="note" maxlength="500"></div>' +
                '<p class="small muted" role="alert"></p>' +
                '<button class="btn btn--soft btn--sm" type="submit">' +
                iconLabel("book", "Add book") + "</button></form>"
              : "");
          $all("[data-mark]", box).forEach(function (b) {
            b.addEventListener("click", function () {
              var parts = b.dataset.mark.split(":");
              API.saveReadingListMark({ list_item_id: parts[0],
                profile_id: uid, status: parts[1] })
                .then(function (r2) {
                  if (r2.error) return fail(r2);
                  toast("Marked " + parts[1] + ".", "success");
                  reload("lists");
                });
            });
          });
          $all("[data-item-del]", box).forEach(function (b) {
            b.addEventListener("click", function () {
              API.deleteReadingListItem(b.dataset.itemDel)
                .then(function (r2) {
                  if (r2.error) return fail(r2);
                  reload("lists");
                });
            });
          });
          var form = box.querySelector("[data-add-item]");
          if (form) form.addEventListener("submit", function (e) {
            e.preventDefault();
            var fd = new FormData(form);
            var input = { title: fd.get("title"),
              author: fd.get("author"), isbn: fd.get("isbn"),
              requirement: fd.get("requirement"),
              note: fd.get("note") };
            var v = L.validateReadingListItem(input);
            if (!v.ok) {
              form.querySelector("[role=alert]").textContent =
                Object.values(v.errors)[0];
              return;
            }
            API.saveReadingListItem({
              list_id: listId, added_by: uid,
              title: String(input.title).trim(),
              author: String(input.author || "").trim(),
              isbn13: L.isbn13(input.isbn || ""),
              requirement: input.requirement,
              note: String(input.note || "").trim(),
              sort_order: items.length
            }).then(function (r2) {
              if (r2.error) return fail(r2);
              toast("Book added to the list.", "success");
              reload("lists");
            });
          });
        });
      }
      ["list-q", "list-subject"].forEach(function (id) {
        document.getElementById(id)
          .addEventListener("input", drawLists);
      });
      $("#list-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var input = { title: $("#lf-title").value,
          subject: $("#lf-subject").value,
          course_code: $("#lf-course").value,
          college: $("#lf-college").value,
          description: $("#lf-desc").value,
          visibility: $("#lf-shared").checked ? "shared" : "private" };
        var v = L.validateReadingList(input);
        if (!v.ok) {
          $("#lf-error").textContent = Object.values(v.errors)[0];
          return;
        }
        API.saveReadingList(Object.assign({
          owner_id: uid, display_name: displayName() }, input))
          .then(function (r) {
            if (r.error) return fail(r);
            toast("Reading list created — add its books.", "success");
            reload("lists");
          });
      });
      drawLists();
    }

    /* ---------- 3. open educational resources ---------- */
    function renderOpen(D) {
      var body = $("#books-body");
      body.innerHTML =
        '<section class="section"><div class="section-head"><div>' +
        "<h2>Open educational resources</h2>" +
        '<p class="muted">Free textbooks and courses from OpenStax, ' +
        "MIT OpenCourseWare, Khan Academy and friends. We link to " +
        "the provider — license labels are their usual terms, " +
        "verify on the provider page before reusing content.</p>" +
        "</div></div>" +
        '<div class="card filter-bar"><div class="grid grid--3">' +
        '<div class="field"><label class="label" for="oer-q">Search</label>' +
        '<input class="input" id="oer-q" type="search" placeholder="Algebra, anatomy, coding…"></div>' +
        '<div class="field"><label class="label" for="oer-subject">Subject</label>' +
        '<select class="select" id="oer-subject"><option value="">Any subject</option>' +
        oerSubjects.map(function (s) {
          return '<option value="' + esc(s) + '">' + esc(s) + "</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="oer-level">Level</label>' +
        '<select class="select" id="oer-level"><option value="">Any level</option>' +
        '<option value="high_school">High school</option>' +
        '<option value="college">College</option></select></div>' +
        "</div></div>" +
        '<div class="grid grid--3" id="oer-grid"></div>' +
        '<p class="small muted">' + esc(booksDs.note || "") +
        " Open resources dataset v" + esc(booksDs.version || "?") +
        ", updated " +
        esc((booksDs.freshness || {}).updatedAt || "") + ".</p>" +
        "</section>";
      function draw() {
        var list = L.filterOer(oer, {
          query: $("#oer-q").value,
          subject: $("#oer-subject").value || null,
          level: $("#oer-level").value || null });
        $("#oer-grid").innerHTML = list.length ? list.map(function (r) {
          return '<article class="card card--hover">' +
            '<div class="row row--between"><span class="badge">' +
            esc(r.subject) + '</span><span class="small muted">' +
            esc(r.type) + " · " +
            (r.level === "high_school" ? "high school" : "college") +
            "</span></div>" +
            '<h3 class="card-title">' + esc(r.title) + "</h3>" +
            '<p class="small muted">' + esc(r.provider) + "</p>" +
            "<p>" + esc(r.note) + "</p>" +
            '<p class="small muted">' + icon("shield", 13) + " " +
            esc(r.licenseLabel) + "</p>" +
            '<div class="row"><a class="btn btn--soft btn--sm" href="' +
            esc(r.url) + '" target="_blank" rel="noopener noreferrer">' +
            iconLabel("arrow-right", "Open at provider") + "</a>" +
            '<button type="button" class="btn btn--ghost btn--sm" data-oer-shelf="' +
            esc(r.id) + '">' + iconLabel("book", "Add to shelf") +
            "</button></div></article>";
        }).join("")
          : emptyState("No open resources match",
              "Loosen the filters — or search the Open Textbook Library.");
        $all("[data-oer-shelf]").forEach(function (b) {
          b.addEventListener("click", function () {
            var r = oer.filter(function (x) {
              return x.id === b.dataset.oerShelf; })[0];
            addToShelf(D, { title: r.title, authors: [r.provider],
              kind: "oer", url: r.url, subject: r.subject },
              "reading", false);
          });
        });
      }
      ["oer-q", "oer-subject", "oer-level"].forEach(function (id) {
        document.getElementById(id).addEventListener("input", draw);
      });
      draw();
    }

    /* ---------- 4. personal shelf ---------- */
    function renderShelf(D) {
      var body = $("#books-body");
      var stats = L.shelfStats(D.shelf);
      function shelfCard(it) {
        return '<article class="card shelf-card" data-shelf-card="' +
          it.id + '">' +
          '<div class="row row--between"><h3 class="card-title">' +
          esc(it.title) + "</h3>" +
          '<span class="badge">' + esc(it.status) +
          (it.owned ? " · owned" : "") + "</span></div>" +
          '<p class="small muted">' +
          esc([it.author, it.subject,
            it.isbn13 ? "ISBN " + it.isbn13 : "", it.kind]
            .filter(Boolean).join(" · ")) + "</p>" +
          (it.resource_url
            ? '<p class="small"><a href="' + esc(it.resource_url) +
              '" target="_blank" rel="noopener noreferrer">' +
              "Open resource</a></p>" : "") +
          '<div class="agg-row"><span>Progress</span>' +
          '<span class="agg-track"><span class="agg-fill" style="width:' +
          it.progress_pct + '%"></span></span><strong>' +
          it.progress_pct + "%</strong></div>" +
          (it.notes ? '<p class="small">' + esc(it.notes) + "</p>" : "") +
          '<form class="shelf-edit" data-shelf-edit="' + it.id + '">' +
          '<div class="grid grid--3">' +
          '<div class="field"><label class="label">Status</label>' +
          '<select class="select" name="status">' +
          L.SHELF_STATUSES.map(function (s) {
            return '<option value="' + s + '"' +
              (it.status === s ? " selected" : "") + ">" + s +
              "</option>";
          }).join("") + "</select></div>" +
          '<div class="field"><label class="label">Progress %</label>' +
          '<input class="input" name="progress" type="number" min="0" ' +
          'max="100" value="' + it.progress_pct + '"></div>' +
          '<label class="check-row"><input type="checkbox" name="owned"' +
          (it.owned ? " checked" : "") + "> I own this</label></div>" +
          '<div class="field"><label class="label">My notes</label>' +
          '<textarea class="textarea" name="notes" rows="2" maxlength="2000">' +
          esc(it.notes || "") + "</textarea></div>" +
          '<div class="row"><button class="btn btn--soft btn--sm" type="submit">Save</button>' +
          '<button type="button" class="btn btn--ghost btn--sm" data-shelf-del="' +
          it.id + '">' + iconLabel("x", "Remove") + "</button>" +
          (L.reviewBasisForShelfItem(it)
            ? '<a class="btn btn--ghost btn--sm" href="#/books?tab=reviews&q=' +
              encodeURIComponent(it.title) + '">' +
              iconLabel("star", "Review it") + "</a>"
            : '<span class="small muted">Mark owned or reading to review it.</span>') +
          "</div></form></article>";
      }
      function group(title, status, emptyText) {
        var items = D.shelf.filter(function (it) {
          return it.status === status; });
        return "<h3>" + esc(title) + " (" + items.length + ")</h3>" +
          (items.length
            ? '<div class="grid grid--2">' + items.map(shelfCard)
                .join("") + "</div>"
            : '<p class="muted">' + esc(emptyText) + "</p>");
      }
      body.innerHTML =
        '<section class="section"><div class="section-head"><div>' +
        "<h2>My shelf</h2>" +
        '<p class="muted">Private to you: ' + stats.total +
        " item(s) · " + stats.want + " on your wishlist · " +
        stats.reading + " reading · " + stats.done + " done · " +
        stats.owned + " owned. Your shelf is also what lets you " +
        "review a book honestly.</p></div></div>" +
        group("Wishlist — want", "want",
          "Nothing wished for yet. Search a book and tap Wishlist.") +
        group("Reading now", "reading", "Nothing in progress.") +
        group("Done", "done", "Finished books land here.") +
        "</section>" +
        '<section class="card"><h2 class="card-title">' +
        icon("book", 18) + " Add to my shelf</h2>" +
        '<form id="shelf-form"><div class="grid grid--2">' +
        '<div class="field"><label class="label" for="sf-title">Title</label>' +
        '<input class="input" id="sf-title" maxlength="300" required></div>' +
        '<div class="field"><label class="label" for="sf-author">Author</label>' +
        '<input class="input" id="sf-author" maxlength="200"></div>' +
        '<div class="field"><label class="label" for="sf-isbn">ISBN (optional)</label>' +
        '<input class="input" id="sf-isbn" placeholder="978…"></div>' +
        '<div class="field"><label class="label" for="sf-status">Status</label>' +
        '<select class="select" id="sf-status">' +
        L.SHELF_STATUSES.map(function (s) {
          return '<option value="' + s + '">' + s + "</option>";
        }).join("") + "</select></div></div>" +
        '<label class="check-row"><input type="checkbox" id="sf-owned"> I own this</label>' +
        '<p class="small muted" id="sf-error" role="alert"></p>' +
        '<button class="btn btn--primary" type="submit">Add to shelf</button>' +
        "</form></section>";
      $all("[data-shelf-edit]").forEach(function (form) {
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var fd = new FormData(form);
          var status = fd.get("status");
          API.saveShelfItem({ id: form.dataset.shelfEdit,
            status: status, owned: !!fd.get("owned"),
            progress_pct: L.normalizeShelfProgress(status,
              fd.get("progress")),
            notes: String(fd.get("notes") || "") })
            .then(function (r) {
              if (r.error) return fail(r);
              toast("Shelf updated.", "success");
              reload("shelf");
            });
        });
      });
      $all("[data-shelf-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteShelfItem(b.dataset.shelfDel).then(function (r) {
            if (r.error) return fail(r);
            toast("Removed from your shelf.", "success");
            reload("shelf");
          });
        });
      });
      $("#shelf-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var input = { title: $("#sf-title").value,
          author: $("#sf-author").value, isbn: $("#sf-isbn").value,
          status: $("#sf-status").value, kind: "book" };
        var v = L.validateShelfItem(input);
        if (!v.ok) {
          $("#sf-error").textContent = Object.values(v.errors)[0];
          return;
        }
        addToShelf(D, { title: input.title,
          authors: input.author ? [input.author] : [],
          isbn13: L.isbn13(input.isbn) },
          input.status, $("#sf-owned").checked);
      });
    }

    /* ---------- 5. shared notes library ---------- */
    function renderNotes(D) {
      var body = $("#books-body");
      var voted = {}, saved = {};
      D.votes.forEach(function (v) { voted[v.note_id] = true; });
      D.saves.forEach(function (s) { saved[s.note_id] = true; });
      function noteCard(n) {
        var own = n.author_id === uid;
        return '<article class="card note-card">' +
          '<div class="row row--between"><h3 class="card-title">' +
          esc(n.title) + sampleBadge(n) + "</h3>" +
          '<span class="badge">' + esc(n.subject) + "</span></div>" +
          '<p class="small muted">by ' +
          esc(n.display_name || "Student") + demoBadge(n.author_id) +
          " · " + esc([n.course_code, n.college].filter(Boolean)
            .join(" · ")) + " · " +
          esc(String(n.created_at).slice(0, 10)) +
          (n.published ? "" : " · unpublished (only you see this)") +
          "</p>" +
          (n.summary ? "<p>" + esc(n.summary) + "</p>" : "") +
          (n.tags && n.tags.length ? chips(n.tags) : "") +
          '<p class="small muted">' + esc(L.noteQualityLabel(n)) +
          "</p>" +
          '<details class="note-body"><summary>Read notes</summary>' +
          '<div class="note-text">' +
          esc(n.body).replace(/\n/g, "<br>") + "</div>" +
          '<p class="small muted">Original notes by ' +
          esc(n.display_name || "the author") +
          ", shared on ClassCircle with attribution. " +
          "Learn from them; do not submit them as your own work.</p>" +
          "</details>" +
          '<div class="row">' +
          (own && !n.is_sample
            ? '<button type="button" class="btn btn--soft btn--sm" data-note-pub="' +
              n.id + '">' +
              (n.published ? "Unpublish" : "Publish") + "</button>" +
              '<button type="button" class="btn btn--ghost btn--sm" data-note-del="' +
              n.id + '">' + iconLabel("x", "Delete") + "</button>"
            : '<button type="button" class="btn btn--soft btn--sm" data-note-vote="' +
              n.id + '">' + icon("check", 14) + " " +
              (voted[n.id] ? "Helpful (voted)" : "Helpful") +
              " · " + (n.helpful_count || 0) + "</button>" +
              '<button type="button" class="btn btn--soft btn--sm" data-note-save="' +
              n.id + '">' + icon("book", 14) + " " +
              (saved[n.id] ? "Saved" : "Save") +
              " · " + (n.save_count || 0) + "</button>" +
              reportButton("shared_note", n.id)) +
          "</div></article>";
      }
      body.innerHTML =
        '<section class="section"><div class="section-head"><div>' +
        "<h2>Shared notes library</h2>" +
        '<p class="muted">Students publish their own original notes ' +
        "and guides with attribution. Helpful votes and saves are " +
        "the quality signal; reports hide at three, and authors can " +
        "unpublish or delete anytime. No textbook copies, ever.</p>" +
        "</div></div>" +
        '<div class="card filter-bar"><div class="grid grid--2">' +
        '<div class="field"><label class="label" for="note-q">Search notes</label>' +
        '<input class="input" id="note-q" type="search" placeholder="Topic, course, subject…"></div>' +
        '<div class="field"><label class="label" for="note-subject">Subject</label>' +
        '<select class="select" id="note-subject"><option value="">Any subject</option>' +
        oerSubjects.map(function (s) {
          return '<option value="' + esc(s) + '">' + esc(s) + "</option>";
        }).join("") + "</select></div></div></div>" +
        '<div id="notes-out"></div></section>' +
        '<section class="card"><h2 class="card-title">' +
        icon("pen-line", 18) + " Publish your notes</h2>" +
        '<form id="note-form"><div class="grid grid--2">' +
        '<div class="field"><label class="label" for="nf-title">Title</label>' +
        '<input class="input" id="nf-title" maxlength="200" placeholder="e.g. Data structures: trees in plain words"></div>' +
        '<div class="field"><label class="label" for="nf-subject">Subject</label>' +
        '<input class="input" id="nf-subject" maxlength="80" placeholder="Computer Science"></div>' +
        '<div class="field"><label class="label" for="nf-course">Course code</label>' +
        '<input class="input" id="nf-course" maxlength="40" placeholder="CS 201"></div>' +
        '<div class="field"><label class="label" for="nf-tags">Tags (comma separated)</label>' +
        '<input class="input" id="nf-tags" maxlength="200" placeholder="trees, exam prep"></div></div>' +
        '<div class="field"><label class="label" for="nf-summary">One-line summary</label>' +
        '<input class="input" id="nf-summary" maxlength="500"></div>' +
        '<div class="field"><label class="label" for="nf-body">Your notes (your own words)</label>' +
        '<textarea class="textarea" id="nf-body" rows="8" maxlength="20000"></textarea></div>' +
        '<label class="check-row"><input type="checkbox" id="nf-attest"> ' +
        esc(L.SHARED_NOTE_ATTESTATION) + "</label>" +
        '<p class="small muted" id="nf-error" role="alert"></p>' +
        '<button class="btn btn--primary" type="submit">Publish notes</button>' +
        "</form></section>";
      function draw() {
        var visible = D.notes.filter(function (n) {
          return n.published || n.author_id === uid; });
        var list = L.searchSharedNotes(visible, {
          query: $("#note-q").value,
          subject: $("#note-subject").value || null });
        /* Own unpublished notes stay visible to their author even
           though searchSharedNotes hides unpublished rows. */
        var ownDrafts = visible.filter(function (n) {
          return !n.published && n.author_id === uid &&
            list.indexOf(n) === -1; });
        var all = ownDrafts.concat(list);
        $("#notes-out").innerHTML = all.length
          ? '<div class="grid grid--2">' + all.map(noteCard).join("") +
            "</div>"
          : emptyState("No notes match yet",
              "Publish the first original notes for this subject.");
        wireNoteCards();
        wireReports(D);
      }
      function wireNoteCards() {
        $all("[data-note-vote]").forEach(function (b) {
          b.addEventListener("click", function () {
            var id = b.dataset.noteVote;
            var call = voted[id]
              ? API.unvoteSharedNote(id, uid)
              : API.voteSharedNote(id, uid);
            call.then(function (r) {
              if (r.error) return fail(r);
              reload("notes");
            });
          });
        });
        $all("[data-note-save]").forEach(function (b) {
          b.addEventListener("click", function () {
            var id = b.dataset.noteSave;
            var call = saved[id]
              ? API.unsaveSharedNoteBookmark(id, uid)
              : API.saveSharedNoteBookmark(id, uid);
            call.then(function (r) {
              if (r.error) return fail(r);
              toast(saved[id] ? "Removed from saved notes."
                : "Saved. Find it here anytime.", "success");
              reload("notes");
            });
          });
        });
        $all("[data-note-pub]").forEach(function (b) {
          b.addEventListener("click", function () {
            var n = D.notes.filter(function (x) {
              return x.id === b.dataset.notePub; })[0];
            API.saveSharedNote({ id: n.id, published: !n.published })
              .then(function (r) {
                if (r.error) return fail(r);
                toast(n.published
                  ? "Unpublished — only you can see it now."
                  : "Published again.", "success");
                reload("notes");
              });
          });
        });
        $all("[data-note-del]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.deleteSharedNote(b.dataset.noteDel).then(function (r) {
              if (r.error) return fail(r);
              toast("Notes deleted.", "success");
              reload("notes");
            });
          });
        });
      }
      ["note-q", "note-subject"].forEach(function (id) {
        document.getElementById(id).addEventListener("input", draw);
      });
      $("#note-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var input = { title: $("#nf-title").value,
          subject: $("#nf-subject").value,
          course_code: $("#nf-course").value,
          summary: $("#nf-summary").value,
          body: $("#nf-body").value,
          own_work_attested: $("#nf-attest").checked };
        var v = L.validateSharedNote(input, {
          is_minor: !!state.profile.is_minor,
          guardian_consent: !!state.profile.guardian_consent });
        if (!v.ok) {
          $("#nf-error").textContent = Object.values(v.errors)[0];
          return;
        }
        API.saveSharedNote({
          author_id: uid, display_name: displayName(),
          title: input.title.trim(), subject: input.subject.trim(),
          course_code: input.course_code.trim(),
          college: state.profile.school || "",
          summary: input.summary.trim(), body: input.body.trim(),
          tags: $("#nf-tags").value.split(",")
            .map(function (t) { return t.trim(); })
            .filter(Boolean).slice(0, 8),
          own_work_attested: true, published: true
        }).then(function (r) {
          if (r.error) return fail(r);
          toast("Notes published with your name on them.", "success");
          reload("notes");
        });
      });
      draw();
    }

    /* ---------- 6. book reviews ---------- */
    function renderReviews(D) {
      var body = $("#books-body");
      var eligible = L.reviewableShelfItems(D.shelf);
      function reviewCard(r) {
        var own = r.profile_id === uid;
        return '<article class="card review-card">' +
          '<div class="row row--between"><h3 class="card-title">' +
          esc(r.title) + sampleBadge(r) + "</h3>" + stars(r.rating) +
          "</div>" +
          '<p class="small muted">' + esc(r.author || "") +
          (r.isbn13 ? " · ISBN " + esc(r.isbn13) : "") + "</p>" +
          "<p><strong>" + esc(r.headline) + "</strong></p>" +
          "<p>" + esc(r.body) + "</p>" +
          '<p class="small muted">by ' +
          esc(r.display_name || "Student") + demoBadge(r.profile_id) +
          " · " + esc(L.REVIEW_BASIS_LABELS[r.basis] || r.basis) +
          " · " + esc(String(r.created_at).slice(0, 10)) + "</p>" +
          '<div class="row">' +
          (own && !r.is_sample
            ? '<button type="button" class="btn btn--ghost btn--sm" data-review-del="' +
              r.id + '">' + iconLabel("x", "Delete my review") +
              "</button>"
            : reportButton("book_review", r.id)) +
          "</div></article>";
      }
      body.innerHTML =
        '<section class="section"><div class="section-head"><div>' +
        "<h2>Book reviews</h2>" +
        '<p class="muted">' + esc(L.REVIEW_HONESTY_NOTE) + "</p>" +
        "</div></div>" +
        '<div class="card filter-bar"><div class="field">' +
        '<label class="label" for="review-q">Search reviews by title or author</label>' +
        '<input class="input" id="review-q" type="search" value="' +
        esc(params.q || "") + '" placeholder="e.g. Clean Code"></div></div>' +
        '<div id="reviews-out"></div></section>' +
        '<section class="card"><h2 class="card-title">' +
        icon("star", 18) + " Review a book from your shelf</h2>" +
        (eligible.length
          ? '<form id="review-form">' +
            '<div class="grid grid--2">' +
            '<div class="field"><label class="label" for="rf-book">Book (owned or read on your shelf)</label>' +
            '<select class="select" id="rf-book">' +
            eligible.map(function (it) {
              return '<option value="' + esc(it.book_key) + '">' +
                esc(it.title) + " — " +
                esc(L.REVIEW_BASIS_LABELS[
                  L.reviewBasisForShelfItem(it)]) + "</option>";
            }).join("") + "</select></div>" +
            '<div class="field"><label class="label" for="rf-rating">Rating</label>' +
            '<select class="select" id="rf-rating">' +
            [5, 4, 3, 2, 1].map(function (n) {
              return '<option value="' + n + '">' + n +
                " star" + (n === 1 ? "" : "s") + "</option>";
            }).join("") + "</select></div></div>" +
            '<div class="field"><label class="label" for="rf-headline">Headline</label>' +
            '<input class="input" id="rf-headline" maxlength="160" placeholder="e.g. Clear examples, tough problem sets"></div>' +
            '<div class="field"><label class="label" for="rf-body">Your honest take</label>' +
            '<textarea class="textarea" id="rf-body" rows="4" maxlength="3000" ' +
            'placeholder="What helped you learn? What should the next student know about this edition?"></textarea></div>' +
            '<p class="small muted" id="rf-error" role="alert"></p>' +
            '<button class="btn btn--primary" type="submit">Publish review</button>' +
            "</form>"
          : '<p class="muted">No reviewable books yet. Mark a book ' +
            "<strong>owned</strong> or <strong>reading/done</strong> on " +
            '<a href="#/books?tab=shelf">My shelf</a> first — reviews ' +
            "come from students who actually have the book, and the " +
            "database checks your shelf.</p>") +
        "</section>";
      function draw() {
        var q = $("#review-q").value.trim().toLowerCase();
        var list = D.reviews.filter(function (r) {
          return !q || [r.title, r.author].join(" ")
            .toLowerCase().indexOf(q) !== -1;
        });
        var summaryHtml = "";
        if (q && list.length) {
          var keys = {};
          list.forEach(function (r) { keys[r.book_key] = true; });
          if (Object.keys(keys).length === 1)
            summaryHtml = '<p class="small"><strong>' +
              esc(L.reviewSummary(list).label) + "</strong> for " +
              esc(list[0].title) + "</p>";
        }
        $("#reviews-out").innerHTML = summaryHtml +
          (list.length
            ? '<div class="grid grid--2">' + list.map(reviewCard)
                .join("") + "</div>"
            : emptyState("No reviews match yet",
                "Be the first shelf-checked reviewer for this book."));
        $all("[data-review-del]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.deleteBookReview(b.dataset.reviewDel)
              .then(function (r) {
                if (r.error) return fail(r);
                toast("Review deleted.", "success");
                reload("reviews");
              });
          });
        });
        wireReports(D);
      }
      $("#review-q").addEventListener("input", draw);
      var form = $("#review-form");
      if (form) form.addEventListener("submit", function (e) {
        e.preventDefault();
        var key = $("#rf-book").value;
        var shelfRow = eligible.filter(function (it) {
          return it.book_key === key; })[0];
        var input = { book_key: key,
          title: shelfRow ? shelfRow.title : "",
          rating: Number($("#rf-rating").value),
          headline: $("#rf-headline").value,
          body: $("#rf-body").value };
        var v = L.validateBookReview(input, D.shelf);
        if (!v.ok) {
          $("#rf-error").textContent = Object.values(v.errors)[0];
          return;
        }
        var existing = D.reviews.filter(function (r) {
          return r.profile_id === uid && r.book_key === key; })[0];
        API.saveBookReview({
          id: existing ? existing.id : undefined,
          profile_id: uid, display_name: displayName(),
          book_key: key, isbn13: shelfRow.isbn13 || "",
          title: shelfRow.title, author: shelfRow.author || "",
          rating: input.rating, headline: input.headline.trim(),
          body: input.body.trim(), basis: v.basis
        }).then(function (r) {
          if (r.error) return fail(r);
          toast(existing ? "Review updated." : "Review published.",
            "success");
          reload("reviews", { q: shelfRow.title });
        });
      });
      draw();
    }
  }

  /* ---------- career & future (v1.26, pillar 10 complete) -----
     Portfolio builder, internship program discovery + tracker,
     mock interview practice by field, LinkedIn guidance, alumni
     mentors, career progress dashboard. No fake listings: the
     program guide links to official pages with typical windows
     labeled; tracked opportunities are added by the student.
     Resume (v1.23) and roadmaps/certifications discovery (v1.24)
     are linked, not duplicated. Persona framing: HS explores
     lightly, college launches, tutor/mentor guides, alumni
     gives back. */
  var CAREER_TABS = [
    { id: "dashboard", label: "Dashboard", icon: "target" },
    { id: "portfolio", label: "Portfolio", icon: "layers" },
    { id: "internships", label: "Internships", icon: "briefcase" },
    { id: "interview", label: "Mock interviews", icon: "mic" },
    { id: "linkedin", label: "LinkedIn", icon: "users" },
    { id: "alumni", label: "Alumni mentors", icon: "graduation-cap" }
  ];
  function vCareer(params) {
    params = params || {};
    if (!state.profile) {
      view.innerHTML = '<div class="page">' +
        pageHead("Career & future", "Finish your profile first",
          "Your portfolio, internship tracker and career dashboard " +
          "save to your profile.") +
        '<a class="btn btn--primary" href="#/onboarding">' +
        "Finish profile</a></div>";
      return;
    }
    var tab = CAREER_TABS.some(function (t) {
      return t.id === params.tab; }) ? params.tab : "dashboard";
    var uid = state.profile.id;
    var persona = L.personaOf(state.profile);
    var framing = L.careerFraming(state.profile);
    var careerDs = DATA.career || {};
    var programs = careerDs.programs || [];
    var certCatalog = (DATA.discovery &&
      DATA.discovery.certifications) || [];
    var sharedOwner = params.u && params.u !== uid ? params.u : null;
    view.innerHTML = skeleton(3);
    Promise.all([
      API.myPortfolio(uid), API.samplePortfolio(),
      API.myInternships(uid), API.myMockPractice(uid),
      API.myLinkedinProgress(uid), API.listAlumni({ limit: 60 }),
      API.myAlumniProfile(uid), API.myCertifications(uid),
      API.myRoadmapProgress(uid), API.myMentorshipRequests(uid),
      API.listMentorOffers({}), API.myBlocks(uid),
      sharedOwner ? API.publicPortfolio(sharedOwner)
        : Promise.resolve({ data: [], error: null })
    ]).then(function (res) {
      render({
        portfolio: res[0].data || [], samplePortfolio: res[1].data || [],
        internships: res[2].data || [], mock: res[3].data || [],
        linkedin: res[4].data || null, alumni: res[5].data || [],
        myAlumni: res[6].data || null, certs: res[7].data || [],
        roadmaps: res[8].data || [], mentorReqs: res[9].data || [],
        mentorOffers: res[10].data || [],
        blockedIds: (res[11].data || []).map(function (b) {
          return b.blocked_id; }),
        sharedPortfolio: res[12].data || [],
        failed: res.slice(0, 9).some(function (r) { return r.error; })
      });
    }).catch(function () {
      view.innerHTML = '<div class="page">' +
        pageHead("Career & future", "Could not load just now",
          "Your career records are safe — try again in a moment.") +
        '<a class="btn btn--primary" href="#/career">Try again</a></div>';
    });

    function fail(r) {
      toast((r && r.error && r.error.message) ||
        "That did not save. Try again.", "error");
    }
    function reload(nextTab, extra) {
      vCareer(Object.assign({ tab: nextTab || tab }, extra || {}));
    }
    function displayName() {
      return state.profile.display_name || "Student";
    }
    function sampleBadge(row) {
      return row && row.is_sample
        ? ' <span class="badge badge--demo" title="Sample content from the pilot demo community — not a real student">Sample</span>'
        : "";
    }
    function field(id, label, inner, hint) {
      return '<div class="field"><label class="label" for="' + id +
        '">' + esc(label) + "</label>" + inner +
        (hint ? '<div class="field-hint">' + esc(hint) + "</div>"
              : "") + "</div>";
    }
    function input(id, value, attrs) {
      return '<input class="input" id="' + id + '" value="' +
        esc(value || "") + '"' + (attrs || "") + ">";
    }
    function select(id, options, value) {
      return '<select class="select" id="' + id + '">' +
        options.map(function (o) {
          var v = typeof o === "string" ? o : o.id;
          var label = typeof o === "string" ? o : o.label;
          return '<option value="' + esc(v) + '"' +
            (v === value ? " selected" : "") + ">" + esc(label) +
            "</option>";
        }).join("") + "</select>";
    }
    function val(id) {
      var el = document.getElementById(id);
      return el ? el.value.trim() : "";
    }

    function render(D) {
      view.innerHTML = '<div class="page career-page">' +
        pageHead("Career & future", framing.title, framing.body) +
        (D.failed ? '<div class="banner banner--warn">' +
          icon("alert-circle", 16) +
          "<span>Some of your records could not load. What you see " +
          "may be incomplete — refresh in a moment.</span></div>"
          : "") +
        '<div class="banner banner--info">' + icon("shield", 16) +
        "<span>" + esc(L.CAREER_HONESTY_NOTE) + "</span></div>" +
        '<nav class="segmented career-tabs" role="tablist" ' +
        'aria-label="Career and future">' +
        CAREER_TABS.map(function (t) {
          return '<button type="button" role="tab" data-career-tab="' +
            t.id + '"' + (t.id === tab
              ? ' class="active" aria-selected="true"'
              : ' aria-selected="false"') + ">" +
            iconLabel(t.icon, t.label, 15) + "</button>";
        }).join("") + "</nav>" +
        '<div id="career-body"></div></div>';
      $all("[data-career-tab]").forEach(function (b) {
        b.addEventListener("click", function () {
          go("career?tab=" + b.dataset.careerTab);
        });
      });
      ({ dashboard: renderDashboard, portfolio: renderPortfolio,
         internships: renderInternships, interview: renderMock,
         linkedin: renderLinkedin, alumni: renderAlumni
       })[tab](D);
    }

    /* ---------- 6. career progress dashboard ---------- */
    function renderDashboard(D) {
      var body = $("#career-body");
      var dash = L.careerDashboard({
        portfolio: D.portfolio, internships: D.internships,
        mockPractice: D.mock, linkedin: D.linkedin,
        certifications: D.certs, roadmapProgress: D.roadmaps
      }, todayStr());
      var professions = (DATA.professions &&
        DATA.professions.professions) || [];
      var profName = {};
      professions.forEach(function (p) { profName[p.id] = p.title; });
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("target", 18) + " Your career progress</h2>" +
        '<p class="muted">' + dash.doneCount + " of " +
        dash.totalParts + " foundations in place (" + dash.percent +
        "%). This counts your own tracking — portfolio, pipeline, " +
        "practice, profile, certifications, roadmap steps. It is " +
        "a checklist, never a score of your worth.</p>" +
        '<div class="grid grid--3">' + dash.parts.map(function (p) {
          return '<article class="card career-part"><div class="row ' +
            'row--between"><h3 class="card-title">' + esc(p.label) +
            '</h3><span class="badge">' + esc(String(p.value)) +
            "</span></div><p class=\"small\">" +
            icon(p.done ? "check-circle" : "info", 14) + " " +
            esc(p.hint) + "</p></article>";
        }).join("") + "</div>" +
        (dash.nextActions.length
          ? "<h3>Next honest steps</h3>" +
            '<div class="stack stack--sm">' +
            dash.nextActions.map(function (a) {
              var qs = a.params ? "?" + Object.keys(a.params)
                .map(function (k) {
                  return k + "=" + encodeURIComponent(a.params[k]);
                }).join("&") : "";
              return '<div class="list-item"><span><strong>' +
                esc(a.title) + '</strong><br><span class="small ' +
                'muted">' + esc(a.detail) + "</span></span>" +
                '<span class="row"><span class="badge">' +
                esc(a.urgency) + '</span><a class="btn btn--soft ' +
                'btn--sm" href="#/' + a.route + qs + '">Open</a>' +
                "</span></div>";
            }).join("") + "</div>" : "") +
        "</section>" +
        '<section class="card"><h2 class="card-title">' +
        icon("compass", 18) + " Roadmaps you are following</h2>" +
        (D.roadmaps.length
          ? '<div class="stack stack--sm">' + D.roadmaps.map(
              function (r) {
                var prof = professions.filter(function (p) {
                  return p.id === r.career_id; })[0];
                var prog = prof
                  ? L.roadmapProgress(prof, r.done_step_ids || [])
                  : null;
                return '<div class="list-item"><span><strong>' +
                  esc(profName[r.career_id] || r.career_id) +
                  "</strong><br><span class=\"small muted\">" +
                  (prog ? prog.done + " of " + prog.total +
                    " steps · next: " +
                    esc(prog.nextStep ? prog.nextStep.title
                                      : "all steps ticked")
                        : (r.done_step_ids || []).length +
                          " steps ticked") +
                  '</span></span><a class="btn btn--soft btn--sm" ' +
                  'href="#/discover?tab=roadmaps">Open roadmap</a>' +
                  "</div>";
              }).join("") + "</div>"
          : '<p class="muted">No roadmap yet. Pick a career in ' +
            '<a href="#/discover?tab=roadmaps">discovery</a> and ' +
            "tick steps as you do them — they show up here.</p>") +
        '<p class="small muted">Resume builder lives in ' +
        (persona === "high_school"
          ? '<a href="#/admissions?tab=resume">admissions extras</a>'
          : "admissions extras (opt-in path) and your portfolio " +
            "below feeds it") +
        "; professions and salary bands (approximate, BLS-sourced) " +
        'in <a href="#/professions">professions</a>.</p></section>' +
        '<section class="card" id="cert-card"></section>';
      renderCerts(D);
    }

    function renderCerts(D) {
      var card = $("#cert-card");
      if (!card) return;
      card.innerHTML = '<h2 class="card-title">' +
        icon("trophy", 18) + " Certifications you are tracking</h2>" +
        '<p class="muted">From ' +
        '<a href="#/discover?tab=certifications">certification ' +
        "discovery</a> or your own. Verify fees and eligibility on " +
        "the official provider page; a certificate supports a " +
        "path, it never guarantees a job. Target dates join your " +
        "reminder center.</p>" +
        (D.certs.length
          ? '<div class="stack stack--sm">' + D.certs.map(
              function (c, i) {
                var label = L.CERT_TRACK_STATUSES.filter(
                  function (s) { return s.id === c.status; })[0];
                return '<div class="list-item"><span><strong>' +
                  esc(c.name) + "</strong>" +
                  (c.provider ? " · " + esc(c.provider) : "") +
                  '<br><span class="small muted">' +
                  esc(label ? label.label : c.status) +
                  (c.target_date ? " · target " + c.target_date : "") +
                  (c.earned_on ? " · earned " + c.earned_on : "") +
                  (c.credential_url
                    ? ' · <a href="' + esc(c.credential_url) +
                      '" target="_blank" rel="noopener noreferrer">' +
                      "credential</a>" : "") +
                  '</span></span><span class="row">' +
                  '<button type="button" class="btn btn--ghost ' +
                  'btn--sm" data-cert-edit="' + i + '">Edit</button>' +
                  '<button type="button" class="btn btn--ghost ' +
                  'btn--sm" data-cert-del="' + i + '">Delete</button>' +
                  "</span></div>";
              }).join("") + "</div>"
          : '<p class="muted">None tracked yet.</p>') +
        '<form id="cert-form"><div class="grid grid--3">' +
        field("cert-pick", "From discovery (or type below)",
          '<select class="select" id="cert-pick">' +
          '<option value="">Custom certification</option>' +
          certCatalog.map(function (c) {
            return '<option value="' + esc(c.id) + '">' +
              esc(c.name) + " (" + esc(c.provider) + ")</option>";
          }).join("") + "</select>") +
        field("cert-name", "Certification name",
          input("cert-name", "", ' maxlength="160"')) +
        field("cert-provider", "Provider",
          input("cert-provider", "", ' maxlength="160"')) +
        field("cert-status", "Status",
          select("cert-status", L.CERT_TRACK_STATUSES, "planned")) +
        field("cert-target", "Target date",
          input("cert-target", "", ' type="date"')) +
        field("cert-earned", "Earned on",
          input("cert-earned", "", ' type="date"')) +
        field("cert-url", "Credential link (https, optional)",
          input("cert-url", "", ' placeholder="https://…"')) +
        "</div>" +
        '<button class="btn btn--primary btn--sm" type="submit" ' +
        'id="cert-save">Track certification</button></form>';
      var editing = null;
      $("#cert-pick").addEventListener("change", function () {
        var c = certCatalog.filter(function (x) {
          return x.id === this.value; })[0];
        if (c) {
          $("#cert-name").value = c.name;
          $("#cert-provider").value = c.provider;
        }
      });
      $all("[data-cert-edit]").forEach(function (b) {
        b.addEventListener("click", function () {
          editing = D.certs[Number(b.dataset.certEdit)];
          $("#cert-pick").value = editing.cert_id || "";
          $("#cert-name").value = editing.name;
          $("#cert-provider").value = editing.provider || "";
          $("#cert-status").value = editing.status;
          $("#cert-target").value = editing.target_date || "";
          $("#cert-earned").value = editing.earned_on || "";
          $("#cert-url").value = editing.credential_url || "";
          $("#cert-save").textContent = "Save changes";
          $("#cert-name").focus();
        });
      });
      $all("[data-cert-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteCertification(
            D.certs[Number(b.dataset.certDel)].id)
            .then(function (r) {
              if (r.error) fail(r); else reload("dashboard");
            });
        });
      });
      $("#cert-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var row = {
          profile_id: uid, cert_id: val("cert-pick"),
          name: val("cert-name"), provider: val("cert-provider"),
          status: val("cert-status"),
          target_date: val("cert-target") || null,
          earned_on: val("cert-earned") || null,
          credential_url: val("cert-url"), notes: ""
        };
        if (editing) row.id = editing.id;
        var v = L.validateCertTrack(row);
        if (!v.ok) {
          toast(Object.values(v.errors)[0], "error"); return;
        }
        API.saveCertification(row).then(function (r) {
          if (r.error) fail(r);
          else {
            toast("Certification tracked.", "success");
            reload("dashboard");
          }
        });
      });
    }

    /* ---------- 1. portfolio builder ---------- */
    function portfolioCard(r, mine) {
      return '<article class="card career-portfolio-item">' +
        '<div class="row row--between"><h3 class="card-title">' +
        esc(r.title) + sampleBadge(r) + '</h3><span class="badge">' +
        esc(L.portfolioKindLabel(r.kind)) + "</span></div>" +
        '<p class="small muted">' +
        esc([r.display_name, r.role_title, r.org, r.dates_label]
          .filter(Boolean).join(" · ")) + "</p>" +
        (r.summary ? "<p>" + esc(r.summary) + "</p>" : "") +
        (r.outcomes ? '<p><strong>Outcome:</strong> ' +
          esc(r.outcomes) + "</p>" : "") +
        ((r.skills || []).length ? chips(r.skills) : "") +
        '<div class="row career-actions">' +
        (r.link_url
          ? '<a class="btn btn--soft btn--sm" href="' +
            esc(r.link_url) + '" target="_blank" ' +
            'rel="noopener noreferrer">' +
            iconLabel("link", "View work", 14) + "</a>" : "") +
        (mine
          ? '<span class="badge">' +
            (r.visibility === "public"
              ? "Public to signed-in members" : "Private") +
            '</span><button type="button" class="btn btn--ghost ' +
            'btn--sm" data-pf-edit="' + esc(r.id) + '">Edit</button>' +
            '<button type="button" class="btn btn--ghost btn--sm" ' +
            'data-pf-toggle="' + esc(r.id) + '">' +
            (r.visibility === "public" ? "Make private"
                                       : "Make public") +
            '</button><button type="button" class="btn btn--ghost ' +
            'btn--sm" data-pf-del="' + esc(r.id) +
            '">Delete</button>'
          : (r.is_sample ? "" :
            '<button type="button" class="btn btn--ghost btn--sm" ' +
            'data-pf-report="' + esc(r.id) + '">' +
            iconLabel("flag", "Report", 14) + "</button>")) +
        "</div></article>";
    }
    function renderPortfolio(D) {
      var body = $("#career-body");
      var stats = L.portfolioStats(D.portfolio);
      var shareUrl = location.origin + location.pathname +
        "#/career?tab=portfolio&u=" + uid;
      var editing = null;
      body.innerHTML =
        (sharedOwner
          ? '<section class="card"><h2 class="card-title">' +
            icon("layers", 18) + " Shared portfolio</h2>" +
            (D.sharedPortfolio.length
              ? '<p class="muted">Public items shared by ' +
                esc(D.sharedPortfolio[0].display_name ||
                    "a ClassCircle member") +
                ". Self-reported work — links go to the work " +
                "itself.</p>" +
                D.sharedPortfolio.map(function (r) {
                  return portfolioCard(r, false);
                }).join("")
              : '<p class="muted">No public portfolio items at ' +
                "this link. The owner may have made them " +
                "private.</p>") +
            '<a class="btn btn--soft btn--sm" href="#/career?' +
            'tab=portfolio">Back to my portfolio</a></section>'
          : "") +
        '<section class="card"><h2 class="card-title">' +
        icon("layers", 18) + " Your portfolio</h2>" +
        '<p class="muted">Projects and experiences that prove ' +
        "your skills — for internships, research, and first jobs. " +
        stats.total + " item(s), " + stats.publicCount +
        " public, " + stats.skills.length + " skill(s) shown. " +
        "Private by default; public items are visible to " +
        "signed-in ClassCircle members through your share link " +
        "(never anonymous, never sold).</p>" +
        '<div class="row"><button type="button" class="btn ' +
        'btn--soft btn--sm" id="pf-share">' +
        iconLabel("link", "Copy share link", 14) + "</button>" +
        '<button type="button" class="btn btn--soft btn--sm" ' +
        'id="pf-print">' + iconLabel("file-text",
          "Print / save PDF", 14) + "</button>" +
        '<button type="button" class="btn btn--ghost btn--sm" ' +
        'id="pf-copy">Copy as text</button></div>' +
        '<form id="pf-form"><div class="grid grid--3">' +
        field("pf-title", "Title",
          input("pf-title", "", ' maxlength="160" ' +
            'placeholder="Campus food-bank inventory app"')) +
        field("pf-kind", "Kind",
          select("pf-kind", L.PORTFOLIO_KINDS, "project")) +
        field("pf-role", "Your role",
          input("pf-role", "", ' maxlength="160" ' +
            'placeholder="Builder, team lead, researcher…"')) +
        field("pf-org", "Organization / course",
          input("pf-org", "", ' maxlength="160"')) +
        field("pf-dates", "Dates",
          input("pf-dates", "", ' maxlength="80" ' +
            'placeholder="Fall 2026"')) +
        field("pf-visibility", "Visibility",
          select("pf-visibility", [
            { id: "private", label: "Private (only me)" },
            { id: "public",
              label: "Public (signed-in members, share link)" }
          ], "private")) +
        field("pf-skills", "Skills (comma separated)",
          input("pf-skills", "", ' placeholder="Python, teamwork, ' +
            'data cleaning"')) +
        field("pf-link", "Link to the work (https, optional)",
          input("pf-link", "", ' placeholder="https://…"')) +
        "</div>" +
        field("pf-summary", "What you did",
          '<textarea class="textarea" id="pf-summary" rows="3" ' +
          'maxlength="2000"></textarea>') +
        field("pf-outcomes", "Outcome (honest numbers if you have them)",
          '<textarea class="textarea" id="pf-outcomes" rows="2" ' +
          'maxlength="1000" placeholder="Used by 40 volunteers; ' +
          'cut counting time in half"></textarea>') +
        '<button class="btn btn--primary btn--sm" type="submit" ' +
        'id="pf-save">Add to portfolio</button></form></section>' +
        '<section class="portfolio-print-card"><div ' +
        'id="pf-list" class="stack">' +
        (D.portfolio.length
          ? D.portfolio.map(function (r) {
              return portfolioCard(r, true); }).join("")
          : emptyState("No portfolio items yet",
              "Add one project, job, research role, or volunteer " +
              "experience you are proud of. Three strong items " +
              "beat ten vague ones.")) +
        "</div></section>" +
        (D.samplePortfolio.length
          ? '<section class="section"><div class="section-head">' +
            "<div><h2>Sample portfolio</h2>" +
            '<p class="muted">Labeled demo content from the ' +
            "pilot community — an example of shape, not a real " +
            "student.</p></div></div>" +
            D.samplePortfolio.map(function (r) {
              return portfolioCard(r, false); }).join("") +
            "</section>" : "");
      $("#pf-share").addEventListener("click", function () {
        if (navigator.clipboard) {
          navigator.clipboard.writeText(shareUrl).then(function () {
            toast(stats.publicCount
              ? "Share link copied — public items are visible to signed-in members."
              : "Share link copied. Make at least one item public so visitors see your work.",
              "success");
          });
        } else toast(shareUrl);
      });
      $("#pf-print").addEventListener("click", function () {
        document.body.classList.add("printing-portfolio");
        window.print();
        setTimeout(function () {
          document.body.classList.remove("printing-portfolio");
        }, 500);
      });
      $("#pf-copy").addEventListener("click", function () {
        var text = L.portfolioPlainText(displayName(),
          state.profile.headline || "", D.portfolio);
        if (navigator.clipboard) {
          navigator.clipboard.writeText(text).then(function () {
            toast("Portfolio copied as plain text.", "success");
          });
        } else toast(text);
      });
      $all("[data-pf-edit]").forEach(function (b) {
        b.addEventListener("click", function () {
          editing = D.portfolio.filter(function (r) {
            return r.id === b.dataset.pfEdit; })[0];
          if (!editing) return;
          $("#pf-title").value = editing.title;
          $("#pf-kind").value = editing.kind;
          $("#pf-role").value = editing.role_title || "";
          $("#pf-org").value = editing.org || "";
          $("#pf-dates").value = editing.dates_label || "";
          $("#pf-visibility").value = editing.visibility;
          $("#pf-skills").value = (editing.skills || []).join(", ");
          $("#pf-link").value = editing.link_url || "";
          $("#pf-summary").value = editing.summary || "";
          $("#pf-outcomes").value = editing.outcomes || "";
          $("#pf-save").textContent = "Save changes";
          $("#pf-title").focus();
        });
      });
      $all("[data-pf-toggle]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = D.portfolio.filter(function (x) {
            return x.id === b.dataset.pfToggle; })[0];
          if (!r) return;
          var next = r.visibility === "public" ? "private"
                                               : "public";
          var v = L.validatePortfolioItem(
            Object.assign({}, r, { visibility: next }),
            state.profile);
          if (!v.ok) {
            toast(Object.values(v.errors)[0], "error"); return;
          }
          API.savePortfolioItem(Object.assign({}, r,
            { visibility: next })).then(function (res) {
            if (res.error) fail(res);
            else {
              toast(next === "public"
                ? "Public to signed-in members via your share link."
                : "Private again.", "success");
              reload("portfolio");
            }
          });
        });
      });
      $all("[data-pf-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deletePortfolioItem(b.dataset.pfDel)
            .then(function (r) {
              if (r.error) fail(r); else reload("portfolio");
            });
        });
      });
      $all("[data-pf-report]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.reportPortfolioItem(b.dataset.pfReport, uid, "other")
            .then(function (r) {
              if (r.error) fail(r);
              else toast("Reported — thank you. Three reports " +
                "hide it pending human review.", "success");
            });
        });
      });
      $("#pf-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var row = {
          owner_id: uid, display_name: displayName(),
          title: val("pf-title"), kind: val("pf-kind"),
          role_title: val("pf-role"), org: val("pf-org"),
          summary: val("pf-summary"), outcomes: val("pf-outcomes"),
          skills: L.cleanTags(val("pf-skills"), 12, 40),
          link_url: val("pf-link"), dates_label: val("pf-dates"),
          visibility: val("pf-visibility"),
          sort_order: editing ? editing.sort_order || 0 : 0
        };
        if (editing) row.id = editing.id;
        var v = L.validatePortfolioItem(row, state.profile);
        if (!v.ok) {
          toast(Object.values(v.errors)[0], "error"); return;
        }
        API.savePortfolioItem(row).then(function (r) {
          if (r.error) fail(r);
          else {
            toast("Portfolio saved.", "success");
            reload("portfolio");
          }
        });
      });
    }

    /* ---------- 2. internships: guide + tracker ---------- */
    function renderInternships(D) {
      var body = $("#career-body");
      var pipeline = L.internshipPipeline(D.internships,
        todayStr());
      var editing = null;
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("briefcase", 18) + " Your opportunity tracker</h2>" +
        '<p class="muted">Only opportunities you found and ' +
        "added — ClassCircle never invents listings. Deadlines " +
        "join your reminder center. Pipeline: " +
        L.INTERNSHIP_STATUSES.map(function (s) {
          return pipeline.counts[s.id] + " " +
            s.label.toLowerCase();
        }).join(" · ") + ".</p>" +
        (persona === "high_school"
          ? '<p class="small muted">High school mode: explore ' +
            "program types below and track summer programs or " +
            "shadowing you find. College applications stay first.</p>"
          : "") +
        (D.internships.length
          ? '<div class="stack stack--sm">' +
            D.internships.map(function (r, i) {
              var d = r.deadline
                ? L.daysUntil(r.deadline) : null;
              return '<div class="list-item"><span><strong>' +
                esc(r.company) + " — " + esc(r.role_title) +
                '</strong><br><span class="small muted">' +
                esc(L.internshipStatusLabel(r.status)) +
                (r.program_type ? " · " + esc(r.program_type) : "") +
                (r.deadline ? " · deadline " + r.deadline +
                  (d != null ? " (" + (d < 0
                    ? Math.abs(d) + "d ago" : d + "d left") + ")"
                    : "") : "") +
                (r.next_step ? " · next: " + esc(r.next_step) : "") +
                (r.url ? ' · <a href="' + esc(r.url) +
                  '" target="_blank" rel="noopener noreferrer">' +
                  "official posting</a>" : "") +
                '</span></span><span class="row">' +
                '<select class="select career-status" ' +
                'data-int-status="' + i + '" aria-label="Stage">' +
                L.INTERNSHIP_STATUSES.map(function (s) {
                  return '<option value="' + s.id + '"' +
                    (s.id === r.status ? " selected" : "") + ">" +
                    esc(s.label) + "</option>";
                }).join("") + "</select>" +
                '<button type="button" class="btn btn--ghost ' +
                'btn--sm" data-int-edit="' + i + '">Edit</button>' +
                '<button type="button" class="btn btn--ghost ' +
                'btn--sm" data-int-del="' + i +
                '">Delete</button></span></div>';
            }).join("") + "</div>"
          : emptyState("Nothing tracked yet",
              "Find a real posting through the program guide " +
              "below, then add it here with its official link " +
              "and deadline.")) +
        '<form id="int-form"><div class="grid grid--3">' +
        field("int-company", "Company / program",
          input("int-company", "", ' maxlength="160"')) +
        field("int-role", "Role",
          input("int-role", "", ' maxlength="160"')) +
        field("int-type", "Program type",
          input("int-type", "", ' maxlength="80" ' +
            'placeholder="Summer internship, REU, co-op…"')) +
        field("int-status", "Stage",
          select("int-status", L.INTERNSHIP_STATUSES, "saved")) +
        field("int-deadline", "Deadline (from official posting)",
          input("int-deadline", "", ' type="date"')) +
        field("int-applied", "Applied on",
          input("int-applied", "", ' type="date"')) +
        field("int-url", "Official posting link (https)",
          input("int-url", "", ' placeholder="https://…"')) +
        field("int-next", "Next step",
          input("int-next", "", ' maxlength="500"')) +
        "</div>" +
        field("int-notes", "Notes (private)",
          '<textarea class="textarea" id="int-notes" rows="2" ' +
          'maxlength="2000"></textarea>') +
        '<button class="btn btn--primary btn--sm" type="submit" ' +
        'id="int-save">Track opportunity</button></form></section>' +
        '<section class="card"><h2 class="card-title">' +
        icon("compass", 18) +
        " Where real internships live</h2>" +
        '<p class="muted">' + esc(careerDs.note || "") + "</p>" +
        '<div class="grid grid--3">' +
        field("prog-q", "Search program types",
          '<input class="input" id="prog-q" type="search" ' +
          'placeholder="Research, federal, finance…">') +
        field("prog-field", "Field",
          '<select class="select" id="prog-field">' +
          '<option value="">All fields</option>' +
          (careerDs.fields || []).map(function (f) {
            return '<option value="' + esc(f) + '">' + esc(f) +
              "</option>";
          }).join("") + "</select>") +
        "</div><div id=\"prog-list\" class=\"stack\"></div>" +
        '<p class="small muted">Dataset v' +
        esc(careerDs.version || "") + ", updated " +
        esc((careerDs.freshness || {}).updatedAt || "") +
        ". Typical windows are planning patterns, not current " +
        "deadlines — the official page decides.</p></section>";
      function drawPrograms() {
        var list = L.filterInternshipPrograms(programs, {
          query: val("prog-q"), field: val("prog-field") });
        $("#prog-list").innerHTML = list.length
          ? list.map(function (p) {
              return '<article class="card career-program">' +
                '<div class="row row--between"><h3 ' +
                'class="card-title">' + esc(p.title) +
                '</h3><span class="badge">' + esc(p.type) +
                "</span></div>" +
                '<p class="small muted">' + esc(p.org) + " · " +
                esc((p.fields || []).join(", ")) + "</p>" +
                "<p><strong>Typical window:</strong> " +
                esc(p.typicalWindow) + "</p>" +
                "<p><strong>Who:</strong> " + esc(p.eligibility) +
                "</p><p><strong>Where to find it:</strong> " +
                esc(p.where) + "</p>" +
                '<div class="row"><a class="btn btn--soft btn--sm" ' +
                'href="' + esc(p.url) + '" target="_blank" ' +
                'rel="noopener noreferrer">' +
                iconLabel("link", p.urlLabel, 14) + "</a>" +
                '<button type="button" class="btn btn--ghost ' +
                'btn--sm" data-prog-track="' + esc(p.id) +
                '">Track one I found</button></div></article>';
            }).join("")
          : emptyState("No program types match",
              "Loosen the search — there is a path in here.");
        $all("[data-prog-track]").forEach(function (b) {
          b.addEventListener("click", function () {
            var p = programs.filter(function (x) {
              return x.id === b.dataset.progTrack; })[0];
            if (!p) return;
            $("#int-type").value = p.title;
            $("#int-company").focus();
            toast("Add the company and role from the official " +
              "posting you found — we never prefill a fake " +
              "listing.", "info");
            window.scrollTo(0, 0);
          });
        });
      }
      $("#prog-q").addEventListener("input", drawPrograms);
      $("#prog-field").addEventListener("change", drawPrograms);
      drawPrograms();
      $all("[data-int-status]").forEach(function (sel) {
        sel.addEventListener("change", function () {
          var r = D.internships[Number(sel.dataset.intStatus)];
          API.saveInternship(Object.assign({}, r,
            { status: sel.value,
              applied_on: sel.value === "applied" && !r.applied_on
                ? todayStr() : r.applied_on }))
            .then(function (res) {
              if (res.error) fail(res);
              else {
                toast("Stage updated: " +
                  L.internshipStatusLabel(sel.value) + ".",
                  "success");
                reload("internships");
              }
            });
        });
      });
      $all("[data-int-edit]").forEach(function (b) {
        b.addEventListener("click", function () {
          editing = D.internships[Number(b.dataset.intEdit)];
          $("#int-company").value = editing.company;
          $("#int-role").value = editing.role_title;
          $("#int-type").value = editing.program_type || "";
          $("#int-status").value = editing.status;
          $("#int-deadline").value = editing.deadline || "";
          $("#int-applied").value = editing.applied_on || "";
          $("#int-url").value = editing.url || "";
          $("#int-next").value = editing.next_step || "";
          $("#int-notes").value = editing.notes || "";
          $("#int-save").textContent = "Save changes";
          $("#int-company").focus();
        });
      });
      $all("[data-int-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteInternship(
            D.internships[Number(b.dataset.intDel)].id)
            .then(function (r) {
              if (r.error) fail(r); else reload("internships");
            });
        });
      });
      $("#int-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var row = {
          profile_id: uid, company: val("int-company"),
          role_title: val("int-role"),
          program_type: val("int-type"), url: val("int-url"),
          deadline: val("int-deadline") || null,
          applied_on: val("int-applied") || null,
          status: val("int-status"), next_step: val("int-next"),
          notes: val("int-notes")
        };
        if (editing) row.id = editing.id;
        var v = L.validateInternship(row);
        if (!v.ok) {
          toast(Object.values(v.errors)[0], "error"); return;
        }
        API.saveInternship(row).then(function (r) {
          if (r.error) fail(r);
          else {
            toast("Opportunity tracked — deadline reminders " +
              "are on in your reminder center.", "success");
            reload("internships");
          }
        });
      });
    }

    /* ---------- 3. mock interview practice ---------- */
    function renderMock(D) {
      var body = $("#career-body");
      var current = L.MOCK_QUESTIONS[0];
      var startedAt = null, elapsed = 0;
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("mic", 18) + " Practice like it is real</h2>" +
        '<p class="muted">Original practice questions by field ' +
        "— behavioral core plus technical/role questions. Start " +
        "the timer, answer out loud, type what you said. " +
        "Self-review checks STAR structure honestly. Circle AI " +
        "feedback coaches your own words through the existing " +
        "interview coach; it will not script answers or invent " +
        "experience. Admissions interview prep stays in " +
        (persona === "high_school"
          ? '<a href="#/admissions?tab=interview">admissions ' +
            "extras</a>." : "admissions extras.") + "</p>" +
        '<div class="grid grid--3">' +
        field("mock-field", "Field",
          select("mock-field", L.MOCK_FIELDS, "general")) +
        field("mock-kind", "Type",
          '<select class="select" id="mock-kind">' +
          '<option value="">Behavioral + technical</option>' +
          L.MOCK_KINDS.map(function (k) {
            return '<option value="' + k.id + '">' +
              esc(k.label) + "</option>";
          }).join("") + "</select>") +
        "</div>" +
        '<div class="stack stack--sm" id="mock-questions"></div>' +
        "</section>" +
        '<section class="card" id="mock-practice"></section>' +
        '<section class="section"><div class="section-head">' +
        "<div><h2>Saved practice</h2>" +
        '<p class="muted">Your attempts, private to you.</p>' +
        '</div></div><div class="stack" id="mock-saved"></div>' +
        "</section>";
      function drawQuestions() {
        var list = L.mockQuestions(val("mock-field"),
          val("mock-kind") || null);
        if (!list.some(function (q) { return q.id === current.id; }))
          current = list[0] || L.MOCK_QUESTIONS[0];
        $("#mock-questions").innerHTML = list.map(function (q) {
          return '<button type="button" class="list-item ' +
            "iv-question" + (q.id === current.id
              ? " iv-question--active" : "") +
            '" data-mock-q="' + esc(q.id) + '"><span><strong>' +
            esc(q.question) + '</strong><br><span class="small ' +
            'muted">' + esc(q.kind) + " · " + esc(q.tip) +
            " · aim " + Math.round(q.seconds / 60 * 10) / 10 +
            " min</span></span></button>";
        }).join("");
        $all("[data-mock-q]").forEach(function (b) {
          b.addEventListener("click", function () {
            current = L.MOCK_QUESTIONS.filter(function (q) {
              return q.id === b.dataset.mockQ; })[0];
            stopInterviewTimer(); elapsed = 0; startedAt = null;
            drawQuestions(); drawPractice();
          });
        });
      }
      function drawPractice() {
        $("#mock-practice").innerHTML =
          '<h2 class="card-title">' + esc(current.question) +
          "</h2>" + '<p class="muted">' + esc(current.tip) +
          "</p>" +
          '<div class="row"><span class="countdown" ' +
          'id="mock-timer">0:00</span>' +
          '<button class="btn btn--soft btn--sm" id="mock-start" ' +
          'type="button">Start timer</button>' +
          '<button class="btn btn--ghost btn--sm" id="mock-stop" ' +
          'type="button">Stop</button>' +
          '<span class="small muted">Aim: about ' +
          Math.round(current.seconds / 60 * 10) / 10 +
          " minutes</span></div>" +
          field("mock-answer", "Your answer, as you said it",
            '<textarea class="textarea" id="mock-answer" ' +
            'rows="7" maxlength="6000" placeholder="Type your ' +
            'practice answer here"></textarea>') +
          field("mock-confidence", "Confidence (1–5, optional)",
            '<select class="select" id="mock-confidence">' +
            '<option value="">Not rated</option>' +
            [1, 2, 3, 4, 5].map(function (n) {
              return '<option value="' + n + '">' + n +
                "</option>";
            }).join("") + "</select>") +
          '<div class="row">' +
          '<button class="btn btn--primary btn--sm" ' +
          'id="mock-review" type="button">Self-review</button>' +
          '<button class="btn btn--soft btn--sm" id="mock-ai" ' +
          'type="button">' + iconLabel("sparkles",
            "AI feedback", 14) + "</button>" +
          '<button class="btn btn--ghost btn--sm" id="mock-save" ' +
          'type="button">Save attempt</button></div>' +
          '<div id="mock-out" aria-live="polite"></div>';
        function fmt(sec) {
          return Math.floor(sec / 60) + ":" +
            ("0" + (sec % 60)).slice(-2);
        }
        $("#mock-start").addEventListener("click", function () {
          stopInterviewTimer();
          startedAt = Date.now() - elapsed * 1000;
          interviewTimer = setInterval(function () {
            elapsed = Math.floor((Date.now() - startedAt) / 1000);
            var el = $("#mock-timer");
            if (!el) { stopInterviewTimer(); return; }
            el.textContent = fmt(elapsed);
            el.classList.toggle("countdown--soon",
              elapsed > current.seconds);
          }, 500);
        });
        $("#mock-stop").addEventListener("click", function () {
          stopInterviewTimer();
        });
        function answer() { return val("mock-answer"); }
        function reviewHtml() {
          var r = L.mockSelfReview(answer(), elapsed || null,
            current.seconds);
          return '<div class="stack stack--sm"><p><strong>' +
            r.ready + " of " + r.total + " checks</strong> · " +
            r.words + ' words</p><ul class="reason-list">' +
            r.checks.map(function (c) {
              return "<li>" + icon(c.ok ? "check-circle" : "info",
                14) + " <strong>" + esc(c.label) + "</strong> — " +
                esc(c.hint) + "</li>";
            }).join("") + "</ul></div>";
        }
        $("#mock-review").addEventListener("click", function () {
          if (!answer()) {
            toast("Type your answer first."); return;
          }
          $("#mock-out").innerHTML = reviewHtml();
        });
        $("#mock-ai").addEventListener("click", function () {
          if (!answer()) {
            toast("Type your answer first."); return;
          }
          var btn = this;
          btn.disabled = true;
          $("#mock-out").innerHTML = reviewHtml() +
            '<p class="small muted">Circle AI is reading your ' +
            "practice answer…</p>";
          API.aiAsk({ mode: "interview_coach",
            message: "Job/internship mock interview (" +
              current.field + ", " + current.kind +
              "). Question: " + current.question +
              "\n\nMy practice answer:\n" + answer(),
            context: { profile: AI.profileContext(state.profile) }
          }).then(function (r) {
            btn.disabled = false;
            $("#mock-out").innerHTML = reviewHtml() + (r.error
              ? '<div class="banner banner--warn">' +
                esc(r.error.message) +
                " Self-review above still works without AI.</div>"
              : '<div class="ai-answer">' +
                AI.formatAiText(r.data.text) + "</div>");
            if (!r.error) {
              var saveBtn = $("#mock-save");
              if (saveBtn) saveBtn.dataset.aiFeedback = r.data.text;
            }
          });
        });
        $("#mock-save").addEventListener("click", function () {
          var row = {
            profile_id: uid, field: current.field,
            kind: current.kind, question: current.question,
            answer: answer(), seconds_used: elapsed || null,
            confidence: val("mock-confidence")
              ? Number(val("mock-confidence")) : null,
            self_review: L.mockSelfReview(answer(),
              elapsed || null, current.seconds),
            ai_feedback: this.dataset.aiFeedback || null
          };
          var v = L.validateMockPractice(row);
          if (!v.ok) {
            toast(Object.values(v.errors)[0], "error"); return;
          }
          API.saveMockPractice(row).then(function (r) {
            if (r.error) fail(r);
            else {
              toast("Practice saved.", "success");
              reload("interview");
            }
          });
        });
      }
      function drawSaved() {
        $("#mock-saved").innerHTML = D.mock.length
          ? D.mock.map(function (p, i) {
              var r = p.self_review || {};
              return '<article class="card"><div class="row ' +
                'row--between"><h3 class="card-title">' +
                esc(p.question) + '</h3><span class="small ' +
                'muted">' + esc(String(p.created_at || "")
                  .slice(0, 10)) + " · " + esc(p.field) + " · " +
                esc(p.kind) +
                (p.seconds_used ? " · " + p.seconds_used + "s" : "") +
                (p.confidence ? " · confidence " + p.confidence +
                  "/5" : "") +
                (r.total ? " · " + r.ready + "/" + r.total +
                  " checks" : "") + "</span></div>" +
                '<p class="muted">' + esc(p.answer) + "</p>" +
                (p.ai_feedback
                  ? '<details class="apply-details"><summary>' +
                    "AI feedback</summary>" +
                    '<div class="ai-answer">' +
                    AI.formatAiText(p.ai_feedback) +
                    "</div></details>" : "") +
                '<button type="button" class="btn btn--ghost ' +
                'btn--sm" data-mock-del="' + i +
                '">Delete</button></article>';
            }).join("")
          : emptyState("No saved practice yet",
              "One timed answer a day beats a panicked night " +
              "before the interview.");
        $all("[data-mock-del]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.deleteMockPractice(
              D.mock[Number(b.dataset.mockDel)].id)
              .then(function (r) {
                if (r.error) fail(r); else reload("interview");
              });
          });
        });
      }
      $("#mock-field").addEventListener("change", function () {
        drawQuestions(); drawPractice();
      });
      $("#mock-kind").addEventListener("change", function () {
        drawQuestions(); drawPractice();
      });
      drawQuestions(); drawPractice(); drawSaved();
    }

    /* ---------- 4. LinkedIn guidance ---------- */
    function renderLinkedin(D) {
      var body = $("#career-body");
      var saved = D.linkedin || { checklist: {},
        headline_draft: "", summary_draft: "", profile_url: "" };
      var checklist = Object.assign({}, saved.checklist || {});
      var progress = L.linkedinProgress(checklist);
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("users", 18) + " LinkedIn, honestly</h2>" +
        '<p class="muted">' + esc(L.LINKEDIN_HONESTY_NOTE) +
        "</p>" +
        '<p><strong>' + progress.done + " of " + progress.total +
        " checklist items (" + progress.percent + "%)</strong>" +
        (progress.next ? " · next: " + esc(progress.next.label)
                       : " · complete") + "</p>" +
        '<div class="stack stack--sm">' +
        L.LINKEDIN_CHECKLIST.map(function (item) {
          return '<label class="list-item career-check">' +
            '<input type="checkbox" data-li-check="' + item.id +
            '"' + (checklist[item.id] ? " checked" : "") + ">" +
            "<span><strong>" + esc(item.label) +
            '</strong><br><span class="small muted">' +
            esc(item.hint) + "</span></span></label>";
        }).join("") + "</div></section>" +
        '<section class="card"><h2 class="card-title">' +
        icon("pen-line", 18) + " Headline & summary helpers</h2>" +
        '<p class="muted">Templates with [brackets] to replace ' +
        "with your true details. Edit, then paste into LinkedIn " +
        "yourself — ClassCircle never posts for you.</p>" +
        L.linkedinHeadlineTemplates(state.profile).map(
          function (t, i) {
            return '<div class="list-item"><span>' + esc(t) +
              '</span><button type="button" class="btn btn--soft ' +
              'btn--sm" data-li-headline="' + i +
              '">Use as draft</button></div>';
          }).join("") +
        field("li-headline", "Your headline draft (220 max)",
          '<textarea class="textarea" id="li-headline" rows="2" ' +
          'maxlength="220">' + esc(saved.headline_draft || "") +
          "</textarea>") +
        '<div class="list-item"><span>' +
        esc(L.linkedinSummaryTemplate(state.profile)) +
        '</span><button type="button" class="btn btn--soft ' +
        'btn--sm" id="li-summary-use">Use as draft</button></div>' +
        field("li-summary", "Your summary draft",
          '<textarea class="textarea" id="li-summary" rows="6" ' +
          'maxlength="2600">' + esc(saved.summary_draft || "") +
          "</textarea>") +
        field("li-url", "Your LinkedIn profile link (optional)",
          input("li-url", saved.profile_url || "",
            ' placeholder="https://www.linkedin.com/in/you"')) +
        '<div class="row"><button type="button" class="btn ' +
        'btn--primary btn--sm" id="li-save">Save progress</button>' +
        '<a class="btn btn--soft btn--sm" ' +
        'href="https://www.linkedin.com/" target="_blank" ' +
        'rel="noopener noreferrer">' +
        iconLabel("link", "Open LinkedIn (official site)", 14) +
        "</a></div></section>" +
        '<section class="card"><h2 class="card-title">' +
        icon("message", 18) + " Networking message templates</h2>" +
        '<p class="muted">Short, specific, easy to say no to. ' +
        "Replace every [bracket]. Never mass-send, never ask a " +
        "stranger for a referral, and stop if someone does not " +
        "reply.</p>" +
        L.NETWORKING_TEMPLATES.map(function (t, i) {
          return '<article class="card career-template"><h3 ' +
            'class="card-title">' + esc(t.label) + "</h3><p>" +
            esc(t.body) + '</p><button type="button" class="btn ' +
            'btn--soft btn--sm" data-li-copy="' + i +
            '">Copy template</button></article>';
        }).join("") + "</section>";
      $all("[data-li-check]").forEach(function (box) {
        box.addEventListener("change", function () {
          checklist[box.dataset.liCheck] = box.checked;
        });
      });
      $all("[data-li-headline]").forEach(function (b) {
        b.addEventListener("click", function () {
          $("#li-headline").value =
            L.linkedinHeadlineTemplates(state.profile)[
              Number(b.dataset.liHeadline)];
          $("#li-headline").focus();
        });
      });
      $("#li-summary-use").addEventListener("click", function () {
        $("#li-summary").value =
          L.linkedinSummaryTemplate(state.profile);
        $("#li-summary").focus();
      });
      $all("[data-li-copy]").forEach(function (b) {
        b.addEventListener("click", function () {
          var text = L.NETWORKING_TEMPLATES[
            Number(b.dataset.liCopy)].body;
          if (navigator.clipboard) {
            navigator.clipboard.writeText(text).then(function () {
              toast("Template copied — replace every [bracket] " +
                "with true details.", "success");
            });
          } else toast(text);
        });
      });
      $("#li-save").addEventListener("click", function () {
        var row = {
          profile_id: uid, checklist: checklist,
          headline_draft: val("li-headline"),
          summary_draft: val("li-summary"),
          profile_url: val("li-url")
        };
        var v = L.validateLinkedinProgress(row);
        if (!v.ok) {
          toast(Object.values(v.errors)[0], "error"); return;
        }
        API.saveLinkedinProgress(row).then(function (r) {
          if (r.error) fail(r);
          else {
            toast("LinkedIn progress saved.", "success");
            reload("linkedin");
          }
        });
      });
    }

    /* ---------- 5. alumni mentors ---------- */
    function renderAlumni(D) {
      var body = $("#career-body");
      var offerByProfile = {};
      D.mentorOffers.forEach(function (o) {
        offerByProfile[o.profile_id] = o;
      });
      var myReqByMentor = {};
      D.mentorReqs.forEach(function (r) {
        if (r.mentee_id === uid &&
            ["requested", "accepted"].indexOf(r.status) !== -1)
          myReqByMentor[r.mentor_id] = r;
      });
      var canBeAlumni = ["alumni", "mentor", "tutor"]
        .indexOf(persona) !== -1;
      var mine = D.myAlumni || {};
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("graduation-cap", 18) + " Alumni directory</h2>" +
        '<p class="muted">Graduates who opted in to be found. ' +
        "Role and employer are self-reported. Mentoring requests " +
        "use the same safe flow as peer mentorship: the alum " +
        "accepts or declines, blocks are respected, and minors " +
        "need guardian consent on record.</p>" +
        '<div class="banner banner--info">' + icon("shield", 16) +
        "<span>" + esc(L.REFERRAL_HONESTY_NOTE) + "</span></div>" +
        '<div class="grid grid--3">' +
        field("alum-q", "Search college, major, field, role",
          '<input class="input" id="alum-q" type="search" ' +
          'placeholder="Georgia State, nursing, data…">') +
        field("alum-topic", "I want help with",
          '<select class="select" id="alum-topic">' +
          '<option value="">Any topic</option>' +
          L.ALUMNI_TOPICS.map(function (t) {
            return '<option value="' + esc(t) + '">' + esc(t) +
              "</option>";
          }).join("") + "</select>") +
        '</div><div id="alum-list" class="stack"></div></section>' +
        '<section class="card" id="alumni-form-card"></section>';
      function alumCard(entry) {
        var a = entry.alum;
        var offer = a.profile_id ? offerByProfile[a.profile_id]
                                 : null;
        var existing = a.profile_id ? myReqByMentor[a.profile_id]
                                    : null;
        var isMe = a.profile_id === uid;
        return '<article class="card career-alum">' +
          '<div class="row row--between"><h3 class="card-title">' +
          esc(a.display_name || "Alumni mentor") + sampleBadge(a) +
          '</h3><span class="badge">Alumni · self-reported</span>' +
          "</div>" +
          '<p class="small muted">' +
          esc([a.college + (a.graduation_year
              ? " '" + String(a.graduation_year).slice(2) : ""),
            a.major, a.job_title +
              (a.employer ? " at " + a.employer : ""), a.field]
            .filter(Boolean).join(" · ")) + "</p>" +
          (a.headline ? "<p><strong>" + esc(a.headline) +
            "</strong></p>" : "") +
          (a.bio ? "<p>" + esc(a.bio) + "</p>" : "") +
          ((a.topics || []).length ? chips(a.topics) : "") +
          (a.office_hours
            ? '<p class="small"><strong>Office hours:</strong> ' +
              esc(a.office_hours) + "</p>" : "") +
          (a.referral_guidance
            ? '<p class="small muted">Can explain how referrals ' +
              "work at their employer — guidance only, never a " +
              "promised referral.</p>" : "") +
          (entry.reasons.length
            ? '<p class="small muted">Why shown: ' +
              esc(entry.reasons.join(" · ")) + "</p>" : "") +
          '<div class="row career-actions">' +
          (isMe
            ? '<span class="badge">This is your listing</span>'
            : a.is_sample
              ? '<span class="badge badge--demo">Sample — not ' +
                "requestable</span>"
              : existing
                ? '<span class="badge">Mentorship ' +
                  esc(existing.status) + "</span>"
                : a.mentor_opt_in && offer
                  ? '<form data-alum-req="' + esc(a.profile_id) +
                    '" class="career-req-form">' +
                    '<input class="input" name="goal" ' +
                    'maxlength="500" placeholder="What do you ' +
                    'want help with? One honest sentence.">' +
                    '<button class="btn btn--primary btn--sm" ' +
                    'type="submit">Request mentoring</button>' +
                    "</form>"
                  : a.mentor_opt_in
                    ? '<span class="small muted">Open to ' +
                      "mentoring — offer not active yet.</span>"
                    : '<span class="small muted">Directory only ' +
                      "— not taking mentees right now.</span>") +
          (!isMe && !a.is_sample
            ? '<button type="button" class="btn btn--ghost ' +
              'btn--sm" data-alum-report="' + esc(a.id) + '">' +
              iconLabel("flag", "Report", 14) + "</button>" : "") +
          "</div></article>";
      }
      function drawAlumni() {
        var topic = val("alum-topic");
        var ranked = L.rankAlumni(state.profile, D.alumni, {
          query: val("alum-q"), blockedIds: D.blockedIds,
          goalTopics: topic ? [topic] : [] });
        $("#alum-list").innerHTML = ranked.length
          ? ranked.map(alumCard).join("")
          : emptyState("No alumni listed yet",
              "Graduates opt in here to mentor. Ask your career " +
              "center about alumni networks meanwhile.");
        $all("[data-alum-req]").forEach(function (form) {
          form.addEventListener("submit", function (e) {
            e.preventDefault();
            var goal = form.querySelector("[name=goal]").value
              .trim();
            var offer = offerByProfile[form.dataset.alumReq];
            var v = L.validateMentorshipRequest(
              { goal: goal }, state.profile, offer);
            if (!v.ok) {
              toast(Object.values(v.errors)[0], "error"); return;
            }
            API.requestMentorship({
              mentor_id: form.dataset.alumReq, mentee_id: uid,
              goal: goal, focus_area: val("alum-topic") || ""
            }).then(function (r) {
              if (r.error) fail(r);
              else {
                toast("Request sent — the alum accepts or " +
                  "declines inside ClassCircle.", "success");
                reload("alumni");
              }
            });
          });
        });
        $all("[data-alum-report]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.reportAlumniProfile(b.dataset.alumReport, uid,
              "other").then(function (r) {
              if (r.error) fail(r);
              else toast("Reported — thank you. Three reports " +
                "hide it pending human review.", "success");
            });
          });
        });
      }
      $("#alum-q").addEventListener("input", drawAlumni);
      $("#alum-topic").addEventListener("change", drawAlumni);
      drawAlumni();

      var card = $("#alumni-form-card");
      if (!canBeAlumni) {
        card.innerHTML = '<h2 class="card-title">' +
          icon("hand", 18) + " Graduating soon?</h2>" +
          '<p class="muted">After graduation, switch your role ' +
          "to Alumni in your profile and list yourself here to " +
          "mentor the next circle — office hours, interview " +
          "practice, and honest guidance on how hiring works. " +
          "Students: the directory above is for you today.</p>";
        return;
      }
      card.innerHTML = '<h2 class="card-title">' +
        icon("hand", 18) + " Your alumni give-back listing</h2>" +
        '<p class="muted">Opt-in only. Directory listing shows ' +
        "your self-reported role to signed-in members. Turning " +
        "on mentoring also creates your mentorship offer so " +
        "students can request you through the safe request flow " +
        "(you accept or decline; capacity applies).</p>" +
        '<form id="alum-form"><div class="grid grid--3">' +
        field("alum-college", "College you graduated from",
          input("alum-college", mine.college ||
            state.profile.school || "", ' maxlength="160"')) +
        field("alum-year", "Graduation year",
          input("alum-year", mine.graduation_year || "",
            ' type="number" min="1950" max="2100"')) +
        field("alum-major", "Major",
          input("alum-major", mine.major ||
            state.profile.major || "", ' maxlength="120"')) +
        field("alum-role", "Current role (self-reported)",
          input("alum-role", mine.job_title || "",
            ' maxlength="160"')) +
        field("alum-employer", "Employer (optional)",
          input("alum-employer", mine.employer || "",
            ' maxlength="160"')) +
        field("alum-field", "Field",
          input("alum-field", mine.field || "",
            ' maxlength="80" placeholder="Technology, health…"')) +
        field("alum-headline", "Headline",
          input("alum-headline", mine.headline || "",
            ' maxlength="200" placeholder="Happy to talk first ' +
            'jobs and interview practice"')) +
        field("alum-office", "Office hours (optional)",
          input("alum-office", mine.office_hours || "",
            ' maxlength="300" placeholder="First Tuesday monthly, ' +
            '30 min, in-app request first"')) +
        field("alum-capacity", "Mentees at a time (1–10)",
          input("alum-capacity", mine.capacity || 3,
            ' type="number" min="1" max="10"')) +
        "</div>" +
        field("alum-bio", "Bio (your path, in your words)",
          '<textarea class="textarea" id="alum-bio" rows="3" ' +
          'maxlength="2000">' + esc(mine.bio || "") +
          "</textarea>") +
        '<div class="field"><label class="label">I can help ' +
        "with</label><div class=\"row career-topics\">" +
        L.ALUMNI_TOPICS.map(function (t) {
          return '<label class="chip career-topic"><input ' +
            'type="checkbox" data-alum-topic="' + esc(t) + '"' +
            ((mine.topics || []).indexOf(t) !== -1
              ? " checked" : "") + "> " + esc(t) + "</label>";
        }).join("") + "</div></div>" +
        '<label class="list-item career-check"><input ' +
        'type="checkbox" id="alum-directory"' +
        (mine.directory_opt_in ? " checked" : "") +
        "><span><strong>List me in the alumni directory</strong>" +
        '<br><span class="small muted">Signed-in members can ' +
        "find you by college, major, and field.</span></span>" +
        "</label>" +
        '<label class="list-item career-check"><input ' +
        'type="checkbox" id="alum-mentor"' +
        (mine.mentor_opt_in ? " checked" : "") +
        "><span><strong>Open to mentoring</strong>" +
        '<br><span class="small muted">Students request you; ' +
        "you accept or decline. Adult/minor safety gates " +
        "apply.</span></span></label>" +
        '<label class="list-item career-check"><input ' +
        'type="checkbox" id="alum-referral"' +
        (mine.referral_guidance ? " checked" : "") +
        "><span><strong>I can explain referral process</strong>" +
        '<br><span class="small muted">Guidance on how ' +
        "referrals work at your employer — never a promised " +
        "referral.</span></span></label>" +
        '<div class="row"><button class="btn btn--primary ' +
        'btn--sm" type="submit">Save listing</button>' +
        (D.myAlumni
          ? '<button type="button" class="btn btn--ghost ' +
            'btn--sm" id="alum-delete">Remove listing</button>'
          : "") + "</div></form>";
      var delBtn = $("#alum-delete");
      if (delBtn) delBtn.addEventListener("click", function () {
        API.deleteAlumniProfile(uid).then(function (r) {
          if (r.error) fail(r);
          else {
            toast("Listing removed.", "success");
            reload("alumni");
          }
        });
      });
      $("#alum-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var topics = $all("[data-alum-topic]")
          .filter(function (b) { return b.checked; })
          .map(function (b) { return b.dataset.alumTopic; });
        var row = {
          profile_id: uid, display_name: displayName(),
          college: val("alum-college"),
          graduation_year: val("alum-year")
            ? Number(val("alum-year")) : null,
          major: val("alum-major"),
          job_title: val("alum-role"),
          employer: val("alum-employer"), field: val("alum-field"),
          headline: val("alum-headline"), bio: val("alum-bio"),
          topics: topics, office_hours: val("alum-office"),
          referral_guidance: $("#alum-referral").checked,
          directory_opt_in: $("#alum-directory").checked,
          mentor_opt_in: $("#alum-mentor").checked,
          capacity: Number(val("alum-capacity")) || 3
        };
        var v = L.validateAlumniProfile(row, state.profile);
        if (!v.ok) {
          toast(Object.values(v.errors)[0], "error"); return;
        }
        API.saveAlumniProfile(row).then(function (r) {
          if (r.error) { fail(r); return; }
          if (!row.mentor_opt_in) {
            toast("Alumni listing saved.", "success");
            reload("alumni");
            return;
          }
          /* Mentor matching extension: the alumni listing backs a
             real mentorship offer, so requests, capacity, blocks
             and guardian-consent gates are the existing ones. */
          API.saveMentorOffer({
            profile_id: uid, display_name: displayName(),
            college: row.college, major: row.major,
            subjects: state.profile.subjects || [],
            topics: topics, headline: row.headline ||
              "Alumni mentor — " + row.job_title,
            capacity: row.capacity, active: true
          }).then(function (r2) {
            if (r2.error) fail(r2);
            else {
              toast("Alumni listing + mentoring offer saved.",
                "success");
              reload("alumni");
            }
          });
        });
      });
    }
  }

  function vCourses(params) {
    var catalog = (DATA.courses && (DATA.courses.catalog || DATA.courses.courses)) || [];
    var maps = (DATA.courses && DATA.courses.majorMaps) || [];
    var majors = (DATA.majors && DATA.majors.majors) || [];
    var subjects = Array.from(new Set(catalog.map(function (c) { return c.subject; }))).sort();
    view.innerHTML = '<div class="page">' +
      pageHead("What you will study", "Courses, in plain sight",
        "Typical semester-by-semester major maps and a searchable course catalog. Every college differs — use this to ask better questions.") +
      '<div class="card filter-bar"><div class="grid grid--4">' +
      '<div class="field"><label class="label" for="course-q">Search courses</label><input class="input" id="course-q" placeholder="Calculus, anatomy, writing…"></div>' +
      '<div class="field"><label class="label" for="course-subject">Subject</label><select class="select" id="course-subject"><option value="">Any subject</option>' +
      subjects.map(function (s) { return "<option>" + esc(s) + "</option>"; }).join("") + '</select></div>' +
      '<div class="field"><label class="label" for="course-level">Level</label><select class="select" id="course-level"><option value="">Any level</option>' +
      ["100", "200", "300", "400"].map(function (s) { return '<option value="' + s + '">' + s + "-level</option>"; }).join("") + '</select></div>' +
      '<div class="field"><label class="label" for="course-major">Major</label><select class="select" id="course-major"><option value="">Any major</option>' +
      majors.map(function (m) {
        return '<option value="' + esc(m.id) + '"' + (params && params.major === m.id ? " selected" : "") + ">" + esc(m.name) + "</option>";
      }).join("") + '</select></div></div></div>' +
      '<p class="small muted" id="course-count"></p><div class="grid grid--3" id="course-grid"></div>' +
      '<section class="section"><div class="section-head"><div><h2>Typical major maps</h2>' +
      '<p class="muted">Eight-semester sketches, not a degree audit. Confirm requirements with each college.</p></div></div>' +
      '<div class="stack">' + maps.map(function (m) {
        return '<details class="card apply-details"><summary><strong>' + esc(m.majorName || (majors.filter(function (x) { return x.id === m.majorId; })[0] || {}).name || m.majorId) +
          '</strong></summary><div class="grid grid--4 course-map">' +
          (m.semesters || []).map(function (sem, i) {
            return '<div><h3>Semester ' + (i + 1) + '</h3><ul class="reason-list">' +
              (sem.courses || sem || []).map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") +
              "</ul></div>";
          }).join("") + "</div></details>";
      }).join("") + '</div></section></div>';
    function render() {
      var list = L.filterCourses(catalog, { query: $("#course-q").value,
        subject: $("#course-subject").value, level: $("#course-level").value,
        majorId: $("#course-major").value });
      $("#course-count").textContent = list.length + " courses to explore · showing first " + Math.min(list.length, 60);
      $("#course-grid").innerHTML = list.slice(0, 60).map(function (c) {
        return '<article class="card card--hover"><div class="row row--between"><span class="badge">' +
          esc(c.subject) + '</span><span class="small muted">' + esc(c.level) + " · " + esc(c.credits) + ' credits</span></div>' +
          '<h3 class="card-title">' + esc(c.title) + '</h3><p class="muted">' + esc(c.description || "") + '</p>' +
          ((c.prerequisites || []).length ? '<p class="small"><strong>Before this:</strong> ' +
            esc(c.prerequisites.join(", ")) + "</p>" : "") + "</article>";
      }).join("") || emptyState("No courses match that yet", "Try a subject like math or cs — synonyms work — or clear a filter. The full catalog is here.");
    }
    subjectAC($("#course-q"));
    ["course-q", "course-subject", "course-level", "course-major"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", render);
    });
    render();
  }

  /* ---------- exams ---------- */
  function vExams() {
    view.innerHTML = skeleton(3);
    var load = state.profile
      ? API.myExams(state.profile.id)
      : Promise.resolve({ data: localGet("cc-exams", []), error: null });
    load.then(function (r) {
      var exams = r.data || [];
      view.innerHTML = '<div class="page">' +
        pageHead("Exam planner", "A plan that fits the time you have",
          "Confidence-aware revision — honest about short timelines, kind about long ones.") +
        '<div class="card"><h3 class="card-title">' + icon("calendar", 20) + ' Test-date windows</h3>' +
        '<p class="small muted">Typical windows, labeled — always verify official dates: ' +
        esc(L.examWindowsFor(state.profile)) + ' ' + esc(L.freshnessLabel({ cycleYear: "2025-26",
          source: "typical windows, editorial" })) + "</p></div>" +
        '<div class="banner banner--info">Pair the plan with timed practice: ' +
        '<a href="#/questions">past questions bank</a> · ' +
        '<a href="#/ai?mode=study_coach">' + icon("sparkles", 14) + ' Ask the study coach</a>.</div>' +
        '<form class="card form-card" id="exam-form"><div class="grid grid--4">' +
        '<div class="field"><label class="label" for="e-subject">Subject</label>' +
        '<input class="input" id="e-subject" required placeholder="Organic Chemistry"></div>' +
        '<div class="field"><label class="label" for="e-date">Exam date</label>' +
        '<input class="input" id="e-date" type="date" required></div>' +
        '<div class="field"><label class="label" for="e-conf">Confidence (1–5)</label>' +
        '<select class="select" id="e-conf">' +
        [1,2,3,4,5].map(function (n) {
          return '<option value="' + n + '"' + (n === 3 ? " selected" : "") + ">" + n +
            (n === 1 ? " · shaky" : n === 5 ? " · solid" : "") + "</option>"; }).join("") +
        "</select></div>" +
        '<div class="field"><label class="label">&nbsp;</label>' +
        '<button class="btn btn--primary btn--block" type="submit">Build my plan</button></div>' +
        "</div></form>" +
        '<div class="grid grid--2">' +
        (exams.length ? exams.map(function (ex, i) {
          var plan = L.examPlan({ subject: ex.subject, date: ex.exam_date, confidence: ex.confidence });
          return '<article class="card"><div class="row row--between"><h3 class="card-title">' +
            esc(ex.subject) + '</h3><span class="countdown' +
            (plan.daysLeft <= 7 ? " countdown--soon" : "") + '">' +
            (plan.daysLeft < 0 ? "Done" : plan.daysLeft + " days") + "</span></div>" +
            '<p class="muted">' + esc(plan.focus) + " · " + plan.sessionsPerWeek + " sessions/week</p>" +
            '<ul class="checklist">' + plan.milestones.map(function (m) {
              return "<li><strong>" + esc(m.when) + ":</strong> " + esc(m.task) + "</li>";
            }).join("") + "</ul>" +
            '<div class="row"><a class="btn btn--soft btn--sm" href="#/ai?mode=study_coach&prompt=' +
            encodeURIComponent("Build my revision plan for " + ex.subject + " and generate original practice questions") +
            '">' + iconLabel("sparkles", "AI revision plan") + '</a>' +
            '<button class="btn btn--ghost btn--sm" data-del-exam="' + i + '">Remove</button></div></article>';
        }).join("")
        : emptyState("No exams planned", "Add one above and get a calm, realistic revision plan.")) +
        "</div></div>";
      $("#exam-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var ex = { subject: $("#e-subject").value.trim(), exam_date: $("#e-date").value,
                   confidence: Number($("#e-conf").value) };
        if (!ex.subject || !ex.exam_date) return;
        if (state.profile) {
          ex.profile_id = state.profile.id;
          ex.plan = L.examPlan({ subject: ex.subject, date: ex.exam_date, confidence: ex.confidence });
          API.saveExam(ex).then(function (r2) {
            if (r2.error) toast(L.authErrorMessage(r2.error), "error"); else vExams();
          });
        } else { exams.push(ex); localSet("cc-exams", exams); vExams(); }
      });
      $all("[data-del-exam]").forEach(function (b) { b.addEventListener("click", function () {
        var ex = exams[Number(b.dataset.delExam)];
        if (state.profile && ex.id) API.deleteExam(ex.id).then(vExams);
        else { exams.splice(Number(b.dataset.delExam), 1); localSet("cc-exams", exams); vExams(); }
      }); });
    });
  }

  /* ---------- majors, professions, lecturers ---------- */
  function vMajors() {
    var majors = (DATA.majors && DATA.majors.majors) || [];
    view.innerHTML = '<div class="page">' +
      pageHead("Major guide", "Interests in, direction out",
        "What each major actually studies, where it leads, and the honest note.") +
      '<div class="banner banner--info">Not sure where to start? <a href="#/discover">Take the interest quiz</a> — guidance with reasons, saved to your journey. Wondering what the job actually looks like? ' +
      '<a href="#/professions">Explore professions</a> — day in the life, skills, ' +
      'and approximate salary bands.</div>' +
      '<div class="grid grid--3">' + majors.map(function (m) {
        return '<article class="card card--hover"><h3 class="card-title">' + esc(m.name) + "</h3>" +
          '<p class="small muted">If you like: ' + esc((m.interests || []).join(", ")) + "</p>" +
          chips(m.subjects) +
          '<p><strong>Leads to:</strong> ' + esc((m.careers || []).join(", ")) + "</p>" +
          '<p class="muted">' + esc(m.honestNote) + "</p>" +
          '<p class="small"><strong>Try first:</strong> ' + esc(m.tryFirst) + "</p>" +
          '<a class="small" href="#/professions?major=' + esc(m.id) +
          '">' + iconLabel("arrow-right", "See professions from this major") + '</a></article>';
      }).join("") + "</div></div>";
  }

  function vProfessions(params) {
    var profs = (DATA.professions && DATA.professions.professions) || [];
    var majors = (DATA.majors && DATA.majors.majors) || [];
    var majorName = {};
    majors.forEach(function (m) { majorName[m.id] = m.name; });
    view.innerHTML = '<div class="page">' +
      pageHead("Professions explorer", "What the job is really like",
        "Day in the life, skills that matter, and honest approximate pay — so a major is a choice, not a guess.") +
      '<div class="card filter-bar"><div class="grid grid--2">' +
      '<div class="field"><label class="label" for="pf-q">Search</label>' +
      '<input class="input" id="pf-q" placeholder="Nurse, design, data…"></div>' +
      '<div class="field"><label class="label" for="pf-major">From major</label>' +
      '<select class="select" id="pf-major"><option value="">Any major</option>' +
      majors.map(function (m) {
        return '<option value="' + esc(m.id) + '"' +
          (params && params.major === m.id ? " selected" : "") + ">" +
          esc(m.name) + "</option>";
      }).join("") + "</select></div></div></div>" +
      '<div class="grid grid--3" id="prof-grid"></div>' +
      '<p class="small muted">' + esc((DATA.professions && DATA.professions.note) || "") +
      "</p></div>";
    function render() {
      var list = L.filterProfessions(profs, {
        query: $("#pf-q").value, majorId: $("#pf-major").value
      });
      $("#prof-grid").innerHTML = list.length ? list.map(function (p) {
        return '<article class="card card--hover"><div class="row row--between">' +
          '<h3 class="card-title">' + esc(p.title) + "</h3>" +
          '<span class="badge" title="Approximate US band — see source note below">≈ ' +
          esc(p.salaryBand) + "/yr</span></div>" +
          '<p class="small muted">From: ' +
          esc((p.majorIds || []).map(function (id) { return majorName[id] || id; }).join(", ")) +
          "</p><p><strong>A day in the life:</strong> " + esc(p.dayInLife) + "</p>" +
          chips(p.skills) +
          '<p class="small"><strong>Getting in:</strong> ' + esc(p.entryPath) + "</p>" +
          '<a class="btn btn--soft btn--sm" href="#/tutors">Find a mentor · ' +
          esc(p.mentorSubject) + "</a></article>";
      }).join("") : emptyState("No professions match", "Loosen the search — your path is in here.");
    }
    $("#pf-q").addEventListener("input", render);
    $("#pf-major").addEventListener("input", render);
    render();
  }

  /* Aggregate bars shared by sample cards and live RPC results.
     Below the threshold there are no averages — by design, in the
     database and here. */
  function aggBars(agg, sampleLabel) {
    agg = agg || {};
    var count = Number(agg.count != null ? agg.count : agg.rating_count) || 0;
    var enough = agg.enough != null ? agg.enough
      : count >= L.LECTURER_AGGREGATE_THRESHOLD && agg.clarity != null;
    if (!enough) {
      return '<p class="small muted"><strong>Not enough ratings yet</strong> — ' +
        "averages publish only at " + L.LECTURER_AGGREGATE_THRESHOLD +
        "+ verified-student ratings, so no single rater can be identified." +
        (count ? " (" + count + " so far" + (sampleLabel ? ", sample" : "") + ")" : "") +
        "</p>";
    }
    function bar(label, v, note) {
      var pct = Math.max(0, Math.min(100, Number(v) / 5 * 100));
      return '<div class="agg-row"><span>' + label + (note ? " " + note : "") +
        '</span><span class="agg-track"><span class="agg-fill" style="width:' +
        pct + '%"></span></span><strong>' + Number(v).toFixed(1) + "</strong></div>";
    }
    var tags = (agg.topTags || agg.top_tags || agg.tags || []).map(function (t) {
      return typeof t === "string" ? t : t.tag;
    });
    return '<div class="agg-bars">' +
      bar("Clarity", agg.clarity) + bar("Fairness", agg.fairness) +
      bar("Support", agg.support) + bar("Workload", agg.workload, "(5 = heaviest)") +
      "</div>" + (tags.length ? chips(tags) : "") +
      '<p class="small muted">' + (sampleLabel
        ? "Sample aggregate · " + count + " fictional ratings"
        : count + " verified-student ratings · averages only, raters never shown") +
      "</p>";
  }

  function vLecturers() {
    var d = DATA.lecturers || {};
    var verified = !!(state.profile && state.profile.verified_student);
    var minorBlocked = !!(state.profile && state.profile.is_minor &&
      !state.profile.guardian_consent);
    var canRate = verified && !minorBlocked;
    view.innerHTML = '<div class="page">' +
      pageHead("Lecturer insights", "Choose who teaches you, wisely",
        "Structured ratings from verified students only — averages publish at 3+ ratings, raters are never shown. No anonymous pile-ons.") +
      '<div class="grid grid--2">' + (d.howToChoose || []).map(function (g) {
        return '<article class="card"><h3 class="card-title">' + esc(g.title) + '</h3><p class="muted">' +
          esc(g.detail) + "</p></article>";
      }).join("") + "</div>" +
      '<div class="section-head"><h2>Example profiles</h2>' +
      '<p class="muted">Fictional lecturers with labeled sample aggregates — including one below the publishing threshold.</p></div>' +
      '<div class="grid grid--3">' + (d.examples || []).map(function (x) {
        return '<article class="card person-card"><div class="row">' + avatar(x.name, "lg") +
          '<div><h3 class="card-title">' + esc(x.name) + '</h3><p class="small muted">' +
          esc(x.course) + '</p></div><span class="badge badge--sample">Fictional</span></div>' +
          '<p><strong>Style:</strong> ' + esc(x.style) + "</p>" +
          '<p><strong>Grading:</strong> ' + esc(x.grading) + "</p>" +
          '<p class="muted">Best for: ' + esc(x.bestFor) + "</p>" +
          aggBars(x.sampleAggregate, true) + "</article>";
      }).join("") + "</div>" +
      freshnessLine(datasetFreshness("lecturers")) +
      '<div class="section-head"><h2>Lecturer directory</h2>' +
      '<p class="muted">Real directory structure per college, built by students. ' +
      'New entries are reviewed before they publish — we never scrape or invent ' +
      'real lecturers. Fictional examples are labeled.</p></div>' +
      '<div class="grid grid--3" id="lec-directory"><p class="small muted">Loading directory…</p></div>' +
      '<form class="card form-card" id="lec-add"><h3 class="card-title">Add a lecturer</h3>' +
      '<div class="grid grid--2">' +
      '<div class="field"><label class="label" for="la-name">Lecturer name</label>' +
      '<input class="input" id="la-name" required maxlength="120" placeholder="Prof. Rivera"></div>' +
      '<div class="field"><label class="label" for="la-college">College</label>' +
      '<input class="input" id="la-college" required maxlength="160" placeholder="Georgia State University"></div>' +
      '<div class="field"><label class="label" for="la-dept">Department</label>' +
      '<input class="input" id="la-dept" maxlength="120" placeholder="Mathematics"></div>' +
      '<div class="field"><label class="label" for="la-courses">Courses taught (comma separated)</label>' +
      '<input class="input" id="la-courses" maxlength="300" placeholder="Calculus I, Calculus II"></div></div>' +
      '<button class="btn btn--primary" type="submit">Submit for review</button>' +
      '<p class="small muted">Pending until reviewed. Ratings attach once verified students rate them.</p></form>' +
      '<div class="section-head"><h2>Look up a lecturer</h2>' +
      '<p class="muted">Real aggregates from verified students at any college. ' +
      'Below 3 ratings you will see “not enough ratings yet” — that is the safety rule working.</p></div>' +
      '<form class="card form-card" id="lec-lookup"><div class="grid grid--2">' +
      '<div class="field"><label class="label" for="lk-name">Lecturer name</label>' +
      '<input class="input" id="lk-name" required placeholder="Prof. Rivera"></div>' +
      '<div class="field"><label class="label">&nbsp;</label>' +
      '<button class="btn btn--primary btn--block" type="submit">See aggregate</button></div>' +
      '</div><div id="lk-result"></div></form>' +
      '<div class="section-head"><h2>Rate a lecturer you had</h2>' +
      '<p class="muted">One rating per lecturer, course and term. Structured scores and guided tags; ' +
      'optional comments are moderated before any future display and are never shown with your name.</p></div>' +
      (state.profile ? "" :
        '<div class="banner banner--info">Rating needs an account with verified student status. ' +
        '<a href="#/signup">Join free</a> to get started.</div>') +
      (state.profile && !verified ?
        '<div class="banner banner--warn">Your profile is not verified as a student yet, so rating is ' +
        'locked — that gate is what keeps these ratings trustworthy. Verification rolls out with the ' +
        'campus pilot; until then you can still read aggregates and guides.</div>' : "") +
      (minorBlocked ?
        '<div class="banner banner--warn">Under-18 profiles need guardian consent on record before rating.</div>' : "") +
      '<form class="card form-card" id="lec-rate"><div class="grid grid--2">' +
      '<div class="field"><label class="label" for="lr-name">Lecturer name</label>' +
      '<input class="input" id="lr-name" required placeholder="Prof. Rivera"></div>' +
      '<div class="field"><label class="label" for="lr-school">College (optional)</label>' +
      '<input class="input" id="lr-school" placeholder="Your college"></div>' +
      '<div class="field"><label class="label" for="lr-course">Course</label>' +
      '<input class="input" id="lr-course" required placeholder="Calculus I"></div>' +
      '<div class="field"><label class="label" for="lr-term">Term</label>' +
      '<input class="input" id="lr-term" required placeholder="Fall 2026"></div></div>' +
      '<div class="grid grid--4">' +
      [["clarity", "Clarity"], ["fairness", "Fairness"], ["support", "Support"],
       ["workload", "Workload (5 = heaviest)"]].map(function (f) {
        return '<div class="field"><label class="label" for="lr-' + f[0] + '">' + f[1] +
          '</label><select class="select" id="lr-' + f[0] + '">' +
          [1, 2, 3, 4, 5].map(function (n) {
            return '<option value="' + n + '"' + (n === 3 ? " selected" : "") + ">" + n + "</option>";
          }).join("") + "</select></div>";
      }).join("") + "</div>" +
      '<div class="field"><label class="label">Guided tags (pick up to 5)</label>' +
      '<div class="subject-picker" id="lr-tags">' + L.LECTURER_TAGS.map(function (t) {
        return '<button type="button" class="chip" data-tag="' + esc(t) +
          '" aria-pressed="false">' + esc(t) + "</button>";
      }).join("") + "</div></div>" +
      '<div class="field"><label class="label" for="lr-comment">Comment (optional, moderated)</label>' +
      '<textarea class="textarea" id="lr-comment" rows="3" maxlength="500" ' +
      'placeholder="What should the next student know? No contact details."></textarea></div>' +
      '<div class="field-error hidden" id="lr-err" role="alert"></div>' +
      '<button class="btn btn--primary" type="submit"' + (canRate ? "" : " disabled") +
      ">Submit rating</button>" +
      (canRate ? "" : '<p class="small muted">Submit unlocks with verified student status.</p>') +
      "</form></div>";
    API.listLecturers().then(function (r) {
      var box = $("#lec-directory"); if (!box) return;
      var rows = r.data || [];
      box.innerHTML = rows.length ? rows.map(function (x) {
        return '<article class="card person-card"><div class="row">' + avatar(x.name, "lg") +
          '<div><h3 class="card-title">' + esc(x.name) + '</h3><p class="small muted">' +
          esc(x.college) + (x.department ? " · " + esc(x.department) : "") + "</p></div>" +
          (x.is_sample ? '<span class="badge badge--sample">Fictional example</span>'
                       : '<span class="badge badge--verified">Student-added</span>') + "</div>" +
          ((x.courses || []).length ? chips(x.courses) : "") + "</article>";
      }).join("") : '<p class="small muted">Directory is warming up — add the first lecturer below.</p>';
    });
    $("#lec-add").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!state.profile) { go("signup?next=lecturers"); return; }
      API.addLecturer({
        college: $("#la-college").value.trim(), name: $("#la-name").value.trim(),
        department: $("#la-dept").value.trim() || null,
        courses: $("#la-courses").value.split(",").map(function (x) {
          return x.trim(); }).filter(Boolean).slice(0, 12),
        submitted_by: state.profile.id
      }).then(function (r) {
        if (r.error) toast(L.authErrorMessage(r.error), "error");
        else toast("Submitted — pending review. Thank you!", "success");
      });
    });
    $("#lec-lookup").addEventListener("submit", function (e) {
      e.preventDefault();
      var name = $("#lk-name").value.trim();
      var box = $("#lk-result");
      box.innerHTML = '<p class="small muted">Loading…</p>';
      API.lecturerAggregates([name]).then(function (r) {
        if (r.error) {
          box.innerHTML = '<p class="small muted">Aggregates are unavailable right now — ' +
            "please try again later.</p>";
          return;
        }
        var row = (r.data || [])[0] || { rating_count: 0, enough: false };
        box.innerHTML = '<h3 class="card-title">' + esc(name) + "</h3>" + aggBars(row, false);
      });
    });
    $all("#lr-tags .chip").forEach(function (c) {
      c.addEventListener("click", function () {
        var active = $all("#lr-tags .chip--active");
        if (!c.classList.contains("chip--active") && active.length >= 5) {
          toast("Pick at most 5 tags."); return;
        }
        c.classList.toggle("chip--active");
        c.setAttribute("aria-pressed", c.classList.contains("chip--active"));
      });
    });
    $("#lec-rate").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!canRate) return;
      var input = {
        lecturerName: $("#lr-name").value.trim(),
        course: $("#lr-course").value.trim(),
        term: $("#lr-term").value.trim(),
        clarity: Number($("#lr-clarity").value),
        fairness: Number($("#lr-fairness").value),
        support: Number($("#lr-support").value),
        workload: Number($("#lr-workload").value),
        tags: $all("#lr-tags .chip--active").map(function (c) { return c.dataset.tag; }),
        comment: $("#lr-comment").value.trim()
      };
      var v = L.validateLecturerRating(input);
      var err = $("#lr-err");
      if (!v.ok) {
        err.textContent = Object.keys(v.errors).map(function (k) { return v.errors[k]; }).join(" ");
        err.classList.remove("hidden"); return;
      }
      err.classList.add("hidden");
      API.submitLecturerRating({
        rater_id: state.profile.id,
        lecturer_name: input.lecturerName,
        school: $("#lr-school").value.trim() || null,
        course: input.course, term: input.term,
        clarity: input.clarity, fairness: input.fairness,
        support: input.support, workload: input.workload,
        tags: input.tags, comment: input.comment || null
      }).then(function (r) {
        if (r.error) {
          var msg = String((r.error && r.error.message) || "");
          toast(/duplicate|unique/i.test(msg)
            ? "You already rated this lecturer for that course and term."
            : L.authErrorMessage(r.error), "error");
        } else {
          toast("Rating submitted — thank you. It counts toward the aggregate once 3+ verified ratings exist.", "success");
          e.target.reset();
          $all("#lr-tags .chip--active").forEach(function (c) {
            c.classList.remove("chip--active"); c.setAttribute("aria-pressed", "false");
          });
        }
      });
    });
  }

  /* ---------- past questions bank ---------- */
  var practiceTimer = null;
  function stopPracticeTimer() {
    if (practiceTimer) { clearInterval(practiceTimer); practiceTimer = null; }
  }

  function vQuestions() {
    stopPracticeTimer();
    var samples = ((DATA["past-questions"] || {}).questions || []).map(L.normalizeQuestion);
    view.innerHTML = skeleton(6);
    var load = API.connected
      ? API.listPastQuestions({ limit: 50 })
      : Promise.resolve({ data: null, error: { message: "local" } });
    var mineLoad = state.profile
      ? API.myPastQuestions()
      : Promise.resolve({ data: [], error: null });
    Promise.all([load, mineLoad]).then(function (res) {
      var live = (res[0].data || []).map(L.normalizeQuestion)
        .filter(function (q) { return !q.isSample; });
      var liveUnavailable = !!res[0].error && API.connected;
      var all = live.concat(samples);
      var mine = res[1].data || [];
      var subjects = [];
      all.forEach(function (q) {
        if (subjects.indexOf(q.subject) === -1) subjects.push(q.subject);
      });
      var years = [];
      all.forEach(function (q) {
        if (q.year && years.indexOf(q.year) === -1) years.push(q.year);
      });
      years.sort(function (a, b) { return b - a; });
      view.innerHTML = '<div class="page">' +
        pageHead("Past questions", "Old questions, honest practice",
          "Practice material shared by students and moderated before it appears. For learning — never for cheating.") +
        '<div class="banner banner--info"><strong>How this stays honest:</strong> sample questions are ' +
        'original practice material written for ClassCircle and labeled. Student-shared questions need a ' +
        'rights attestation (“I may share this”) and moderator approval before anyone sees them. ' +
        'Think something should not be here? Report it — 3 reports hide it pending review, and copyright ' +
        'owners can use the same path for takedown. ' +
        '<a href="#/ai?mode=study_coach&prompt=' + encodeURIComponent("Generate original practice questions for my subject, labeled AI-generated, with answers after a try-first separator") +
        '">' + iconLabel("sparkles", "Generate AI practice") + '</a></div>' +
        (liveUnavailable
          ? '<p class="small muted">Community questions are unavailable right now; showing labeled samples.</p>'
          : "") +
        '<div class="card filter-bar"><div class="grid grid--4">' +
        '<div class="field"><label class="label" for="q-q">Search</label>' +
        '<input class="input" id="q-q" placeholder="Topic or course…"></div>' +
        '<div class="field"><label class="label" for="q-subject">Subject</label>' +
        '<select class="select" id="q-subject"><option value="">All subjects</option>' +
        subjects.map(function (s) { return "<option>" + esc(s) + "</option>"; }).join("") +
        "</select></div>" +
        '<div class="field"><label class="label" for="q-type">Exam type</label>' +
        '<select class="select" id="q-type"><option value="">Any type</option>' +
        L.EXAM_TYPES.map(function (t) { return "<option>" + t + "</option>"; }).join("") +
        "</select></div>" +
        '<div class="field"><label class="label" for="q-year">Year</label>' +
        '<select class="select" id="q-year"><option value="">Any year</option>' +
        years.map(function (y) { return "<option>" + y + "</option>"; }).join("") +
        "</select></div></div>" +
        '<div class="row row--between"><p class="small muted" id="q-count"></p>' +
        '<span class="row"><label class="small" for="q-mins">Minutes per question</label>' +
        '<select class="select" id="q-mins" style="width:auto">' +
        '<option value="1">1</option><option value="2" selected>2</option><option value="3">3</option>' +
        '</select><button class="btn btn--primary btn--sm" id="q-practice">Start timed practice</button></span>' +
        "</div></div>" +
        '<div id="practice-slot"></div>' +
        '<div class="grid grid--2" id="q-grid"></div>' +
        '<div class="section-head"><h2>Share a question</h2>' +
        '<p class="muted">Your own practice questions, or material you have the right to redistribute. ' +
        'No contact details, nothing that identifies a minor, no leaked or upcoming exam content.</p></div>' +
        (state.profile ? shareFormHtml() :
          '<div class="banner banner--info">Sharing needs an account, so every submission has an ' +
          'accountable owner. <a href="#/signup">Join free</a> to share.</div>') +
        (state.profile && mine.length
          ? '<div class="section-head"><h2>Your submissions</h2></div><div class="stack">' +
            mine.map(function (q) {
              return '<div class="list-item"><span><strong>' + esc(q.title) + '</strong> ' +
                '<span class="small muted">' + esc(q.subject) + " · " + esc(q.course) +
                '</span></span><span class="badge">' + esc(q.status) + "</span></div>";
            }).join("") + "</div>"
          : "") +
        "</div>";
      function currentFilters() {
        return { query: $("#q-q").value, subject: $("#q-subject").value,
                 examType: $("#q-type").value, year: $("#q-year").value };
      }
      function render() {
        var list = L.filterPastQuestions(all, currentFilters());
        $("#q-count").textContent = list.length
          ? list.length + (list.length === 1 ? " question" : " questions") +
            " to practice with"
          : "Nothing here yet for those filters";
        $("#q-grid").innerHTML = list.length ? list.map(function (q) {
          return '<article class="card"><div class="row row--between">' +
            '<span class="badge">' + esc(q.subject) + " · " + esc(q.examType) +
            (q.year ? " · " + q.year : "") + "</span>" +
            (q.isSample ? '<span class="badge badge--sample">Sample</span>' : "") + "</div>" +
            '<h3 class="card-title">' + esc(q.title) + "</h3>" +
            '<p class="small muted">' + esc(q.course) + "</p><p>" + esc(q.body) + "</p>" +
            (q.answer
              ? '<details class="faq-item"><summary>Reveal answer</summary><p>' +
                esc(q.answer) + "</p></details>"
              : '<p class="small muted">No answer provided — discuss it with your circle.</p>') +
            (q.isSample ? "" :
              '<button class="btn btn--ghost btn--sm" data-report="' + esc(q.id) +
              '">Report / takedown</button>') +
            "</article>";
        }).join("") : emptyState("No questions for that yet", "Try a broader subject — math finds calculus and statistics — or share the first question for this course below.");
        $all("[data-report]").forEach(function (b) {
          b.addEventListener("click", function () { openReport(b.dataset.report); });
        });
      }
      subjectAC($("#q-q"));
      if ($("#sh-subject")) subjectAC($("#sh-subject"));
      if ($("#sh-course")) subjectAC($("#sh-course"));
      ["q-q", "q-subject", "q-type", "q-year"].forEach(function (id) {
        document.getElementById(id).addEventListener("input", render);
      });
      render();
      $("#q-practice").addEventListener("click", function () {
        var list = L.filterPastQuestions(all, currentFilters()).slice(0, 20);
        if (!list.length) { toast("No questions match those filters yet."); return; }
        startPractice(list, Number($("#q-mins").value) || 2);
      });
      if (state.profile) wireShareForm();
    });
  }

  function shareFormHtml() {
    return '<form class="card form-card" id="share-form"><div class="grid grid--2">' +
      '<div class="field"><label class="label" for="sh-subject">Subject</label>' +
      '<input class="input" id="sh-subject" list="subject-list" required placeholder="Biology">' +
      '<datalist id="subject-list">' + SUBJECTS.map(function (s) {
        return '<option value="' + esc(s) + '">'; }).join("") + "</datalist></div>" +
      '<div class="field"><label class="label" for="sh-course">Course</label>' +
      '<input class="input" id="sh-course" required placeholder="Intro Biology"></div>' +
      '<div class="field"><label class="label" for="sh-type">Exam type</label>' +
      '<select class="select" id="sh-type">' +
      L.EXAM_TYPES.map(function (t) { return "<option>" + t + "</option>"; }).join("") +
      "</select></div>" +
      '<div class="field"><label class="label" for="sh-year">Year (optional)</label>' +
      '<input class="input" id="sh-year" type="number" min="1950" max="2100" placeholder="2025"></div></div>' +
      '<div class="field"><label class="label" for="sh-title">Title</label>' +
      '<input class="input" id="sh-title" maxlength="160" required placeholder="Cell respiration basics"></div>' +
      '<div class="field"><label class="label" for="sh-body">Question</label>' +
      '<textarea class="textarea" id="sh-body" rows="4" maxlength="8000" required></textarea></div>' +
      '<div class="field"><label class="label" for="sh-answer">Answer / explanation (optional)</label>' +
      '<textarea class="textarea" id="sh-answer" rows="3" maxlength="8000"></textarea></div>' +
      '<label class="check-row"><input type="checkbox" id="sh-rights"> ' +
      "I attest I have the right to share this — it is my own work, or material I may " +
      "redistribute. I understand it will be moderated before publishing and removed on a " +
      "valid copyright takedown.</label>" +
      '<div class="field-error hidden" id="sh-err" role="alert"></div>' +
      '<button class="btn btn--primary" type="submit">Submit for moderation</button>' +
      '<p class="small muted">Submissions start private (pending). Nothing you share is public ' +
      "until a moderator approves it, and your name is never shown with it.</p></form>";
  }

  function wireShareForm() {
    var form = $("#share-form");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var input = {
        subject: $("#sh-subject").value.trim(),
        course: $("#sh-course").value.trim(),
        examType: $("#sh-type").value,
        year: $("#sh-year").value ? Number($("#sh-year").value) : null,
        title: $("#sh-title").value.trim(),
        body: $("#sh-body").value.trim(),
        answer: $("#sh-answer").value.trim(),
        rightsAttested: $("#sh-rights").checked
      };
      var v = L.validatePastQuestion(input);
      var err = $("#sh-err");
      if (!v.ok) {
        err.textContent = Object.keys(v.errors).map(function (k) { return v.errors[k]; }).join(" ");
        err.classList.remove("hidden"); return;
      }
      err.classList.add("hidden");
      API.createPastQuestion({
        contributor_id: state.profile.id,
        subject: input.subject, course: input.course,
        exam_type: input.examType, year: input.year,
        title: input.title, body: input.body,
        answer: input.answer || null, rights_attested: true
      }).then(function (r) {
        if (r.error) toast(L.authErrorMessage(r.error), "error");
        else {
          toast("Submitted for moderation — it stays private until approved.", "success");
          vQuestions();
        }
      });
    });
  }

  function openReport(questionId) {
    if (!requireAuth("questions")) return;
    modal('<div class="modal-head"><h3>Report this question</h3></div>' +
      '<p class="muted small">Reports are private. Three reports from different students ' +
      "hide a question pending review. Copyright owners: choose “Copyright” for takedown.</p>" +
      '<div class="field"><label class="label" for="rp-reason">Reason</label>' +
      '<select class="select" id="rp-reason">' +
      '<option value="copyright">Copyright — takedown request</option>' +
      '<option value="inaccurate">Inaccurate</option>' +
      '<option value="unsafe">Unsafe / identifies someone</option>' +
      '<option value="other">Other</option></select></div>' +
      '<div class="row"><button class="btn btn--primary" id="rp-send">Send report</button>' +
      '<button class="btn btn--ghost" id="rp-cancel">Cancel</button></div>');
    $("#rp-cancel").addEventListener("click", closeModal);
    $("#rp-send").addEventListener("click", function () {
      API.reportPastQuestion(questionId, $("#rp-reason").value).then(function (r) {
        closeModal();
        if (r.error) toast(L.authErrorMessage(r.error), "error");
        else toast("Report sent. Thank you for keeping the bank trustworthy.", "success");
      });
    });
  }

  function startPractice(questions, minsPerQuestion) {
    stopPracticeTimer();
    var slot = $("#practice-slot");
    var idx = 0, marks = {}, revealed = false;
    var secondsLeft = Math.round(minsPerQuestion * 60 * questions.length);
    function fmt(s) {
      return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    }
    function finish(timeUp) {
      stopPracticeTimer();
      var score = L.practiceScore(questions, marks);
      slot.innerHTML = '<section class="card practice-panel"><h2 class="card-title">' +
        (timeUp ? "Time up — " : "") + "Practice complete</h2>" +
        '<p>You marked <strong>' + score.correct + " of " + score.answered +
        "</strong> answered questions correct (" + score.percent + "%), out of " +
        score.total + " in the set.</p>" +
        '<p class="small muted">Self-checked against the provided answers — an honest ' +
        "mirror, not a grade. Revisit the ones you missed with a study buddy.</p>" +
        '<div class="row"><button class="btn btn--primary btn--sm" id="pr-again">Practice again</button>' +
        '<button class="btn btn--ghost btn--sm" id="pr-close">Close</button>' +
        '<a class="btn btn--soft btn--sm" href="#/buddies">Find a study buddy</a></div></section>';
      $("#pr-again").addEventListener("click", function () {
        startPractice(questions, minsPerQuestion);
      });
      $("#pr-close").addEventListener("click", function () { slot.innerHTML = ""; });
      slot.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    function renderQ() {
      var q = questions[idx];
      slot.innerHTML = '<section class="card practice-panel">' +
        '<div class="row row--between"><strong>Question ' + (idx + 1) + " of " +
        questions.length + '</strong><span class="practice-timer" id="pr-timer" ' +
        'aria-label="Time remaining">' + fmt(secondsLeft) + "</span></div>" +
        '<div class="progress"><div class="progress-bar" style="--w:' +
        Math.round(idx / questions.length * 100) + '%"></div></div>' +
        '<p class="small muted">' + esc(q.subject) + " · " + esc(q.course) +
        (q.isSample ? " · sample" : "") + "</p>" +
        '<h3 class="card-title">' + esc(q.title) + "</h3><p>" + esc(q.body) + "</p>" +
        (revealed
          ? (q.answer
              ? '<div class="banner banner--info"><strong>Answer:</strong> ' + esc(q.answer) + "</div>"
              : '<p class="small muted">No answer provided for this one — mark it honestly.</p>') +
            '<div class="row"><button class="btn btn--primary btn--sm" id="pr-right">I got it right</button>' +
            '<button class="btn btn--soft btn--sm" id="pr-wrong">I missed it</button></div>'
          : '<button class="btn btn--primary btn--sm" id="pr-reveal">Reveal answer</button>') +
        '<div class="row"><button class="btn btn--ghost btn--sm" id="pr-finish">Finish now</button></div>' +
        "</section>";
      var reveal = $("#pr-reveal");
      if (reveal) reveal.addEventListener("click", function () { revealed = true; renderQ(); });
      function mark(ok) {
        marks[q.id] = ok;
        idx++; revealed = false;
        if (idx >= questions.length) finish(false); else renderQ();
      }
      var right = $("#pr-right"), wrong = $("#pr-wrong");
      if (right) right.addEventListener("click", function () { mark(true); });
      if (wrong) wrong.addEventListener("click", function () { mark(false); });
      $("#pr-finish").addEventListener("click", function () { finish(false); });
    }
    practiceTimer = setInterval(function () {
      secondsLeft--;
      var t = document.getElementById("pr-timer");
      if (t) t.textContent = fmt(Math.max(secondsLeft, 0));
      if (secondsLeft <= 0) finish(true);
    }, 1000);
    renderQ();
    slot.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- semester journey ---------- */
  function normalizePlan(row) {
    row = row || {};
    return {
      id: row.id || null,
      termLabel: row.termLabel || row.term_label || "",
      courses: (row.courses || []).map(function (c) {
        var course = { name: c.name || "", credits: Number(c.credits) || 3,
                 expectedGrade: c.expectedGrade || c.expected_grade || "" };
        var ap = L.cleanAutopilot(c.autopilot);
        if (ap) course.autopilot = ap;
        return course;
      }),
      milestones: (row.milestones && row.milestones.length)
        ? row.milestones.map(function (m) {
            return { label: m.label || "", done: !!m.done }; })
        : L.defaultMilestones(),
      creditsTarget: row.creditsTarget != null ? row.creditsTarget
        : (row.credits_target != null ? Number(row.credits_target) : 15),
      gpaGoal: row.gpaGoal != null ? row.gpaGoal
        : (row.gpa_goal != null ? Number(row.gpa_goal) : 3.5)
    };
  }

  function semesterRingHtml(plan) {
    var p = L.semesterProgress(plan);
    return '<span class="match-ring progress-ring" id="sem-ring" style="--p:' +
      p.percent + '" role="img" aria-label="Semester progress ' + p.percent +
      ' percent"><span class="match-score" id="sem-ring-num">' + p.percent +
      "<small>%</small></span></span>";
  }

  function vSemester() {
    view.innerHTML = skeleton(3);
    var load = state.profile
      ? API.mySemesterPlans(state.profile.id)
      : Promise.resolve({ data: null, error: null });
    load.then(function (res) {
      var fromDb = res.data && res.data[0];
      var plan = normalizePlan(fromDb || localGet("cc-semester-plan", null) || {});
      var syncNote = state.profile
        ? (res.error
            ? "Sync is unavailable right now — saving on this device."
            : "Synced to your account (only you can see it).")
        : "Saved on this device. Join free to sync everywhere.";
      view.innerHTML = '<div class="page">' +
        pageHead("Semester journey", "One calm plan for the term",
          "Courses, credits, a GPA goal, and milestones — progress you can see. " + syncNote) +
        '<div class="card"><div class="row">' + semesterRingHtml(plan) +
        '<div style="flex:1"><h2 class="card-title" id="sem-summary"></h2>' +
        '<p class="small muted" id="sem-detail"></p></div></div></div>' +
        '<form class="card form-card" id="sem-form">' +
        '<div class="grid grid--3">' +
        '<div class="field"><label class="label" for="sem-term">Term</label>' +
        '<input class="input" id="sem-term" required placeholder="Fall 2026" value="' +
        esc(plan.termLabel) + '"></div>' +
        '<div class="field"><label class="label" for="sem-credits">Credit target</label>' +
        '<input class="input" id="sem-credits" type="number" min="1" max="40" step="0.5" value="' +
        esc(plan.creditsTarget) + '"></div>' +
        '<div class="field"><label class="label" for="sem-gpa">GPA goal</label>' +
        '<input class="input" id="sem-gpa" type="number" min="0" max="5" step="0.1" value="' +
        esc(plan.gpaGoal) + '"></div></div>' +
        '<h3 class="card-title">Courses</h3><div id="sem-courses"></div>' +
        '<button class="btn btn--soft btn--sm" type="button" id="sem-add-course">Add course</button>' +
        '<h3 class="card-title" style="margin-top:1.25rem">Milestones</h3>' +
        '<div class="checklist" id="sem-milestones"></div>' +
        '<div class="row"><input class="input" id="sem-new-milestone" ' +
        'placeholder="Add a milestone…" style="flex:1">' +
        '<button class="btn btn--soft btn--sm" type="button" id="sem-add-milestone">Add</button></div>' +
        '<div class="field-error hidden" id="sem-err" role="alert"></div>' +
        '<button class="btn btn--primary" type="submit">Save my plan</button>' +
        '<p class="small muted">Progress ring: milestones count 70%, planned credits vs target 30%. ' +
        "Projected GPA uses your expected grades — a planning mirror, not a promise.</p></form>" +
        /* ---- v1.6 Semester Autopilot ---- */
        '<section class="card autopilot" id="ap-section">' +
        '<div class="row row--between"><h2 class="card-title">Semester Autopilot</h2>' +
        '<span class="badge ap-badge ap-badge--exam">Paste a syllabus</span></div>' +
        '<p class="small muted">Paste a syllabus and Autopilot pulls out due dates, ' +
        "exams and grading weights — only what the text actually says, never invented dates. " +
        "Check the preview, fix anything, then save it to your plan.</p>" +
        '<div class="field"><label class="label" for="ap-course">Course label</label>' +
        '<input class="input" id="ap-course" maxlength="90" placeholder="CS 101 — Intro to Computer Science"></div>' +
        '<div class="field"><label class="label" for="ap-text">Syllabus text</label>' +
        '<textarea class="textarea ap-text" id="ap-text" rows="8" ' +
        'placeholder="Paste the whole syllabus here — schedule, grading breakdown, exam dates…"></textarea></div>' +
        '<div class="row ap-actions">' +
        '<button class="btn btn--primary" type="button" id="ap-parse">Parse syllabus</button>' +
        '<button class="btn btn--soft" type="button" id="ap-ai">Enhance with Circle AI</button></div>' +
        '<p class="small muted" id="ap-ai-note">The smart parser runs instantly on your device.</p>' +
        '<div id="ap-preview"></div></section>' +
        '<div class="grid grid--2 ap-grid">' +
        '<section class="card" id="ap-week-card"><h2 class="card-title">This week</h2>' +
        '<div id="ap-week"></div></section>' +
        '<section class="card" id="ap-sim-card"><h2 class="card-title">Grade simulator</h2>' +
        '<div id="ap-sim"></div></section></div>' +
        '<section class="card" id="ap-calendar-card">' +
        '<h2 class="card-title">Autopilot calendar</h2>' +
        '<p class="small muted">Every dated item across your courses, in order.</p>' +
        '<div id="ap-calendar"></div></section></div>';
      function collect() {
        plan.termLabel = $("#sem-term").value.trim();
        plan.creditsTarget = Number($("#sem-credits").value) || null;
        plan.gpaGoal = $("#sem-gpa").value === "" ? null : Number($("#sem-gpa").value);
        plan.courses = $all("#sem-courses .course-row").map(function (row) {
          var course = {
            name: row.querySelector(".c-name").value.trim(),
            credits: Number(row.querySelector(".c-credits").value) || 0,
            expectedGrade: row.querySelector(".c-grade").value
          };
          /* The row element carries its Autopilot data (stashed in
             renderCourses), so renames/blanks never shuffle it. */
          if (row._autopilot) course.autopilot = row._autopilot;
          return course;
        }).filter(function (c) { return c.name; });
        plan.milestones = $all("#sem-milestones .check-row").map(function (row) {
          return { label: row.querySelector(".m-label").textContent,
                   done: row.querySelector("input").checked };
        });
        return plan;
      }
      function refreshSummary() {
        collect();
        var p = L.semesterProgress(plan);
        var ring = $("#sem-ring");
        ring.style.setProperty("--p", p.percent);
        $("#sem-ring-num").innerHTML = p.percent + "<small>%</small>";
        $("#sem-summary").textContent =
          (plan.termLabel || "This term") + " · " + p.percent + "% of the journey";
        $("#sem-detail").textContent =
          p.milestonesDone + "/" + p.milestonesTotal + " milestones · " +
          p.creditsPlanned + (p.creditsTarget ? "/" + p.creditsTarget : "") +
          " credits planned" +
          (p.projectedGpa != null
            ? " · projected GPA " + p.projectedGpa.toFixed(2) +
              (plan.gpaGoal ? " vs goal " + Number(plan.gpaGoal).toFixed(1) : "")
            : " · add expected grades to see a projected GPA");
      }
      function renderCourses() {
        $("#sem-courses").innerHTML = plan.courses.length
          ? plan.courses.map(function (c, i) {
              return '<div class="course-row">' +
                '<input class="input c-name" placeholder="Course name" value="' +
                esc(c.name) + '" aria-label="Course name">' +
                '<input class="input c-credits" type="number" min="0.5" max="12" step="0.5" value="' +
                esc(c.credits) + '" aria-label="Credits">' +
                '<select class="select c-grade" aria-label="Expected grade">' +
                '<option value="">Grade?</option>' +
                Object.keys(L.GRADE_POINTS).map(function (g) {
                  return '<option value="' + g + '"' +
                    (c.expectedGrade === g ? " selected" : "") + ">" + g + "</option>";
                }).join("") + "</select>" +
                '<button class="btn btn--ghost btn--sm" type="button" data-del-course="' +
                i + '">Remove</button></div>';
            }).join("")
          : '<p class="small muted">No courses yet — add your first one.</p>';
        $all("#sem-courses .course-row").forEach(function (row, i) {
          row._autopilot = plan.courses[i] && plan.courses[i].autopilot;
        });
        $all("#sem-courses [data-del-course]").forEach(function (b) {
          b.addEventListener("click", function () {
            collect();
            plan.courses.splice(Number(b.dataset.delCourse), 1);
            renderCourses(); refreshSummary();
          });
        });
        $all("#sem-courses input, #sem-courses select").forEach(function (el) {
          el.addEventListener("input", refreshSummary);
        });
      }
      function renderMilestones() {
        $("#sem-milestones").innerHTML = plan.milestones.map(function (m) {
          return '<label class="check-row"><input type="checkbox"' +
            (m.done ? " checked" : "") + '> <span class="m-label">' +
            esc(m.label) + "</span></label>";
        }).join("");
        $all("#sem-milestones input").forEach(function (cb) {
          cb.addEventListener("change", refreshSummary);
        });
      }
      /* ---- v1.6 Semester Autopilot UI ---- */
      var apPreview = null;
      var simState = { course: "", scores: {}, target: 90 };

      function persistPlan(syncMsg, guestMsg) {
        localSet("cc-semester-plan", plan);
        if (!state.profile) { toast(guestMsg, "success"); return; }
        API.saveSemesterPlan({
          id: plan.id || undefined,
          profile_id: state.profile.id,
          term_label: plan.termLabel,
          courses: plan.courses, milestones: plan.milestones,
          credits_target: plan.creditsTarget, gpa_goal: plan.gpaGoal
        }).then(function (r) {
          if (r.error) {
            toast("Saved on this device; account sync is unavailable right now.", "error");
          } else {
            if (r.data && r.data.id) plan.id = r.data.id;
            localSet("cc-semester-plan", plan);
            toast(syncMsg, "success");
          }
        });
      }
      function todayLocalISO() {
        var d = new Date();
        function p(n) { return (n < 10 ? "0" : "") + n; }
        return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
      }
      function countdownLabel(iso) {
        if (!iso) return "No date set";
        var diff = Math.round((Date.parse(iso + "T00:00:00Z") -
          Date.parse(todayLocalISO() + "T00:00:00Z")) / 86400000);
        if (diff < 0) return Math.abs(diff) + "d overdue";
        if (diff === 0) return "Due today";
        if (diff === 1) return "Due tomorrow";
        return "In " + diff + "d";
      }
      function typeBadge(type) {
        var t = L.AUTOPILOT_TYPES.indexOf(type) !== -1 ? type : "other";
        return '<span class="badge ap-badge ap-badge--' + t + '">' +
               esc(t) + "</span>";
      }
      function apItemHtml(x) {
        return '<div class="ap-item">' + typeBadge(x.type) +
          '<div class="ap-item-main"><strong>' + esc(x.title) + "</strong>" +
          (x.course ? ' <span class="small muted">' + esc(x.course) + "</span>" : "") +
          (x.weightPct ? ' <span class="small muted">· ' + esc(x.weightPct) + "%</span>" : "") +
          '</div><div class="ap-item-when"><span>' +
          esc(x.dueDate || "—") + '</span><span class="small muted">' +
          esc(countdownLabel(x.dueDate)) + "</span></div></div>";
      }
      function renderWeek() {
        var wp = L.weeklyPlan(L.autopilotItems(plan), todayLocalISO());
        var html = "";
        if (wp.overdue.length)
          html += '<h3 class="ap-sub ap-sub--overdue">Overdue</h3>' +
            wp.overdue.map(apItemHtml).join("");
        wp.days.forEach(function (day) {
          if (!day.items.length) return;
          var label = new Date(day.date + "T12:00:00").toLocaleDateString(
            undefined, { weekday: "short", month: "short", day: "numeric" });
          html += '<h3 class="ap-sub">' + esc(label) + "</h3>" +
            day.items.map(apItemHtml).join("");
        });
        if (!wp.overdue.length && !wp.thisWeek.length)
          html += '<p class="small muted">Nothing due in the next 7 days. ' +
            "Paste a syllabus above and your week fills itself.</p>";
        if (wp.upcomingCount || wp.undatedCount)
          html += '<p class="small muted">' + wp.upcomingCount +
            " more after this week" +
            (wp.undatedCount ? " · " + wp.undatedCount + " without a date" : "") +
            ".</p>";
        $("#ap-week").innerHTML = html;
      }
      function renderCalendar() {
        var items = L.autopilotItems(plan);
        if (!items.length) {
          $("#ap-calendar").innerHTML =
            '<p class="small muted">No Autopilot items yet — your exams and ' +
            "deadlines will line up here once you save a syllabus.</p>";
          return;
        }
        var shown = items.slice(0, 60);
        $("#ap-calendar").innerHTML = shown.map(apItemHtml).join("") +
          (items.length > shown.length
            ? '<p class="small muted">+ ' + (items.length - shown.length) +
              " more items in your plan.</p>" : "");
      }
      function simCourses() {
        return plan.courses.filter(function (c) {
          return c.autopilot && c.autopilot.grading.length;
        });
      }
      function renderSimulator() {
        var courses = simCourses();
        var box = $("#ap-sim");
        if (!courses.length) {
          box.innerHTML = '<p class="small muted">Save a syllabus with grading ' +
            "weights (like “Midterm 20%”) and you can simulate the grade " +
            "you need on everything left.</p>";
          return;
        }
        if (!courses.some(function (c) { return c.name === simState.course; }))
          simState.course = courses[0].name;
        var course = courses.filter(function (c) {
          return c.name === simState.course;
        })[0];
        box.innerHTML =
          '<div class="field"><label class="label" for="ap-sim-course">Course</label>' +
          '<select class="select" id="ap-sim-course">' +
          courses.map(function (c) {
            return '<option value="' + esc(c.name) + '"' +
              (c.name === simState.course ? " selected" : "") + ">" +
              esc(c.name) + "</option>";
          }).join("") + "</select></div>" +
          course.autopilot.grading.map(function (g, gi) {
            var key = course.name + "|" + g.label;
            return '<div class="ap-sim-row"><label class="label" for="ap-sim-score-' +
              gi + '">' + esc(g.label) + " (" + esc(g.weightPct) +
              '%)</label><input class="input ap-sim-score" id="ap-sim-score-' +
              gi + '" type="number" ' +
              'min="0" max="100" step="0.5" placeholder="Score %" ' +
              'data-sim-label="' + esc(g.label) + '" value="' +
              esc(simState.scores[key] != null ? simState.scores[key] : "") +
              '"></div>';
          }).join("") +
          '<div class="ap-sim-row"><label class="label" for="ap-sim-target">' +
          'Target grade %</label><input class="input" id="ap-sim-target" ' +
          'type="number" min="0" max="100" step="1" value="' +
          esc(simState.target) + '"></div>' +
          '<div class="ap-sim-result" id="ap-sim-result" role="status"></div>';
        $("#ap-sim-course").addEventListener("change", function (e) {
          simState.course = e.target.value;
          renderSimulator();
        });
        $all("#ap-sim .ap-sim-score").forEach(function (input) {
          input.addEventListener("input", function () {
            simState.scores[course.name + "|" + input.dataset.simLabel] =
              input.value;
            updateSimulator(course);
          });
        });
        $("#ap-sim-target").addEventListener("input", function (e) {
          simState.target = e.target.value;
          updateSimulator(course);
        });
        updateSimulator(course);
      }
      function updateSimulator(course) {
        var scores = {};
        course.autopilot.grading.forEach(function (g) {
          var v = simState.scores[course.name + "|" + g.label];
          if (v != null && v !== "") scores[g.label] = Number(v);
        });
        var r = L.gradeSimulator(course.autopilot.grading, scores,
                                 simState.target === "" ? null
                                                        : Number(simState.target));
        $("#ap-sim-result").innerHTML =
          "<strong>" + esc(r.feasibilityLabel) + "</strong>" +
          '<p class="small muted">' +
          (r.currentPct != null
            ? "Current weighted average " + esc(r.currentPct) + "% · " +
              esc(r.earnedPct) + " points banked · "
            : "No scores yet · ") +
          esc(r.remainingWeight) + "% of the grade still to play for. " +
          esc(r.note) + "</p>";
      }
      function renderAutopilotOutputs() {
        renderWeek(); renderCalendar(); renderSimulator();
      }
      function collectPreview() {
        if (!apPreview) return null;
        var items = $all("#ap-preview .ap-preview-row").map(function (row) {
          return {
            title: row.querySelector(".ap-p-title").value.trim(),
            type: row.querySelector(".ap-p-type").value,
            dueDate: row.querySelector(".ap-p-date").value || null,
            weightPct: row.dataset.weight ? Number(row.dataset.weight) : null
          };
        }).filter(function (x) { return x.title; });
        return {
          courseName: apPreview.courseName,
          instructor: apPreview.instructor,
          items: items,
          grading: apPreview.grading.slice()
        };
      }
      function renderPreview() {
        var box = $("#ap-preview");
        if (!apPreview) { box.innerHTML = ""; return; }
        box.innerHTML =
          '<div class="ap-preview"><h3 class="card-title">Preview — check before saving</h3>' +
          (apPreview.instructor
            ? '<p class="small muted">Instructor: ' + esc(apPreview.instructor) + "</p>" : "") +
          (apPreview.warnings && apPreview.warnings.length
            ? '<ul class="ap-warnings">' + apPreview.warnings.map(function (w) {
                return "<li>" + esc(w) + "</li>";
              }).join("") + "</ul>" : "") +
          (apPreview.items.length
            ? apPreview.items.map(function (x, i) {
                return '<div class="ap-preview-row" data-weight="' +
                  esc(x.weightPct || "") + '">' +
                  '<input class="input ap-p-title" value="' + esc(x.title) +
                  '" aria-label="Item title">' +
                  '<select class="select ap-p-type" aria-label="Item type">' +
                  L.AUTOPILOT_TYPES.map(function (t) {
                    return '<option value="' + t + '"' +
                      (x.type === t ? " selected" : "") + ">" + t + "</option>";
                  }).join("") + "</select>" +
                  '<input class="input ap-p-date" type="date" value="' +
                  esc(x.dueDate || "") + '" aria-label="Due date">' +
                  '<button class="btn btn--ghost btn--sm" type="button" ' +
                  'data-ap-del="' + i + '">Delete</button></div>';
              }).join("")
            : '<p class="small muted">No items found in that text.</p>') +
          (apPreview.grading.length
            ? '<h3 class="ap-sub">Grading</h3><div class="ap-grading">' +
              apPreview.grading.map(function (g, i) {
                return '<span class="chip">' + esc(g.label) + " · " +
                  esc(g.weightPct) + '% <button type="button" class="ap-chip-x" ' +
                  'data-ap-del-grading="' + i + '" aria-label="Remove ' +
                  esc(g.label) + '">' + icon("x", 13) + '</button></span>';
              }).join("") + "</div>"
            : "") +
          '<div class="row ap-actions">' +
          '<button class="btn btn--primary" type="button" id="ap-save">' +
          "Save to semester plan</button>" +
          '<button class="btn btn--ghost" type="button" id="ap-discard">Discard</button>' +
          "</div></div>";
        $all("#ap-preview [data-ap-del]").forEach(function (b) {
          b.addEventListener("click", function () {
            var edited = collectPreview();
            edited.items.splice(Number(b.dataset.apDel), 1);
            apPreview = Object.assign({}, apPreview, edited);
            renderPreview();
          });
        });
        $all("#ap-preview [data-ap-del-grading]").forEach(function (b) {
          b.addEventListener("click", function () {
            var edited = collectPreview();
            edited.grading.splice(Number(b.dataset.apDelGrading), 1);
            apPreview = Object.assign({}, apPreview, edited);
            renderPreview();
          });
        });
        $("#ap-discard").addEventListener("click", function () {
          apPreview = null; renderPreview();
        });
        $("#ap-save").addEventListener("click", function () {
          var edited = collectPreview();
          var label = $("#ap-course").value.trim() || edited.courseName || "";
          if (!label) {
            toast("Add a course label first, so Autopilot knows where this belongs.");
            $("#ap-course").focus();
            return;
          }
          collect();
          plan.courses = L.mergeAutopilot(plan, edited,
                                          { courseLabel: label }).courses;
          var v = L.validateSemesterPlan(plan);
          var err = $("#sem-err");
          if (!v.ok) {
            err.textContent = Object.keys(v.errors).map(function (k) {
              return v.errors[k];
            }).join(" ");
            err.classList.remove("hidden");
            toast("Almost there — fix the plan detail above, then save again.");
            return;
          }
          err.classList.add("hidden");
          apPreview = null; renderPreview();
          renderCourses(); refreshSummary(); renderAutopilotOutputs();
          persistPlan("Autopilot saved to your semester plan.",
                      "Autopilot saved on this device.");
        });
      }
      function runParser() {
        var text = $("#ap-text").value;
        if (!text.trim()) {
          toast("Paste a syllabus first.");
          $("#ap-text").focus();
          return null;
        }
        var termYear = ($("#sem-term").value.match(/20\d{2}/) || [])[0];
        apPreview = L.parseSyllabus(text,
          termYear ? { year: Number(termYear) } : {});
        if (!$("#ap-course").value.trim() && apPreview.courseName)
          $("#ap-course").value = apPreview.courseName;
        renderPreview();
        return apPreview;
      }
      $("#ap-parse").addEventListener("click", function () {
        if (runParser())
          $("#ap-ai-note").textContent =
            "Smart parser result — check every date before saving.";
      });
      $("#ap-ai").addEventListener("click", function () {
        var text = $("#ap-text").value;
        if (!text.trim()) {
          toast("Paste a syllabus first.");
          $("#ap-text").focus();
          return;
        }
        var note = $("#ap-ai-note");
        var btn = $("#ap-ai");
        btn.disabled = true;
        note.textContent = "Checking Circle AI…";
        API.aiStatus().then(function (status) {
          var configured = !!(status.data && status.data.configured);
          if (!configured) {
            btn.disabled = false;
            if (!apPreview) runParser();
            note.textContent = "AI parse unlocks when Circle AI is configured — smart parser used.";
            return;
          }
          if (!state.session) {
            btn.disabled = false;
            if (!apPreview) runParser();
            note.textContent = "Circle AI is configured — log in to use AI parse. Smart parser used for now.";
            return;
          }
          note.textContent = "Circle AI is reading your syllabus…";
          var instruction =
            "Extract structured data from this course syllabus. Reply with " +
            "ONLY a JSON object, no markdown, shaped exactly: " +
            '{"courseName": string|null, "instructor": string|null, ' +
            '"items": [{"title": string, "type": "assignment"|"exam"|"quiz"|' +
            '"project"|"reading"|"other", "dueDate": "YYYY-MM-DD"|null, ' +
            '"weightPct": number|null}], "grading": [{"label": string, ' +
            '"weightPct": number}]}. Use only dates and weights stated in ' +
            "the text; never invent a date — use null when none is stated.\n\n" +
            text.slice(0, 7000);
          return API.aiAsk({ mode: "study_coach", message: instruction,
            context: { courseLabel: $("#ap-course").value.trim() || null }
          }).then(function (r) {
            btn.disabled = false;
            if (r.error) {
              if (!apPreview) runParser();
              note.textContent = r.error.code === "ai_not_configured"
                ? "AI parse unlocks when Circle AI is configured — smart parser used."
                : "Circle AI could not parse that just now — smart parser result stands.";
              return;
            }
            var rawText = (r.data && r.data.text) || "";
            var start = rawText.indexOf("{"), end = rawText.lastIndexOf("}");
            var parsedAi = null;
            try {
              parsedAi = start !== -1 && end > start
                ? JSON.parse(rawText.slice(start, end + 1)) : null;
            } catch (e) { parsedAi = null; }
            var clean = parsedAi && L.cleanAutopilot(parsedAi);
            if (!clean) {
              if (!apPreview) runParser();
              note.textContent = "Circle AI returned something unusable — smart parser result stands.";
              return;
            }
            apPreview = {
              courseName: parsedAi.courseName || null,
              instructor: clean.instructor || null,
              items: clean.items, grading: clean.grading,
              warnings: ["AI-enhanced parse — check every date against your syllabus before saving."]
            };
            if (!$("#ap-course").value.trim() && apPreview.courseName)
              $("#ap-course").value = apPreview.courseName;
            renderPreview();
            note.textContent = "AI-enhanced parse ready in the preview.";
          });
        }).catch(function () {
          btn.disabled = false;
          if (!apPreview) runParser();
          note.textContent = "AI parse unlocks when Circle AI is configured — smart parser used.";
        });
      });

      renderCourses(); renderMilestones(); refreshSummary();
      renderAutopilotOutputs();
      ["sem-term", "sem-credits", "sem-gpa"].forEach(function (id) {
        document.getElementById(id).addEventListener("input", refreshSummary);
      });
      $("#sem-add-course").addEventListener("click", function () {
        collect();
        plan.courses.push({ name: "", credits: 3, expectedGrade: "" });
        renderCourses();
        var names = $all("#sem-courses .c-name");
        if (names.length) names[names.length - 1].focus();
      });
      $("#sem-add-milestone").addEventListener("click", function () {
        var input = $("#sem-new-milestone");
        if (!input.value.trim()) return;
        collect();
        plan.milestones.push({ label: input.value.trim(), done: false });
        input.value = "";
        renderMilestones(); refreshSummary();
      });
      $("#sem-form").addEventListener("submit", function (e) {
        e.preventDefault();
        collect();
        var v = L.validateSemesterPlan(plan);
        var err = $("#sem-err");
        if (!v.ok) {
          err.textContent = Object.keys(v.errors).map(function (k) { return v.errors[k]; }).join(" ");
          err.classList.remove("hidden"); return;
        }
        err.classList.add("hidden");
        renderAutopilotOutputs();
        persistPlan("Semester plan saved.", "Plan saved on this device.");
      });
    });
  }


  /* ---------- Circle AI ---------- */
  function vAI(params) {
    if (!requireAuth("ai")) return;
    params = params || {};
    var mode = AI.MODES[params.mode] ? params.mode : "advisor";
    var messages = [];
    var loaded = { apps: [], components: [], exams: [], semester: null };
    var configured = null;

    view.innerHTML = '<div class="page ai-page">' +
      pageHead("Circle AI", "Your advisor & coach, in your circle",
        "Brighter help for college fit, essays, study, matches and deadlines — with integrity guardrails and your data under your control.") +
      '<div id="ai-status" class="banner banner--info">Checking Circle AI…</div>' +
      '<div class="ai-layout"><section class="card ai-panel">' +
      '<div class="ai-mode-tabs" role="tablist" aria-label="Circle AI modes">' +
      ["advisor", "essay_coach", "study_coach", "explain15", "deadline_plan"].map(function (m) {
        return '<button type="button" role="tab" class="chip ai-mode' +
          (m === mode ? " chip--active" : "") + '" data-ai-mode="' + m + '">' +
          esc(AI.MODES[m].label) + '</button>';
      }).join("") + '</div>' +
      '<h2 class="card-title" id="ai-mode-title"></h2>' +
      '<p class="muted" id="ai-mode-sub"></p>' +
      '<label class="check-row ai-consent"><input type="checkbox" id="ai-consent" checked> ' +
      'Use my ClassCircle context (profile, applications, exams, semester) to personalize answers. ' +
      'Turn off to chat without it. Prompts are not stored by ClassCircle.</label>' +
      '<div class="ai-quick" id="ai-quick"></div>' +
      '<div class="ai-log" id="ai-log" aria-live="polite"></div>' +
      '<form id="ai-form" class="ai-form"><div class="field">' +
      '<label class="label" for="ai-input">Message Circle AI</label>' +
      '<textarea class="textarea ai-input" id="ai-input" rows="4" maxlength="14000"></textarea>' +
      '<div class="field-hint" id="ai-hint">AI can make mistakes. Verify deadlines, fees and requirements on official pages. ' +
      'Essay coach gives feedback only — never ghostwriting.</div></div>' +
      '<div class="row row--between"><button class="btn btn--ghost btn--sm" type="button" id="ai-clear">Clear chat</button>' +
      '<button class="btn btn--primary btn--glow" type="submit" id="ai-send">' + iconLabel("sparkles", "Ask Circle AI") + '</button></div></form>' +
      '</section><aside class="card ai-side"><h3 class="card-title">How Circle AI helps</h3>' +
      '<ul class="checklist"><li><strong>Advisor:</strong> college fit, majors, careers, next steps.</li>' +
      '<li><strong>Essay coach:</strong> feedback on your draft — never writes it for you.</li>' +
      '<li><strong>Study coach:</strong> Socratic hints and labeled AI-generated practice.</li>' +
      '<li><strong>Explain like I\'m 15:</strong> simple words, step-by-step method, never copy-ready graded work.</li>' +
      '<li><strong>Study Buddy:</strong> quizzes, flashcards, practice tests and document tutor at <a href="#/study">#/study</a>.</li>' +
      '<li><strong>Deadlines:</strong> one calm plan from your real dates.</li></ul>' +
      '<p class="small muted">Free: 10 Circle AI requests/day. Pro: 100/day plus deep essay reviews. If Circle AI is not configured yet, this page says so honestly — no fake answers.</p>' +
      '<div class="ai-context-note" id="ai-context-note"></div></aside></div></div>';

    function renderMode() {
      var meta = AI.MODES[mode];
      $("#ai-mode-title").textContent = meta.title;
      $("#ai-mode-sub").textContent = meta.sub;
      $("#ai-input").placeholder = meta.placeholder;
      $all("[data-ai-mode]").forEach(function (b) {
        b.classList.toggle("chip--active", b.dataset.aiMode === mode);
        b.setAttribute("aria-selected", b.dataset.aiMode === mode ? "true" : "false");
      });
      $("#ai-quick").innerHTML = meta.prompts.map(function (prompt) {
        return '<button type="button" class="chip" data-ai-prompt="' + esc(prompt) + '">' +
          esc(prompt) + '</button>';
      }).join("");
      $all("[data-ai-prompt]").forEach(function (b) {
        b.addEventListener("click", function () {
          $("#ai-input").value = b.dataset.aiPrompt;
          $("#ai-input").focus();
        });
      });
    }
    function addMessage(role, text, kind) {
      var log = $("#ai-log");
      var item = document.createElement("article");
      item.className = "ai-message ai-message--" + role + (kind ? " ai-message--" + kind : "");
      item.innerHTML = '<div class="ai-message-head">' +
        (role === "user" ? "You" : iconLabel("sparkles", "Circle AI", 13)) + '</div>' +
        '<div class="ai-answer">' + AI.formatAiText(text) + '</div>';
      log.appendChild(item);
      item.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return item;
    }
    function contextFor(message) {
      var grounding = AI.selectGrounding(message, DATA, 5);
      if (!$("#ai-consent").checked) return { grounding: grounding };
      var context = { grounding: grounding, profile: AI.profileContext(state.profile) };
      if (mode === "deadline_plan" || mode === "advisor" || mode === "essay_coach") {
        Object.assign(context, AI.applicationContext(loaded.apps, loaded.components));
      }
      if (mode === "study_coach" || mode === "deadline_plan" || mode === "advisor") {
        Object.assign(context, AI.examContext(loaded.exams, loaded.semester));
      }
      return context;
    }
    function ask(message) {
      message = String(message || "").trim();
      if (!message) return;
      if (configured === false) {
        addMessage("assistant", AI.notConfiguredMessage(), "warn");
        return;
      }
      addMessage("user", message);
      var pending = addMessage("assistant", "Thinking…", "pending");
      var send = $("#ai-send");
      send.disabled = true;
      API.aiAsk({
        mode: mode,
        message: message,
        history: messages.slice(-8),
        context: contextFor(message)
      }).then(function (r) {
        send.disabled = false;
        pending.remove();
        if (r.error) {
          if (r.error.code === "ai_not_configured") setConfigured(false);
          addMessage("assistant", r.error.message +
            (r.error.code === "daily_limit" && !isPro()
              ? "\n\nFree includes 10 Circle AI requests a day. Pro raises it to 100 — see #/pricing to join the founding list."
              : ""), "warn");
          return;
        }
        messages.push({ role: "user", text: message });
        messages.push({ role: "assistant", text: r.data.text });
        var suffix = r.data.usage && r.data.usage.remaining != null
          ? "\n\n_" + r.data.usage.remaining + " AI requests left today._" : "";
        addMessage("assistant", r.data.text + suffix);
      });
    }
    function setConfigured(value) {
      configured = value;
      var box = $("#ai-status");
      if (value) {
        box.className = "banner banner--info";
        box.innerHTML = "<strong>Circle AI is live.</strong> Signed-in students only, daily limit on, guardrails on.";
      } else {
        box.className = "banner banner--warn";
        box.textContent = AI.notConfiguredMessage();
      }
    }

    renderMode();
    addMessage("assistant",
      "Hi" + (state.profile ? ", " + state.profile.display_name.split(" ")[0] : "") +
      ". Ask me about colleges, applications, study strategy, or your week. " +
      "For essays, paste your draft and I will coach it — I won't write it for you.");
    if (params.prompt) $("#ai-input").value = params.prompt;

    $all("[data-ai-mode]").forEach(function (b) {
      b.addEventListener("click", function () { mode = b.dataset.aiMode; renderMode(); });
    });
    $("#ai-clear").addEventListener("click", function () {
      messages = []; $("#ai-log").innerHTML = "";
      addMessage("assistant", "Fresh start. What are we working on?");
    });
    $("#ai-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var value = $("#ai-input").value;
      $("#ai-input").value = "";
      ask(value);
    });

    API.aiStatus().then(function (r) {
      setConfigured(!!(r.data && r.data.configured));
      if (params.auto === "1" && configured) {
        ask(mode === "deadline_plan"
          ? "What should I do this week? Plan around my applications, components, exams and semester milestones."
          : "Help me plan my next step.");
      } else if (params.auto === "1" && !configured) {
        addMessage("assistant", AI.notConfiguredMessage(), "warn");
      }
    });

    if (state.profile) {
      Promise.all([
        API.myApplications(state.profile.id),
        API.myApplicationComponents(state.profile.id, { limit: 100, offset: 0 }),
        API.myExams(state.profile.id),
        API.mySemesterPlans(state.profile.id)
      ]).then(function (res) {
        loaded.apps = res[0].data || [];
        loaded.components = res[1].data || [];
        loaded.exams = res[2].data || [];
        loaded.semester = (res[3].data && res[3].data[0]) || null;
        var note = $("#ai-context-note");
        if (note) note.innerHTML = '<p class="small muted">Context ready: ' +
          loaded.apps.length + ' application(s), ' + loaded.exams.length +
          ' exam(s)' + (loaded.semester ? ', semester plan' : '') +
          '. You control it with the toggle.</p>';
      });
    }
  }

  /* ---------- dashboard ---------- */
  function requestItem(html) { return '<div class="list-item request-item">' + html + "</div>"; }
  function vDashboard() {
    if (!requireAuth("dashboard")) return;
    if (!state.profile) { go("onboarding"); return; }
    view.innerHTML = skeleton(4);
    var uid = state.profile.id;
    Promise.all([
      API.myApplications(uid), API.myBuddyRequests(uid), API.mySessions(uid),
      API.myExams(uid), API.inviteCount(), API.listProfiles({ limit: 60 }),
      API.mySemesterPlans(uid)
    ]).then(function (res) {
      var apps = L.sortApplications(res[0].data || []);
      var buddies = res[1].data || [];
      var sessions = res[2].data || [];
      var exams = res[3].data || [];
      var invites = res[4].data || 0;
      var names = {};
      (res[5].data || []).forEach(function (p) { names[p.id] = p.display_name; });
      names[uid] = state.profile.display_name;
      var comp = L.profileCompleteness(state.profile);
      var incoming = buddies.filter(function (b) {
        return b.to_profile === uid && b.status === "pending"; });
      var outgoing = buddies.filter(function (b) { return b.from_profile === uid; });
      var accepted = buddies.filter(function (b) { return b.status === "accepted"; });
      var mySessionsAsTutor = sessions.filter(function (s) { return s.tutor_id === uid; });
      var earn = L.sessionEarnings(mySessionsAsTutor);
      var semPlan = normalizePlan((res[6].data && res[6].data[0]) ||
        localGet("cc-semester-plan", null) || {});
      var semProgress = L.semesterProgress(semPlan);
      var nextDeadline = apps.filter(function (a) {
        return a.deadline && L.daysUntil(a.deadline) >= 0; })[0];
      /* Persona dashboard (v1.14): widgets + next step follow who
         you are — no essay deadlines for college students, no
         seller earnings for high schoolers. */
      var persona = L.personaOf(state.profile);
      var widgets = L.dashboardWidgets(state.profile);
      var pendingForMe = sessions.filter(function (x) {
        return x.tutor_id === uid && x.status === "requested"; }).length;
      var nextStep = L.dashboardNextStep(state.profile, {
        apps: apps, exams: exams, semesterPlan: semPlan,
        pendingRequests: pendingForMe });
      view.innerHTML = '<div class="page">' +
        '<div class="page-head"><div class="eyebrow">Dashboard</div>' +
        '<h1 class="page-title">Hey, ' + esc(state.profile.display_name.split(" ")[0]) + '</h1>' +
        '<p class="page-sub">' + esc(state.profile.school || "Your circle") +
        " · " + esc(L.personaLabel(state.profile)) + "</p></div>" +
        (state.profile.is_minor ? '<div class="banner banner--warn">Private profile (under 18). ' +
          "Requests need guardian consent on record.</div>" : "") +
        '<div class="dash-grid">' +
        (widgets.indexOf("next_step") !== -1
          ? '<section class="widget"><div class="row row--between">' +
            '<h2 class="widget-title">Your next step</h2></div>' +
            "<p><strong>" + esc(nextStep.title) + "</strong></p>" +
            '<p class="small muted">' + esc(nextStep.detail) + "</p>" +
            '<a class="btn btn--primary btn--sm" href="#/' + nextStep.route +
            '">' + esc(nextStep.action) + "</a></section>"
          : "") +
        (widgets.indexOf("applications") === -1 ? "" :
        '<section class="widget"><div class="row row--between"><h2 class="widget-title">Next deadline</h2>' +
        '<a class="small" href="#/apply">All applications</a></div>' +
        (nextDeadline
          ? '<div class="deadline-item"><strong>' + esc(nextDeadline.college_name) + "</strong>" +
            '<span class="countdown' + (L.daysUntil(nextDeadline.deadline) <= 7 ? " countdown--soon" : "") + '">' +
            L.daysUntil(nextDeadline.deadline) + " days</span></div>" +
            '<p class="small muted">Due ' + esc(nextDeadline.deadline) + " · " +
            esc(nextDeadline.round || "regular") + " round</p>"
          : emptyState("No deadlines coming", "Add an application and we will watch the clock.",
              "applications", "Add application")) +
        "</section>") +
        '<section class="widget"><div class="row row--between"><h2 class="widget-title">Buddy requests</h2>' +
        '<a class="small" href="#/buddies">Find buddies</a></div>' +
        (incoming.length ? incoming.map(function (b) {
          return requestItem(avatar(names[b.from_profile] || "Student", "sm") +
            "<div><strong>" + esc(names[b.from_profile] || "A student") + "</strong>" +
            '<p class="small muted">' + esc(b.intro_message || "") + "</p></div>" +
            '<span class="row"><button class="btn btn--primary btn--sm" data-accept="' + b.id +
            '">Accept</button><button class="btn btn--ghost btn--sm" data-decline="' + b.id +
            '">Decline</button></span>');
        }).join("")
        : '<p class="muted">No incoming requests. ' +
          (accepted.length ? "You have " + accepted.length + " buddy connection(s)."
            : "Send your first request — activation starts there.") + "</p>") +
        (accepted.length ? '<p class="small">' + accepted.length +
          ' buddy connection(s) — <a href="#/buddies">open study chat</a></p>' : "") +
        (outgoing.length ? '<p class="small muted">Sent: ' + outgoing.map(function (b) {
          return esc(names[b.to_profile] || "student") + " (" + b.status + ")"; }).join(", ") + "</p>" : "") +
        "</section>" +
        '<section class="widget"><div class="row row--between"><h2 class="widget-title">Sessions</h2>' +
        '<a class="small" href="#/tutors">Tutors</a></div>' +
        (sessions.length ? sessions.slice(0, 6).map(function (s) {
          var mine = s.tutor_id === uid;
          var other = mine ? names[s.student_id] : names[s.tutor_id];
          var actions = L.nextActions(s.status, mine ? "tutor" : "student");
          return requestItem("<div><strong>" + esc(s.subject) + "</strong> with " +
            esc(other || "student") + '<p class="small muted">' + s.status + " · " +
            (s.rate_cents ? L.formatMoney(s.rate_cents) + "/hr" : "free") +
            (s.proposed_time ? " · " + new Date(s.proposed_time).toLocaleString() : "") +
            "</p></div>" + actions.map(function (a) {
              return '<button class="btn btn--soft btn--sm" data-session-act="' + s.id +
                '" data-to="' + a.to + '">' + a.label + "</button>"; }).join(""));
        }).join("")
        : emptyState("No sessions yet", "Request help, or teach and earn.", "tutors", "Browse tutors")) +
        "</section>" +
        (widgets.indexOf("earnings") === -1 && !mySessionsAsTutor.length ? "" :
        '<section class="widget earnings-hero"><h2 class="widget-title">Tutor earnings</h2>' +
        '<div class="money">' + L.formatMoney(ledger.netCents) + "</div>" +
        '<p class="small muted">' + earn.completedCount + " completed session(s) · " +
        L.formatMoney(earn.pendingCents) + " booked · you keep 90% when payments launch</p>" +
        '<a class="btn btn--soft btn--sm" href="#/earn">Manage listings</a></section>') +
        (widgets.indexOf("semester") === -1 ? "" :
        '<section class="widget"><div class="row row--between"><h2 class="widget-title">Semester journey</h2>' +
        '<a class="small" href="#/semester">Open planner</a></div>' +
        '<div class="row">' + semesterRingHtml(semPlan) +
        '<div><strong>' + esc(semPlan.termLabel || "Plan your term") + '</strong>' +
        '<p class="small muted">' + semProgress.milestonesDone + "/" +
        semProgress.milestonesTotal + " milestones · " +
        semProgress.creditsPlanned + " credits planned" +
        (semProgress.projectedGpa != null
          ? " · projected GPA " + semProgress.projectedGpa.toFixed(2) : "") +
        "</p></div></div></section>") +
        '<section class="widget ai-widget"><div class="row row--between"><h2 class="widget-title">' + icon("sparkles", 20) + ' Circle AI</h2>' +
        '<a class="small" href="#/ai">Open advisor</a></div>' +
        '<p class="muted">' + (persona === "high_school"
          ? "College fit, essay feedback and a calm deadline plan — grounded in your list."
          : persona === "tutor" || persona === "mentor"
          ? "Session prep, explanations and study hints for the students you help."
          : "A calm plan for this week and study hints — grounded in your courses.") + '</p>' +
        '<div class="row"><a class="btn btn--primary btn--sm" href="#/ai?mode=deadline_plan&auto=1">Plan my week</a>' +
        '<a class="btn btn--soft btn--sm" href="#/ai?mode=study_coach">Study coach</a></div></section>' +
        '<section class="widget"><h2 class="widget-title">Invite your circle</h2>' +
        "<p><strong>" + invites + "</strong> friend(s) joined from your link.</p>" +
        '<div class="row"><button class="btn btn--primary btn--sm" id="dash-invite">Copy invite link</button>' +
        '<a class="btn btn--ghost btn--sm" href="#/pilot">Pilot page</a></div>' +
        '<p class="small muted">Weekly digest: coming soon — we will not fake-send it.</p></section>' +
        '<section class="widget"><div class="row row--between"><h2 class="widget-title">Profile</h2>' +
        '<a class="small" href="#/profile">Edit</a></div>' +
        '<div class="progress"><div class="progress-bar" style="--w:' + comp.percent + '%"></div></div>' +
        '<p class="small muted">' + comp.percent + "% complete" +
        (comp.missing.length ? " · add: " + comp.missing.slice(0, 3).join(", ") : " · looking great") +
        "</p>" +
        (exams.length ? '<p class="small">Next exam: <strong>' + esc(exams[0].subject) +
          "</strong> in " + L.daysUntil(exams[0].exam_date) + " days</p>"
          : '<a class="small" href="#/exams">' + iconLabel("arrow-right", "Plan an exam", 13) + '</a>') +
        "</section></div></div>";
      $("#dash-invite").addEventListener("click", copyInvite);
      $all("[data-accept]").forEach(function (b) { b.addEventListener("click", function () {
        API.respondBuddy(b.dataset.accept, "accepted").then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error");
          else { toast("Buddy accepted.", "success"); vDashboard(); }
        });
      }); });
      $all("[data-decline]").forEach(function (b) { b.addEventListener("click", function () {
        API.respondBuddy(b.dataset.decline, "declined").then(vDashboard);
      }); });
      $all("[data-session-act]").forEach(function (b) { b.addEventListener("click", function () {
        API.updateSession(b.dataset.sessionAct, b.dataset.to).then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error");
          else { toast("Session " + b.dataset.to + ".", "success"); vDashboard(); }
        });
      }); });
    });
  }

  /* ---------- marketplace extras (v1.27) ----------
     Rentals, adults-only roommate discovery, curated student
     deals, adults-only accommodation, Pro seller analytics +
     points-based featured listings. Minors never see roommate or
     accommodation rows (RLS excludes them entirely); the locked
     panels below explain why instead of showing a dead end. */
  var EXTRAS_TABS = [
    { id: "rentals", label: "Rentals", icon: "package" },
    { id: "roommates", label: "Roommates", icon: "users" },
    { id: "deals", label: "Student deals", icon: "tag" },
    { id: "accommodation", label: "Accommodation", icon: "key" },
    { id: "analytics", label: "Seller analytics", icon: "bar-chart" }
  ];
  function vMarketplaceExtras(params) {
    params = params || {};
    if (!state.profile) {
      view.innerHTML = '<div class="page">' +
        pageHead("Marketplace extras", "Finish your profile first",
          "Rentals, roommates, deals and rooms save to your profile.") +
        '<a class="btn btn--primary" href="#/onboarding">' +
        "Finish profile</a></div>";
      return;
    }
    var me = state.profile, uid = me.id;
    var tab = EXTRAS_TABS.some(function (t) {
      return t.id === params.tab; }) ? params.tab : "rentals";
    var gate = L.extrasAdultGate(me);
    var deals = (DATA.deals && DATA.deals.deals) || [];
    view.innerHTML = skeleton(3);
    Promise.all([
      API.listRentals({ limit: 60 }), API.myRentals(uid),
      API.myRentalRequests(uid), API.rentalEarnings(),
      gate.ok ? API.listRoommates({ limit: 60 })
              : Promise.resolve({ data: [], error: null }),
      API.myRoommateProfile(uid), API.myRoommateInterests(uid),
      gate.ok ? API.listAccommodation({ limit: 60 })
              : Promise.resolve({ data: [], error: null }),
      API.myAccommodation(uid), API.myAccommodationInterests(uid),
      API.mySavedDeals(uid), API.myMarketplaceListings(uid),
      API.myMarketplaceRequests(uid), API.sellerAnalytics(),
      API.listFeatured(), API.myFeatured(uid)
    ]).then(function (res) {
      render({
        rentals: res[0].data || [], myRentals: res[1].data || [],
        rentalReqs: res[2].data || [], rentalEarn: res[3].data || null,
        roommates: res[4].data || [],
        myRoommate: res[5].data || null,
        roommateInterests: res[6].data || [],
        rooms: res[7].data || [], myRooms: res[8].data || [],
        roomInterests: res[9].data || [],
        savedDeals: (res[10].data || []).map(function (d) {
          return d.deal_id; }),
        myListings: res[11].data || [],
        myRequests: res[12].data || [],
        analytics: res[13].data || [],
        featured: res[14].data || [], myFeatured: res[15].data || [],
        failed: res.slice(0, 4).some(function (r) { return r.error; })
      });
    }).catch(function () {
      view.innerHTML = '<div class="page">' +
        pageHead("Marketplace extras", "Could not load just now",
          "Your records are safe — try again in a moment.") +
        '<a class="btn btn--primary" ' +
        'href="#/marketplace-extras">Try again</a></div>';
    });

    function fail(r) {
      toast((r && r.error && r.error.message) ||
        "That did not save. Try again.", "error");
    }
    function reload(nextTab) {
      vMarketplaceExtras({ tab: nextTab || tab });
    }
    function sampleBadge(row) {
      return row && row.is_sample
        ? ' <span class="badge badge--demo">Sample</span>' : "";
    }
    function field(id, label, inner, hint) {
      return '<div class="field"><label class="label" for="' + id +
        '">' + esc(label) + "</label>" + inner +
        (hint ? '<div class="field-hint">' + esc(hint) + "</div>"
              : "") + "</div>";
    }
    function input(id, value, attrs) {
      return '<input class="input" id="' + id + '" value="' +
        esc(value || "") + '"' + (attrs || "") + ">";
    }
    function select(id, options, value) {
      return '<select class="select" id="' + id + '">' +
        options.map(function (o) {
          var v = typeof o === "string" ? o : o.id;
          var label = typeof o === "string" ? o : o.label;
          return '<option value="' + esc(v) + '"' +
            (v === value ? " selected" : "") + ">" + esc(label) +
            "</option>";
        }).join("") + "</select>";
    }
    function val(id) {
      var el = document.getElementById(id);
      return el ? el.value.trim() : "";
    }
    function dollarsToCents(id) {
      return Math.round((parseFloat(val(id)) || 0) * 100);
    }
    function lockedPanel(title) {
      return '<section class="card"><h2 class="card-title">' +
        icon("shield", 18) + " " + esc(title) + " is adults-only</h2>" +
        '<p class="muted">Roommate and accommodation boards are for ' +
        "students aged 18 and over. Minors are excluded entirely — " +
        "enforced in the database, not just hidden here — because " +
        "housing contact is exactly where safeguarding matters most. " +
        "Rentals and student deals stay open to you.</p></section>";
    }
    function scamPanel() {
      return '<section class="card"><h2 class="card-title">' +
        icon("shield", 18) + ' Stay scam-safe</h2><ul class="checklist">' +
        L.SCAM_SAFETY_TIPS.map(function (t) {
          return "<li>" + esc(t) + "</li>"; }).join("") +
        "</ul></section>";
    }
    function reportBtn(type, id) {
      return '<button type="button" class="btn btn--ghost btn--sm" ' +
        'data-extras-report="' + type + ":" + esc(id) +
        '">Report</button>';
    }
    function wireReports() {
      $all("[data-extras-report]").forEach(function (b) {
        b.addEventListener("click", function () {
          var parts = b.dataset.extrasReport.split(":");
          API.reportExtras(parts[0], parts[1], uid, "other")
            .then(function (r) {
              if (r.error) return fail(r);
              toast("Reported — thank you. Three reports auto-hide " +
                "a listing pending review.", "success");
              reload();
            });
        });
      });
    }

    function render(D) {
      view.innerHTML = '<div class="page extras-page">' +
        pageHead("Marketplace extras",
          "Rent, live, save — safely",
          "Rent textbooks and dorm gear, find adult roommates and " +
          "rooms near campus, and claim curated student deals.") +
        (D.failed ? '<div class="banner banner--warn">' +
          icon("alert-circle", 16) +
          "<span>Some records could not load. What you see may be " +
          "incomplete — refresh in a moment.</span></div>" : "") +
        '<div class="banner banner--info">' + icon("shield", 16) +
        "<span>" + esc(L.EXTRAS_HONESTY_NOTE) + "</span></div>" +
        '<nav class="segmented extras-tabs" role="tablist" ' +
        'aria-label="Marketplace extras">' +
        EXTRAS_TABS.map(function (t) {
          return '<button type="button" role="tab" data-extras-tab="' +
            t.id + '"' + (t.id === tab
              ? ' class="active" aria-selected="true"'
              : ' aria-selected="false"') + ">" +
            iconLabel(t.icon, t.label, 15) + "</button>";
        }).join("") + "</nav>" +
        '<div id="extras-body"></div></div>';
      $all("[data-extras-tab]").forEach(function (b) {
        b.addEventListener("click", function () {
          go("marketplace-extras?tab=" + b.dataset.extrasTab);
        });
      });
      ({ rentals: renderRentals, roommates: renderRoommates,
         deals: renderDeals, accommodation: renderAccommodation,
         analytics: renderAnalytics })[tab](D);
      wireReports();
    }

    /* ---- 1. rentals ---- */
    function renderRentals(D) {
      var body = $("#extras-body");
      var ledger = L.rentalLedger(D.rentalReqs.filter(function (r) {
        return r.owner_id === uid; }), me);
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("package", 18) + " Rent from students at your college</h2>" +
        '<p class="muted">Textbooks for a semester, a calculator for ' +
        "exam week, dorm gear for a term. The deposit is refundable " +
        "and handled between you and the owner — ClassCircle never " +
        "holds money, and the ledger below records what would be " +
        "owed when payments launch.</p>" +
        (D.rentals.length
          ? '<div class="grid grid--3">' + D.rentals.map(function (l) {
              var own = l.seller_id === uid;
              return '<article class="card card--hover">' +
                '<div class="row row--between"><span class="badge">' +
                esc(l.kind.replace(/_/g, " ")) + "</span>" +
                '<span class="price">' + L.formatPrice(l.price_cents) +
                " " + L.rentalPeriodLabel(l.period) + "</span></div>" +
                '<h3 class="card-title">' + esc(l.title) +
                sampleBadge(l) + "</h3>" +
                '<p class="small muted">' + esc(l.college) +
                (l.avail_from ? " · available " + esc(l.avail_from) +
                  (l.avail_to ? " to " + esc(l.avail_to) : "") : "") +
                "</p><p>" + esc(l.description || "") + "</p>" +
                '<p class="small muted">Refundable deposit: ' +
                L.formatPrice(l.deposit_cents) +
                " (label only — arranged between students, never " +
                "held by ClassCircle) · " +
                esc(l.display_name || "Student") + "</p>" +
                (l.is_sample
                  ? '<p class="small muted">Sample listing — real ' +
                    "students appear here as they join.</p>"
                  : own
                    ? '<p class="small muted">Your rental — manage ' +
                      "it below.</p>"
                    : '<div class="row">' +
                      '<button type="button" class="btn btn--primary" ' +
                      'data-rent-request="' + esc(l.id) +
                      '">Request rental</button>' +
                      reportBtn("rental", l.id) + "</div>") +
                "</article>";
            }).join("") + "</div>"
          : emptyState("No rentals yet",
              "Be the first to rent out a textbook or calculator.",
              "marketplace-extras", "Refresh")) +
        "</section>" +
        (me.is_minor
          ? '<div class="banner banner--warn"><strong>Renting out ' +
            "opens at 18.</strong> You can request rentals" +
            (me.guardian_consent
              ? " — your guardian consent is on record."
              : " once guardian consent is on record.") + "</div>"
          : '<form class="card form-card" id="rental-form">' +
            '<h3 class="card-title">Rent out an item</h3>' +
            '<div class="grid grid--2">' +
            field("rn-kind", "Item type", select("rn-kind",
              L.RENTAL_KINDS.map(function (k) {
                return { id: k, label: k.replace(/_/g, " ") }; }))) +
            field("rn-college", "Your college",
              input("rn-college", me.school || "")) +
            field("rn-title", "Title", input("rn-title", "",
              ' maxlength="160" placeholder="TI-84 Plus calculator"')) +
            field("rn-price", "Price per period ($)",
              input("rn-price", "", ' type="number" min="0" step="0.50"')) +
            field("rn-period", "Period", select("rn-period",
              L.RENTAL_PERIODS.map(function (p) {
                return { id: p, label: L.rentalPeriodLabel(p) }; }),
              "week")) +
            field("rn-deposit", "Refundable deposit ($)",
              input("rn-deposit", "0", ' type="number" min="0" step="1"'),
              "Label only — you arrange and return it directly.") +
            field("rn-from", "Available from",
              input("rn-from", "", ' type="date"')) +
            field("rn-to", "Available until",
              input("rn-to", "", ' type="date"')) +
            "</div>" +
            field("rn-desc", "Description",
              '<textarea class="input" id="rn-desc" rows="3" ' +
              'maxlength="2000"></textarea>') +
            '<label class="check-row"><input type="checkbox" ' +
            'id="rn-own"> This is my own item and I may rent it out.' +
            "</label>" +
            '<button class="btn btn--primary" type="submit">' +
            "Publish rental</button></form>") +
        (D.myRentals.length
          ? '<section class="card"><h3 class="card-title">Your rentals</h3>' +
            '<div class="stack stack--sm">' + D.myRentals.map(function (l) {
              return '<div class="list-item"><span><strong>' +
                esc(l.title) + '</strong> <span class="small muted">' +
                L.formatPrice(l.price_cents) + " " +
                L.rentalPeriodLabel(l.period) + " · deposit " +
                L.formatPrice(l.deposit_cents) + "</span></span>" +
                '<span class="row"><span class="badge ' +
                (l.active ? "badge--verified" : "badge--pending") + '">' +
                (l.active ? "Live" : "Paused") + "</span>" +
                '<button type="button" class="btn btn--soft btn--sm" ' +
                'data-rental-toggle="' + esc(l.id) + '" data-active="' +
                l.active + '">' + (l.active ? "Pause" : "Resume") +
                "</button>" +
                '<button type="button" class="btn btn--ghost btn--sm" ' +
                'data-rental-del="' + esc(l.id) + '">Delete</button>' +
                "</span></div>";
            }).join("") + "</div></section>"
          : "") +
        '<section class="card"><h3 class="card-title">' +
        icon("wallet", 18) + " Rental requests &amp; ledger</h3>" +
        '<p class="small muted">' + esc(ledger.note) + " Completed: " +
        ledger.completed + " · gross " + L.formatMoney(ledger.grossCents) +
        " · you would keep " + L.formatMoney(ledger.sellerCents) +
        (D.rentalEarn ? " · server ledger agrees: " +
          L.formatMoney(D.rentalEarn.seller_cents) : "") + ".</p>" +
        (D.rentalReqs.length
          ? '<div class="stack stack--sm">' +
            D.rentalReqs.map(function (r) {
              var role = r.owner_id === uid ? "owner" : "renter";
              var next = { owner: { requested: ["accepted", "declined"],
                  accepted: ["active", "declined"],
                  returned: ["completed"] },
                renter: { requested: ["cancelled"],
                  accepted: ["cancelled"], active: ["returned"] }
              }[role][r.status] || [];
              var labels = { accepted: "Accept", declined: "Decline",
                active: "Handed over", returned: "Mark returned",
                completed: "Confirm return + deposit",
                cancelled: "Cancel" };
              return '<div class="list-item"><span><strong>' +
                esc(r.listing_title || "Rental") + "</strong> " +
                '<span class="small muted">' + esc(r.start_date) +
                " to " + esc(r.end_date) + " · rent " +
                L.formatPrice(r.rent_cents) + " · deposit " +
                L.formatPrice(r.deposit_cents) + " · you are the " +
                role + "</span></span>" +
                '<span class="row"><span class="badge">' +
                esc(r.status) + "</span>" +
                next.map(function (s) {
                  return '<button type="button" ' +
                    'class="btn btn--soft btn--sm" data-rental-req="' +
                    esc(r.id) + '" data-status="' + s + '">' +
                    labels[s] + "</button>";
                }).join("") + "</span></div>";
            }).join("") + "</div>"
          : '<p class="muted">No rental requests yet.</p>') +
        "</section>";
      var form = $("#rental-form");
      if (form) form.addEventListener("submit", function (e) {
        e.preventDefault();
        var row = { seller_id: uid,
          display_name: me.display_name || "Student",
          college: val("rn-college"), kind: val("rn-kind"),
          title: val("rn-title"), description: val("rn-desc"),
          price_cents: dollarsToCents("rn-price"),
          period: val("rn-period"),
          deposit_cents: dollarsToCents("rn-deposit"),
          avail_from: val("rn-from") || null,
          avail_to: val("rn-to") || null,
          own_item_attested: $("#rn-own").checked };
        var v = L.validateRentalListing(row, me);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        API.createRental(row).then(function (r) {
          if (r.error) return fail(r);
          toast("Rental published.", "success"); reload("rentals");
        });
      });
      $all("[data-rent-request]").forEach(function (b) {
        b.addEventListener("click", function () {
          var l = D.rentals.filter(function (x) {
            return x.id === b.dataset.rentRequest; })[0];
          if (!l) return;
          if (me.is_minor && !me.guardian_consent) {
            toast("Rental requests need guardian consent on record.",
              "error"); return;
          }
          modal('<h2 class="card-title">Request: ' + esc(l.title) +
            '</h2><p class="muted">' + L.formatPrice(l.price_cents) +
            " " + L.rentalPeriodLabel(l.period) +
            " · refundable deposit " + L.formatPrice(l.deposit_cents) +
            " arranged directly with the owner. No money moves " +
            "through ClassCircle.</p>" +
            field("rq-start", "Start date",
              input("rq-start", l.avail_from || "", ' type="date"')) +
            field("rq-end", "Return date",
              input("rq-end", "", ' type="date"')) +
            field("rq-msg", "Message",
              '<textarea class="input" id="rq-msg" rows="2" ' +
              'maxlength="500"></textarea>') +
            '<p class="small muted" id="rq-quote"></p>' +
            '<div class="row"><button type="button" ' +
            'class="btn btn--primary" id="rq-send">Send request</button>' +
            '<button type="button" class="btn btn--ghost" ' +
            'id="rq-cancel">Cancel</button></div>');
          $("#rq-cancel").addEventListener("click", closeModal);
          function quote() {
            var q = L.rentalQuote(l, val("rq-start"), val("rq-end"));
            $("#rq-quote").textContent = val("rq-start") &&
              val("rq-end")
              ? q.units + " " + q.period + "(s): rent " +
                L.formatPrice(q.rentCents) + " + refundable deposit " +
                L.formatPrice(q.depositCents) + " = " +
                L.formatPrice(q.totalDueCents) + " arranged in person."
              : "";
          }
          ["rq-start", "rq-end"].forEach(function (id) {
            document.getElementById(id)
              .addEventListener("change", quote);
          });
          $("#rq-send").addEventListener("click", function () {
            var inputRow = { start_date: val("rq-start"),
              end_date: val("rq-end"), message: val("rq-msg") };
            var v = L.validateRentalRequest(inputRow, l);
            if (!v.ok) {
              toast(Object.values(v.errors)[0], "error"); return;
            }
            var q = L.rentalQuote(l, inputRow.start_date,
                                  inputRow.end_date);
            API.requestRental({ listing_id: l.id, renter_id: uid,
              owner_id: l.seller_id, listing_title: l.title,
              message: inputRow.message,
              start_date: inputRow.start_date,
              end_date: inputRow.end_date,
              rent_cents: q.rentCents,
              deposit_cents: q.depositCents }).then(function (r) {
              if (r.error) return fail(r);
              closeModal();
              toast("Rental request sent.", "success");
              reload("rentals");
            });
          });
        });
      });
      $all("[data-rental-toggle]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.updateRental(b.dataset.rentalToggle,
            { active: b.dataset.active !== "true" }).then(function (r) {
            if (r.error) return fail(r); reload("rentals");
          });
        });
      });
      $all("[data-rental-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteRental(b.dataset.rentalDel).then(function (r) {
            if (r.error) return fail(r);
            toast("Rental deleted.", "success"); reload("rentals");
          });
        });
      });
      $all("[data-rental-req]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.updateRentalRequest(b.dataset.rentalReq,
            b.dataset.status).then(function (r) {
            if (r.error) return fail(r);
            toast("Rental " + b.dataset.status + ".", "success");
            reload("rentals");
          });
        });
      });
    }

    /* ---- 2. roommates (adults only) ---- */
    function renderRoommates(D) {
      var body = $("#extras-body");
      if (!gate.ok) { body.innerHTML = lockedPanel("Roommate discovery"); return; }
      var mine = D.myRoommate;
      var ranked = mine ? L.rankRoommates(mine, D.roommates.filter(
        function (p) { return p.profile_id !== uid; }))
        : D.roommates.filter(function (p) {
            return p.profile_id !== uid; }).map(function (p) {
            return { profile: p, match: { score: null, reasons: [] } };
          });
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("users", 18) + " Roommate discovery — adults only</h2>" +
        '<p class="muted">Profile cards show college, budget range, ' +
        "move-in date and living habits — never an exact address or " +
        "contact details. Send interest inside ClassCircle; contact " +
        "opens only when both sides accept, and even then it stays " +
        "in-app (send a buddy request to chat). Match scores use " +
        "stated preferences only.</p>" +
        (ranked.length
          ? '<div class="grid grid--3">' + ranked.map(function (x) {
              var p = x.profile;
              return '<article class="card card--hover">' +
                '<div class="row row--between"><strong>' +
                esc(p.display_name || "Student") + sampleBadge(p) +
                "</strong>" +
                (x.match.score != null
                  ? '<span class="badge badge--match">' +
                    x.match.score + "% match</span>" : "") + "</div>" +
                '<p class="small muted">' + esc(p.college) +
                " · budget " + L.formatPrice(p.budget_min_cents) +
                "–" + L.formatPrice(p.budget_max_cents) + "/month" +
                (p.move_in ? " · move-in " + esc(p.move_in) : "") +
                "</p>" +
                '<p class="small">' +
                [p.sleep_schedule, p.cleanliness, p.guests]
                  .filter(Boolean).map(function (h) {
                    return esc(String(h).replace(/_/g, " ")); })
                  .join(" · ") +
                (p.study_at_home ? " · studies at home" : "") + "</p>" +
                "<p>" + esc(p.about || "") + "</p>" +
                (x.match.reasons.length
                  ? '<p class="small muted">' +
                    esc(x.match.reasons.join(" · ")) + "</p>" : "") +
                (p.is_sample || !p.profile_id
                  ? '<p class="small muted">Sample profile — real ' +
                    "students appear here as they join.</p>"
                  : '<div class="row"><button type="button" ' +
                    'class="btn btn--primary" data-roommate-interest="' +
                    esc(p.profile_id) + '">Send interest</button>' +
                    reportBtn("roommate", p.id) + "</div>") +
                "</article>";
            }).join("") + "</div>"
          : emptyState("No roommate profiles yet",
              "Publish yours below so classmates can find you.",
              "marketplace-extras", "Refresh")) +
        "</section>" + scamPanel() +
        '<form class="card form-card" id="roommate-form">' +
        '<h3 class="card-title">' +
        (mine ? "Your roommate profile" : "Publish your roommate profile") +
        '</h3><div class="grid grid--2">' +
        field("rm-college", "College",
          input("rm-college", (mine && mine.college) || me.school || "")) +
        field("rm-movein", "Move-in date",
          input("rm-movein", (mine && mine.move_in) || "",
            ' type="date"')) +
        field("rm-min", "Budget min ($/month)",
          input("rm-min", mine ? mine.budget_min_cents / 100 : "",
            ' type="number" min="0" step="10"')) +
        field("rm-max", "Budget max ($/month)",
          input("rm-max", mine ? mine.budget_max_cents / 100 : "",
            ' type="number" min="0" step="10"')) +
        field("rm-sleep", "Sleep schedule", select("rm-sleep",
          L.ROOMMATE_SLEEP.map(function (s) {
            return { id: s, label: s.replace(/_/g, " ") }; }),
          (mine && mine.sleep_schedule) || "flexible")) +
        field("rm-clean", "Cleanliness", select("rm-clean",
          L.ROOMMATE_CLEAN, (mine && mine.cleanliness) || "moderate")) +
        field("rm-guests", "Guests", select("rm-guests",
          L.ROOMMATE_GUESTS, (mine && mine.guests) || "sometimes")) +
        '<label class="check-row"><input type="checkbox" id="rm-study"' +
        (mine && mine.study_at_home ? " checked" : "") +
        "> I study at home</label>" +
        '<label class="check-row"><input type="checkbox" id="rm-looking"' +
        (!mine || mine.looking ? " checked" : "") +
        "> I am looking now (visible to adult students)</label>" +
        "</div>" +
        field("rm-about", "About living with you",
          '<textarea class="input" id="rm-about" rows="3" ' +
          'maxlength="1000">' + esc((mine && mine.about) || "") +
          "</textarea>",
          "Habits and preferences only — no address, no contact details.") +
        '<div class="row"><button class="btn btn--primary" ' +
        'type="submit">Save profile</button>' +
        (mine ? '<button type="button" class="btn btn--ghost" ' +
          'id="rm-delete">Delete profile</button>' : "") +
        "</div></form>" +
        '<section class="card"><h3 class="card-title">Interest</h3>' +
        (D.roommateInterests.length
          ? '<div class="stack stack--sm">' +
            D.roommateInterests.map(function (r) {
              var incoming = r.to_id === uid;
              return '<div class="list-item"><span><strong>' +
                (incoming ? "Interest in you" : "Interest you sent") +
                '</strong> <span class="small muted">' +
                esc(r.message || "") + "</span></span>" +
                '<span class="row"><span class="badge">' +
                esc(r.status) + "</span>" +
                (incoming && r.status === "pending"
                  ? '<button type="button" class="btn btn--soft btn--sm" ' +
                    'data-interest-accept="' + esc(r.id) +
                    '">Accept</button>' +
                    '<button type="button" class="btn btn--ghost btn--sm" ' +
                    'data-interest-decline="' + esc(r.id) +
                    '">Decline</button>' : "") +
                (r.status === "accepted"
                  ? '<a class="btn btn--soft btn--sm" href="#/buddies">' +
                    "Chat via buddy request</a>" : "") +
                "</span></div>";
            }).join("") + "</div>"
          : '<p class="muted">No interest yet. Contact details are ' +
            "never shown — accepted interest opens in-app contact " +
            "only.</p>") + "</section>";
      $("#roommate-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var row = { profile_id: uid,
          display_name: me.display_name || "Student",
          college: val("rm-college"),
          budget_min_cents: dollarsToCents("rm-min"),
          budget_max_cents: dollarsToCents("rm-max"),
          move_in: val("rm-movein") || null,
          sleep_schedule: val("rm-sleep"),
          cleanliness: val("rm-clean"), guests: val("rm-guests"),
          study_at_home: $("#rm-study").checked,
          looking: $("#rm-looking").checked, about: val("rm-about") };
        if (mine) row.id = mine.id;
        var v = L.validateRoommateProfile(row, me);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        API.saveRoommateProfile(row).then(function (r) {
          if (r.error) return fail(r);
          toast("Roommate profile saved.", "success");
          reload("roommates");
        });
      });
      var del = $("#rm-delete");
      if (del) del.addEventListener("click", function () {
        API.deleteRoommateProfile(mine.id).then(function (r) {
          if (r.error) return fail(r);
          toast("Profile deleted.", "success"); reload("roommates");
        });
      });
      $all("[data-roommate-interest]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.sendRoommateInterest({ from_id: uid,
            to_id: b.dataset.roommateInterest,
            message: "Hi — our budgets and habits look compatible. " +
              "Open to a chat inside ClassCircle?" })
            .then(function (r) {
              if (r.error) return fail(r);
              toast("Interest sent. Contact opens only if they " +
                "accept too.", "success");
              reload("roommates");
            });
        });
      });
      $all("[data-interest-accept]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.updateRoommateInterest(b.dataset.interestAccept,
            "accepted").then(function (r) {
            if (r.error) return fail(r);
            toast("Accepted — send a buddy request to chat in-app.",
              "success"); reload("roommates");
          });
        });
      });
      $all("[data-interest-decline]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.updateRoommateInterest(b.dataset.interestDecline,
            "declined").then(function (r) {
            if (r.error) return fail(r); reload("roommates");
          });
        });
      });
    }

    /* ---- 3. student deals ---- */
    function renderDeals(D) {
      var body = $("#extras-body");
      var cat = params.cat || "";
      var shown = L.filterDeals(deals, { category: cat,
        query: params.q || "" });
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("tag", 18) + " Student discounts &amp; deals</h2>" +
        '<p class="muted">Curated student programs — software, tech, ' +
        "transport, food aggregators and media. These are not " +
        "coupons and nothing here is sponsored today; every card " +
        "links to the provider's own page, where you verify current " +
        "terms, price and expiry before relying on it. If a deal is " +
        "ever sponsored, it will say so on the card.</p>" +
        '<div class="row">' +
        '<button type="button" class="chip' +
        (!cat ? " chip--active" : "") + '" data-deal-cat="">All</button>' +
        L.DEAL_CATEGORIES.map(function (c) {
          return '<button type="button" class="chip' +
            (cat === c ? " chip--active" : "") + '" data-deal-cat="' +
            c + '">' + esc(c) + "</button>";
        }).join("") + "</div>" +
        '<div class="grid grid--3">' + shown.map(function (d) {
          var saved = D.savedDeals.indexOf(d.id) !== -1;
          return '<article class="card card--hover">' +
            '<div class="row row--between"><span class="badge">' +
            esc(d.category) + '</span><span class="badge ' +
            (d.sponsored ? "badge--pending" : "badge--verified") +
            '">' + esc(L.dealLabel(d)) + "</span></div>" +
            '<h3 class="card-title">' + esc(d.title) + "</h3>" +
            '<p class="small muted">' + esc(d.provider) + "</p>" +
            "<p>" + esc(d.benefit) + "</p>" +
            '<p class="small muted">Eligibility: ' +
            esc(d.eligibility) + "<br>Expiry: " +
            esc(d.expiryLabel) + "</p>" +
            '<div class="row"><a class="btn btn--primary btn--sm" ' +
            'href="' + esc(d.url) + '" target="_blank" ' +
            'rel="noopener noreferrer">Verify on ' + esc(d.provider) +
            '</a><button type="button" class="btn btn--ghost btn--sm" ' +
            'data-deal-save="' + esc(d.id) + '">' +
            (saved ? "Saved" : "Save") + "</button></div></article>";
        }).join("") + "</div>" +
        '<p class="small muted">No fake coupons, no countdown timers, ' +
        "no affiliate ranking. Aggregators (UNiDAYS, Student Beans) " +
        "set their own offers — check the brand's terms too.</p>" +
        "</section>";
      $all("[data-deal-cat]").forEach(function (b) {
        b.addEventListener("click", function () {
          go("marketplace-extras?tab=deals" +
            (b.dataset.dealCat ? "&cat=" + b.dataset.dealCat : ""));
        });
      });
      $all("[data-deal-save]").forEach(function (b) {
        b.addEventListener("click", function () {
          var id = b.dataset.dealSave;
          var saved = D.savedDeals.indexOf(id) !== -1;
          (saved ? API.unsaveDeal(uid, id) : API.saveDeal(uid, id))
            .then(function (r) {
              if (r.error) return fail(r); reload("deals");
            });
        });
      });
    }

    /* ---- 4. accommodation (adults only) ---- */
    function renderAccommodation(D) {
      var body = $("#extras-body");
      if (!gate.ok) {
        body.innerHTML = lockedPanel("Accommodation listings");
        return;
      }
      var prices = D.rooms.map(function (r) {
        return r.price_cents; }).sort(function (a, b) { return a - b; });
      var median = prices.length
        ? prices[Math.floor(prices.length / 2)] : 0;
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("key", 18) + " Rooms &amp; sublets near campus</h2>" +
        '<p class="muted">Adults only. Posters are verified ' +
        "students, locations are coarse areas only — the exact " +
        "address is never public and is shared only after mutual " +
        "accept, off this board. Report anything suspicious; three " +
        "reports auto-hide a listing.</p>" +
        (D.rooms.length
          ? '<div class="grid grid--3">' + D.rooms.map(function (r) {
              var own = r.poster_id === uid;
              var flags = L.accommodationScamFlags(r, median);
              return '<article class="card card--hover">' +
                '<div class="row row--between"><span class="badge">' +
                esc(r.kind.replace(/_/g, " ")) + "</span>" +
                '<span class="price">' + L.formatPrice(r.price_cents) +
                "/month</span></div>" +
                '<h3 class="card-title">' + esc(r.area_label) +
                sampleBadge(r) + "</h3>" +
                '<p class="small muted">Near ' + esc(r.college) +
                (r.avail_from ? " · " + esc(r.avail_from) +
                  (r.avail_to ? " to " + esc(r.avail_to) : "") : "") +
                (r.furnished ? " · furnished" : "") +
                (r.utilities_included ? " · utilities included" : "") +
                "</p><p>" + esc(r.description || "") + "</p>" +
                '<p class="small muted">' +
                esc(r.display_name || "Student") +
                ' <span class="badge badge--verified">' +
                "Verified student poster</span></p>" +
                flags.map(function (f) {
                  return '<div class="banner banner--warn">' +
                    icon("alert-circle", 14) + "<span>" + esc(f) +
                    "</span></div>";
                }).join("") +
                (r.is_sample
                  ? '<p class="small muted">Sample listing — real ' +
                    "students appear here as they join.</p>"
                  : own
                    ? '<p class="small muted">Your listing — manage ' +
                      "it below.</p>"
                    : '<div class="row"><button type="button" ' +
                      'class="btn btn--primary" data-room-interest="' +
                      esc(r.id) + '">Send interest</button>' +
                      reportBtn("accommodation", r.id) + "</div>") +
                "</article>";
            }).join("") + "</div>"
          : emptyState("No rooms listed yet",
              "Verified students can post a sublet or room below.",
              "marketplace-extras", "Refresh")) +
        "</section>" + scamPanel() +
        (me.verified_student
          ? '<form class="card form-card" id="room-form">' +
            '<h3 class="card-title">Post a room or sublet</h3>' +
            '<div class="grid grid--2">' +
            field("ac-kind", "Type", select("ac-kind",
              L.ACCOMMODATION_KINDS.map(function (k) {
                return { id: k, label: k.replace(/_/g, " ") }; }))) +
            field("ac-college", "College it is near",
              input("ac-college", me.school || "")) +
            field("ac-area", "Coarse area only",
              input("ac-area", "",
                ' maxlength="120" placeholder="Near campus — north side"'),
              "Never an exact address.") +
            field("ac-price", "Price ($/month)",
              input("ac-price", "", ' type="number" min="1" step="10"')) +
            field("ac-from", "Available from",
              input("ac-from", "", ' type="date"')) +
            field("ac-to", "Available until",
              input("ac-to", "", ' type="date"')) +
            '<label class="check-row"><input type="checkbox" ' +
            'id="ac-furnished"> Furnished</label>' +
            '<label class="check-row"><input type="checkbox" ' +
            'id="ac-utilities"> Utilities included</label>' +
            "</div>" +
            field("ac-desc", "Description",
              '<textarea class="input" id="ac-desc" rows="3" ' +
              'maxlength="2000"></textarea>',
              "No contact details, no exact address.") +
            '<label class="check-row"><input type="checkbox" ' +
            'id="ac-right"> I have the right to list this place and ' +
            "my lease allows it.</label>" +
            '<button class="btn btn--primary" type="submit">' +
            "Publish listing</button></form>"
          : '<div class="banner banner--info">Only verified ' +
            "students may post accommodation. Verify your student " +
            "status in your profile first — browsing stays open to " +
            "adult students.</div>") +
        (D.myRooms.length
          ? '<section class="card"><h3 class="card-title">Your listings</h3>' +
            '<div class="stack stack--sm">' + D.myRooms.map(function (r) {
              return '<div class="list-item"><span><strong>' +
                esc(r.area_label) + '</strong> <span class="small muted">' +
                L.formatPrice(r.price_cents) + "/month</span></span>" +
                '<span class="row"><span class="badge ' +
                (r.active ? "badge--verified" : "badge--pending") + '">' +
                (r.active ? "Live" : "Paused") + "</span>" +
                '<button type="button" class="btn btn--soft btn--sm" ' +
                'data-room-toggle="' + esc(r.id) + '" data-active="' +
                r.active + '">' + (r.active ? "Pause" : "Resume") +
                "</button>" +
                '<button type="button" class="btn btn--ghost btn--sm" ' +
                'data-room-del="' + esc(r.id) + '">Delete</button>' +
                "</span></div>";
            }).join("") + "</div></section>"
          : "") +
        '<section class="card"><h3 class="card-title">Interest</h3>' +
        (D.roomInterests.length
          ? '<div class="stack stack--sm">' +
            D.roomInterests.map(function (r) {
              var incoming = r.poster_id === uid;
              return '<div class="list-item"><span><strong>' +
                esc(r.listing_area || "Room") + '</strong> ' +
                '<span class="small muted">' +
                (incoming ? "interest in your listing"
                          : "interest you sent") + " · " +
                esc(r.message || "") + "</span></span>" +
                '<span class="row"><span class="badge">' +
                esc(r.status) + "</span>" +
                (incoming && r.status === "pending"
                  ? '<button type="button" class="btn btn--soft btn--sm" ' +
                    'data-room-accept="' + esc(r.id) + '">Accept</button>' +
                    '<button type="button" class="btn btn--ghost btn--sm" ' +
                    'data-room-decline="' + esc(r.id) +
                    '">Decline</button>' : "") +
                "</span></div>";
            }).join("") + "</div>"
          : '<p class="muted">No interest yet. Exact addresses are ' +
            "shared only after mutual accept, never on this board.</p>") +
        "</section>";
      var form = $("#room-form");
      if (form) form.addEventListener("submit", function (e) {
        e.preventDefault();
        var row = { poster_id: uid,
          display_name: me.display_name || "Student",
          college: val("ac-college"), kind: val("ac-kind"),
          area_label: val("ac-area"),
          price_cents: dollarsToCents("ac-price"),
          avail_from: val("ac-from") || null,
          avail_to: val("ac-to") || null,
          furnished: $("#ac-furnished").checked,
          utilities_included: $("#ac-utilities").checked,
          description: val("ac-desc"),
          right_to_list_attested: $("#ac-right").checked };
        var v = L.validateAccommodation(row, me);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        API.createAccommodation(row).then(function (r) {
          if (r.error) return fail(r);
          toast("Listing published.", "success");
          reload("accommodation");
        });
      });
      $all("[data-room-interest]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = D.rooms.filter(function (x) {
            return x.id === b.dataset.roomInterest; })[0];
          if (!r) return;
          API.sendAccommodationInterest({ listing_id: r.id,
            requester_id: uid, poster_id: r.poster_id,
            listing_area: r.area_label,
            message: "Hi — I am interested and would like to view " +
              "the place in person before any payment." })
            .then(function (res) {
              if (res.error) return fail(res);
              toast("Interest sent. Never pay before viewing.",
                "success"); reload("accommodation");
            });
        });
      });
      $all("[data-room-toggle]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.updateAccommodation(b.dataset.roomToggle,
            { active: b.dataset.active !== "true" }).then(function (r) {
            if (r.error) return fail(r); reload("accommodation");
          });
        });
      });
      $all("[data-room-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteAccommodation(b.dataset.roomDel)
            .then(function (r) {
              if (r.error) return fail(r);
              toast("Listing deleted.", "success");
              reload("accommodation");
            });
        });
      });
      $all("[data-room-accept]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.updateAccommodationInterest(b.dataset.roomAccept,
            "accepted").then(function (r) {
            if (r.error) return fail(r);
            toast("Accepted — arrange a public first meeting and " +
              "share the address only when you are comfortable.",
              "success"); reload("accommodation");
          });
        });
      });
      $all("[data-room-decline]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.updateAccommodationInterest(b.dataset.roomDecline,
            "declined").then(function (r) {
            if (r.error) return fail(r); reload("accommodation");
          });
        });
      });
    }

    /* ---- 5. seller analytics (Pro) + featured ---- */
    function renderAnalytics(D) {
      var body = $("#extras-body");
      var pro = L.isProPlan(me);
      var local = L.sellerAnalytics(D.myListings, [],
        D.myRequests.filter(function (r) {
          return r.seller_id === uid; }));
      var featuredIds = D.featured.map(function (f) {
        return f.listing_id; });
      body.innerHTML =
        '<section class="card"><h2 class="card-title">' +
        icon("bar-chart", 18) + " Seller analytics" +
        (pro ? ' <span class="badge badge--pro">Pro</span>' : "") +
        "</h2>" +
        (pro
          ? '<p class="muted">' + esc(local.note) + "</p>" +
            (D.analytics.length
              ? '<div class="stack stack--sm">' +
                D.analytics.map(function (r) {
                  return '<div class="list-item"><span><strong>' +
                    esc(r.title) + '</strong> <span class="small muted">' +
                    r.views + " views · " + r.requests +
                    " requests · " + r.completed + " completed" +
                    (r.conversion_pct != null
                      ? " · " + r.conversion_pct + "% conversion"
                      : " · conversion appears after your first request") +
                    "</span></span></div>";
                }).join("") + "</div>"
              : '<p class="muted">No listings yet — publish in the ' +
                '<a href="#/marketplace">marketplace</a> and real ' +
                "views and requests will count here.</p>")
          : '<p class="muted">Per-listing views, requests and ' +
            "conversion are a Pro feature, counted from real " +
            "recorded events only. Your earnings ledger stays free " +
            "in the marketplace. Safety and belonging are never " +
            'paywalled.</p><a class="btn btn--soft" href="#/pricing">' +
            "See Free vs Pro</a>") +
        "</section>" +
        '<section class="card"><h2 class="card-title">' +
        icon("trending-up", 18) + " Featured listings</h2>" +
        '<p class="muted">Boost a listing for ' + L.FEATURED_DAYS +
        " days with " + L.FEATURED_POINTS_COST + " circle points — " +
        "non-cash points you earn by growing your circle. No payment " +
        "is taken today, featured never buys a rating or review, " +
        "and the label always says it is a points boost.</p>" +
        (D.myListings.length
          ? '<div class="stack stack--sm">' +
            D.myListings.map(function (l) {
              var isFeatured = featuredIds.indexOf(l.id) !== -1;
              return '<div class="list-item"><span><strong>' +
                esc(l.title) + '</strong> <span class="small muted">' +
                esc(l.college) + "</span>" +
                (isFeatured
                  ? ' <span class="badge badge--match">Featured — ' +
                    "points boost</span>" : "") + "</span>" +
                (isFeatured
                  ? '<span class="small muted">Boost active</span>'
                  : '<button type="button" class="btn btn--soft btn--sm" ' +
                    'data-feature="' + esc(l.id) + '">Feature for ' +
                    L.FEATURED_POINTS_COST + " points</button>") +
                "</div>";
            }).join("") + "</div>"
          : '<p class="muted">Publish a marketplace listing first, ' +
            "then boost it here.</p>") +
        (D.myFeatured.length
          ? '<p class="small muted">Your boosts: ' +
            D.myFeatured.map(function (f) {
              return f.points_spent + " points, " + esc(f.status) +
                " until " + esc(String(f.ends_at || "").slice(0, 10));
            }).join(" · ") + "</p>" : "") +
        "</section>";
      $all("[data-feature]").forEach(function (b) {
        b.addEventListener("click", function () {
          var ends = new Date(Date.now() +
            L.FEATURED_DAYS * 86400000).toISOString();
          API.featureListing({ listing_id: b.dataset.feature,
            seller_id: uid,
            points_spent: L.FEATURED_POINTS_COST,
            ends_at: ends }).then(function (r) {
            if (r.error) return fail(r);
            toast("Listing featured with circle points — no " +
              "payment taken.", "success");
            reload("analytics");
          });
        });
      });
    }
  }

  /* ---------- marketplace (v1.6) ---------- */
  var MP_TYPE_LABELS = { tutoring: "Tutoring",
    tutoring_pack: "Tutoring pack", notes: "Notes",
    study_guide: "Study guide", practice_pack: "Practice pack",
    project_help: "Project help", essay_feedback: "Essay feedback",
    resume_review: "Resume review", career_prep: "Mock interview",
    language_practice: "Language practice", translation: "Translation",
    music_lessons: "Music lessons", art_lessons: "Art lessons",
    creative_services: "Design / photo / video",
    event_services: "Event services", moving_help: "Moving help",
    research_help: "Research help",
    used_book: "Used textbook", materials: "Materials",
    dorm_stuff: "Dorm stuff", furniture: "Furniture",
    bike_scooter: "Bike / scooter", regalia: "Regalia",
    free_giveaway: "Free · pass it on" };
  var MP_TYPE_ICONS = { tutoring: "graduation-cap",
    tutoring_pack: "graduation-cap", notes: "pen-line",
    study_guide: "book-open", practice_pack: "pencil",
    project_help: "puzzle", essay_feedback: "pen-line",
    resume_review: "briefcase", career_prep: "mic",
    language_practice: "languages", translation: "globe",
    music_lessons: "music", art_lessons: "palette",
    creative_services: "camera", event_services: "gift",
    moving_help: "truck", research_help: "flask",
    used_book: "book", materials: "wrench",
    dorm_stuff: "sofa", furniture: "armchair",
    bike_scooter: "bike", regalia: "graduation-cap",
    free_giveaway: "gift" };
  function mpTypeBadge(type) {
    return icon(MP_TYPE_ICONS[type] || "package", 13) +
      "<span>" + esc(MP_TYPE_LABELS[type] || type) + "</span>";
  }
  var MP_CATEGORIES = [
    { id: "learn", icon: "graduation-cap", title: "Learn",
      sub: "Tutoring, notes, guides, practice packs, essay feedback" },
    { id: "services", icon: "wrench", title: "Services",
      sub: "Resume, interviews, language, music, design, moving" },
    { id: "stuff", icon: "package", title: "Stuff",
      sub: "Textbooks, dorm essentials, bikes, free pass-it-on" }
  ];
  var MP_FORMAT_LABELS = { online: "Online", on_campus: "On campus",
    both: "Online or on campus" };

  function vMarketplace() {
    view.innerHTML = skeleton(6);
    var me = state.profile;
    var myCollege = (me && me.school) || "";
    var loadMine = me
      ? Promise.all([API.myMarketplaceListings(me.id),
                     API.myMarketplaceRequests(me.id),
                     API.marketplaceEarnings(),
                     API.myFavorites(me.id),
                     API.myWanted(me.id),
                     API.myWantedResponses(me.id)])
      : Promise.resolve([{ data: [] }, { data: [] }, { data: null },
                         { data: [] }, { data: [] }, { data: [] }]);
    Promise.all([API.listMarketplace({ limit: 100 }),
                 API.listWanted({ limit: 60 }), loadMine,
                 API.listFeatured()])
    .then(function (res) {
      var listings = res[0].data || [];
      var loadError = !!res[0].error;
      var wanted = res[1].data || [];
      var mine = res[2][0].data || [];
      var requests = res[2][1].data || [];
      var earnings = res[2][2].data || null;
      var favoriteIds = (res[2][3].data || []).map(function (f) {
        return f.listing_id; });
      var myWanted = res[2][4].data || [];
      var wantedResponses = res[2][5].data || [];
      var featuredIds = ((res[3] && res[3].data) || []).map(
        function (f) { return f.listing_id; });
      var activeType = "", activeCategory = "", showFavorites = false;
      var recentIds = localGet("cc-mp-recent", []);
      function markRecent(id) {
        recentIds = [id].concat(recentIds.filter(function (x) {
          return x !== id; })).slice(0, 8);
        localSet("cc-mp-recent", recentIds);
      }

      function listingCard(l) {
        var name = l.display_name || "ClassCircle scholar";
        var sameCollege = myCollege &&
          String(l.college || "").trim().toLowerCase() ===
            myCollege.trim().toLowerCase();
        var own = me && l.seller_id === me.id;
        return '<article class="card card--hover tutor-card">' +
          '<div class="row row--between"><span class="row">' +
          '<span class="badge badge--fee">' +
          mpTypeBadge(l.listing_type) + "</span>" +
          (l.course_code ? '<span class="badge">' + esc(l.course_code) + "</span>" : "") +
          (l.pack_sessions ? '<span class="badge badge--match">' +
            l.pack_sessions + "-session pack</span>" : "") +
          (sameCollege ? '<span class="badge badge--verified">Your college</span>' : "") +
          (featuredIds.indexOf(l.id) !== -1
            ? '<span class="badge badge--match" title="Boosted with circle points, not paid placement; ratings are never for sale">Featured — points boost</span>' : "") +
          "</span>" +
          '<span class="row"><span class="price">' +
          L.formatPrice(l.price_cents) + "</span>" +
          (me ? '<button type="button" class="icon-btn mp-fav" data-mp-fav="' +
            esc(l.id) + '" aria-label="Save to favorites" aria-pressed="' +
            (favoriteIds.indexOf(l.id) !== -1) + '">' +
            icon("heart", 18, favoriteIds.indexOf(l.id) !== -1 ? "icon--filled" : "") + "</button>" : "") +
          "</span></div>" +
          '<h3 class="card-title">' + esc(l.title) + "</h3>" +
          '<p class="small muted">' + esc(l.college) + " · " + esc(l.subject) +
          " · " + esc(MP_FORMAT_LABELS[l.format] || l.format) + "</p>" +
          "<p>" + esc(l.description) + "</p>" +
          '<div class="row">' + avatar(name, "sm") + "<span><strong>" +
          esc(name) + "</strong> " +
          (l.is_sample ? '<span class="badge badge--sample">Sample</span>'
                       : isDemoId(l.seller_id) ? demoBadge(l.seller_id)
                       : '<span class="badge badge--pending">Credentials not verified yet</span>') +
          ' <a class="small" href="#/seller?' +
          (l.seller_id ? "id=" + encodeURIComponent(l.seller_id)
                       : "name=" + encodeURIComponent(name)) +
          '">View storefront</a>' +
          "</span></div>" +
          (l.price_cents > 0
            ? '<p class="small muted">Seller keeps ' + keepPct() + "% · payments launch soon — no money moves yet.</p>"
            : '<p class="small muted">Free — pass it on. No fee, ever.</p>') +
          (l.is_sample
            ? '<p class="small muted">Sample listing — real scholars appear here as they join.</p>'
            : own
              ? '<p class="small muted">Your listing — manage it below.</p>'
              : '<div class="row"><button class="btn btn--primary" data-mp-request="' +
                esc(l.id) + '">Request</button>' +
                '<button class="btn btn--ghost btn--sm" data-mp-report="' +
                esc(l.id) + '">Report</button></div>') +
          "</article>";
      }

      function sellSection() {
        if (!state.session)
          return '<section class="cta-band final-cta"><div><h2>Sell help at your college</h2>' +
            "<p>Log in to list tutoring, your own notes, or a study guide. " +
            "You keep " + keepPct() + "% when payments launch.</p></div>" +
            '<a class="btn btn--primary btn--lg btn--glow" href="#/login?next=marketplace">Log in to sell</a></section>';
        if (!me)
          return '<div class="banner banner--info">Finish your profile first, ' +
            'then you can sell. <a href="#/onboarding">Complete onboarding</a></div>';
        if (L.personaOf(me) === "high_school")
          return '<div class="banner banner--info"><strong>Your marketplace:</strong> ' +
            "request tutoring, notes and study help, grab free pass-it-on " +
            "books, and post on the wanted board. Selling opens when you " +
            "are in college — for now, your circle helps you get in.</div>";
        if (me.is_minor)
          return '<div class="banner banner--warn"><strong>Selling opens at 18.</strong> ' +
            "Payments and safeguarding rules mean under-18 students cannot sell " +
            "in the marketplace yet — this is enforced in the database, not just " +
            "hidden here. You can still request help" +
            (me.guardian_consent ? " (your guardian consent is on record)."
              : " once guardian consent is on record — ask a parent/guardian to confirm with us.") +
            "</div>";
        return '<form class="card form-card" id="mp-sell-form">' +
          '<h3 class="card-title">Sell at your college — help, skills, or stuff</h3>' +
          '<div class="banner banner--info"><strong>Integrity rules:</strong> ' +
          "sell tutoring, your own notes and guides, student services " +
          "(resume review, language practice, music, design, moving help), " +
          "and pass-it-on stuff (textbooks, dorm essentials, bikes). " +
          "Never sell completed assignments, exam answers, or anyone else's " +
          "work. Listings that break this are removed, and 3 reports hide a " +
          "listing pending review.</div>" +
          '<div class="grid grid--2">' +
          '<div class="field"><label class="label" for="mp-college">Your college</label>' +
          '<input class="input" id="mp-college" list="mp-college-list" required value="' +
          esc(myCollege) + '" placeholder="Georgia State University">' +
          '<datalist id="mp-college-list">' + collegeNames().map(function (n) {
            return '<option value="' + esc(n) + '">'; }).join("") + "</datalist></div>" +
          '<div class="field"><label class="label" for="mp-course">Course code</label>' +
          '<input class="input" id="mp-course" maxlength="40" placeholder="MATH 2211"></div>' +
          '<div class="field"><label class="label" for="mp-subject">Subject</label>' +
          '<input class="input" id="mp-subject" list="mp-subject-list" required placeholder="Mathematics">' +
          '<datalist id="mp-subject-list">' + SUBJECTS.map(function (s) {
            return '<option value="' + esc(s) + '">'; }).join("") + "</datalist></div>" +
          '<div class="field"><label class="label" for="mp-type">What are you selling?</label>' +
          '<select class="select" id="mp-type">' + MP_CATEGORIES.map(function (c) {
            return '<optgroup label="' + c.icon + " " + c.title + '">' +
              L.MARKETPLACE_CATEGORIES[c.id].map(function (t) {
                return '<option value="' + t + '">' + MP_TYPE_LABELS[t] + "</option>";
              }).join("") + "</optgroup>";
          }).join("") + "</select></div>" +
          '<div class="field hidden" id="mp-pack-field"><label class="label" for="mp-pack">Sessions in pack</label>' +
          '<input class="input" id="mp-pack" type="number" min="2" max="20" step="1" value="4"></div></div>' +
          '<div class="field"><label class="label" for="mp-title">Title</label>' +
          '<input class="input" id="mp-title" maxlength="160" required ' +
          'placeholder="Calculus I tutoring — or: Calc textbook, free to a good home"></div>' +
          '<div class="field"><label class="label" for="mp-desc">Description</label>' +
          '<textarea class="textarea" id="mp-desc" rows="3" maxlength="2000" required ' +
          'placeholder="What you offer, how sessions work, what buyers should bring. No contact details."></textarea></div>' +
          '<div class="grid grid--2">' +
          '<div class="field"><label class="label" for="mp-price">Price ($) — 0 is free</label>' +
          '<input class="input" id="mp-price" type="number" min="0" max="500" step="1" value="20"></div>' +
          '<div class="field"><label class="label" for="mp-format">Format</label>' +
          '<select class="select" id="mp-format">' + L.MARKETPLACE_FORMATS.map(function (f) {
            return '<option value="' + f + '">' + MP_FORMAT_LABELS[f] + "</option>";
          }).join("") + "</select></div></div>" +
          '<label class="check-row"><input type="checkbox" id="mp-own"> ' +
          "This is my own work, and I have the right to share it.</label>" +
          '<label class="check-row"><input type="checkbox" id="mp-integrity"> ' +
          "I will help buyers learn — I will not complete their assignments " +
          "or share exam answers.</label>" +
          '<div class="field-error hidden" id="mp-err" role="alert"></div>' +
          '<button class="btn btn--primary btn--block" type="submit">Publish listing</button>' +
          '<p class="small muted">You keep 90% of the price; ClassCircle\'s published ' +
          "commission is 10%, charged only when payments launch — no money moves yet. " +
          "Listings show “Credentials not verified yet” until you submit credentials below and the owner approves them.</p></form>";
      }

      function requestRow(r) {
        var asSeller = me && r.seller_id === me.id;
        var actions = "";
        if (asSeller && r.status === "requested")
          actions = '<button class="btn btn--primary btn--sm" data-mp-status="accepted" data-mp-req="' + esc(r.id) + '">Accept</button>' +
            '<button class="btn btn--ghost btn--sm" data-mp-status="declined" data-mp-req="' + esc(r.id) + '">Decline</button>';
        else if (asSeller && r.status === "accepted")
          actions = '<button class="btn btn--primary btn--sm" data-mp-status="completed" data-mp-req="' + esc(r.id) + '">Mark completed</button>';
        else if (!asSeller && r.status === "requested")
          actions = '<button class="btn btn--ghost btn--sm" data-mp-status="cancelled" data-mp-req="' + esc(r.id) + '">Cancel</button>' +
            '<button class="btn btn--ghost btn--sm" data-mp-withdraw="' + esc(r.id) + '">Withdraw</button>';
        else if (!asSeller && r.status === "accepted")
          actions = '<button class="btn btn--ghost btn--sm" data-mp-status="cancelled" data-mp-req="' + esc(r.id) + '">Cancel</button>';
        else if (!asSeller && r.status === "completed")
          actions = '<button class="btn btn--soft btn--sm" data-mp-rate="' + esc(r.id) + '">Rate seller</button>';
        return '<div class="list-item"><span><strong>' +
          esc(r.listing_title || "Marketplace request") + "</strong> " +
          '<span class="small muted">' + (asSeller ? "Incoming request" : "Your request") +
          " · " + L.formatPrice(r.price_cents) + "</span>" +
          (r.message ? '<br><span class="small">' + esc(r.message) + "</span>" : "") +
          '</span><span class="row"><span class="badge">' + esc(r.status) +
          "</span>" + actions + "</span></div>";
      }

      var catCounts = L.marketplaceCategoryCounts(listings);
      function wantedCard(w) {
        var own = me && w.buyer_id === me.id;
        return '<article class="card card--hover">' +
          '<div class="row row--between"><span class="badge badge--fee">' +
          esc((MP_CATEGORIES.filter(function (c) {
            return c.id === w.category; })[0] || {}).title || w.category) +
          '</span><span class="price">' +
          (w.budget_cents == null ? "Budget open"
            : "up to " + L.formatPrice(w.budget_cents)) + "</span></div>" +
          '<h3 class="card-title">' + esc(w.title) + "</h3>" +
          '<p class="small muted">' + esc(w.college) +
          (w.subject ? " · " + esc(w.subject) : "") +
          (w.course_code ? " · " + esc(w.course_code) : "") + "</p>" +
          (w.description ? "<p>" + esc(w.description) + "</p>" : "") +
          '<div class="row">' + avatar(w.display_name || "Student", "sm") +
          "<span><strong>" + esc(w.display_name || "ClassCircle student") +
          "</strong> " +
          (w.is_sample ? '<span class="badge badge--sample">Sample</span>' : "") +
          "</span></div>" +
          (w.is_sample
            ? '<p class="small muted">Sample wanted post — real demand appears here.</p>'
            : own
              ? '<div class="row"><button class="btn btn--soft btn--sm" data-wanted-fulfill="' +
                esc(w.id) + '">Mark fulfilled</button>' +
                '<button class="btn btn--ghost btn--sm" data-wanted-del="' +
                esc(w.id) + '">Delete</button></div>'
              : '<button class="btn btn--primary" data-wanted-respond="' +
                esc(w.id) + '">I can help — respond</button>') +
          "</article>";
      }
      function wantedSection() {
        var form = "";
        if (me && !(me.is_minor && !me.guardian_consent)) {
          form = '<form class="card form-card" id="mp-wanted-form">' +
            '<h3 class="card-title">Post what you need</h3>' +
            '<div class="grid grid--2">' +
            '<div class="field"><label class="label" for="w-title">What do you need?</label>' +
            '<input class="input" id="w-title" maxlength="160" required placeholder="Calculus I help before midterm"></div>' +
            '<div class="field"><label class="label" for="w-cat">Category</label>' +
            '<select class="select" id="w-cat">' + MP_CATEGORIES.map(function (c) {
              return '<option value="' + c.id + '">' + c.icon + " " + c.title + "</option>";
            }).join("") + "</select></div>" +
            '<div class="field"><label class="label" for="w-college">College</label>' +
            '<input class="input" id="w-college" required value="' + esc(myCollege) + '"></div>' +
            '<div class="field"><label class="label" for="w-subject">Subject</label>' +
            '<input class="input" id="w-subject" maxlength="80" placeholder="Mathematics"></div>' +
            '<div class="field"><label class="label" for="w-budget">Budget ($) — optional</label>' +
            '<input class="input" id="w-budget" type="number" min="0" max="500" step="1"></div>' +
            '<div class="field"><label class="label" for="w-format">Format</label>' +
            '<select class="select" id="w-format">' + L.MARKETPLACE_FORMATS.map(function (f) {
              return '<option value="' + f + '">' + MP_FORMAT_LABELS[f] + "</option>";
            }).join("") + "</select></div></div>" +
            '<div class="field"><label class="label" for="w-desc">Details</label>' +
            '<textarea class="textarea" id="w-desc" rows="2" maxlength="1000" placeholder="What, when, and what good help looks like. No contact details."></textarea></div>' +
            '<button class="btn btn--primary" type="submit">Post to wanted board</button>' +
            '<p class="small muted">Sellers respond inside ClassCircle. Never ask for completed assignments or exam answers.</p></form>';
        }
        var responses = wantedResponses.length
          ? '<div class="stack">' + wantedResponses.map(function (r) {
              return '<div class="list-item"><span><strong>' +
                (me && r.seller_id === me.id ? "Your response" : "Seller response") +
                '</strong> <span class="small muted">' +
                (r.price_cents != null ? L.formatPrice(r.price_cents) : "") +
                "</span><br><span class=\"small\">" + esc(r.message) +
                "</span></span></div>";
            }).join("") + "</div>"
          : "";
        return '<div class="section-head"><h2>' + icon("hand", 24) + ' Wanted board</h2>' +
          '<p class="muted">Students asking — sellers, this is your demand. ' +
          wanted.length + ' open request(s).</p></div>' +
          (wanted.length
            ? '<div class="grid grid--3">' + wanted.slice(0, 9).map(wantedCard).join("") + "</div>"
            : emptyState("No wanted posts yet", "Post what you need and scholars will respond.", "", "")) +
          form + responses;
      }
      function landingSections() {
        var tiles = MP_CATEGORIES.map(function (c) {
          return '<button type="button" class="card card--hover mp-tile" data-mp-cat="' +
            c.id + '"><span class="bento-icon" aria-hidden="true">' + icon(c.icon, 24) + "</span>" +
            '<h3 class="card-title">' + c.title + "</h3><p class=\"small muted\">" +
            c.sub + '</p><span class="badge badge--fee">' +
            (catCounts[c.id] || 0) + " listing(s)</span></button>";
        }).join("") +
          '<button type="button" class="card card--hover mp-tile" data-mp-cat="free">' +
          '<span class="bento-icon" aria-hidden="true">' + icon("gift", 24) + '</span><h3 class="card-title">Free &amp; pass it on</h3>' +
          '<p class="small muted">Giveaways and $0 help — no fee, ever</p>' +
          '<span class="badge badge--fee">' + catCounts.free + " free</span></button>" +
          '<a class="card card--hover mp-tile" href="#mp-wanted-anchor">' +
          '<span class="bento-icon" aria-hidden="true">' + icon("hand", 24) + '</span><h3 class="card-title">Wanted board</h3>' +
          '<p class="small muted">Post what you need; sellers respond</p>' +
          '<span class="badge badge--fee">' + wanted.length + " open</span></a>";
        var steps = [
          ["1 · Find or post", "Search your course, browse categories, or post on the wanted board."],
          ["2 · Request in-app", "Agree scope and price inside ClassCircle — no contact details exchanged."],
          ["3 · Meet safely", "Online, or public on-campus places in daytime for stuff and sessions."],
          ["4 · Rate & earn", "Ratings only from completed requests. Sellers keep " + keepPct() + "%."]
        ].map(function (x) {
          return '<div class="card"><h3 class="card-title">' + x[0] +
            '</h3><p class="small muted">' + x[1] + "</p></div>";
        }).join("");
        var examples = [
          ["Tutoring pack", "4 sessions · $70", "seller keeps $" + Math.round(70 * keepPct()) / 100 * 100 / 100],
          ["Used textbook", "$35", "seller keeps $" + (35 * keepPct() / 100).toFixed(2)],
          ["Resume review", "$15", "seller keeps $" + (15 * keepPct() / 100).toFixed(2)]
        ].map(function (x) {
          return '<div class="list-item"><span><strong>' + x[0] +
            '</strong> <span class="small muted">' + x[1] + "</span></span>" +
            '<span class="badge badge--verified">' + x[2] + "</span></div>";
        }).join("");
        return '<div class="grid grid--3 mp-tiles">' + tiles + "</div>" +
          '<div class="section-head"><h2>How it works</h2></div>' +
          '<div class="grid grid--3">' + steps + "</div>" +
          '<div class="grid grid--2"><section class="card"><h3 class="card-title">' + icon("wallet", 20) + ' What sellers keep</h3>' +
          '<p class="small muted">Illustrative examples at your ' + keepPct() +
          '% keep rate (Free 90% · Pro 95%). Payments launch soon — today the ledger tracks what would be owed, no money moves yet.</p>' +
          '<div class="stack">' + examples + "</div></section>" +
          '<section class="card"><h3 class="card-title">' + icon("shield", 20) + ' Trust &amp; safety</h3>' +
          '<p class="small muted">Same-college first · verified-student path · ratings only from completed requests · report + auto-hide · minors cannot sell and need guardian consent to buy · no completed assignments, exam answers, meal-swipe resale, or scalping — ever.</p>' +
          '<a class="btn btn--primary" href="#mp-sell-anchor">Start selling — keep ' +
          keepPct() + "%</a></section></div>";
      }


      view.innerHTML = '<div class="page">' +
        '<section class="hero hero--v2 reveal"><div class="hero-copy">' +
        '<span class="hero-badge">Marketplace · sellers keep ' + keepPct() + "% · " +
        catCounts.total + " listings · " + wanted.length + ' wanted</span>' +
        '<h1 class="hero-title">Buy help. Sell what you know. ' +
        '<span class="accent">Pass it on.</span></h1>' +
        '<p class="hero-sub">Tutoring and notes for your exact courses, student ' +
        "services from resume reviews to music lessons, and textbooks, dorm " +
        "essentials and free giveaways — from students at your college first. " +
        "Payments launch soon; requests stay inside ClassCircle.</p>" +
        '<div class="hero-cta"><a class="btn btn--primary btn--lg btn--glow" href="#mp-sell-anchor">Start selling</a>' +
        '<a class="btn btn--soft btn--lg" href="#mp-wanted-anchor">Post what you need</a>' +
        '<a class="btn btn--soft btn--lg" href="#/marketplace-extras">' + iconLabel("key", "Rentals, roommates & deals", 16) + '</a></div>' +
        "</div></section>" + landingSections() +
        (loadError
          ? '<div class="banner banner--info">The marketplace is launching soon — ' +
            "listings are not available right now. Check back shortly.</div>"
          : "") +
        (me && me.is_minor
          ? '<div class="banner banner--warn">Your profile is private. Marketplace ' +
            "requests need guardian consent on record" +
            (me.guardian_consent ? " — yours is recorded, so you can request help."
              : " — ask a parent/guardian to confirm with us first.") + "</div>"
          : "") +
        '<div class="card filter-bar"><div class="grid grid--2">' +
        '<div class="field"><label class="label" for="mp-q">Search course or subject</label>' +
        '<input class="input" id="mp-q" placeholder="MATH 2211, biology, notes…"></div>' +
        '<div class="field"><label class="label" for="mp-college-filter">College</label>' +
        '<input class="input" id="mp-college-filter" list="mp-filter-colleges" value="' +
        esc(myCollege) + '" placeholder="All colleges">' +
        '<datalist id="mp-filter-colleges">' + collegeNames().map(function (n) {
          return '<option value="' + esc(n) + '">'; }).join("") + "</datalist></div></div>" +
        '<div class="row row--between"><span class="row" id="mp-type-chips">' +
        '<button type="button" class="chip chip--active" data-mp-type="">All</button>' +
        L.MARKETPLACE_TYPES.map(function (t) {
          return '<button type="button" class="chip" data-mp-type="' + t + '">' +
            iconLabel(MP_TYPE_ICONS[t] || "package", MP_TYPE_LABELS[t]) + "</button>";
        }).join("") + "</span>" +
        (myCollege
          ? '<label class="check-row"><input type="checkbox" id="mp-same" checked> ' +
            "My college only (" + esc(myCollege) + ")</label>"
          : '<span class="small muted">Add your college to your profile to see same-college listings first.</span>') +
        '</div><div class="row">' +
        '<label class="small muted">Max price <select class="select" id="mp-maxprice">' +
        '<option value="">Any price</option><option value="0">Free only</option>' +
        '<option value="1000">Up to $10</option><option value="2500">Up to $25</option>' +
        '<option value="5000">Up to $50</option></select></label>' +
        '<label class="small muted">Format <select class="select" id="mp-format-filter">' +
        '<option value="">Any format</option><option value="online">Online</option>' +
        '<option value="on_campus">On campus</option></select></label>' +
        (me ? '<button type="button" class="chip" id="mp-fav-filter">' + iconLabel("heart", "Favorites") + '</button>' : "") +
        '</div><p class="small muted" id="mp-count"></p>' +
        '<div id="mp-browse"></div></div>' +
        '<div class="grid grid--3" id="mp-grid"></div>' +
        '<div id="mp-closest"></div>' +
        (recentIds.length
          ? '<div class="section-head"><h2>Recently viewed</h2></div>' +
            '<div class="grid grid--3">' + recentIds.map(function (id) {
              var l = listings.filter(function (x) { return x.id === id; })[0];
              return l ? listingCard(l) : "";
            }).join("") + "</div>"
          : "") +
        '<div id="mp-wanted-anchor"></div>' + wantedSection() +
        '<div id="mp-sell-anchor"></div>' +
        '<div class="section-head"><h2>Sell — help, skills, or stuff</h2>' +
        '<p class="muted">Scholars earn from what they already aced — honestly.</p></div>' +
        sellSection() +
        (me && !me.is_minor
          ? '<section class="widget earnings-hero"><h2 class="widget-title">Marketplace earnings</h2>' +
            (earnings
              ? '<div class="money">' + L.formatMoney(earnings.seller_cents) + "</div>" +
                '<p class="fee-note">' + (earnings.completed_count || 0) +
                " completed sale(s) · gross " + L.formatMoney(earnings.gross_cents) +
                " · platform commission (" + feePct() + "%) " + L.formatMoney(earnings.platform_cents) +
                " · pending (accepted) " + L.formatMoney(earnings.pending_cents) +
                ". Tracked now; payout launches with payments — no money has moved yet.</p>"
              : '<p class="fee-note">Earnings will appear here after your first ' +
                "completed sale. No money has moved yet.</p>") +
            "</section>"
          : "") +
        (me && mine.length
          ? '<div class="section-head"><h2>Your listings</h2></div><div class="stack">' +
            mine.map(function (l) {
              return '<div class="list-item"><span><strong>' + esc(l.title) +
                '</strong> <span class="small muted">' + esc(l.college) + " · " +
                L.formatPrice(l.price_cents) + '</span></span><span class="row">' +
                '<span class="badge ' + (l.active ? "badge--verified" : "badge--pending") + '">' +
                (l.active ? "Live" : "Paused") + "</span>" +
                '<button class="btn btn--soft btn--sm" data-mp-toggle="' + esc(l.id) +
                '" data-active="' + l.active + '">' + (l.active ? "Pause" : "Resume") + "</button>" +
                '<button class="btn btn--ghost btn--sm" data-mp-del="' + esc(l.id) +
                '">Delete</button></span></div>';
            }).join("") + "</div>"
          : "") +
        (me
          ? '<div class="section-head"><h2>Your marketplace requests</h2></div>' +
            (requests.length
              ? '<div class="stack">' + requests.map(requestRow).join("") + "</div>"
              : emptyState("No requests yet",
                  "Request help from a scholar above, or publish a listing and earn.",
                  "marketplace", "Browse listings"))
          : "") +
        "</div>";

      function browseChips() {
        var counts = L.browseCounts(listings);
        function chipRow(label, items, attr) {
          if (!items.length) return "";
          return '<div class="browse-row"><span class="small muted">' + label +
            '</span><span class="row">' + items.slice(0, 8).map(function (x) {
              return '<button type="button" class="chip" ' + attr + '="' +
                esc(x.name) + '">' + esc(x.name) +
                ' <span class="chip-count">' + x.count + "</span></button>";
            }).join("") + "</span></div>";
        }
        $("#mp-browse").innerHTML =
          chipRow("Browse colleges", counts.colleges, "data-mp-browse-college") +
          chipRow("Browse subjects", counts.subjects, "data-mp-browse-subject");
        $all("[data-mp-browse-college]").forEach(function (b) {
          b.addEventListener("click", function () {
            $("#mp-college-filter").value = b.dataset.mpBrowseCollege;
            renderGrid();
          });
        });
        $all("[data-mp-browse-subject]").forEach(function (b) {
          b.addEventListener("click", function () {
            $("#mp-q").value = b.dataset.mpBrowseSubject;
            renderGrid();
          });
        });
      }
      function wireCards() {
        $all("[data-mp-fav]").forEach(function (b) {
          b.addEventListener("click", function () {
            var id = b.dataset.mpFav;
            var isFav = favoriteIds.indexOf(id) !== -1;
            markRecent(id);
            (isFav ? API.removeFavorite(me.id, id)
                   : API.addFavorite(me.id, id)).then(function (r) {
              if (r.error) toast(L.authErrorMessage(r.error), "error");
              else {
                favoriteIds = isFav
                  ? favoriteIds.filter(function (x) { return x !== id; })
                  : favoriteIds.concat([id]);
                renderGrid();
              }
            });
          });
        });
        $all("[data-mp-request]").forEach(function (b) {
          b.addEventListener("click", function () {
            var l = listings.filter(function (x) { return x.id === b.dataset.mpRequest; })[0];
            if (l) { markRecent(l.id);
              /* Real view event for Pro seller analytics: opening a
                 listing, at most once per viewer per day (DB unique
                 index; duplicates and own views are ignored). */
              if (me && l.seller_id && l.seller_id !== me.id)
                API.recordListingView(l.id, me.id, l.seller_id);
              openMarketplaceRequest(l); }
          });
        });
        $all("[data-mp-report]").forEach(function (b) {
          b.addEventListener("click", function () {
            openMarketplaceReport(b.dataset.mpReport);
          });
        });
      }
      function renderGrid() {
        var q = $("#mp-q").value.trim();
        var collegeText = $("#mp-college-filter").value.trim();
        var maxPrice = $("#mp-maxprice") ? $("#mp-maxprice").value : "";
        var filters = { query: q, college: collegeText, type: activeType,
                        category: activeCategory === "free" ? "" : activeCategory,
                        freeOnly: activeCategory === "free" || maxPrice === "0",
                        maxPriceCents: maxPrice === "" || maxPrice === "0"
                          ? null : Number(maxPrice),
                        format: $("#mp-format-filter")
                          ? $("#mp-format-filter").value : "",
                        favoriteIds: showFavorites ? favoriteIds : null,
                        colleges: collegesData() };
        var shown = L.sortWithFeatured(
          L.marketplaceSearch(listings, filters), featuredIds, myCollege);
        var canonical = collegeText
          ? L.resolveCollege(collegeText, collegesData()) : null;
        var collegeLabel = canonical ? canonical.name : collegeText;
        $("#mp-count").textContent = shown.length
          ? shown.length + (shown.length === 1 ? " listing" : " listings") +
            (collegeLabel ? " at " + collegeLabel : "") +
            (q ? " for “" + q + "”" : "") +
            " · same-college first, then price"
          : "Nothing yet" + (q ? " for “" + q + "”" : "") +
            (collegeLabel ? " at " + collegeLabel : "");
        var closestHtml = "";
        if (!shown.length) {
          var close = L.marketplaceClosest(listings, filters, 6);
          var wanted = (q || "help") + (collegeLabel ? " at " + collegeLabel : "");
          closestHtml = '<div class="empty-state"><div class="empty-title">' +
            "No listings yet for " + esc(wanted) + "</div>" +
            '<p class="empty-sub">Be the first scholar to offer it — you keep 90% — ' +
            "or tell us you want it and we will surface the demand to scholars.</p>" +
            '<div class="row row--center">' +
            '<button type="button" class="btn btn--primary" id="mp-wanted">Request this help</button>' +
            '<button type="button" class="btn btn--soft" id="mp-clear">Show everything</button>' +
            '<a class="btn btn--ghost" href="#/tutors">Browse tutors</a></div></div>';
          if (close.sameSubject.length)
            closestHtml += '<div class="section-head"><h2>Closest matches — ' +
              esc(q) + ' at other colleges</h2></div><div class="grid grid--3">' +
              close.sameSubject.map(listingCard).join("") + "</div>";
          else if (close.sameCollege.length)
            closestHtml += '<div class="section-head"><h2>More at ' +
              esc(collegeLabel) + '</h2></div><div class="grid grid--3">' +
              close.sameCollege.map(listingCard).join("") + "</div>";
          else if (listings.length)
            closestHtml += '<div class="section-head"><h2>Popular right now</h2></div>' +
              '<div class="grid grid--3">' +
              L.marketplaceSort(listings, myCollege).slice(0, 6)
                .map(listingCard).join("") + "</div>";
        }
        $("#mp-grid").innerHTML = shown.map(listingCard).join("");
        $("#mp-closest").innerHTML = closestHtml;
        var clearBtn = $("#mp-clear");
        if (clearBtn) clearBtn.addEventListener("click", function () {
          $("#mp-q").value = ""; $("#mp-college-filter").value = "";
          activeType = ""; activeCategory = ""; showFavorites = false;
          $all("[data-mp-type]").forEach(function (x) {
            x.classList.toggle("chip--active", !x.dataset.mpType);
          });
          renderGrid();
        });
        var wantedBtn = $("#mp-wanted");
        if (wantedBtn) wantedBtn.addEventListener("click", function () {
          var wanted = (q || "help") +
            (collegeLabel ? " at " + collegeLabel : "");
          modal('<div class="modal-head"><h3>Request this help</h3></div>' +
            '<p class="muted small">We record demand so scholars know what to ' +
            "offer. No contact details are shared.</p>" +
            '<div class="field"><label class="label" for="mp-want-text">What do you need?</label>' +
            '<textarea class="textarea" id="mp-want-text" rows="3" maxlength="500">' +
            esc("Looking for " + wanted + " — tutoring, notes, or a study guide.") +
            "</textarea></div>" +
            '<div class="row"><button class="btn btn--primary" id="mp-want-send">Send request</button>' +
            '<button class="btn btn--ghost" id="mp-want-cancel">Cancel</button></div>');
          $("#mp-want-cancel").addEventListener("click", closeModal);
          $("#mp-want-send").addEventListener("click", function () {
            var text = $("#mp-want-text").value.trim();
            API.sendFeedback({ profile_id: me ? me.id : null,
              category: "marketplace_wanted",
              message: text, page: "marketplace" }).then(function (r) {
              closeModal();
              toast(r.error
                ? "Could not record that just now — try the Feedback button."
                : "Request recorded — scholars will see the demand. Thank you!",
                r.error ? "error" : "success");
            });
          });
        });
        wireCards();
      }
      ["mp-q", "mp-college-filter"].forEach(function (id) {
        document.getElementById(id).addEventListener("input", function () {
          var same = $("#mp-same");
          if (same && id === "mp-college-filter")
            same.checked = $("#mp-college-filter").value.trim().toLowerCase() ===
              myCollege.trim().toLowerCase();
          renderGrid();
        });
      });
      var sameBox = $("#mp-same");
      if (sameBox) sameBox.addEventListener("change", function () {
        $("#mp-college-filter").value = sameBox.checked ? myCollege : "";
        renderGrid();
      });
      $all("[data-mp-type]").forEach(function (b) {
        b.addEventListener("click", function () {
          activeType = b.dataset.mpType;
          $all("[data-mp-type]").forEach(function (x) {
            x.classList.toggle("chip--active", x === b);
          });
          renderGrid();
        });
      });
      subjectAC($("#mp-q"));
      collegeAC($("#mp-college-filter"));
      if ($("#mp-college")) collegeAC($("#mp-college"));
      if ($("#mp-subject")) subjectAC($("#mp-subject"));
      browseChips();
      renderGrid();


      $all("[data-mp-cat]").forEach(function (b) {
        b.addEventListener("click", function () {
          activeCategory = activeCategory === b.dataset.mpCat
            ? "" : b.dataset.mpCat;
          activeType = "";
          $all("[data-mp-type]").forEach(function (x) {
            x.classList.toggle("chip--active", !x.dataset.mpType);
          });
          renderGrid();
          var grid = $("#mp-grid");
          if (grid) grid.scrollIntoView({ behavior: "smooth" });
        });
      });
      ["mp-maxprice", "mp-format-filter"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.addEventListener("change", renderGrid);
      });
      var favBtn = $("#mp-fav-filter");
      if (favBtn) favBtn.addEventListener("click", function () {
        showFavorites = !showFavorites;
        favBtn.classList.toggle("chip--active", showFavorites);
        renderGrid();
      });
      var wantedForm = $("#mp-wanted-form");
      if (wantedForm) wantedForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var budget = $("#w-budget").value;
        API.createWanted({
          buyer_id: me.id,
          display_name: me.display_name,
          college: $("#w-college").value.trim(),
          category: $("#w-cat").value,
          subject: $("#w-subject").value.trim() || null,
          title: $("#w-title").value.trim(),
          description: $("#w-desc").value.trim() || null,
          budget_cents: budget === "" ? null
            : Math.round(Number(budget) * 100),
          format: $("#w-format").value
        }).then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error");
          else { toast("Posted to the wanted board!", "success"); vMarketplace(); }
        });
      });
      $all("[data-wanted-respond]").forEach(function (b) {
        b.addEventListener("click", function () {
          var w = wanted.filter(function (x) {
            return x.id === b.dataset.wantedRespond; })[0];
          if (!w) return;
          if (!me) { requireAuth("marketplace"); return; }
          if (me.is_minor) {
            toast("Selling opens at 18 — you can post wanted requests with guardian consent.", "error");
            return;
          }
          modal('<div class="modal-head"><h3>Respond: ' + esc(w.title) + "</h3></div>" +
            '<p class="muted small">Offer help inside ClassCircle. No contact ' +
            "details, no completed assignments or exam answers.</p>" +
            '<div class="field"><label class="label" for="wr-msg">Your offer</label>' +
            '<textarea class="textarea" id="wr-msg" rows="3" maxlength="500" ' +
            'placeholder="I aced this course last term — happy to do two sessions this week."></textarea></div>' +
            '<div class="field"><label class="label" for="wr-price">Your price ($) — optional</label>' +
            '<input class="input" id="wr-price" type="number" min="0" max="500" step="1"></div>' +
            '<div class="row"><button class="btn btn--primary" id="wr-send">Send response</button>' +
            '<button class="btn btn--ghost" id="wr-cancel">Cancel</button></div>');
          $("#wr-cancel").addEventListener("click", closeModal);
          $("#wr-send").addEventListener("click", function () {
            var price = $("#wr-price").value;
            API.respondWanted({
              wanted_id: w.id, seller_id: me.id, buyer_id: w.buyer_id,
              message: $("#wr-msg").value.trim(),
              price_cents: price === "" ? null
                : Math.round(Number(price) * 100)
            }).then(function (r) {
              closeModal();
              if (r.error) toast(L.authErrorMessage(r.error), "error");
              else { toast("Response sent!", "success"); vMarketplace(); }
            });
          });
        });
      });
      $all("[data-wanted-fulfill]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.updateWanted(b.dataset.wantedFulfill, { status: "fulfilled" })
          .then(function (r) {
            if (r.error) toast(L.authErrorMessage(r.error), "error");
            else vMarketplace();
          });
        });
      });
      $all("[data-wanted-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteWanted(b.dataset.wantedDel).then(function (r) {
            if (r.error) toast(L.authErrorMessage(r.error), "error");
            else vMarketplace();
          });
        });
      });
      var typeSel = $("#mp-type");
      if (typeSel) typeSel.addEventListener("change", function () {
        var pf = $("#mp-pack-field");
        if (pf) pf.classList.toggle("hidden",
          typeSel.value !== "tutoring_pack");
      });

      var sellForm = $("#mp-sell-form");
      if (sellForm) sellForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var input = {
          college: $("#mp-college").value.trim(),
          courseCode: $("#mp-course").value.trim(),
          subject: $("#mp-subject").value.trim(),
          title: $("#mp-title").value.trim(),
          description: $("#mp-desc").value.trim(),
          listingType: $("#mp-type").value,
          packSessions: $("#mp-type").value === "tutoring_pack"
            ? Number($("#mp-pack").value) : null,
          priceCents: Math.round(Number($("#mp-price").value || 0) * 100),
          format: $("#mp-format").value,
          ownWorkAttested: $("#mp-own").checked,
          integrityAttested: $("#mp-integrity").checked
        };
        var v = L.validateMarketplaceListing(input);
        var err = $("#mp-err");
        if (!v.ok) {
          err.textContent = Object.keys(v.errors).map(function (k) {
            return v.errors[k]; }).join(" ");
          err.classList.remove("hidden"); return;
        }
        err.classList.add("hidden");
        API.createMarketplaceListing({
          seller_id: me.id,
          display_name: me.display_name,
          college: input.college,
          course_code: input.courseCode || null,
          subject: input.subject,
          title: input.title,
          description: input.description,
          listing_type: input.listingType,
          pack_sessions: input.packSessions,
          price_cents: input.priceCents,
          format: input.format,
          active: true,
          own_work_attested: true,
          integrity_attested: true
        }).then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error");
          else {
            toast("Listing published! Scholars at your college can request it now.", "success");
            vMarketplace();
          }
        });
      });

      $all("[data-mp-toggle]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.updateMarketplaceListing(b.dataset.mpToggle,
            { active: b.dataset.active !== "true" }).then(function (r) {
              if (r.error) toast(L.authErrorMessage(r.error), "error");
              else vMarketplace();
            });
        });
      });
      $all("[data-mp-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteMarketplaceListing(b.dataset.mpDel).then(function (r) {
            if (r.error) toast(L.authErrorMessage(r.error), "error");
            else { toast("Listing deleted.", "success"); vMarketplace(); }
          });
        });
      });
      $all("[data-mp-status]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.updateMarketplaceRequest(b.dataset.mpReq, b.dataset.mpStatus)
          .then(function (r) {
            if (r.error) toast(L.authErrorMessage(r.error), "error");
            else { toast("Request " + b.dataset.mpStatus + ".", "success"); vMarketplace(); }
          });
        });
      });
      $all("[data-mp-withdraw]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.withdrawMarketplaceRequest(b.dataset.mpWithdraw).then(function (r) {
            if (r.error) toast(L.authErrorMessage(r.error), "error");
            else { toast("Request withdrawn.", "success"); vMarketplace(); }
          });
        });
      });
      $all("[data-mp-rate]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = requests.filter(function (x) { return x.id === b.dataset.mpRate; })[0];
          if (r) openMarketplaceRating(r);
        });
      });
    });
  }


  function vSeller(params) {
    params = params || {};
    view.innerHTML = skeleton(3);
    Promise.all([API.listMarketplace({ limit: 100 }),
      params.id ? API.marketplaceRatings(params.id)
                : Promise.resolve({ data: [] })])
    .then(function (res) {
      var all = res[0].data || [];
      var mine = all.filter(function (l) {
        return params.id ? l.seller_id === params.id
          : (l.display_name || "") === (params.name || "");
      });
      var ratings = res[1].data || [];
      var name = (mine[0] && mine[0].display_name) || params.name ||
        "ClassCircle scholar";
      var avg = ratings.length
        ? (ratings.reduce(function (a, r) { return a + r.stars; }, 0) /
           ratings.length).toFixed(1) : null;
      view.innerHTML = '<div class="page">' +
        '<section class="hero hero--v2 reveal"><div class="hero-copy">' +
        '<span class="hero-badge">Seller storefront</span>' +
        (params.id && isDemoId(params.id) ? demoBadge(params.id) : "") +
        '<h1 class="hero-title">' + esc(name) + "</h1>" +
        '<p class="hero-sub">' + mine.length + " live listing(s)" +
        (mine[0] ? " · " + esc(mine[0].college) : "") +
        (avg ? ' · <span class="rating">' + icon("star", 14, "icon--filled") + avg + "</span> from " + ratings.length +
          " completed request(s)" : " · no ratings yet — ratings only come from completed requests") +
        "</p>" +
        '<div class="hero-cta"><a class="btn btn--soft btn--lg" href="#/marketplace">' + iconLabel("arrow-left", "Marketplace") + '</a></div>' +
        "</div></section>" +
        (mine.length
          ? '<div class="grid grid--3">' + mine.map(function (l) {
              return '<article class="card card--hover"><div class="row row--between">' +
                '<span class="badge badge--fee">' +
                mpTypeBadge(l.listing_type) + "</span>" +
                '<span class="price">' + L.formatPrice(l.price_cents) + "</span></div>" +
                '<h3 class="card-title">' + esc(l.title) + "</h3>" +
                '<p class="small muted">' + esc(l.college) + " · " + esc(l.subject) +
                (l.pack_sessions ? " · " + l.pack_sessions + "-session pack" : "") +
                "</p><p>" + esc(l.description) + "</p>" +
                (l.is_sample
                  ? '<span class="badge badge--sample">Sample</span>'
                  : '<a class="btn btn--primary" href="#/marketplace">Request on marketplace</a>') +
                "</article>";
            }).join("") + "</div>"
          : emptyState("No live listings", "This seller has nothing listed right now.", "marketplace", "Browse marketplace")) +
        (ratings.length
          ? '<div class="section-head"><h2>Reviews from completed requests</h2></div>' +
            '<div class="stack">' + ratings.map(function (r) {
              return '<div class="list-item"><span class="rating">' + icon("star", 14, "icon--filled") + r.stars +
                (r.review ? " — " + esc(r.review) : "") + "</span></div>";
            }).join("") + "</div>"
          : "") +
        "</div>";
    });
  }

  function openMarketplaceRequest(l) {
    if (!requireAuth("marketplace")) return;
    if (!state.profile) { go("onboarding"); return; }
    var me = state.profile;
    var split = L.commissionSplit(l.price_cents);
    var minorBlocked = me.is_minor && !me.guardian_consent;
    modal('<div class="modal-head"><h3>Request: ' + esc(l.title) + "</h3></div>" +
      '<p class="muted small">' + esc(l.display_name || "ClassCircle scholar") +
      " · " + esc(l.college) + (l.course_code ? " · " + esc(l.course_code) : "") +
      " · <strong>" + L.formatPrice(l.price_cents) + "</strong>" +
      (l.price_cents ? " (seller keeps " + L.formatMoney(split.seller) +
        ", platform commission " + L.formatMoney(split.platform) + ")" : "") +
      ". No payment is taken today — payments launch soon, and you agree " +
      "the details when the seller accepts.</p>" +
      (minorBlocked
        ? '<div class="banner banner--warn">Under-18 requests need guardian ' +
          "consent on record first — ask a parent/guardian to confirm with us. " +
          "This gate is enforced in the database.</div>"
        : me.is_minor
          ? '<p class="small muted">Your guardian consent is on record, so you can send this request.</p>'
          : "") +
      '<div class="field"><label class="label" for="mp-msg">What do you need help with?</label>' +
      '<textarea class="textarea" id="mp-msg" rows="3" maxlength="500" ' +
      'placeholder="I am stuck on limits before Friday\'s quiz — can we work through practice problems together?"></textarea></div>' +
      '<p class="small muted">Keep it honest: ask for help learning, never for ' +
      "completed assignments or exam answers. No contact details — requests " +
      "stay inside ClassCircle.</p>" +
      '<div class="row"><button class="btn btn--primary" id="mp-send"' +
      (minorBlocked ? " disabled" : "") + '>Send request</button>' +
      '<button class="btn btn--ghost" id="mp-cancel">Cancel</button></div>');
    $("#mp-cancel").addEventListener("click", closeModal);
    $("#mp-send").addEventListener("click", function () {
      API.requestMarketplace({
        listing_id: l.id,
        buyer_id: me.id,
        seller_id: l.seller_id,
        listing_title: l.title,
        message: $("#mp-msg").value.trim() || null,
        price_cents: l.price_cents
      }).then(function (r) {
        closeModal();
        if (r.error) toast(L.authErrorMessage(r.error), "error");
        else {
          toast("Request sent! Track it in your marketplace requests below.", "success");
          vMarketplace();
        }
      });
    });
  }

  function openMarketplaceReport(listingId) {
    if (!requireAuth("marketplace")) return;
    if (!state.profile) { go("onboarding"); return; }
    modal('<div class="modal-head"><h3>Report this listing</h3></div>' +
      '<p class="muted small">Reports are private, and you cannot report your ' +
      "own listing. Three reports from different students hide a listing " +
      "pending review.</p>" +
      '<div class="field"><label class="label" for="mp-rp-reason">Reason</label>' +
      '<select class="select" id="mp-rp-reason">' +
      '<option value="integrity">Academic integrity — completed work / exam answers</option>' +
      '<option value="copyright">Copyright — not their work to sell</option>' +
      '<option value="inaccurate">Inaccurate or misleading</option>' +
      '<option value="unsafe">Unsafe / asks for contact details</option>' +
      '<option value="other">Other</option></select></div>' +
      '<div class="row"><button class="btn btn--primary" id="mp-rp-send">Send report</button>' +
      '<button class="btn btn--ghost" id="mp-rp-cancel">Cancel</button></div>');
    $("#mp-rp-cancel").addEventListener("click", closeModal);
    $("#mp-rp-send").addEventListener("click", function () {
      API.reportMarketplace(listingId, state.profile.id, $("#mp-rp-reason").value)
      .then(function (r) {
        closeModal();
        if (r.error) {
          var msg = String((r.error && r.error.message) || "");
          toast(/duplicate|already exists/i.test(msg)
            ? "You already reported this listing — thank you."
            : L.authErrorMessage(r.error), "error");
        } else toast("Report sent. Thank you for keeping the marketplace honest.", "success");
      });
    });
  }

  function openMarketplaceRating(r) {
    modal('<div class="modal-head"><h3>Rate this seller</h3></div>' +
      '<p class="muted small">' + esc(r.listing_title || "Marketplace sale") +
      " · " + L.formatPrice(r.price_cents) +
      ". Ratings only come from completed requests, and cannot be edited.</p>" +
      '<div class="field"><label class="label" for="mp-stars">Stars</label>' +
      '<select class="select" id="mp-stars">' +
      [5, 4, 3, 2, 1].map(function (n) {
        return '<option value="' + n + '">' + n + " star" + (n > 1 ? "s" : "") + "</option>";
      }).join("") + "</select></div>" +
      '<div class="field"><label class="label" for="mp-review">Review (optional)</label>' +
      '<textarea class="textarea" id="mp-review" rows="3" maxlength="500" ' +
      'placeholder="Clear explanations, patient, knew the course inside out."></textarea></div>' +
      '<div class="row"><button class="btn btn--primary" id="mp-rate-send">Save rating</button>' +
      '<button class="btn btn--ghost" id="mp-rate-cancel">Cancel</button></div>');
    $("#mp-rate-cancel").addEventListener("click", closeModal);
    $("#mp-rate-send").addEventListener("click", function () {
      API.rateMarketplace({
        request_id: r.id,
        buyer_id: state.profile.id,
        seller_id: r.seller_id,
        stars: Number($("#mp-stars").value),
        review: $("#mp-review").value.trim() || null
      }).then(function (res) {
        closeModal();
        if (res.error) {
          var msg = String((res.error && res.error.message) || "");
          toast(/duplicate|already exists/i.test(msg)
            ? "You already rated this sale."
            : L.authErrorMessage(res.error), "error");
        } else toast("Rating saved — thank you!", "success");
      });
    });
  }

  /* ---------- earn ---------- */
  function vEarn() {
    var feePct = Math.round(L.feeRateForPlan(state.profile) * 100);
    view.innerHTML = '<div class="page">' +
      '<section class="hero hero--v2 reveal"><div class="hero-copy">' +
      '<span class="hero-badge">Tutor earning · ' + (100 - feePct) + "% kept</span>" +
      '<h1 class="hero-title">Teach what you know.<br>Keep <span class="accent">' +
      (100 - feePct) + "%</span>.</h1>" +
      '<p class="hero-sub">Marketplaces take 18–33% of tutor earnings. ClassCircle publishes ' +
      'one fee — ' + feePct + "% — charged only when payments launch. Today: list free, " +
      "get booked, build ratings from completed sessions. " +
      '<a href="#/marketplace">' + iconLabel("arrow-right", "Also sell notes & study guides in the course marketplace", 14) + '</a></p>' +
      '<div class="hero-art" aria-hidden="true"><div class="hero-card hero-card--b">' +
      "<strong>Example week</strong><div class=\"small muted\">4 sessions at $25 = $100 gross: " +
      "you keep $90 when payments launch. No payment moves today.</div></div></div></section>" +
      '<div id="earn-body"></div></div>';
    var body = $("#earn-body");
    if (!state.session) {
      body.innerHTML = '<section class="cta-band final-cta reveal"><div><h2>Ready to teach?</h2>' +
        "<p>Join free, pick the tutor role, list your subject in a minute.</p></div>" +
        '<a class="btn btn--primary btn--lg btn--glow" href="#/signup">Join as a tutor</a></section>';
      return;
    }
    if (!state.profile) { go("onboarding"); return; }
    if (state.profile.is_minor) {
      body.innerHTML = '<div class="banner banner--warn">Tutor earning opens at 18 ' +
        "(payments and safeguarding rules). You can still find buddies and mentors now.</div>";
      return;
    }
    body.innerHTML = skeleton(2);
    Promise.all([API.myListings(state.profile.id),
      API.mySessions(state.profile.id),
      API.myAvailability(state.profile.id),
      API.listAvailabilityExceptions(state.profile.id),
      API.myTutorPackages(state.profile.id),
      API.myGroupSessions(state.profile.id),
      API.myTutorVerification(state.profile.id),
      API.mySessionRatings(state.profile.id),
      API.listProfiles({ limit: 100 })])
    .then(function (res) {
      var listings = res[0].data || [];
      var sessions = (res[1].data || []).filter(function (s) {
        return s.tutor_id === state.profile.id; });
      var availability = res[2].data || [];
      var exceptions = res[3].data || [];
      var packages = res[4].data || [];
      var myGroups = res[5].data || [];
      var verification = res[6].data || null;
      var ratedIds = (res[7].data || []).map(function (r) {
        return r.session_id;
      });
      var names = {};
      (res[8].data || []).forEach(function (p) {
        names[p.id] = p.display_name;
      });
      names[state.profile.id] = state.profile.display_name;
      var allSessions = res[1].data || [];
      var ledger = L.tutorLedger(sessions, myGroups, state.profile);
      var verBadge = L.verificationBadge(
        { credential_verified: state.profile.tutor_verified },
        verification && verification.status);
      var extra =
        '<section class="section"><div class="section-head">' +
        "<h2>Weekly availability</h2>" +
        '<p class="muted">Students book open slots from these ' +
        "windows. Add exception days for exams, travel or extra hours.</p></div>" +
        '<div class="stack">' +
        (availability.length ? availability.map(function (a) {
          return '<div class="card row row--between"><span><strong>' +
            esc(L.WEEKDAY_LABELS[a.weekday]) + "</strong> " +
            esc(String(a.start_time).slice(0, 5)) + "–" +
            esc(String(a.end_time).slice(0, 5)) +
            ' <span class="small muted">' + esc(a.timezone) +
            (a.active ? "" : " · paused") + "</span></span>" +
            '<span class="row"><button class="btn btn--soft btn--sm" ' +
            'data-avail-toggle="' + a.id + '" data-active="' + a.active +
            '">' + (a.active ? "Pause" : "Resume") + "</button>" +
            '<button class="btn btn--ghost btn--sm" data-avail-del="' +
            a.id + '">Delete</button></span></div>';
        }).join("") : '<p class="muted">No windows yet — add your first below.</p>') +
        "</div>" +
        '<form class="card form-card" id="avail-form">' +
        '<h3 class="card-title">Add a weekly window</h3>' +
        '<div class="grid grid--3"><div class="field">' +
        '<label class="label" for="av-day">Weekday</label>' +
        '<select class="select" id="av-day">' +
        L.WEEKDAY_LABELS.map(function (d, i) {
          return '<option value="' + i + '">' + d + "</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="av-start">From</label>' +
        '<input class="input" id="av-start" type="time" value="16:00"></div>' +
        '<div class="field"><label class="label" for="av-end">To</label>' +
        '<input class="input" id="av-end" type="time" value="18:00"></div></div>' +
        '<button class="btn btn--primary" type="submit">Add window</button></form>' +
        '<div class="stack">' +
        exceptions.map(function (e) {
          return '<div class="card row row--between"><span>' +
            esc(e.exception_date) + " · " +
            (e.kind === "extra" ? "Extra hours " +
              esc(String(e.start_time).slice(0, 5)) + "–" +
              esc(String(e.end_time).slice(0, 5))
              : "Unavailable" + (e.start_time
                  ? " " + esc(String(e.start_time).slice(0, 5)) + "–" +
                    esc(String(e.end_time).slice(0, 5)) : " all day")) +
            (e.note ? ' <span class="small muted">' + esc(e.note) +
              "</span>" : "") + "</span>" +
            '<button class="btn btn--ghost btn--sm" data-exc-del="' +
            e.id + '">Delete</button></div>';
        }).join("") + "</div>" +
        '<form class="card form-card" id="exc-form">' +
        '<h3 class="card-title">Add an exception day</h3>' +
        '<div class="grid grid--3"><div class="field">' +
        '<label class="label" for="ex-date">Date</label>' +
        '<input class="input" id="ex-date" type="date"></div>' +
        '<div class="field"><label class="label" for="ex-kind">Kind</label>' +
        '<select class="select" id="ex-kind">' +
        '<option value="unavailable">Unavailable</option>' +
        '<option value="extra">Extra hours</option></select></div>' +
        '<div class="field"><label class="label" for="ex-note">Note</label>' +
        '<input class="input" id="ex-note" maxlength="160" ' +
        'placeholder="Finals week"></div></div>' +
        '<div class="grid grid--2"><div class="field">' +
        '<label class="label" for="ex-start">From (extra / part-day)</label>' +
        '<input class="input" id="ex-start" type="time"></div>' +
        '<div class="field"><label class="label" for="ex-end">To</label>' +
        '<input class="input" id="ex-end" type="time"></div></div>' +
        '<button class="btn btn--soft" type="submit">Add exception</button>' +
        "</form></section>" +
        '<section class="section"><div class="section-head">' +
        "<h2>Bundle packages</h2>" +
        '<p class="muted">Optional session packs with the per-session ' +
        "price and saving shown to students. Ledger only today.</p></div>" +
        '<div class="grid grid--3">' +
        packages.map(function (p) {
          var priced = L.tutorPricing(0, [p], state.profile).packages[0];
          return '<article class="card"><h3 class="card-title">' +
            esc(p.title) + '</h3><p class="small">' +
            L.formatMoney(p.price_cents) + " for " + p.sessions_count +
            " sessions (" + L.formatMoney(priced.perSessionCents) +
            '/session)</p><span class="badge ' +
            (p.active ? "badge--verified" : "badge--pending") + '">' +
            (p.active ? "Live" : "Paused") + "</span>" +
            '<div class="row"><button class="btn btn--soft btn--sm" ' +
            'data-pack-toggle="' + p.id + '" data-active="' + p.active +
            '">' + (p.active ? "Pause" : "Resume") + "</button>" +
            '<button class="btn btn--ghost btn--sm" data-pack-del="' +
            p.id + '">Delete</button></div></article>';
        }).join("") +
        '<form class="card form-card" id="pack-form">' +
        '<h3 class="card-title">New package</h3>' +
        '<div class="field"><label class="label" for="pk-title">Title</label>' +
        '<input class="input" id="pk-title" maxlength="120" ' +
        'placeholder="4-session calculus pack"></div>' +
        '<div class="grid grid--2"><div class="field">' +
        '<label class="label" for="pk-count">Sessions</label>' +
        '<input class="input" id="pk-count" type="number" min="2" max="20" value="4"></div>' +
        '<div class="field"><label class="label" for="pk-price">Price $</label>' +
        '<input class="input" id="pk-price" type="number" min="0" max="5000" step="1" value="80"></div></div>' +
        '<button class="btn btn--primary btn--block" type="submit">' +
        "Publish package</button></form></div></section>" +
        '<section class="section"><div class="section-head">' +
        "<h2>Group tutoring</h2>" +
        '<p class="muted">One topic, a seat cap the database ' +
        "enforces, price per seat in the ledger.</p></div>" +
        '<div class="grid grid--3">' +
        myGroups.map(function (g) { return groupCard(g, null); }).join("") +
        '<form class="card form-card" id="group-form">' +
        '<h3 class="card-title">New group session</h3>' +
        '<div class="field"><label class="label" for="gr-subject">Subject</label>' +
        '<input class="input" id="gr-subject" list="subject-list" required></div>' +
        '<div class="field"><label class="label" for="gr-topic">Topic</label>' +
        '<input class="input" id="gr-topic" maxlength="160" ' +
        'placeholder="Integration by parts, step by step"></div>' +
        '<div class="field"><label class="label" for="gr-desc">Description</label>' +
        '<textarea class="textarea" id="gr-desc" rows="2" maxlength="1000"></textarea></div>' +
        '<div class="grid grid--2"><div class="field">' +
        '<label class="label" for="gr-when">Starts</label>' +
        '<input class="input" id="gr-when" type="datetime-local"></div>' +
        '<div class="field"><label class="label" for="gr-dur">Minutes</label>' +
        '<select class="select" id="gr-dur"><option>60</option>' +
        "<option>90</option><option>120</option></select></div></div>" +
        '<div class="grid grid--2"><div class="field">' +
        '<label class="label" for="gr-cap">Seats (2–30)</label>' +
        '<input class="input" id="gr-cap" type="number" min="2" max="30" value="6"></div>' +
        '<div class="field"><label class="label" for="gr-price">Price / seat $</label>' +
        '<input class="input" id="gr-price" type="number" min="0" max="500" step="1" value="10"></div></div>' +
        '<div class="field"><label class="label" for="gr-url">' +
        "Meeting link (https)</label>" +
        '<input class="input" id="gr-url" placeholder="https://meet.example.com/your-room"></div>' +
        '<div class="field"><label class="label" for="gr-place">' +
        "Or campus place</label>" +
        '<input class="input" id="gr-place" maxlength="160" ' +
        'placeholder="Library, main floor"></div>' +
        '<button class="btn btn--primary btn--block" type="submit">' +
        "Publish group session</button></form></div></section>" +
        '<section class="section"><div class="section-head">' +
        "<h2>Credential verification</h2>" +
        '<p class="muted">Submit your qualification for owner ' +
        "review. The Verified credentials badge appears only after " +
        "approval — never before.</p></div>" +
        '<div class="card"><p><span class="badge ' +
        (verBadge.verified ? "badge--verified" : "badge--pending") +
        '">' + esc(verBadge.label) + "</span></p>" +
        (verification
          ? '<p class="small">' + esc(verification.qualification) +
            " · " + esc(verification.institution) +
            (verification.document_name
              ? " · document: " + esc(verification.document_name) : "") +
            (verification.reviewer_note
              ? '<br>Reviewer note: ' + esc(verification.reviewer_note)
              : "") + "</p>"
          : '<p class="small muted">Nothing submitted yet.</p>') +
        '<form id="ver-form"><div class="grid grid--2">' +
        '<div class="field"><label class="label" for="ver-qual">' +
        "Qualification</label>" +
        '<input class="input" id="ver-qual" maxlength="200" ' +
        'placeholder="BSc Mathematics, A in Calculus II" value="' +
        esc(verification ? verification.qualification : "") + '"></div>' +
        '<div class="field"><label class="label" for="ver-inst">' +
        "Institution</label>" +
        '<input class="input" id="ver-inst" maxlength="200" ' +
        'placeholder="Georgia State University" value="' +
        esc(verification ? verification.institution : "") + '"></div></div>' +
        '<div class="field"><label class="label" for="ver-subject">' +
        "Subject area</label>" +
        '<input class="input" id="ver-subject" maxlength="120" value="' +
        esc(verification ? verification.subject_area || "" : "") + '"></div>' +
        '<div class="field"><label class="label" for="ver-doc">' +
        "Supporting document (private, optional)</label>" +
        '<input class="input" id="ver-doc" type="file" ' +
        'accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.docx">' +
        '<p class="small muted">PDF/image/text/Word · max 10 MB · ' +
        "stored in a private bucket only you and the reviewer can " +
        "open. Resubmitting sends it back to review.</p></div>" +
        '<button class="btn btn--primary" type="submit">' +
        (verification ? "Resubmit for review" : "Submit for review") +
        "</button></form></div></section>" +
        sessionHistoryHtml(allSessions, names, ratedIds);
      body.innerHTML =
        '<section class="widget earnings-hero"><h2 class="widget-title">Your earnings</h2>' +
        '<div class="money">' + L.formatMoney(earn.netCents) + "</div>" +
        '<p class="fee-note">' + ledger.completedCount +
        " completed 1:1 · " + ledger.groupCompletedCount +
        " completed group · gross " +
        L.formatMoney(ledger.grossCents) + " · planned fee " +
        ledger.feePct + "% (" + L.formatMoney(ledger.feeCents) +
        ") · booked " + L.formatMoney(ledger.pendingCents) +
        ". Amounts are tracked now; payout launches with Stripe Connect — no money has moved yet.</p></section>" +
        '<section class="section"><div class="section-head"><h2>Your listings</h2></div>' +
        '<div class="grid grid--3">' +
        listings.map(function (t) {
          return '<article class="card tutor-card"><div class="row row--between">' +
            '<h3 class="card-title">' + esc(t.subject) + "</h3>" +
            '<span class="price">' + (t.rate_cents ? L.formatMoney(t.rate_cents) +
              '<span class="price-note">/hr</span>' : "Free") + "</span></div>" +
            "<p>" + esc(t.headline || "") + "</p><p class=\"muted\">" + esc(t.about || "") + "</p>" +
            '<span class="badge ' + (t.active ? "badge--verified" : "badge--pending") + '">' +
            (t.active ? "Live" : "Paused") + "</span>" +
            '<div class="row"><button class="btn btn--soft btn--sm" data-toggle-listing="' + t.id +
            '" data-active="' + t.active + '">' + (t.active ? "Pause" : "Resume") + "</button>" +
            '<button class="btn btn--ghost btn--sm" data-del-listing="' + t.id + '">Delete</button></div></article>';
        }).join("") +
        '<form class="card form-card" id="listing-form"><h3 class="card-title">New listing</h3>' +
        '<div class="field"><label class="label" for="l-subject">Subject</label>' +
        '<input class="input" id="l-subject" list="subject-list" required placeholder="Calculus">' +
        '<datalist id="subject-list">' + SUBJECTS.map(function (s) {
          return '<option value="' + esc(s) + '">'; }).join("") + "</datalist></div>" +
        '<div class="field"><label class="label" for="l-headline">Headline</label>' +
        '<input class="input" id="l-headline" maxlength="120" placeholder="A in Calc II · patient, step-by-step"></div>' +
        '<div class="field"><label class="label" for="l-about">About</label>' +
        '<textarea class="textarea" id="l-about" rows="3" maxlength="600"></textarea></div>' +
        '<div class="grid grid--2"><div class="field"><label class="label" for="l-rate">Rate ($/hour)</label>' +
        '<input class="input" id="l-rate" type="number" min="0" max="500" step="1" value="25"></div>' +
        '<div class="field"><label class="label" for="l-level">Level</label>' +
        '<select class="select" id="l-level"><option value="both">Both</option>' +
        '<option value="college">College</option><option value="high_school">High school</option></select></div></div>' +
        '<button class="btn btn--primary btn--block" type="submit">Publish listing</button>' +
        '<p class="small muted">Listings show “Credentials not verified yet” until you submit credentials below and the owner approves them.</p></form>' +
        "</div></section>" + extra;
      $("#listing-form").addEventListener("submit", function (e) {
        e.preventDefault();
        API.createListing({
          profile_id: state.profile.id,
          display_name: state.profile.display_name,
          subject: $("#l-subject").value.trim(),
          headline: $("#l-headline").value.trim() || null,
          about: $("#l-about").value.trim() || null,
          rate_cents: Math.round(Number($("#l-rate").value || 0) * 100),
          level: $("#l-level").value, active: true, is_sample: false
        }).then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error");
          else { toast("Listing published! Students can request sessions now.", "success"); vEarn(); }
        });
      });
      $all("[data-toggle-listing]").forEach(function (b) { b.addEventListener("click", function () {
        API.updateListing(b.dataset.toggleListing,
          { active: b.dataset.active !== "true" }).then(vEarn);
      }); });
      $all("[data-del-listing]").forEach(function (b) { b.addEventListener("click", function () {
        API.deleteListing(b.dataset.delListing).then(vEarn);
      }); });
      function refreshEarn(r, msg) {
        if (r && r.error) toast(L.authErrorMessage(r.error), "error");
        else { if (msg) toast(msg, "success"); vEarn(); }
      }
      $("#avail-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var row = { tutor_id: state.profile.id,
          weekday: Number($("#av-day").value),
          start_time: $("#av-start").value,
          end_time: $("#av-end").value,
          timezone: (Intl.DateTimeFormat().resolvedOptions().timeZone ||
            "America/New_York"), active: true };
        var v = L.validateAvailability(row);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        API.saveAvailability(row).then(function (r) {
          refreshEarn(r, "Availability window added.");
        });
      });
      $all("[data-avail-toggle]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.saveAvailability({ id: b.dataset.availToggle,
            active: b.dataset.active !== "true" }).then(refreshEarn);
        });
      });
      $all("[data-avail-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteAvailability(b.dataset.availDel).then(refreshEarn);
        });
      });
      $("#exc-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var row = { tutor_id: state.profile.id,
          exception_date: $("#ex-date").value,
          kind: $("#ex-kind").value,
          start_time: $("#ex-start").value || null,
          end_time: $("#ex-end").value || null,
          note: $("#ex-note").value.trim() };
        var v = L.validateAvailabilityException(row);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        API.saveAvailabilityException(row).then(function (r) {
          refreshEarn(r, "Exception day added.");
        });
      });
      $all("[data-exc-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteAvailabilityException(b.dataset.excDel)
            .then(refreshEarn);
        });
      });
      $("#pack-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var row = { tutor_id: state.profile.id,
          listing_id: listings.length ? listings[0].id : null,
          title: $("#pk-title").value.trim(),
          sessions_count: Number($("#pk-count").value),
          price_cents: Math.round(Number($("#pk-price").value || 0) * 100),
          active: true };
        var v = L.validateTutorPackage(row);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        API.saveTutorPackage(row).then(function (r) {
          refreshEarn(r, "Package published.");
        });
      });
      $all("[data-pack-toggle]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.saveTutorPackage({ id: b.dataset.packToggle,
            active: b.dataset.active !== "true" }).then(refreshEarn);
        });
      });
      $all("[data-pack-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteTutorPackage(b.dataset.packDel).then(refreshEarn);
        });
      });
      $("#group-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var row = { tutor_id: state.profile.id,
          display_name: state.profile.display_name,
          subject: $("#gr-subject").value.trim(),
          topic: $("#gr-topic").value.trim(),
          description: $("#gr-desc").value.trim(),
          starts_at: $("#gr-when").value
            ? new Date($("#gr-when").value).toISOString() : "",
          duration_min: Number($("#gr-dur").value),
          capacity: Number($("#gr-cap").value),
          price_per_seat_cents:
            Math.round(Number($("#gr-price").value || 0) * 100),
          meeting_url: $("#gr-url").value.trim() || null,
          location_label: $("#gr-place").value.trim(),
          location_kind: $("#gr-url").value.trim() ? "online" : "campus" };
        var v = L.validateGroupSession(row);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        API.createGroupSession(row).then(function (r) {
          refreshEarn(r, "Group session published.");
        });
      });
      $("#ver-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var row = { qualification: $("#ver-qual").value.trim(),
          institution: $("#ver-inst").value.trim(),
          subject_area: $("#ver-subject").value.trim() };
        var v = L.validateVerification(row);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        var file = $("#ver-doc").files[0] || null;
        API.submitTutorVerification(state.profile.id, row, file)
          .then(function (r) {
            refreshEarn(r, "Submitted — badge appears only after approval.");
          });
      });
      var history = L.sessionHistory(allSessions, state.profile.id,
        null, ratedIds);
      wireSessionActions(history.upcoming.concat(history.past), vEarn);
    });
  }

  /* ---------- profile ---------- */
  function vProfile() {
    if (!requireAuth("profile")) return;
    if (!state.profile) { go("onboarding"); return; }
    var p = state.profile;
    view.innerHTML = '<div class="page auth-wrap"><div class="auth-card auth-card--wide">' +
      '<div class="row">' + avatar(p.display_name, "lg") + "<div>" +
      '<h1 class="page-title">' + esc(p.display_name) + "</h1>" +
      '<p class="page-sub">' + esc(L.personaLabel(p)) + " · " +
      esc(p.school || (L.personaOf(p) === "high_school" ? "no school set" : "no college set")) +
      (p.verified_student ? ' · <span class="badge badge--verified">Verified student</span>' : "") +
      proBadge(p) + ambassadorBadge(p) +
      "</p></div></div>" +
      '<form id="profile-form">' +
      '<div class="grid grid--2">' +
      '<div class="field"><label class="label" for="p-name">Display name</label>' +
      '<input class="input" id="p-name" value="' + esc(p.display_name) + '"></div>' +
      '<div class="field"><label class="label" for="p-headline">Headline</label>' +
      '<input class="input" id="p-headline" maxlength="120" value="' + esc(p.headline || "") +
      '" placeholder="Sophomore · pre-med · flashcard devotee"></div>' +
      '<div class="field"><label class="label" for="p-school">College / school</label>' +
      '<input class="input" id="p-school" list="college-list" value="' + esc(p.school || "") + '">' +
      '<datalist id="college-list">' + collegeNames().map(function (n) {
        return '<option value="' + esc(n) + '">'; }).join("") + "</datalist></div>" +
      '<div class="field"><label class="label" for="p-role">Role</label>' +
      '<select class="select" id="p-role">' + ["student","tutor","mentor","alumni"].map(function (r) {
        return '<option value="' + r + '"' + (p.role === r ? " selected" : "") + ">" + r + "</option>";
      }).join("") + "</select></div></div>" +
      '<div class="field"><label class="label" for="p-level">I am a…</label>' +
      '<select class="select" id="p-level">' +
      '<option value="high_school"' + (p.level === "high_school" ? " selected" : "") +
      '>High school student</option>' +
      '<option value="college"' + (p.level !== "high_school" ? " selected" : "") +
      '>College student</option></select>' +
      '<div class="field-hint">This decides what ClassCircle shows you. ' +
      'Applications belong to high school; college students see semester, ' +
      'subjects, earning and career. Switch anytime — nothing is deleted.</div></div>' +
      (L.personaOf(p) === "high_school"
        ? '<div class="banner banner--info">Your journey: ' +
          '<a href="#/colleges">explore colleges</a> · ' +
          '<a href="#/apply">my applications &amp; deadlines</a> · ' +
          '<a href="#/buddies">study buddies</a></div>'
        : '<div class="field"><label class="label">Applying to anything next? (optional)</label>' +
          '<div class="field-hint">Off by default. Turn on only what applies ' +
          'to you and it joins your nav and dashboard.</div>' +
          L.APPLICATION_PATHS.map(function (path) {
            return '<label class="label"><input type="checkbox" data-p-path="' +
              path.id + '"' +
              (L.applicationPaths(p).indexOf(path.id) !== -1 ? " checked" : "") +
              "> " + esc(path.label) + "</label>";
          }).join("") + "</div>") +
      '<div class="field"><label class="label" for="p-bio">Bio</label>' +
      '<textarea class="textarea" id="p-bio" rows="3" maxlength="600">' + esc(p.bio || "") + "</textarea></div>" +
      '<div class="field"><label class="label">Subjects</label>' + subjectPicker(p.subjects || []) + "</div>" +
      '<div class="grid grid--2">' +
      (L.personaOf(p) === "high_school" ? "" :
      '<div class="field"><label class="label" for="p-major">Major</label>' +
      '<input class="input" id="p-major" maxlength="80" value="' + esc(p.major || "") + '"></div>') +
      '<div class="field"><label class="label" for="p-goals">Goal this term</label>' +
      '<input class="input" id="p-goals" value="' + esc(p.goals || "") + '"></div>' +
      '<div class="field"><label class="label" for="p-style">Study style</label>' +
      '<select class="select" id="p-style"><option value="">Choose…</option>' +
      STYLES.map(function (s) {
        return "<option" + (p.study_style === s ? " selected" : "") + ">" + esc(s) + "</option>";
      }).join("") + "</select></div></div>" +
      '<div class="field"><label class="label" for="p-presence">' +
      '<input type="checkbox" id="p-presence"' + (p.is_online_optin ? " checked" : "") +
      (p.is_minor ? " disabled" : "") + '> Show me as online when I am studying</label>' +
      '<div class="field-hint">' + (p.is_minor
        ? "Presence is never shown for students under 18."
        : "Opt-in only, coarse label only (Online now / Active today) — never exact times.") +
      '</div></div>' +
      '<button class="btn btn--primary btn--block" type="submit">Save profile</button></form>' +
      '<div class="section plan-card"><h3 class="card-title">Your plan: ' + planName() + '</h3>' +
      '<p class="small muted">' + (isPro()
        ? "Unlimited applications, 100 Circle AI requests/day, 5% seller fee. Thank you for backing ClassCircle."
        : L.personaOf(p) === "high_school"
        ? "Free forever: 5 tracked colleges, 10 Circle AI requests/day. " +
          "Pro ($4.99/mo or $39/yr at launch) removes limits — free for " +
          "high schoolers through application season."
        : "Free forever: 10 Circle AI requests/day, 10% seller fee. " +
          "Pro ($4.99/mo or $39/yr at launch) removes limits and halves your seller fee.") +
      '</p><a class="btn btn--soft" href="#/pricing">' +
      (isPro() ? "See plan details" : "Explore Pro") + '</a></div>' +
      '<div class="section"><h3 class="card-title">Your invite link</h3>' +
      '<p class="small muted">' + esc(inviteLink()) + "</p>" +
      '<button class="btn btn--soft" id="profile-invite">Copy / share invite</button> ' +
      '<a class="btn btn--ghost" href="#/invite">Invite dashboard</a> ' +
      '<a class="btn btn--ghost" href="#/ambassador">Campus Ambassador</a></div>' +
      "</div></div>";
    wireSubjectPicker();
    collegeAC($("#p-school"));
    $("#profile-invite").addEventListener("click", copyInvite);
    $("#profile-form").addEventListener("submit", function (e) {
      e.preventDefault();
      API.updateProfile(p.id, {
        display_name: $("#p-name").value.trim(),
        headline: $("#p-headline").value.trim() || null,
        school: $("#p-school").value.trim() || null,
        role: $("#p-role").value,
        level: $("#p-level").value,
        application_paths: $("#p-level").value === "high_school" ? [] :
          $all("[data-p-path]").filter(function (c) { return c.checked; })
            .map(function (c) { return c.dataset.pPath; }),
        bio: $("#p-bio").value.trim() || null,
        subjects: pickedSubjects(),
        major: $("#p-major") ? $("#p-major").value.trim() || null : null,
        is_online_optin: p.is_minor ? false : $("#p-presence").checked,
        goals: $("#p-goals").value.trim() || null,
        study_style: $("#p-style").value || null
      }).then(function (r) {
        if (r.error) toast(L.authErrorMessage(r.error), "error");
        else loadProfile().then(function () {
          renderChrome(); toast("Profile saved.", "success"); vProfile();
        });
      });
    });
  }

  /* ---------- admin ---------- */
  function vAdmin() {
    if (!requireAuth("admin")) return;
    if (!isOwner()) {
      view.innerHTML = '<div class="page">' + emptyState("Owner only",
        "Pilot stats are visible to the maintainer account."); return;
    }
    view.innerHTML = skeleton(3);
    API.adminStats().then(function (r) {
      if (r.error || !r.data) {
        view.innerHTML = '<div class="page">' + pageHead("Pilot admin", "Stats",
          "Could not load stats: " + L.authErrorMessage(r.error || "not authorized")) + "</div>";
        return;
      }
      var s = r.data;
      var bySchool = s.signups_by_school || [];
      view.innerHTML = '<div class="page">' +
        pageHead("Pilot admin", "100-user pilot at a glance",
          "Activation = profile + 1 request. Watch week-2 return.") +
        '<div class="stat-row">' +
        '<div class="stat"><div class="stat-num">' + (s.signups_total || 0) + '</div><div class="stat-label">signups</div></div>' +
        '<div class="stat"><div class="stat-num">' + (s.buddy_requests || 0) + '</div><div class="stat-label">buddy requests</div></div>' +
        '<div class="stat"><div class="stat-num">' + (s.tutor_listings_active || 0) + '</div><div class="stat-label">active tutor listings</div></div>' +
        '<div class="stat"><div class="stat-num">' + (s.session_requests || 0) + '</div><div class="stat-label">session requests</div></div>' +
        '<div class="stat"><div class="stat-num">' + (s.feedback_count || 0) + '</div><div class="stat-label">feedback items</div></div>' +
        "</div>" +
        '<section class="widget"><h2 class="widget-title">Signups by college</h2>' +
        (bySchool.length ? bySchool.map(function (x) {
          return '<div class="list-item"><span>' + esc(x.school || "(not set)") +
            "</span><strong>" + x.count + "</strong></div>";
        }).join("") : '<p class="muted">No signups yet.</p>') +
        "</section>" +
        '<section class="widget"><h2 class="widget-title">' +
        icon("target", 20) + ' Founder metrics</h2>' +
        '<p class="small muted">Honest proxies from real activity. ' +
        'WAU/MAU = distinct students with a core action in 7/30 days. ' +
        'Retention = cohort old enough for the window, active on/after ' +
        'that day. D30 is the number that matters most.</p>' +
        '<label class="label"><input type="checkbox" id="fm-demo"> ' +
        'Include demo members</label>' +
        '<div id="founder-metrics"><p class="small muted">Loading…</p></div>' +
        "</section>" +
        '<section class="widget"><h2 class="widget-title">' +
        icon("trophy", 20) + ' Ambassador applications</h2>' +
        '<div id="amb-queue"><p class="small muted">Loading…</p></div>' +
        "</section>" +
        '<section class="widget"><h2 class="widget-title">' +
        icon("graduation-cap", 20) +
        ' Tutor credential review</h2>' +
        '<p class="small muted">Approve only after checking the ' +
        'qualification. Approval flips the public Verified ' +
        'credentials badge; rejection keeps it off. Documents open ' +
        'through 5-minute signed links from the private bucket.</p>' +
        '<div id="ver-queue"><p class="small muted">Loading…</p></div>' +
        "</section>" +
        '<section class="widget"><h2 class="widget-title">' +
        icon("shield", 20) + ' Chat moderation queue</h2><div id="mod-queue">' +
        '<p class="small muted">Loading held + reported messages…</p>' +
        "</div></section></div>";

      function statCell(num, label) {
        return '<div class="stat"><div class="stat-num">' + num +
          '</div><div class="stat-label">' + label + "</div></div>";
      }
      function retentionCell(retained, eligible, label) {
        var pct = L.retentionPct(retained, eligible);
        return statCell(pct === null ? "—" : pct + "%",
          label + " retention (" + (retained || 0) + "/" +
          (eligible || 0) + " eligible)");
      }
      function loadFounderMetrics() {
        var includeDemo = $("#fm-demo") && $("#fm-demo").checked;
        API.founderMetrics(includeDemo).then(function (r) {
          var box = $("#founder-metrics");
          if (!box) return;
          if (r.error || !r.data) {
            box.innerHTML = '<p class="small muted">Could not load: ' +
              esc(L.authErrorMessage(r.error || "not authorized")) + "</p>";
            return;
          }
          var m = r.data;
          box.innerHTML = '<div class="stat-row">' +
            statCell(m.signups_total || 0, "signups" +
              (m.include_demo ? " (incl. demo)" : " (demo excluded)")) +
            statCell((m.signups_7d || 0) + " / " + (m.signups_30d || 0),
              "signups 7d / 30d") +
            statCell(m.wau_proxy || 0, "WAU proxy") +
            statCell(m.mau_proxy || 0, "MAU proxy") +
            statCell(m.activated_total || 0, "activated students") +
            statCell((m.community_join_pct || 0) + "%",
              "joined a community") +
            statCell((m.referrals_activated || 0) + " / " +
              (m.referrals_total || 0), "referrals activated / total") +
            statCell(m.invites_per_active || 0,
              "invites per active student (30d)") +
            statCell((m.free_to_pro_waitlist_pct || 0) + "%",
              "free to Pro waitlist (" + (m.pro_waitlist || 0) + ")") +
            statCell(m.ambassadors || 0, "ambassadors (" +
              (m.ambassador_pending || 0) + " pending)") +
            "</div>" + '<div class="stat-row">' +
            retentionCell(m.d1_retained, m.d1_eligible, "D1") +
            retentionCell(m.d7_retained, m.d7_eligible, "D7") +
            retentionCell(m.d30_retained, m.d30_eligible, "D30") +
            "</div>";
        });
      }
      loadFounderMetrics();

      function loadVerificationQueue() {
        API.listTutorVerifications().then(function (r) {
          var box = $("#ver-queue");
          if (!box) return;
          if (r.error) {
            box.innerHTML = '<p class="small muted">Could not load: ' +
              esc(L.authErrorMessage(r.error)) + "</p>";
            return;
          }
          var rows = r.data || [];
          box.innerHTML = rows.length ? rows.map(function (v) {
            return '<div class="list-item"><div><strong>' +
              esc(v.qualification) + "</strong>" +
              '<p class="small muted">' + esc(v.institution) +
              (v.subject_area ? " · " + esc(v.subject_area) : "") +
              " · " + esc(v.status) + " · submitted " +
              esc(String(v.submitted_at || "").slice(0, 10)) +
              (isDemoId(v.profile_id) ? " · demo member" : "") +
              "</p></div>" +
              '<span class="row">' +
              (v.document_path
                ? '<button class="btn btn--ghost btn--sm" ' +
                  'data-ver-doc="' + esc(v.document_path) +
                  '">Open document</button>' : "") +
              (v.status !== "approved"
                ? '<button class="btn btn--primary btn--sm" ' +
                  'data-ver-approve="' + v.id + '">Approve</button>' : "") +
              (v.status !== "rejected"
                ? '<button class="btn btn--ghost btn--sm" ' +
                  'data-ver-reject="' + v.id + '">Reject</button>' : "") +
              "</span></div>";
          }).join("")
            : '<p class="muted">No credential submissions yet.</p>';
          $all("[data-ver-doc]", box).forEach(function (b) {
            b.addEventListener("click", function () {
              API.credentialSignedUrl(b.dataset.verDoc).then(function (r2) {
                if (r2.error || !r2.data || !r2.data.signedUrl)
                  toast("Could not open document.", "error");
                else window.open(r2.data.signedUrl, "_blank",
                  "noopener");
              });
            });
          });
          function review(id, status) {
            var note = status === "rejected"
              ? "Please add a clearer supporting document and resubmit."
              : "Credentials checked by the ClassCircle owner.";
            API.reviewTutorVerification(id, status, note)
              .then(function (r2) {
                if (r2.error)
                  toast(L.authErrorMessage(r2.error), "error");
                else {
                  toast("Verification " + status + ".", "success");
                  loadVerificationQueue();
                }
              });
          }
          $all("[data-ver-approve]", box).forEach(function (b) {
            b.addEventListener("click", function () {
              review(b.dataset.verApprove, "approved");
            });
          });
          $all("[data-ver-reject]", box).forEach(function (b) {
            b.addEventListener("click", function () {
              review(b.dataset.verReject, "rejected");
            });
          });
        });
      }
      loadVerificationQueue();
      var fmToggle = $("#fm-demo");
      if (fmToggle) fmToggle.addEventListener("change", loadFounderMetrics);
      API.ambassadorQueue().then(function (r) {
        var box = $("#amb-queue");
        if (!box) return;
        if (r.error) {
          box.innerHTML = '<p class="small muted">Could not load: ' +
            esc(L.authErrorMessage(r.error)) + "</p>";
          return;
        }
        var apps = r.data || [];
        box.innerHTML = apps.length ? apps.map(function (a) {
          return '<div class="list-item"><span><strong>' +
            esc(a.display_name) + "</strong>" +
            (a.is_demo ? ' <span class="badge badge--demo">Demo member</span>' : "") +
            " · " + esc(a.campus) + " · <strong>" + esc(a.status) +
            "</strong><br><span class=\"small\">" + esc(a.pitch) +
            "</span></span>" +
            (a.status === "pending"
              ? '<span class="row"><button class="btn btn--primary btn--sm" ' +
                'data-amb-approve="' + esc(a.id) + '">Approve + free Pro</button>' +
                '<button class="btn btn--ghost btn--sm" data-amb-reject="' +
                esc(a.id) + '">Reject</button></span>' : "") +
            "</div>";
        }).join("")
          : '<p class="muted">No ambassador applications yet.</p>';
        $all("[data-amb-approve]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.reviewAmbassador(b.dataset.ambApprove, true).then(function (r2) {
              if (r2.error || r2.data === false)
                toast("Could not approve.", "error");
              else { toast("Ambassador approved — badge + free Pro on.", "success"); vAdmin(); }
            });
          });
        });
        $all("[data-amb-reject]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.reviewAmbassador(b.dataset.ambReject, false).then(function (r2) {
              if (r2.error || r2.data === false)
                toast("Could not reject.", "error");
              else { toast("Application rejected.", "success"); vAdmin(); }
            });
          });
        });
      });
      API.moderationQueue().then(function (mq) {
        var box = $("#mod-queue");
        if (!box) return;
        if (mq.error) {
          box.innerHTML = '<p class="small muted">Could not load: ' +
            esc(L.authErrorMessage(mq.error)) + "</p>";
          return;
        }
        var msgs = mq.data.messages, reports = mq.data.reports;
        box.innerHTML = msgs.length ? msgs.map(function (m) {
          var reps = reports.filter(function (x) {
            return x.message_id === m.id; }).length;
          return '<div class="list-item"><span><strong>' + esc(m.status) +
            "</strong> · " + reps + " report(s) · " +
            new Date(m.created_at).toLocaleString() +
            '<br><span class="small">' + esc(m.body) + "</span></span>" +
            '<span class="row">' +
            (m.status !== "visible"
              ? '<button class="btn btn--soft btn--sm" data-mod="visible" data-id="' +
                esc(m.id) + '">Release</button>' : "") +
            (m.status !== "hidden"
              ? '<button class="btn btn--ghost btn--sm" data-mod="hidden" data-id="' +
                esc(m.id) + '">Keep hidden</button>' : "") +
            "</span></div>";
        }).join("")
          : '<p class="muted">Queue is clear — no held or reported messages.</p>';
        $all("[data-mod]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.moderateMessage(b.dataset.id, b.dataset.mod).then(function (r2) {
              if (r2.error) toast(L.authErrorMessage(r2.error), "error");
              else { toast("Moderation updated.", "success"); vAdmin(); }
            });
          });
        });
      });
    });
  }

  /* ---------- growth engine (v1.17, docs/STRATEGY.md) ----------
     Invite Your Class, referral dashboard, campus ambassadors.
     Points are non-cash recognition for activated referrals only
     (profile + first real action) — never for raw signups. */
  function ambassadorBadge(profile) {
    return profile && profile.is_ambassador
      ? ' <span class="badge badge--pro" title="Campus Ambassador — ' +
        'builds their campus community">' + icon("trophy", 13) +
        "Campus Ambassador</span>" : "";
  }
  function shareUrl(url, title) {
    if (navigator.share) {
      navigator.share({ title: title || "Join my ClassCircle", url: url })
        .catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () {
        toast("Link copied: " + url, "success");
      });
    } else { toast(url); }
  }
  function classInviteUrl(circleCode) {
    var mine = state.profile && state.profile.invite_code;
    return location.origin + location.pathname + "#/" +
      L.classInvitePath(circleCode, mine);
  }
  function copyClassInvite(circleId) {
    API.circleInviteCode(circleId).then(function (r) {
      if (r.error || !r.data) {
        toast("Join the circle first — then you can invite your class.",
          "error");
        return;
      }
      shareUrl(classInviteUrl(r.data), "Join our class on ClassCircle");
    });
  }
  /* A pending Invite Your Class landing survives signup/onboarding:
     once a profile exists we join the circle and record who
     invited them, then land them in the community that waited. */
  function processPendingClassInvite() {
    var pending = localGet("cc-class-invite", null);
    if (!pending || !state.profile) return Promise.resolve(false);
    localSet("cc-class-invite", null);
    var jobs = [];
    if (pending.circle_id)
      jobs.push(API.joinCircle(pending.circle_id, state.profile.id)
        .catch(function () { return null; }));
    if (pending.inviter_id && pending.inviter_id !== state.profile.id)
      jobs.push(API.recordReferral(pending.inviter_id,
        pending.circle_id || null, "invite_your_class")
        .catch(function () { return null; }));
    return Promise.all(jobs).then(function () {
      toast("Welcome — your class community was waiting for you.", "success");
      if (pending.circle_id) go("circle?id=" + pending.circle_id);
      return true;
    });
  }

  function vClassInvite(circleCode, inviterCode) {
    view.innerHTML = skeleton(3);
    API.resolveCircleInvite(circleCode, inviterCode).then(function (r) {
      var c = r.data;
      if (!c) {
        view.innerHTML = '<div class="page">' + emptyState(
          "That class link is old",
          "The community may have moved. Browse circles and find yours.",
          "circles", "Browse circles") + "</div>";
        return;
      }
      localSet("cc-class-invite", {
        circle_id: c.circle_id, inviter_id: c.inviter_id || null
      });
      var subjects = [c.topic, c.college].filter(Boolean).join(" · ");
      var cta = state.session && state.profile
        ? '<button class="btn btn--primary btn--lg btn--glow" id="class-join">' +
          "Join this circle</button>"
        : '<a class="btn btn--primary btn--lg btn--glow" href="#/signup">' +
          "Join free — 2 minutes</a>" +
          '<a class="btn btn--soft btn--lg" href="#/login">Log in</a>';
      view.innerHTML = '<div class="page gate-page">' +
        '<section class="hero hero--v2 reveal"><div class="hero-copy">' +
        '<span class="hero-badge">Invite your class · free forever</span>' +
        '<h1 class="hero-title">' + esc(c.circle_name) +
        ' is <span class="accent">waiting for you</span>.</h1>' +
        '<p class="hero-sub">' +
        (c.inviter_name
          ? "<strong>" + esc(c.inviter_name) + "</strong>" +
            (c.inviter_school ? " (" + esc(c.inviter_school) + ")" : "") +
            " invited you. "
          : "") +
        esc(c.description || "Grow together, learn together, earn together.") +
        "</p>" +
        '<p class="small muted">' + (c.member_count || 0) +
        " member(s) already in" + (subjects ? " · " + esc(subjects) : "") +
        (c.is_sample ? " · sample circle" : "") +
        " · member-only feed · no open DMs</p>" +
        (joined
          ? '<p><button class="btn btn--soft btn--sm" id="circle-invite">' +
            icon("users", 15) + " Invite your class</button></p>" : "") +
        '<div class="row gate-cta">' + cta + "</div>" +
        '<p class="small muted">Free forever: study buddies, circles, ' +
        'tutors, marketplace and Circle AI. Safety and belonging are ' +
        'never paywalled. <a href="#/tour">See how it works</a></p>' +
        "</div></section></div>";
      var join = $("#class-join");
      if (join) join.addEventListener("click", function () {
        processPendingClassInvite();
      });
    });
  }

  function vInvite() {
    if (!requireAuth("invite")) return;
    if (!state.profile) { go("onboarding?next=invite"); return; }
    var me = state.profile;
    view.innerHTML = skeleton(4);
    Promise.all([
      API.myReferralStats(),
      API.myPointsLedger(me.id),
      API.listCircles({ limit: 100 }),
      API.myMemberships(me.id)
    ]).then(function (res) {
      var s = res[0].data || { invited: 0, activated: 0, points: 0 };
      var ledger = res[1].data || [];
      var mine = {};
      (res[3].data || []).forEach(function (m) { mine[m.circle_id] = 1; });
      var myCircles = (res[2].data || []).filter(function (c) {
        return mine[c.id] || c.created_by === me.id; });
      view.innerHTML = '<div class="page">' +
        pageHead("Grow your circle", "Invite your class",
          "ClassCircle gets better with every classmate: more study " +
          "groups, notes, answers and opportunities. One link per " +
          "community — when they join, their circle is already waiting.") +
        '<div class="stat-row">' +
        '<div class="stat"><div class="stat-num">' + (s.invited || 0) +
        '</div><div class="stat-label">joined from your invites</div></div>' +
        '<div class="stat"><div class="stat-num">' + (s.activated || 0) +
        '</div><div class="stat-label">activated (first real action)</div></div>' +
        '<div class="stat"><div class="stat-num">' + (s.points || 0) +
        '</div><div class="stat-label">circle points</div></div>' +
        "</div>" +
        '<section class="widget"><h2 class="widget-title">' +
        icon("link", 20) + ' Your personal invite link</h2>' +
        '<p class="small muted">' + esc(inviteLink()) + "</p>" +
        '<button class="btn btn--primary" id="inv-personal">' +
        "Copy / share invite</button>" +
        '<p class="small muted">You earn ' +
        L.GROWTH.pointsPerActivatedReferral +
        " points when a friend activates — profile plus a first real " +
        "action, not a bare signup. Points unlock badges now and Pro " +
        "trial days when payments launch. Never cash, never spam.</p>" +
        "</section>" +
        '<section class="widget"><h2 class="widget-title">' +
        icon("users", 20) + ' Invite your class, course or circle</h2>' +
        (myCircles.length ? myCircles.map(function (c) {
          return '<div class="list-item"><span><strong>' + esc(c.name) +
            "</strong><br><span class=\"small muted\">" +
            (c.member_count || 0) + " member(s)" +
            (c.college ? " · " + esc(c.college) : "") +
            (c.topic ? " · " + esc(c.topic) : "") +
            '</span></span><button class="btn btn--soft btn--sm" ' +
            'data-class-invite="' + esc(c.id) + '">' +
            "Copy class link</button></div>";
        }).join("")
          : '<p class="muted">Join or create a circle first — then ' +
            'its link invites your whole class.</p>' +
            '<a class="btn btn--primary btn--sm" href="#/circles">' +
            "Browse circles</a>") +
        "</section>" +
        '<section class="widget"><h2 class="widget-title">' +
        icon("trophy", 20) + ' Points ledger</h2>' +
        (ledger.length ? ledger.map(function (row) {
          return '<div class="list-item"><span>' +
            (row.kind === "ambassador_approved"
              ? "Campus Ambassador approved" : "Friend activated") +
            '<br><span class="small muted">' +
            esc(String(row.created_at || "").slice(0, 10)) +
            "</span></span><strong>+" + row.points + "</strong></div>";
        }).join("")
          : '<p class="muted">No points yet — your first activated ' +
            "friend earns " + L.GROWTH.pointsPerActivatedReferral +
            ".</p>") +
        "</section>" +
        '<section class="widget"><h2 class="widget-title">' +
        icon("school", 20) + ' Lead your campus</h2>' +
        "<p>Campus Ambassadors build their school or college " +
        "community and get free founding Pro, a badge and " +
        L.GROWTH.pointsPerAmbassador + " points.</p>" +
        '<a class="btn btn--soft" href="#/ambassador">' +
        (me.is_ambassador ? "Your ambassador dashboard"
                          : "Become a Campus Ambassador") + "</a></section>" +
        "</div>";
      $("#inv-personal").addEventListener("click", copyInvite);
      $all("[data-class-invite]").forEach(function (b) {
        b.addEventListener("click", function () {
          copyClassInvite(b.dataset.classInvite);
        });
      });
    });
  }

  function vAmbassador() {
    if (!requireAuth("ambassador")) return;
    if (!state.profile) { go("onboarding?next=ambassador"); return; }
    var me = state.profile;
    view.innerHTML = skeleton(3);
    Promise.all([
      API.myAmbassadorApplication(me.id),
      API.myReferralStats()
    ]).then(function (res) {
      var app = res[0].data;
      var s = res[1].data || { invited: 0, activated: 0, points: 0 };
      var elig = L.ambassadorEligible(me);
      var statusHtml = "";
      if (me.is_ambassador) {
        statusHtml = '<div class="banner banner--info"><strong>' +
          "You are a Campus Ambassador.</strong> Free founding Pro is " +
          "on your account, your badge shows on your profile, and " +
          "your invites below measure real activated students — " +
          "not bare signups.</div>";
      } else if (app && app.status === "pending") {
        statusHtml = '<div class="banner banner--info"><strong>' +
          "Application received.</strong> The maintainer reviews " +
          "ambassadors by hand — you will see the badge here when " +
          "approved.</div>";
      } else if (app && app.status === "rejected") {
        statusHtml = '<div class="banner banner--info"><strong>' +
          "Not this time.</strong> Strengthen the plan and apply " +
          "again — building your circle first is the best proof.</div>";
      }
      var formHtml = me.is_ambassador ? "" :
        (!elig.ok
          ? '<p class="muted">' + esc(elig.reason) + "</p>"
          : '<form class="card form-card" id="amb-form">' +
            '<div class="field"><label class="label" for="amb-campus">' +
            "Your school or college</label>" +
            '<input class="input" id="amb-campus" maxlength="160" ' +
            'value="' + esc((app && app.campus) || me.school || "") +
            '" placeholder="Georgia State University"></div>' +
            '<div class="field"><label class="label" for="amb-pitch">' +
            "Your plan</label>" +
            '<textarea class="textarea" id="amb-pitch" rows="3" ' +
            'maxlength="1000" placeholder="I will start our Class of ' +
            '2029 circle, invite my calculus class, and host a weekly ' +
            'study room.">' + esc((app && app.pitch) || "") +
            "</textarea></div>" +
            '<div class="field-error hidden" id="amb-err" role="alert"></div>' +
            '<button class="btn btn--primary btn--block" type="submit">' +
            (app ? "Update application" : "Apply to be an ambassador") +
            "</button>" +
            '<p class="small muted">Adults only. Approved ambassadors ' +
            "get free founding Pro, a profile badge and " +
            L.GROWTH.pointsPerAmbassador + " circle points.</p></form>");
      view.innerHTML = '<div class="page">' +
        pageHead("Campus Ambassadors", "Build the circle at your campus",
          "Introduce ClassCircle to your school or college, start " +
          "class communities, organize study groups and bring real " +
          "students in. We measure activated referrals, not signups.") +
        statusHtml +
        '<div class="stat-row">' +
        '<div class="stat"><div class="stat-num">' + (s.invited || 0) +
        '</div><div class="stat-label">joined from your invites</div></div>' +
        '<div class="stat"><div class="stat-num">' + (s.activated || 0) +
        '</div><div class="stat-label">activated referrals</div></div>' +
        '<div class="stat"><div class="stat-num">' + (s.points || 0) +
        '</div><div class="stat-label">circle points</div></div></div>' +
        '<section class="grid grid--3">' +
        '<article class="card"><h3 class="card-title">' +
        icon("sparkles", 20) + ' Free founding Pro</h3>' +
        '<p class="muted">The full Pro tier while you lead your ' +
        "campus — no card, no checkout.</p></article>" +
        '<article class="card"><h3 class="card-title">' +
        icon("trophy", 20) + ' Badge + recognition</h3>' +
        '<p class="muted">A Campus Ambassador badge on your profile ' +
        "and leadership worth putting on a resume.</p></article>" +
        '<article class="card"><h3 class="card-title">' +
        icon("users", 20) + ' A community that lasts</h3>' +
        '<p class="muted">Class, course and college circles that ' +
        "keep helping students after you graduate.</p></article>" +
        "</section>" + formHtml +
        '<p class="small muted"><a href="#/invite">Your invite ' +
        "dashboard</a> · <a href=\"#/circles\">Start a circle</a></p></div>";
      var form = $("#amb-form");
      if (form) form.addEventListener("submit", function (e) {
        e.preventDefault();
        var input = { campus: $("#amb-campus").value,
                      pitch: $("#amb-pitch").value };
        var v = L.validateAmbassadorApplication(input);
        var err = $("#amb-err");
        if (!v.ok) {
          err.textContent = Object.keys(v.errors).map(function (k) {
            return v.errors[k]; }).join(" ");
          err.classList.remove("hidden"); return;
        }
        API.applyAmbassador(input.campus.trim(), input.pitch.trim())
          .then(function (r) {
            if (r.error || r.data === false)
              toast("Could not apply — ambassadors must be 18+.", "error");
            else { toast("Application sent.", "success"); vAmbassador(); }
          });
      });
    });
  }

  /* ---------- pricing & signup wall (v1.7 freemium) ---------- */
  /* ---------- Academic Hub (v1.18, pillar 1) ----------
     Assignments/homework/projects, timetable, grades/GPA,
     attendance, syllabus topics, progress report. Real rows from
     academic_* tables (owner-only); persona labels only — a high
     schooler's homework and a college student's assignments are
     the same system. Own records are never paywalled. */
  var ACADEMIC_TABS = [
    { id: "work", icon: "clipboard-list" },
    { id: "projects", icon: "users", label: "Projects" },
    { id: "timetable", icon: "calendar" },
    { id: "grades", icon: "bar-chart" },
    { id: "attendance", icon: "check-circle", label: "Attendance" },
    { id: "topics", icon: "book-open", label: "Syllabus" },
    { id: "report", icon: "trending-up", label: "Report" }
  ];
  function fmtDue(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleDateString(undefined,
      { weekday: "short", month: "short", day: "numeric" }) + " · " +
      d.toLocaleTimeString(undefined,
        { hour: "numeric", minute: "2-digit" });
  }
  function fmtTime(t) {
    var parts = String(t || "").split(":");
    if (parts.length < 2) return String(t || "");
    var h = Number(parts[0]), m = parts[1];
    var suffix = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return h + ":" + m + " " + suffix;
  }
  function toLocalInput(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" +
      pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function statusLabel(status) {
    return { not_started: "Not started", in_progress: "In progress",
      submitted: "Submitted", graded: "Graded" }[status] || status;
  }
  function progressBar(pct, label) {
    var w = pct == null ? 0 : Math.max(0, Math.min(100, pct));
    return '<div class="progress" role="img" aria-label="' +
      esc(label || (w + "%")) + '"><div class="progress-bar" style="--w:' +
      w + '%"></div></div>';
  }

  function vAcademic(params) {
    params = params || {};
    if (!state.profile) {
      view.innerHTML = '<div class="page">' +
        pageHead("Academic Hub", "Your studies, one calm place",
          "Finish your profile first so your homework, timetable, " +
          "grades and attendance have a home.") +
        '<a class="btn btn--primary" href="#/onboarding">Finish profile</a></div>';
      return;
    }
    var labels = L.academicLabels(state.profile);
    var tab = ACADEMIC_TABS.some(function (t) { return t.id === params.tab; })
      ? params.tab : "work";
    view.innerHTML = skeleton(3);
    var uid = state.profile.id;
    Promise.all([
      API.myAssignments(uid), API.myClasses(uid), API.myGrades(uid),
      API.myAttendance(uid), API.myTopics(uid), API.myExams(uid),
      API.myCheckins(uid)
    ]).then(function (res) {
      var data = {
        assignments: res[0].data || [], classes: res[1].data || [],
        grades: res[2].data || [], attendance: res[3].data || [],
        topics: res[4].data || [], exams: res[5].data || [],
        streak: L.studyStreak(res[6].data || [])
      };
      var failed = res.some(function (r) { return r.error; });
      renderAcademic(tab, labels, data, failed);
    }).catch(function () {
      view.innerHTML = '<div class="page">' +
        pageHead("Academic Hub", "Could not load just now",
          "Your records are safe — try again in a moment.") +
        '<a class="btn btn--primary" href="#/academic">Try again</a></div>';
    });
  }

  function renderAcademic(tab, labels, data, failed) {
    var stats = L.assignmentStats(data.assignments);
    var g = L.gpa(data.grades);
    var att = L.attendanceSummary(data.attendance);
    var tabLabel = function (t) {
      return t.label || (t.id === "work" ? labels.work
        : t.id === "timetable" ? labels.timetable
        : t.id === "grades" ? labels.grades : t.id);
    };
    var body = { work: academicWorkHtml, projects: academicProjectsHtml,
      timetable: academicTimetableHtml, grades: academicGradesHtml,
      attendance: academicAttendanceHtml, topics: academicTopicsHtml,
      report: academicReportHtml }[tab](labels, data);
    view.innerHTML = '<div class="page">' +
      pageHead("Academic Hub · Learn",
        labels.work + ", " + labels.timetable.toLowerCase() +
          ", grades — one place",
        "Your own records, private to you. " +
          (L.personaOf(state.profile) === "high_school"
            ? "Homework, classes, grades and topics for school."
            : "Assignments, classes, GPA and attendance for your courses.") +
          " Nothing here is ranked, compared or sold.") +
      (failed ? '<div class="banner banner--warn">' + icon("alert-circle", 16) +
        ' Some records could not load — what you see may be incomplete.</div>' : "") +
      '<div class="stat-row academic-stats">' +
      '<div class="stat"><div class="stat-num">' + stats.open + '</div>' +
      '<div class="stat-label">Open ' + esc(labels.work.toLowerCase()) + '</div></div>' +
      '<div class="stat"><div class="stat-num' +
        (stats.overdue ? ' stat-num--danger' : '') + '">' + stats.overdue + '</div>' +
      '<div class="stat-label">Overdue</div></div>' +
      '<div class="stat"><div class="stat-num">' +
        (g ? g.gpa.toFixed(2) : "—") + '</div>' +
      '<div class="stat-label">GPA (4.0 scale)</div></div>' +
      '<div class="stat"><div class="stat-num">' +
        (att.overallPct == null ? "—" : att.overallPct + "%") + '</div>' +
      '<div class="stat-label">Attendance</div></div></div>' +
      '<nav class="segmented academic-tabs" aria-label="Academic Hub sections">' +
      ACADEMIC_TABS.map(function (t) {
        return '<a href="#/academic?tab=' + t.id + '"' +
          (t.id === tab ? ' class="active" aria-current="page"' : "") + '>' +
          icon(t.icon, 15) + "<span>" + esc(tabLabel(t)) + "</span></a>";
      }).join("") + "</nav>" +
      body + "</div>";
    wireAcademic(tab, labels, data);
  }

  function subjectOptions(data) {
    var seen = {};
    (state.profile.subjects || []).forEach(function (s) { seen[s] = 1; });
    data.assignments.forEach(function (a) { seen[a.subject] = 1; });
    data.classes.forEach(function (c) { seen[c.course] = 1; });
    data.grades.forEach(function (gr) { seen[gr.course] = 1; });
    return Object.keys(seen).sort();
  }
  function datalist(id, values) {
    return '<datalist id="' + id + '">' + values.map(function (v) {
      return '<option value="' + esc(v) + '">';
    }).join("") + "</datalist>";
  }
  function assignmentRow(a, labels) {
    var prog = L.subtaskProgress(a.subtasks);
    var overdue = !L.assignmentDone(a) && Date.parse(a.due_at) < Date.now();
    return '<article class="card academic-row" data-assignment="' + a.id + '">' +
      '<div class="row row--between"><div><strong>' + esc(a.title) + "</strong>" +
      ' <span class="badge">' + esc(a.subject) + "</span>" +
      (a.kind === "project" ? ' <span class="badge badge--pending">Project</span>' : "") +
      (a.priority === "high" ? ' <span class="badge badge--sample">High priority</span>' : "") +
      '</div><span class="small ' + (overdue ? "due--overdue" : "muted") + '">' +
      icon("clock", 14) + " " + (overdue ? "Overdue · " : "Due ") +
      esc(fmtDue(a.due_at)) + "</span></div>" +
      (a.group_members ? '<p class="small muted">' + icon("users", 14) +
        " With " + esc(a.group_members) + "</p>" : "") +
      (a.notes ? '<p class="small muted">' + esc(a.notes) + "</p>" : "") +
      (prog.total ? '<div class="academic-subtasks">' +
        L.normalizeSubtasks(a.subtasks).map(function (s, i) {
          return '<label class="check-row"><input type="checkbox" data-subtask="' +
            i + '"' + (s.done ? " checked" : "") + '> <span' +
            (s.done ? ' class="goal-done"' : "") + ">" + esc(s.label) +
            "</span></label>";
        }).join("") +
        '<p class="small muted">' + prog.done + " of " + prog.total +
        " milestones done</p>" + progressBar(prog.pct) + "</div>" : "") +
      '<div class="row academic-actions">' +
      '<label class="small muted">Status <select class="select select--sm" data-status>' +
      L.ACADEMIC_STATUSES.map(function (s) {
        return '<option value="' + s + '"' +
          (a.status === s ? " selected" : "") + ">" + statusLabel(s) + "</option>";
      }).join("") + "</select></label>" +
      '<button class="btn btn--soft btn--sm" type="button" data-edit>Edit</button>' +
      '<button class="btn btn--ghost btn--sm" type="button" data-delete>Delete</button>' +
      "</div></article>";
  }
  function assignmentFormHtml(labels, data, kind) {
    var isProject = kind === "project";
    return '<form class="card form-card" id="assignment-form">' +
      '<h3 class="card-title">' + icon(isProject ? "users" : "clipboard-list", 20) +
      ' <span id="assignment-form-title">Add ' +
      (isProject ? "a project" : labels.workSingular) + "</span></h3>" +
      '<input type="hidden" id="a-id">' +
      '<div class="grid grid--3">' +
      '<div class="field"><label class="label" for="a-subject">' + labels.subject +
      '</label><input class="input" id="a-subject" required maxlength="80" list="subject-list" placeholder="' +
      (labels.subject === "Subject" ? "Mathematics" : "CS 1301") + '"></div>' +
      '<div class="field"><label class="label" for="a-title">Title</label>' +
      '<input class="input" id="a-title" required maxlength="160" placeholder="' +
      (isProject ? "Group presentation" : "Problem set 4") + '"></div>' +
      '<div class="field"><label class="label" for="a-due">Due</label>' +
      '<input class="input" id="a-due" type="datetime-local" required></div>' +
      (isProject ? "" :
      '<div class="field"><label class="label" for="a-kind">Type</label>' +
      '<select class="select" id="a-kind">' +
      '<option value="homework">Homework</option>' +
      '<option value="assignment">Assignment</option>' +
      '<option value="project">Project</option></select></div>') +
      '<div class="field"><label class="label" for="a-priority">Priority</label>' +
      '<select class="select" id="a-priority">' +
      '<option value="low">Low</option><option value="normal" selected>Normal</option>' +
      '<option value="high">High</option></select></div>' +
      '<div class="field"><label class="label" for="a-status">Status</label>' +
      '<select class="select" id="a-status">' +
      L.ACADEMIC_STATUSES.map(function (s) {
        return '<option value="' + s + '">' + statusLabel(s) + "</option>";
      }).join("") + "</select></div>" +
      (isProject ?
      '<div class="field"><label class="label" for="a-members">Group members (names)</label>' +
      '<input class="input" id="a-members" maxlength="300" placeholder="Maya, Jordan, Priya"></div>' +
      '<div class="field"><label class="label" for="a-subtasks">Milestones (one per line)</label>' +
      '<textarea class="textarea textarea--sm" id="a-subtasks" placeholder="Research&#10;Draft&#10;Slides&#10;Rehearse"></textarea></div>'
      : "") +
      '<div class="field"><label class="label" for="a-notes">Notes</label>' +
      '<input class="input" id="a-notes" maxlength="1000" placeholder="Chapter, page, what to hand in…"></div>' +
      '<div class="field"><label class="label">&nbsp;</label>' +
      '<button class="btn btn--primary btn--block" type="submit" id="a-submit">Save</button></div>' +
      "</div>" + datalist("subject-list", subjectOptions(data)) + "</form>";
  }
  function groupedWorkHtml(items, labels) {
    var groups = L.groupAssignments(items);
    var sections = [
      ["overdue", "Overdue"], ["today", "Due today"],
      ["week", "This week"], ["later", "Later"], ["done", "Done"]
    ];
    var html = sections.map(function (pair) {
      var list = groups[pair[0]];
      if (!list.length) return "";
      return '<section class="section"><div class="section-head"><h2>' +
        pair[1] + ' <span class="chip-count">' + list.length + "</span></h2></div>" +
        list.map(function (a) { return assignmentRow(a, labels); }).join("") +
        "</section>";
    }).join("");
    return html || emptyState("Nothing here yet",
      "Add your first item above — due dates, priority and status " +
      "keep the week calm and visible.");
  }
  function academicWorkHtml(labels, data) {
    var items = data.assignments.filter(function (a) {
      return a.kind !== "project";
    });
    return assignmentFormHtml(labels, data, "work") +
      groupedWorkHtml(items, labels);
  }
  function academicProjectsHtml(labels, data) {
    var items = data.assignments.filter(function (a) {
      return a.kind === "project";
    });
    return '<p class="muted">Group projects with milestones and deadlines. ' +
      "Member names are just text you type — no contact details, no " +
      "messaging is created.</p>" +
      assignmentFormHtml(labels, data, "project") +
      groupedWorkHtml(items, labels);
  }

  function academicTimetableHtml(labels, data) {
    var today = L.classesToday(data.classes);
    var week = L.timetableByDay(data.classes);
    function slotRow(c) {
      return '<div class="list-item" data-class="' + c.id + '">' +
        '<span class="icon-line">' + icon("clock", 15) + "<strong>" +
        esc(fmtTime(c.start_time)) + "–" + esc(fmtTime(c.end_time)) +
        "</strong> " + esc(c.course) + "</span>" +
        '<span class="small muted">' +
        esc([c.location, c.instructor].filter(Boolean).join(" · ")) + "</span>" +
        '<span class="row"><button class="btn btn--soft btn--sm" type="button" data-edit-class>Edit</button>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-delete-class>Delete</button></span></div>';
    }
    return '<section class="card"><h3 class="card-title">' + icon("calendar", 20) +
      " Today (" + L.DAY_NAMES[new Date().getDay()] + ")</h3>" +
      (today.length ? today.map(slotRow).join("")
        : '<p class="muted">No classes today. Add your weekly schedule below and ' +
          "My Day will show each day's classes.</p>") + "</section>" +
      '<form class="card form-card" id="class-form">' +
      '<h3 class="card-title">' + icon("school", 20) +
      ' <span id="class-form-title">Add a class</span></h3>' +
      '<input type="hidden" id="c-id"><div class="grid grid--3">' +
      '<div class="field"><label class="label" for="c-course">' + labels.subject +
      '</label><input class="input" id="c-course" required maxlength="80" list="subject-list"></div>' +
      '<div class="field"><label class="label" for="c-day">Day</label>' +
      '<select class="select" id="c-day">' +
      [1, 2, 3, 4, 5, 6, 0].map(function (d) {
        return '<option value="' + d + '">' + L.DAY_NAMES[d] + "</option>";
      }).join("") + "</select></div>" +
      '<div class="field"><label class="label" for="c-start">Start</label>' +
      '<input class="input" id="c-start" type="time" required></div>' +
      '<div class="field"><label class="label" for="c-end">End</label>' +
      '<input class="input" id="c-end" type="time" required></div>' +
      '<div class="field"><label class="label" for="c-location">Location</label>' +
      '<input class="input" id="c-location" maxlength="120" placeholder="Room 204"></div>' +
      '<div class="field"><label class="label" for="c-instructor">' + labels.teacher +
      '</label><input class="input" id="c-instructor" maxlength="80"></div>' +
      '<div class="field"><label class="label">&nbsp;</label>' +
      '<button class="btn btn--primary btn--block" type="submit">Save class</button></div>' +
      "</div>" + datalist("subject-list", subjectOptions(data)) + "</form>" +
      '<div class="grid grid--2 timetable-grid">' +
      week.filter(function (d) { return d.slots.length; }).map(function (d) {
        return '<section class="card"><h3 class="card-title">' + d.name +
          "</h3>" + d.slots.map(slotRow).join("") + "</section>";
      }).join("") + "</div>";
  }

  function academicGradesHtml(labels, data) {
    var g = L.gpa(data.grades);
    var courses = L.courseGrades(data.grades);
    var letters = Object.keys(L.GRADE_POINTS);
    return '<section class="card"><h3 class="card-title">' + icon("bar-chart", 20) +
      " Your GPA</h3>" +
      (g ? '<p class="academic-big">' + g.gpa.toFixed(2) +
        ' <span class="small muted">on a 4.0 scale · ' + g.courses +
        " course(s) · " + g.credits + " credits</span></p>" +
        '<p class="small muted">Credit-weighted from the grades below. ' +
        "Your school may weight differently — this is a clear guide, " +
        "not an official transcript.</p>"
        : '<p class="muted">Add grades below and your GPA appears here.</p>') +
      "</section>" +
      '<div class="grid grid--2">' + courses.map(function (c) {
        return '<article class="card"><div class="row row--between">' +
          "<strong>" + esc(c.course) + "</strong>" +
          '<span class="badge badge--verified">' +
          (c.letter || "—") + (c.percent != null ? " · " + c.percent + "%" : "") +
          "</span></div>" +
          '<p class="small muted">' + c.credits + " credits" +
          (c.possible ? " · " + c.earned + " of " + c.possible + " points" : "") +
          "</p>" + progressBar(c.percent, c.course + " " + c.percent + "%") +
          c.items.map(function (item) {
            var p = L.gradePercent(item);
            return '<div class="list-item" data-grade="' + item.id + '">' +
              "<span>" + esc(item.title || "Grade") +
              ' <span class="small muted">' + esc(String(item.graded_on || "")) +
              "</span></span><span><strong>" +
              (p == null ? "—" : p + "%") + "</strong> " +
              '<button class="btn btn--ghost btn--sm" type="button" data-delete-grade>Delete</button></span></div>';
          }).join("") + "</article>";
      }).join("") + "</div>" +
      '<form class="card form-card" id="grade-form">' +
      '<h3 class="card-title">' + icon("pen-line", 20) + " Add a grade</h3>" +
      '<div class="grid grid--3">' +
      '<div class="field"><label class="label" for="g-course">' + labels.subject +
      '</label><input class="input" id="g-course" required maxlength="80" list="subject-list"></div>' +
      '<div class="field"><label class="label" for="g-title">What was it?</label>' +
      '<input class="input" id="g-title" maxlength="120" placeholder="Midterm, Quiz 2, Final…"></div>' +
      '<div class="field"><label class="label" for="g-date">Date</label>' +
      '<input class="input" id="g-date" type="date" value="' +
      new Date().toISOString().slice(0, 10) + '"></div>' +
      '<div class="field"><label class="label" for="g-percent">Percent</label>' +
      '<input class="input" id="g-percent" type="number" min="0" max="110" step="0.1" placeholder="88"></div>' +
      '<div class="field"><label class="label" for="g-earned">Points earned</label>' +
      '<input class="input" id="g-earned" type="number" min="0" step="0.5" placeholder="44"></div>' +
      '<div class="field"><label class="label" for="g-possible">Points possible</label>' +
      '<input class="input" id="g-possible" type="number" min="0" step="0.5" placeholder="50"></div>' +
      '<div class="field"><label class="label" for="g-letter">Letter (optional)</label>' +
      '<select class="select" id="g-letter"><option value="">—</option>' +
      letters.map(function (l) {
        return '<option value="' + l + '">' + l + "</option>";
      }).join("") + "</select></div>" +
      '<div class="field"><label class="label" for="g-credits">Course credits</label>' +
      '<input class="input" id="g-credits" type="number" min="0.5" max="12" step="0.5" value="3"></div>' +
      '<div class="field"><label class="label">&nbsp;</label>' +
      '<button class="btn btn--primary btn--block" type="submit">Save grade</button></div>' +
      '</div><p class="small muted">Percent, points, or a letter — any one works. ' +
      "Points make the what-if forecast exact.</p>" +
      datalist("subject-list", subjectOptions(data)) + "</form>" +
      '<form class="card form-card" id="forecast-form">' +
      '<h3 class="card-title">' + icon("target", 20) +
      " What do I need? (forecast)</h3>" +
      '<div class="grid grid--4">' +
      '<div class="field"><label class="label" for="f-earned">Points earned so far</label>' +
      '<input class="input" id="f-earned" type="number" min="0" step="0.5" required></div>' +
      '<div class="field"><label class="label" for="f-possible">Points possible so far</label>' +
      '<input class="input" id="f-possible" type="number" min="0" step="0.5" required></div>' +
      '<div class="field"><label class="label" for="f-remaining">Points still to come</label>' +
      '<input class="input" id="f-remaining" type="number" min="0" step="0.5" required></div>' +
      '<div class="field"><label class="label" for="f-target">Target final percent</label>' +
      '<input class="input" id="f-target" type="number" min="0" max="110" step="1" value="90" required></div>' +
      '</div><div class="row"><button class="btn btn--primary" type="submit">Calculate</button>' +
      (courses.length ? '<span class="small muted">Prefill from a course:</span>' +
        courses.filter(function (c) { return c.possible > 0; }).map(function (c) {
          return '<button class="btn btn--soft btn--sm" type="button" data-prefill="' +
            esc(c.course) + '">' + esc(c.course) + "</button>";
        }).join("") : "") +
      '</div><p id="forecast-result" class="academic-forecast" aria-live="polite"></p></form>';
  }

  function academicAttendanceHtml(labels, data) {
    var att = L.attendanceSummary(data.attendance);
    var recent = data.attendance.slice(0, 20);
    return (att.warnings.length
      ? '<div class="banner banner--warn">' + icon("alert-circle", 16) +
        "<span><strong>Attendance below " + L.ATTENDANCE_WARN_PCT +
        "%:</strong> " + esc(att.warnings.join(", ")) +
        ". Many schools set a floor near there — check your school's " +
        "rule, and see below how many attended classes bring you back.</span></div>"
      : "") +
      '<div class="grid grid--2">' + att.courses.map(function (c) {
        return '<article class="card"><div class="row row--between">' +
          "<strong>" + esc(c.course) + "</strong>" +
          '<span class="badge ' + (c.warning ? "badge--sample" : "badge--verified") +
          '">' + c.pct + "%</span></div>" +
          progressBar(c.pct, c.course + " attendance " + c.pct + "%") +
          '<p class="small muted">' + c.present + " present · " + c.late +
          " late · " + c.absent + " absent (" + c.total + " marked)" +
          (c.warning ? " · attend the next " + c.classesToRecover +
            " class(es) in a row to reach " + L.ATTENDANCE_WARN_PCT + "%" : "") +
          "</p></article>";
      }).join("") + "</div>" +
      (att.courses.length ? "" : emptyState("No attendance marked yet",
        "Mark each class day below — your percent and early warning " +
        "appear here.")) +
      '<form class="card form-card" id="attendance-form">' +
      '<h3 class="card-title">' + icon("check-circle", 20) + " Mark attendance</h3>" +
      '<div class="grid grid--4">' +
      '<div class="field"><label class="label" for="at-course">' + labels.subject +
      '</label><input class="input" id="at-course" required maxlength="80" list="subject-list"></div>' +
      '<div class="field"><label class="label" for="at-day">Day</label>' +
      '<input class="input" id="at-day" type="date" required value="' +
      new Date().toISOString().slice(0, 10) + '"></div>' +
      '<div class="field"><label class="label" for="at-status">Status</label>' +
      '<select class="select" id="at-status">' +
      '<option value="present">Present</option><option value="late">Late</option>' +
      '<option value="absent">Absent</option></select></div>' +
      '<div class="field"><label class="label">&nbsp;</label>' +
      '<button class="btn btn--primary btn--block" type="submit">Save mark</button></div>' +
      '</div><p class="small muted">One mark per ' +
      labels.subject.toLowerCase() + " per day — saving again updates it. " +
      "Late counts as attended.</p>" +
      datalist("subject-list", subjectOptions(data)) + "</form>" +
      (recent.length ? '<section class="card"><h3 class="card-title">Recent marks</h3>' +
        recent.map(function (r) {
          return '<div class="list-item" data-attendance="' + r.id + '">' +
            "<span><strong>" + esc(r.course) + '</strong> <span class="small muted">' +
            esc(String(r.day)) + "</span></span>" +
            '<span><span class="badge">' + esc(r.status) + "</span> " +
            '<button class="btn btn--ghost btn--sm" type="button" data-delete-attendance>Delete</button></span></div>';
        }).join("") + "</section>" : "");
  }

  function academicTopicsHtml(labels, data) {
    var prog = L.topicProgress(data.topics);
    var confLabel = { not_started: "Not started", learning: "Learning",
      confident: "Confident" };
    return '<p class="muted">Your syllabus, topic by topic. Mark honest ' +
      "confidence — learning counts half, confident counts full. " +
      "Weak topics are where a study buddy or tutor helps most.</p>" +
      '<form class="card form-card" id="topic-form">' +
      '<h3 class="card-title">' + icon("book-open", 20) + " Add topics</h3>" +
      '<div class="grid grid--3">' +
      '<div class="field"><label class="label" for="t-subject">' + labels.subject +
      '</label><input class="input" id="t-subject" required maxlength="80" list="subject-list"></div>' +
      '<div class="field"><label class="label" for="t-topics">Topics (one per line)</label>' +
      '<textarea class="textarea textarea--sm" id="t-topics" required ' +
      'placeholder="Limits&#10;Derivatives&#10;Integrals"></textarea></div>' +
      '<div class="field"><label class="label" for="t-confidence">Confidence</label>' +
      '<select class="select" id="t-confidence">' +
      L.TOPIC_CONFIDENCE.map(function (c) {
        return '<option value="' + c + '">' + confLabel[c] + "</option>";
      }).join("") + "</select>" +
      '<button class="btn btn--primary btn--block" type="submit">Add topics</button></div>' +
      "</div>" + datalist("subject-list", subjectOptions(data)) + "</form>" +
      (prog.subjects.length ? prog.subjects.map(function (s) {
        return '<section class="card"><div class="row row--between">' +
          "<strong>" + esc(s.subject) + "</strong>" +
          '<span class="badge badge--verified">' + s.pct + "%</span></div>" +
          progressBar(s.pct, s.subject + " topic progress " + s.pct + "%") +
          '<p class="small muted">' + s.confident + " confident · " +
          s.learning + " learning · " + s.not_started + " not started</p>" +
          s.topics.map(function (t) {
            return '<div class="list-item" data-topic="' + t.id + '">' +
              "<span>" + esc(t.topic) + "</span>" +
              '<span class="row"><label class="sr-only" for="conf-' + t.id +
              '">Confidence for ' + esc(t.topic) + "</label>" +
              '<select class="select select--sm" id="conf-' + t.id + '" data-confidence>' +
              L.TOPIC_CONFIDENCE.map(function (c) {
                return '<option value="' + c + '"' +
                  (t.confidence === c ? " selected" : "") + ">" +
                  confLabel[c] + "</option>";
              }).join("") + "</select>" +
              '<button class="btn btn--ghost btn--sm" type="button" data-delete-topic>Delete</button></span></div>';
          }).join("") + "</section>";
      }).join("") : emptyState("No syllabus topics yet",
        "Paste your syllabus topics above, one per line, and track " +
        "confidence as you learn."));
  }

  function academicReportHtml(labels, data) {
    var report = L.academicReport({
      assignments: data.assignments, grades: data.grades,
      attendance: data.attendance, topics: data.topics,
      streak: data.streak
    });
    var att = L.attendanceSummary(data.attendance);
    var topics = L.topicProgress(data.topics);
    var nextExam = data.exams.filter(function (e) {
      return L.daysUntil(e.exam_date) >= 0;
    }).sort(function (a, b) {
      return String(a.exam_date).localeCompare(String(b.exam_date));
    })[0];
    function statCard(iconName, value, label) {
      return '<div class="stat"><div class="stat-num">' + value + "</div>" +
        '<div class="stat-label">' + icon(iconName, 14) + " " + label + "</div></div>";
    }
    var trend = report.trend;
    var chart = trend.length >= 2
      ? '<div class="academic-chart" role="img" aria-label="Grade trend: ' +
        trend.map(function (t) {
          return t.course + " " + t.percent + "% on " + t.date;
        }).join("; ") + '">' +
        trend.map(function (t) {
          return '<div class="academic-chart-col" title="' +
            esc(t.course + " · " + t.date + " · " + t.percent + "%") +
            '"><div class="academic-chart-bar" style="height:' +
            Math.max(4, Math.min(100, t.percent)) + '%"></div>' +
            '<span class="academic-chart-label">' + t.percent + "%</span></div>";
        }).join("") + "</div>" +
        '<p class="small muted">' +
        (report.trendDelta == null ? "More grades will show a trend."
          : report.trendDelta > 0
            ? "Recent grades average " + report.trendDelta +
              " points higher than earlier ones. Keep going."
            : report.trendDelta < 0
              ? "Recent grades average " + Math.abs(report.trendDelta) +
                " points lower than earlier ones — a good moment for a " +
                "study buddy, tutor, or office hours."
              : "Recent grades match your earlier average.") + "</p>"
      : '<p class="muted">Add at least two grades to see your trend.</p>';
    function barRows(rows) {
      return rows.length ? rows.map(function (r) {
        return '<div class="academic-bar-row"><span>' + esc(r.name) +
          "</span>" + progressBar(r.pct, r.name + " " + r.pct + "%") +
          "<strong>" + (r.pct == null ? "—" : r.pct + "%") + "</strong></div>";
      }).join("") : '<p class="muted">Nothing recorded yet.</p>';
    }
    return '<p class="muted">One honest summary of your term — several ' +
      "signals, never one number for your worth.</p>" +
      '<div class="stat-row academic-stats">' +
      statCard("check-circle",
        report.completionPct == null ? "—" : report.completionPct + "%",
        labels.work + " completed") +
      statCard("bar-chart", report.gpa == null ? "—" : report.gpa.toFixed(2),
        "GPA (4.0)") +
      statCard("calendar",
        report.attendancePct == null ? "—" : report.attendancePct + "%",
        "Attendance") +
      statCard("book-open",
        report.topicPct == null ? "—" : report.topicPct + "%",
        "Syllabus confidence") +
      statCard("flame",
        report.streak && report.streak.current ? report.streak.current : 0,
        "Day study streak") +
      "</div>" +
      '<div class="grid grid--2">' +
      '<section class="card"><h3 class="card-title">' + icon("trending-up", 20) +
      " Grade trend</h3>" + chart + "</section>" +
      '<section class="card"><h3 class="card-title">' + icon("target", 20) +
      " Right now</h3>" +
      '<div class="list-item"><span>Open ' + esc(labels.work.toLowerCase()) +
      "</span><strong>" + report.openWork + "</strong></div>" +
      '<div class="list-item"><span>Overdue</span><strong>' +
      report.overdue + "</strong></div>" +
      '<div class="list-item"><span>Due this week</span><strong>' +
      report.dueThisWeek + "</strong></div>" +
      '<div class="list-item"><span>Next exam</span><strong>' +
      (nextExam ? esc(nextExam.subject) + " · " +
        L.daysUntil(nextExam.exam_date) + " day(s)" : "None planned") +
      '</strong></div><div class="row">' +
      '<a class="btn btn--soft btn--sm" href="#/academic?tab=work">Open ' +
      esc(labels.work.toLowerCase()) + '</a>' +
      '<a class="btn btn--soft btn--sm" href="#/exams">Exam planner</a>' +
      '<a class="btn btn--soft btn--sm" href="#/buddies">Find a study buddy</a>' +
      "</div></section>" +
      '<section class="card"><h3 class="card-title">' + icon("check-circle", 20) +
      " Attendance by " + labels.subject.toLowerCase() + "</h3>" +
      barRows(att.courses.map(function (c) {
        return { name: c.course, pct: c.pct };
      })) + "</section>" +
      '<section class="card"><h3 class="card-title">' + icon("book-open", 20) +
      " Syllabus confidence by " + labels.subject.toLowerCase() + "</h3>" +
      barRows(topics.subjects.map(function (s) {
        return { name: s.subject, pct: s.pct };
      })) + "</section></div>";
  }

  function academicReload(tab) { vAcademic({ tab: tab }); }
  function academicFail(r) {
    toast(L.authErrorMessage(r.error), "error");
  }
  function wireAcademic(tab, labels, data) {
    var uid = state.profile.id;
    /* assignment + project forms/rows */
    var form = $("#assignment-form");
    if (form) {
      var kindFixed = tab === "projects" ? "project" : null;
      if (!kindFixed && $("#a-kind"))
        $("#a-kind").value = L.personaOf(state.profile) === "high_school"
          ? "homework" : "assignment";
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var existingId = $("#a-id").value || null;
        var existing = data.assignments.filter(function (a) {
          return a.id === existingId;
        })[0];
        var subtaskText = $("#a-subtasks")
          ? $("#a-subtasks").value.split("\n").map(function (x) {
              return x.trim(); }).filter(Boolean)
          : null;
        var subtasks = subtaskText ? subtaskText.map(function (label) {
          var prev = existing && L.normalizeSubtasks(existing.subtasks)
            .filter(function (s) { return s.label === label; })[0];
          return { label: label, done: !!(prev && prev.done) };
        }) : (existing ? L.normalizeSubtasks(existing.subtasks) : []);
        var row = {
          profile_id: uid,
          kind: kindFixed || $("#a-kind").value,
          subject: $("#a-subject").value.trim(),
          title: $("#a-title").value.trim(),
          due_at: new Date($("#a-due").value).toISOString(),
          priority: $("#a-priority").value,
          status: $("#a-status").value,
          group_members: $("#a-members")
            ? $("#a-members").value.trim() || null
            : (existing ? existing.group_members : null),
          notes: $("#a-notes").value.trim() || null,
          subtasks: subtasks
        };
        if (existingId) row.id = existingId;
        var v = L.validateAssignment(row);
        if (!v.ok) {
          toast(Object.values(v.errors)[0], "error"); return;
        }
        API.saveAssignment(row).then(function (r) {
          if (r.error) return academicFail(r);
          toast(existingId ? "Saved." : "Added — one calm list.", "success");
          academicReload(tab);
        });
      });
    }
    $all("[data-assignment]").forEach(function (card) {
      var a = data.assignments.filter(function (x) {
        return x.id === card.dataset.assignment;
      })[0];
      if (!a) return;
      var statusSel = $("[data-status]", card);
      if (statusSel) statusSel.addEventListener("change", function () {
        API.saveAssignment(Object.assign({}, a,
          { status: statusSel.value })).then(function (r) {
          if (r.error) return academicFail(r);
          toast("Status: " + statusLabel(statusSel.value), "success");
          academicReload(tab);
        });
      });
      $all("[data-subtask]", card).forEach(function (cb) {
        cb.addEventListener("change", function () {
          var subs = L.normalizeSubtasks(a.subtasks);
          subs[Number(cb.dataset.subtask)].done = cb.checked;
          API.saveAssignment(Object.assign({}, a, { subtasks: subs }))
            .then(function (r) {
              if (r.error) return academicFail(r);
              academicReload(tab);
            });
        });
      });
      var editBtn = $("[data-edit]", card);
      if (editBtn) editBtn.addEventListener("click", function () {
        if (!form) { go("academic?tab=" +
          (a.kind === "project" ? "projects" : "work")); return; }
        $("#a-id").value = a.id;
        $("#a-subject").value = a.subject;
        $("#a-title").value = a.title;
        $("#a-due").value = toLocalInput(a.due_at);
        if ($("#a-kind")) $("#a-kind").value = a.kind;
        $("#a-priority").value = a.priority;
        $("#a-status").value = a.status;
        if ($("#a-members")) $("#a-members").value = a.group_members || "";
        if ($("#a-subtasks")) $("#a-subtasks").value =
          L.normalizeSubtasks(a.subtasks).map(function (s) {
            return s.label; }).join("\n");
        $("#a-notes").value = a.notes || "";
        $("#assignment-form-title").textContent = "Edit: " + a.title;
        form.scrollIntoView({ behavior: "smooth" });
        $("#a-title").focus();
      });
      var delBtn = $("[data-delete]", card);
      if (delBtn) delBtn.addEventListener("click", function () {
        API.deleteAssignment(a.id).then(function (r) {
          if (r.error) return academicFail(r);
          toast("Deleted.", "success"); academicReload(tab);
        });
      });
    });
    /* timetable */
    var classForm = $("#class-form");
    if (classForm) classForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var row = {
        profile_id: uid, course: $("#c-course").value.trim(),
        day_of_week: Number($("#c-day").value),
        start_time: $("#c-start").value, end_time: $("#c-end").value,
        location: $("#c-location").value.trim() || null,
        instructor: $("#c-instructor").value.trim() || null
      };
      if ($("#c-id").value) row.id = $("#c-id").value;
      var v = L.validateClassSlot(row);
      if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
      API.saveClassSlot(row).then(function (r) {
        if (r.error) return academicFail(r);
        toast("Class saved to your timetable.", "success");
        academicReload("timetable");
      });
    });
    $all("[data-class]").forEach(function (rowEl) {
      var c = data.classes.filter(function (x) {
        return x.id === rowEl.dataset.class;
      })[0];
      if (!c) return;
      var editBtn = $("[data-edit-class]", rowEl);
      if (editBtn) editBtn.addEventListener("click", function () {
        $("#c-id").value = c.id; $("#c-course").value = c.course;
        $("#c-day").value = String(c.day_of_week);
        $("#c-start").value = String(c.start_time).slice(0, 5);
        $("#c-end").value = String(c.end_time).slice(0, 5);
        $("#c-location").value = c.location || "";
        $("#c-instructor").value = c.instructor || "";
        $("#class-form-title").textContent = "Edit: " + c.course;
        classForm.scrollIntoView({ behavior: "smooth" });
      });
      var delBtn = $("[data-delete-class]", rowEl);
      if (delBtn) delBtn.addEventListener("click", function () {
        API.deleteClassSlot(c.id).then(function (r) {
          if (r.error) return academicFail(r);
          toast("Class removed.", "success");
          academicReload("timetable");
        });
      });
    });
    /* grades + forecast */
    var gradeForm = $("#grade-form");
    if (gradeForm) gradeForm.addEventListener("submit", function (e) {
      e.preventDefault();
      function num(id) {
        var v = $(id).value;
        return v === "" ? null : Number(v);
      }
      var row = {
        profile_id: uid, course: $("#g-course").value.trim(),
        title: $("#g-title").value.trim() || "Grade",
        percent: num("#g-percent"), points_earned: num("#g-earned"),
        points_possible: num("#g-possible"),
        letter: $("#g-letter").value || null,
        credits: num("#g-credits") || 3,
        graded_on: $("#g-date").value ||
          new Date().toISOString().slice(0, 10)
      };
      var v = L.validateGrade(row);
      if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
      API.saveGrade(row).then(function (r) {
        if (r.error) return academicFail(r);
        toast("Grade saved.", "success"); academicReload("grades");
      });
    });
    $all("[data-delete-grade]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.closest("[data-grade]").dataset.grade;
        API.deleteGrade(id).then(function (r) {
          if (r.error) return academicFail(r);
          toast("Grade deleted.", "success"); academicReload("grades");
        });
      });
    });
    $all("[data-prefill]").forEach(function (b) {
      b.addEventListener("click", function () {
        var c = L.courseGrades(data.grades).filter(function (x) {
          return x.course === b.dataset.prefill;
        })[0];
        if (!c) return;
        $("#f-earned").value = c.earned;
        $("#f-possible").value = c.possible;
        $("#f-remaining").focus();
      });
    });
    var forecastForm = $("#forecast-form");
    if (forecastForm) forecastForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = L.gradeForecast($("#f-earned").value, $("#f-possible").value,
        $("#f-remaining").value, $("#f-target").value);
      var out = $("#forecast-result");
      if (!f.ok) { out.textContent = f.reason; return; }
      out.textContent =
        f.state === "secured"
          ? "Already secured: even with no more points you finish at or " +
            "above " + f.targetPercent + "%."
          : f.state === "out_of_reach"
            ? "That target needs " + f.neededPercent + "% on the remaining " +
              "points — mathematically out of reach. A lower target or " +
              "extra credit is the honest path; talk to your " +
              labels.teacher.toLowerCase() + " early."
            : f.state === "missed"
              ? "Final: " + f.finalPercent + "% — below the " +
                f.targetPercent + "% target."
              : "You need " + f.neededPercent + "% on the remaining points " +
                "to finish at " + f.targetPercent + "%" +
                (f.currentPercent != null
                  ? " (you are at " + f.currentPercent + "% so far)." : ".");
    });
    /* attendance */
    var attForm = $("#attendance-form");
    if (attForm) attForm.addEventListener("submit", function (e) {
      e.preventDefault();
      API.saveAttendance({
        profile_id: uid, course: $("#at-course").value.trim(),
        day: $("#at-day").value, status: $("#at-status").value
      }).then(function (r) {
        if (r.error) return academicFail(r);
        toast("Attendance marked.", "success");
        academicReload("attendance");
      });
    });
    $all("[data-delete-attendance]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.closest("[data-attendance]").dataset.attendance;
        API.deleteAttendance(id).then(function (r) {
          if (r.error) return academicFail(r);
          toast("Mark deleted.", "success");
          academicReload("attendance");
        });
      });
    });
    /* topics */
    var topicForm = $("#topic-form");
    if (topicForm) topicForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var subject = $("#t-subject").value.trim();
      var lines = $("#t-topics").value.split("\n")
        .map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 50);
      if (!subject || !lines.length) return;
      var confidence = $("#t-confidence").value;
      Promise.all(lines.map(function (topic) {
        return API.saveTopic({ profile_id: uid, subject: subject,
          topic: topic, confidence: confidence });
      })).then(function (results) {
        var bad = results.filter(function (r) { return r.error; });
        if (bad.length === results.length) return academicFail(bad[0]);
        toast(lines.length - bad.length + " topic(s) added" +
          (bad.length ? " (" + bad.length + " already existed)" : "") + ".",
          "success");
        academicReload("topics");
      });
    });
    $all("[data-topic]").forEach(function (rowEl) {
      var t = data.topics.filter(function (x) {
        return x.id === rowEl.dataset.topic;
      })[0];
      if (!t) return;
      var sel = $("[data-confidence]", rowEl);
      if (sel) sel.addEventListener("change", function () {
        API.saveTopic(Object.assign({}, t, { confidence: sel.value }))
          .then(function (r) {
            if (r.error) return academicFail(r);
            toast(t.topic + ": " + sel.value.replace("_", " "), "success");
            academicReload("topics");
          });
      });
      var delBtn = $("[data-delete-topic]", rowEl);
      if (delBtn) delBtn.addEventListener("click", function () {
        API.deleteTopic(t.id).then(function (r) {
          if (r.error) return academicFail(r);
          toast("Topic deleted.", "success"); academicReload("topics");
        });
      });
    });
  }

  /* ---------- AI Study Buddy (v1.19, pillar 2) ----------
     Quizzes (AI + manual builder), flashcards with spaced
     review, timed practice tests, document tutor, lecture
     summarizer, weak topics, revision planner. AI generation
     goes through /api/ai modes; when the Gemini key is not set
     the page says so honestly and every manual/rule-based path
     still works. No fake AI answers. Attempts/notes are private;
     quizzes/decks can be shared read-only to one circle. */
  var STUDY_TABS = [
    { id: "overview", icon: "target", label: "Overview" },
    { id: "quizzes", icon: "help-circle", label: "Quizzes" },
    { id: "flashcards", icon: "layers", label: "Flashcards" },
    { id: "practice", icon: "alarm-clock", label: "Practice tests" },
    { id: "documents", icon: "file-text", label: "Document tutor" },
    { id: "lecture", icon: "book-open", label: "Lecture summary" }
  ];

  function vStudy(params) {
    params = params || {};
    if (!state.profile) {
      view.innerHTML = '<div class="page">' +
        pageHead("Study Buddy", "Your AI study buddy",
          "Finish your profile first so your quizzes, flashcards " +
          "and revision plans have a home.") +
        '<a class="btn btn--primary" href="#/onboarding">Finish profile</a></div>';
      return;
    }
    var tab = STUDY_TABS.some(function (t) { return t.id === params.tab; })
      ? params.tab : "overview";
    var uid = state.profile.id;
    var D = null;              /* loaded data */
    var builder = [];          /* manual quiz questions being built */
    var cardBuilder = [];      /* manual cards being built */
    var taking = null;         /* {quiz, mode, startedAt, deadline} */
    var review = null;         /* {queue, index, flipped, done} */
    var openDeck = null;       /* deck id whose cards are listed */
    var docText = "";          /* current document text */
    var lastPlan = null;

    view.innerHTML = skeleton(3);
    Promise.all([
      API.myQuizzes(uid), API.sharedQuizzes(), API.myAttempts(uid),
      API.myDecks(uid), API.sharedDecks(), API.myCards(uid),
      API.myStudyNotes(uid), API.myTopics(uid),
      API.myMemberships(uid), API.listCircles({ limit: 100 }),
      API.aiStatus()
    ]).then(function (res) {
      var memberIds = {};
      (res[8].data || []).forEach(function (m) {
        memberIds[m.circle_id] = true;
      });
      D = {
        quizzes: res[0].data || [],
        sharedQuizzes: (res[1].data || []).filter(function (q) {
          return q.profile_id !== uid;
        }),
        attempts: res[2].data || [],
        decks: res[3].data || [],
        sharedDecks: (res[4].data || []).filter(function (d) {
          return d.profile_id !== uid;
        }),
        cards: res[5].data || [],
        notes: res[6].data || [],
        topics: res[7].data || [],
        circles: (res[9].data || []).filter(function (c) {
          return memberIds[c.id];
        }),
        aiConfigured: !!(res[10].data && res[10].data.configured),
        failed: res.slice(0, 9).some(function (r) { return r.error; })
      };
      render();
    }).catch(function () {
      view.innerHTML = '<div class="page">' +
        pageHead("Study Buddy", "Could not load just now",
          "Your study records are safe — try again in a moment.") +
        '<a class="btn btn--primary" href="#/study">Try again</a></div>';
    });

    function fail(r) {
      toast((r && r.error && r.error.message) ||
        "That did not save. Try again.", "error");
    }
    function reload(nextTab) {
      if (nextTab) tab = nextTab;
      vStudy({ tab: tab });
    }
    function aiBanner() {
      return D.aiConfigured
        ? '<div class="banner banner--info">' + icon("sparkles", 16) +
          ' <span><strong>Circle AI is live.</strong> AI generation ' +
          'counts toward your daily AI limit (Free 10/day, Pro 100/day). ' +
          'Generated questions are labeled AI-generated practice.</span></div>'
        : '<div class="banner banner--warn">' + icon("alert-circle", 16) +
          ' <span><strong>AI generation is not configured yet.</strong> ' +
          'The owner needs to add GEMINI_API_KEY in Vercel. Until then ' +
          'the manual quiz builder, flashcards, spaced review, timed ' +
          'practice, weak topics and the revision planner all work — ' +
          'nothing here fakes an AI answer.</span></div>';
    }
    function circleOptions(selected) {
      return '<option value="">Keep private</option>' +
        D.circles.map(function (c) {
          return '<option value="' + c.id + '"' +
            (c.id === selected ? " selected" : "") + '>Share with ' +
            esc(c.name) + "</option>";
        }).join("");
    }
    function subjectField(id, value) {
      var seen = {};
      (state.profile.subjects || []).forEach(function (s) { seen[s] = 1; });
      D.topics.forEach(function (t) { seen[t.subject] = 1; });
      return '<input class="input" id="' + id + '" required maxlength="80" ' +
        'list="study-subjects" value="' + esc(value || "") +
        '" placeholder="' +
        (L.personaOf(state.profile) === "high_school"
          ? "Biology" : "CS 1301") + '">' +
        '<datalist id="study-subjects">' +
        Object.keys(seen).sort().map(function (s) {
          return '<option value="' + esc(s) + '">';
        }).join("") + "</datalist>";
    }

    function render() {
      var stats = L.studyStats(D.quizzes, D.attempts, D.decks, D.cards);
      var body = { overview: overviewHtml, quizzes: quizzesHtml,
        flashcards: flashcardsHtml, practice: practiceHtml,
        documents: documentsHtml, lecture: lectureHtml }[tab]();
      view.innerHTML = '<div class="page">' +
        pageHead("Study Buddy · Learn",
          "Quizzes, flashcards and a plan that fits",
          "Practice that teaches: generate or build quizzes, review " +
          "flashcards on a spaced schedule, sit timed practice tests, " +
          "ask your documents, and see exactly which topics to fix next. " +
          "Your attempts and notes are private to you.") +
        (D.failed ? '<div class="banner banner--warn">' +
          icon("alert-circle", 16) +
          ' Some records could not load — what you see may be incomplete.</div>' : "") +
        aiBanner() +
        '<div class="stat-row academic-stats">' +
        '<div class="stat"><div class="stat-num">' + stats.quizzes +
        '</div><div class="stat-label">Quizzes</div></div>' +
        '<div class="stat"><div class="stat-num">' + stats.dueCards +
        '</div><div class="stat-label">Cards due today</div></div>' +
        '<div class="stat"><div class="stat-num">' +
        (stats.avgPercent == null ? "—" : stats.avgPercent + "%") +
        '</div><div class="stat-label">Average practice score</div></div>' +
        '<div class="stat"><div class="stat-num">' + stats.attempts +
        '</div><div class="stat-label">Attempts saved</div></div></div>' +
        '<nav class="segmented academic-tabs" aria-label="Study Buddy sections">' +
        STUDY_TABS.map(function (t) {
          return '<a href="#/study?tab=' + t.id + '"' +
            (t.id === tab ? ' class="active" aria-current="page"' : "") +
            ">" + icon(t.icon, 15) + "<span>" + esc(t.label) +
            "</span></a>";
        }).join("") + "</nav>" + body + "</div>";
      wire();
    }

    /* ----- overview: weak topics + revision planner ----- */
    function overviewHtml() {
      var weak = L.weakTopics(D.attempts, D.topics);
      var weakHtml = weak.length
        ? '<div class="study-weak">' + weak.map(function (w) {
            return '<article class="card study-weak-row"><div>' +
              "<strong>" + esc(w.topic) + "</strong>" +
              (w.subject ? ' <span class="badge">' + esc(w.subject) +
                "</span>" : "") +
              (w.pct != null ? ' <span class="badge badge--sample">' +
                w.pct + "% in practice</span>" : "") +
              '<p class="small muted">' + esc(w.reason) + "</p></div>" +
              '<div class="row study-actions">' +
              w.actions.map(function (a) {
                var qs = Object.keys(a.params).map(function (k) {
                  return k + "=" + encodeURIComponent(a.params[k]);
                }).join("&");
                return '<a class="btn btn--soft btn--sm" href="#/' +
                  a.route + (qs ? "?" + qs : "") + '">' +
                  esc(a.label) + "</a>";
              }).join("") + "</div></article>";
          }).join("") + "</div>"
        : '<p class="muted">No weak topics yet. Take a quiz or mark ' +
          'syllabus topic confidence in the ' +
          '<a href="#/academic?tab=topics">Academic Hub</a> and this ' +
          "list will point at exactly what to fix next.</p>";
      var topicPrefill = weak.map(function (w) { return w.topic; })
        .concat(D.topics.filter(function (t) {
          return t.confidence !== "confident";
        }).map(function (t) { return t.topic; }))
        .filter(function (t, i, a) { return a.indexOf(t) === i; })
        .slice(0, 12).join("\n");
      var recent = D.attempts.slice(0, 5).map(function (a) {
        return '<div class="list-item"><span>' + esc(a.quiz_title) +
          ' <span class="small muted">· ' + esc(a.mode) + "</span></span>" +
          "<strong>" + a.percent + "%</strong></div>";
      }).join("");
      return '<section class="section"><div class="section-head">' +
        "<h2>Weak topics — fix these first</h2></div>" + weakHtml +
        "</section>" +
        '<section class="grid grid--2">' +
        '<form class="card form-card" id="revision-form">' +
        '<h3 class="card-title">' + icon("calendar", 20) +
        " Revision planner</h3>" +
        '<p class="small muted">Rule-based and honest: weakest topics ' +
        "first, interleaved, light final day. Works without AI.</p>" +
        '<div class="grid grid--2"><div class="field">' +
        '<label class="label" for="rev-exam">Exam date</label>' +
        '<input class="input" id="rev-exam" type="date" required></div>' +
        '<div class="field"><label class="label" for="rev-minutes">' +
        "Minutes per day</label>" +
        '<input class="input" id="rev-minutes" type="number" min="15" ' +
        'max="480" step="15" value="60"></div></div>' +
        '<div class="field"><label class="label" for="rev-topics">' +
        "Topics (one per line, weakest first)</label>" +
        '<textarea class="textarea" id="rev-topics" rows="6" required ' +
        'placeholder="Trig identities\nFunctions">' +
        esc(topicPrefill) + "</textarea></div>" +
        '<div class="row"><button class="btn btn--primary" type="submit">' +
        iconLabel("calendar", "Build my plan") + "</button>" +
        '<button class="btn btn--soft" type="button" id="rev-ai">' +
        iconLabel("sparkles", "Enrich with AI") + "</button></div>" +
        '<div id="revision-out" aria-live="polite"></div></form>' +
        '<div class="card"><h3 class="card-title">' +
        icon("bar-chart", 20) + " Recent attempts</h3>" +
        (recent || '<p class="muted">No attempts yet — ' +
          '<a href="#/study?tab=quizzes">take your first quiz</a>.</p>') +
        '<h3 class="card-title study-subhead">' + icon("lightbulb", 20) +
        " Stuck on a concept?</h3>" +
        '<p class="muted">Explain-like-15 and the step-by-step solver ' +
        "teach the method in simple words — never a copy-ready answer " +
        "for graded work.</p>" +
        '<a class="btn btn--soft" href="#/ai?mode=explain15">' +
        iconLabel("sparkles", "Explain like I'm 15") + "</a></div>" +
        "</section>";
    }
    function planHtml(plan) {
      return '<div class="study-plan">' + plan.days.map(function (d) {
        return '<div class="study-plan-day"><strong>' +
          esc(new Date(d.date + "T12:00:00").toLocaleDateString(
            undefined, { weekday: "short", month: "short", day: "numeric" })) +
          '</strong> <span class="small muted">' + esc(d.label) +
          " · " + d.minutes + " min</span><ul>" +
          d.items.map(function (i) {
            return "<li>" + esc(i.task) + ' <span class="muted">(' +
              i.minutes + " min)</span></li>";
          }).join("") + "</ul></div>";
      }).join("") +
      '<div class="row"><button class="btn btn--soft btn--sm" ' +
      'type="button" id="rev-save">Save this plan</button></div></div>';
    }

    /* ----- quizzes ----- */
    function quizCard(q, mine) {
      var count = L.normalizeQuizQuestions(q.questions).length;
      return '<article class="card study-row" data-quiz="' + q.id + '">' +
        '<div class="row row--between"><div><strong>' + esc(q.title) +
        '</strong> <span class="badge">' + esc(q.subject) + "</span>" +
        (q.topic ? ' <span class="badge">' + esc(q.topic) + "</span>" : "") +
        (q.source === "ai"
          ? ' <span class="badge badge--pending">AI-generated practice</span>'
          : "") +
        (q.shared_circle_id
          ? ' <span class="badge">Shared with a circle</span>' : "") +
        demoBadge(q.profile_id) +
        '<p class="small muted">' + count + " question(s)</p></div>" +
        '<div class="row study-actions">' +
        '<button class="btn btn--primary btn--sm" type="button" data-take>' +
        "Take quiz</button>" +
        (mine
          ? '<label class="small muted">Share <select class="select ' +
            'select--sm" data-share>' + circleOptions(q.shared_circle_id) +
            "</select></label>" +
            '<button class="btn btn--ghost btn--sm" type="button" ' +
            "data-delete-quiz>Delete</button>"
          : "") +
        "</div></div></article>";
    }
    function quizzesHtml() {
      if (taking) return takingHtml();
      return '<section class="grid grid--2">' +
        '<form class="card form-card" id="ai-quiz-form">' +
        '<h3 class="card-title">' + icon("sparkles", 20) +
        " Generate a quiz with AI</h3>" +
        '<p class="small muted">Original practice questions from a ' +
        "topic or your own notes. Labeled AI-generated; check the " +
        "explanations, AI can be wrong.</p>" +
        '<div class="grid grid--2"><div class="field">' +
        '<label class="label" for="aq-subject">Subject / course</label>' +
        subjectField("aq-subject") + "</div>" +
        '<div class="field"><label class="label" for="aq-topic">Topic</label>' +
        '<input class="input" id="aq-topic" maxlength="120" ' +
        'placeholder="Photosynthesis"></div></div>' +
        '<div class="grid grid--2"><div class="field">' +
        '<label class="label" for="aq-count">Questions</label>' +
        '<input class="input" id="aq-count" type="number" min="3" ' +
        'max="20" value="8"></div>' +
        '<div class="field"><label class="label" for="aq-kind">Type</label>' +
        '<select class="select" id="aq-kind">' +
        '<option value="mixed">Mixed</option>' +
        '<option value="mcq">Multiple choice</option>' +
        '<option value="short">Short answer</option></select></div></div>' +
        '<div class="field"><label class="label" for="aq-notes">' +
        "Your notes (optional, up to 12,000 characters)</label>" +
        '<textarea class="textarea" id="aq-notes" rows="4" ' +
        'maxlength="12000" placeholder="Paste notes to quiz yourself on…">' +
        "</textarea></div>" +
        '<button class="btn btn--primary" type="submit" id="aq-btn">' +
        iconLabel("sparkles", "Generate quiz") + "</button>" +
        '<div id="aq-out" aria-live="polite"></div></form>' +

        '<form class="card form-card" id="manual-quiz-form">' +
        '<h3 class="card-title">' + icon("pencil", 20) +
        " Build your own quiz</h3>" +
        '<p class="small muted">Works without AI — great for turning ' +
        "class notes into self-tests.</p>" +
        '<div class="grid grid--2"><div class="field">' +
        '<label class="label" for="mq-title">Title</label>' +
        '<input class="input" id="mq-title" maxlength="160" required ' +
        'placeholder="Chapter 7 check"></div>' +
        '<div class="field"><label class="label" for="mq-subject">' +
        "Subject / course</label>" + subjectField("mq-subject") +
        "</div></div>" +
        '<div class="field"><label class="label" for="mq-topic">Topic</label>' +
        '<input class="input" id="mq-topic" maxlength="120"></div>' +
        '<div class="field"><label class="label" for="mq-prompt">' +
        "Question</label>" +
        '<input class="input" id="mq-prompt" maxlength="600" ' +
        'placeholder="What does the mitochondria do?"></div>' +
        '<div class="field"><label class="label" for="mq-choices">' +
        "Choices (one per line; leave empty for short answer)</label>" +
        '<textarea class="textarea" id="mq-choices" rows="4" ' +
        'placeholder="Makes energy\nStores water\nMakes proteins\nControls division">' +
        "</textarea></div>" +
        '<div class="grid grid--2"><div class="field">' +
        '<label class="label" for="mq-answer">Correct choice number ' +
        "(1 = first) or short answer</label>" +
        '<input class="input" id="mq-answer" maxlength="300" ' +
        'placeholder="1"></div>' +
        '<div class="field"><label class="label" for="mq-explain">' +
        "Explanation (optional)</label>" +
        '<input class="input" id="mq-explain" maxlength="800"></div></div>' +
        '<div class="row"><button class="btn btn--soft" type="button" ' +
        'id="mq-add">Add question</button>' +
        '<span class="small muted" id="mq-count">' + builder.length +
        " question(s) added</span></div>" +
        '<div id="mq-list">' + builderListHtml() + "</div>" +
        '<button class="btn btn--primary" type="submit">' +
        iconLabel("check", "Save quiz") + "</button></form></section>" +

        '<section class="section"><div class="section-head">' +
        "<h2>Your quizzes</h2></div>" +
        (D.quizzes.length
          ? D.quizzes.map(function (q) { return quizCard(q, true); }).join("")
          : '<p class="muted">No quizzes yet. Generate one with AI or ' +
            "build your own above.</p>") + "</section>" +
        (D.sharedQuizzes.length
          ? '<section class="section"><div class="section-head">' +
            "<h2>Shared with your circles</h2></div>" +
            D.sharedQuizzes.map(function (q) {
              return quizCard(q, false);
            }).join("") + "</section>"
          : "");
    }
    function builderListHtml() {
      return builder.map(function (q, i) {
        return '<div class="list-item"><span>' + (i + 1) + ". " +
          esc(q.prompt) + ' <span class="small muted">(' + q.kind +
          ")</span></span>" +
          '<button class="btn btn--ghost btn--sm" type="button" ' +
          'data-builder-remove="' + i + '">Remove</button></div>';
      }).join("");
    }
    function questionFields(q, i) {
      var head = '<fieldset class="study-question"><legend>' +
        (i + 1) + ". " + esc(q.prompt) +
        (q.topic ? ' <span class="badge">' + esc(q.topic) + "</span>" : "") +
        "</legend>";
      if (q.kind === "mcq") {
        return head + q.choices.map(function (c, ci) {
          return '<label class="check-row"><input type="radio" ' +
            'name="q-' + i + '" value="' + ci + '"> <span>' +
            esc(c) + "</span></label>";
        }).join("") + "</fieldset>";
      }
      return head + '<input class="input" name="q-' + i +
        '" maxlength="300" placeholder="Your answer" ' +
        'aria-label="Answer ' + (i + 1) + '"></fieldset>';
    }
    function takingHtml() {
      var q = taking.quiz;
      var questions = L.normalizeQuizQuestions(q.questions);
      return '<section class="card form-card"><div class="row row--between">' +
        "<h3 class=\"card-title\">" + esc(q.title) + "</h3>" +
        (taking.mode === "practice"
          ? '<span class="badge badge--pending" id="practice-clock">' +
            icon("clock", 14) + " <span id=\"practice-left\">--:--</span></span>"
          : "") + "</div>" +
        '<p class="small muted">' + esc(q.subject) + " · " +
        questions.length + " question(s)" +
        (q.source === "ai" ? " · AI-generated practice" : "") +
        (taking.mode === "practice"
          ? " · timed mock exam — answers lock when time runs out"
          : "") + "</p>" +
        '<form id="take-form">' +
        questions.map(questionFields).join("") +
        '<div class="row"><button class="btn btn--primary" type="submit">' +
        iconLabel("check-circle", "Submit answers") + "</button>" +
        '<button class="btn btn--ghost" type="button" id="take-cancel">' +
        "Cancel</button></div></form>" +
        '<div id="take-out" aria-live="polite"></div></section>';
    }
    function resultsHtml(quiz, scored, mode) {
      return '<div class="study-results"><h3>' +
        (mode === "practice" ? "Mock exam result" : "Quiz result") +
        ": " + scored.score + "/" + scored.total + " (" +
        scored.percent + "%)</h3>" +
        '<h4>By topic</h4>' + scored.breakdown.map(function (t) {
          return '<div class="academic-bar-row"><span>' + esc(t.topic) +
            "</span>" + progressBar(t.pct, t.topic + " " + t.pct + "%") +
            "<span>" + t.correct + "/" + t.total + " · " + t.pct +
            "%</span></div>";
        }).join("") +
        "<h4>Review</h4>" + scored.results.map(function (r) {
          return '<article class="card study-result ' +
            (r.correct ? "study-result--ok" : "study-result--miss") +
            '"><p>' + icon(r.correct ? "check-circle" : "x", 16) +
            " <strong>" + esc(r.prompt) + "</strong></p>" +
            '<p class="small">Correct answer: <strong>' +
            esc(r.expected) + "</strong></p>" +
            (r.explanation
              ? '<p class="small muted">' + esc(r.explanation) + "</p>"
              : "") + "</article>";
        }).join("") +
        '<div class="row"><a class="btn btn--soft btn--sm" ' +
        'href="#/study?tab=overview">See weak topics</a>' +
        '<a class="btn btn--soft btn--sm" href="#/study?tab=flashcards">' +
        "Review flashcards</a></div></div>";
    }
    function submitAttempt() {
      var quiz = taking.quiz, mode = taking.mode;
      var questions = L.normalizeQuizQuestions(quiz.questions);
      var form = $("#take-form");
      var answers = questions.map(function (q, i) {
        if (q.kind === "mcq") {
          var picked = form.querySelector(
            'input[name="q-' + i + '"]:checked');
          return picked ? Number(picked.value) : null;
        }
        var input = form.querySelector('input[name="q-' + i + '"]');
        return input ? input.value : "";
      });
      var scored = L.scoreQuiz(questions, answers);
      var duration = Math.round((Date.now() - taking.startedAt) / 1000);
      stopPracticeTimer();
      API.saveAttempt({
        profile_id: uid,
        quiz_id: quiz.id || null,
        quiz_title: quiz.title,
        subject: quiz.subject || "",
        mode: mode,
        score: scored.score, total: scored.total,
        percent: scored.percent,
        duration_seconds: duration,
        answers: answers,
        topic_breakdown: scored.breakdown
      }).then(function (r) {
        if (r.error) fail(r);
        else toast("Attempt saved: " + scored.percent + "%.", "success");
      });
      $("#take-out").innerHTML = resultsHtml(quiz, scored, mode);
      $all("#take-form input, #take-form button").forEach(function (el) {
        el.disabled = true;
      });
      taking = null;
    }
    function startTaking(quiz, mode, minutes) {
      taking = { quiz: quiz, mode: mode, startedAt: Date.now() };
      tab = mode === "practice" ? "practice" : "quizzes";
      render();
      if (mode === "practice" && minutes) {
        var left = minutes * 60;
        var tick = function () {
          var el = $("#practice-left");
          if (!el || !taking) { stopPracticeTimer(); return; }
          el.textContent = Math.floor(left / 60) + ":" +
            ("0" + (left % 60)).slice(-2);
          if (left <= 0) {
            stopPracticeTimer();
            toast("Time is up — submitting your mock exam.");
            submitAttempt();
            return;
          }
          left--;
        };
        tick();
        practiceTimer = setInterval(tick, 1000);
      }
    }

    /* ----- flashcards ----- */
    function flashcardsHtml() {
      if (review) return reviewHtml();
      var stats = L.deckStats(D.decks, D.cards);
      var due = L.dueCards(D.cards).length;
      return '<section class="card study-review-cta"><div>' +
        "<h3 class=\"card-title\">" + icon("refresh", 20) +
        " Spaced review</h3>" +
        '<p class="muted">' + (due
          ? due + " card(s) due today. Again / hard / good / easy " +
            "sets the next review date (SM-2-lite)."
          : "Nothing due today. Add cards or generate a deck and " +
            "they will schedule themselves.") + "</p></div>" +
        (due ? '<button class="btn btn--primary" type="button" ' +
          'id="review-start">' + iconLabel("play", "Start review") +
          "</button>" : "") + "</section>" +
        '<section class="grid grid--2">' +
        '<form class="card form-card" id="ai-deck-form">' +
        '<h3 class="card-title">' + icon("sparkles", 20) +
        " Generate a deck with AI</h3>" +
        '<div class="grid grid--2"><div class="field">' +
        '<label class="label" for="ad-subject">Subject / course</label>' +
        subjectField("ad-subject") + "</div>" +
        '<div class="field"><label class="label" for="ad-topic">Topic</label>' +
        '<input class="input" id="ad-topic" maxlength="120" ' +
        'placeholder="Cell biology"></div></div>' +
        '<div class="field"><label class="label" for="ad-count">Cards</label>' +
        '<input class="input" id="ad-count" type="number" min="5" ' +
        'max="40" value="15"></div>' +
        '<div class="field"><label class="label" for="ad-notes">' +
        "Your notes (optional)</label>" +
        '<textarea class="textarea" id="ad-notes" rows="4" ' +
        'maxlength="12000" placeholder="Paste notes to turn into cards…">' +
        "</textarea></div>" +
        '<button class="btn btn--primary" type="submit" id="ad-btn">' +
        iconLabel("sparkles", "Generate deck") + "</button>" +
        '<div id="ad-out" aria-live="polite"></div></form>' +

        '<form class="card form-card" id="manual-deck-form">' +
        '<h3 class="card-title">' + icon("layers", 20) +
        " Build your own deck</h3>" +
        '<div class="grid grid--2"><div class="field">' +
        '<label class="label" for="md-title">Title</label>' +
        '<input class="input" id="md-title" maxlength="160" required ' +
        'placeholder="Biology unit 3"></div>' +
        '<div class="field"><label class="label" for="md-subject">' +
        "Subject / course</label>" + subjectField("md-subject") +
        "</div></div>" +
        '<div class="field"><label class="label" for="md-front">Front</label>' +
        '<input class="input" id="md-front" maxlength="600" ' +
        'placeholder="What does ATP stand for?"></div>' +
        '<div class="field"><label class="label" for="md-back">Back</label>' +
        '<input class="input" id="md-back" maxlength="1200" ' +
        'placeholder="Adenosine triphosphate — the cell energy carrier">' +
        "</div>" +
        '<div class="row"><button class="btn btn--soft" type="button" ' +
        'id="md-add">Add card</button>' +
        '<span class="small muted" id="md-count">' + cardBuilder.length +
        " card(s) added</span></div>" +
        '<div id="md-list">' + cardBuilder.map(function (c, i) {
          return '<div class="list-item"><span>' + esc(c.front) +
            '</span><button class="btn btn--ghost btn--sm" type="button" ' +
            'data-card-remove="' + i + '">Remove</button></div>';
        }).join("") + "</div>" +
        '<button class="btn btn--primary" type="submit">' +
        iconLabel("check", "Save deck") + "</button></form></section>" +

        '<section class="section"><div class="section-head">' +
        "<h2>Your decks</h2></div>" +
        (stats.length ? stats.map(function (s) {
          var d = s.deck;
          var cards = D.cards.filter(function (c) {
            return c.deck_id === d.id;
          });
          return '<article class="card study-row" data-deck="' + d.id + '">' +
            '<div class="row row--between"><div><strong>' + esc(d.title) +
            '</strong> <span class="badge">' + esc(d.subject) + "</span>" +
            (d.source === "ai"
              ? ' <span class="badge badge--pending">AI-generated</span>' : "") +
            (d.shared_circle_id
              ? ' <span class="badge">Shared with a circle</span>' : "") +
            '<p class="small muted">' + s.total + " card(s) · " + s.due +
            " due · " + s.mastered + " mastered (21+ day interval)</p></div>" +
            '<div class="row study-actions">' +
            '<button class="btn btn--soft btn--sm" type="button" data-open-deck>' +
            (openDeck === d.id ? "Hide cards" : "View cards") + "</button>" +
            '<label class="small muted">Share <select class="select ' +
            'select--sm" data-share-deck>' +
            circleOptions(d.shared_circle_id) + "</select></label>" +
            '<button class="btn btn--ghost btn--sm" type="button" ' +
            "data-delete-deck>Delete</button></div></div>" +
            (openDeck === d.id
              ? '<div class="study-card-list">' + cards.map(function (c) {
                  return '<div class="list-item"><span><strong>' +
                    esc(c.front) + "</strong> — " + esc(c.back) +
                    ' <span class="small muted">due ' +
                    esc(c.due_on || "today") + "</span></span>" +
                    '<button class="btn btn--ghost btn--sm" type="button" ' +
                    'data-delete-card="' + c.id + '">Delete</button></div>';
                }).join("") +
                '<form class="row study-add-card" data-add-card>' +
                '<input class="input" name="front" maxlength="600" ' +
                'required placeholder="Front" aria-label="Card front">' +
                '<input class="input" name="back" maxlength="1200" ' +
                'required placeholder="Back" aria-label="Card back">' +
                '<button class="btn btn--soft btn--sm" type="submit">' +
                "Add card</button></form></div>"
              : "") + "</article>";
        }).join("")
        : '<p class="muted">No decks yet. Generate one with AI or build ' +
          "your own above.</p>") + "</section>" +
        (D.sharedDecks.length
          ? '<section class="section"><div class="section-head">' +
            "<h2>Shared with your circles</h2></div>" +
            D.sharedDecks.map(function (d) {
              return '<article class="card study-row" data-shared-deck="' +
                d.id + '"><div class="row row--between"><div><strong>' +
                esc(d.title) + '</strong> <span class="badge">' +
                esc(d.subject) + "</span>" + demoBadge(d.profile_id) +
                '<p class="small muted">Copy it to review on your own ' +
                "schedule — your grades stay private.</p></div>" +
                '<button class="btn btn--primary btn--sm" type="button" ' +
                "data-copy-deck>Copy to my decks</button></div></article>";
            }).join("") + "</section>"
          : "");
    }
    function reviewHtml() {
      var card = review.queue[review.index];
      if (!card) {
        return '<section class="card"><h3 class="card-title">' +
          icon("check-circle", 20) + " Review complete</h3>" +
          '<p class="muted">You reviewed ' + review.done +
          " card(s). Each grade set its next date — small daily " +
          "reviews beat one long cram.</p>" +
          '<button class="btn btn--primary" type="button" id="review-done">' +
          "Back to flashcards</button></section>";
      }
      return '<section class="card study-review">' +
        '<p class="small muted">Card ' + (review.index + 1) + " of " +
        review.queue.length + "</p>" +
        '<div class="study-flashcard"><div class="study-flashcard-front">' +
        esc(card.front) + "</div>" +
        (card.hint && !review.flipped
          ? '<p class="small muted">Hint: ' + esc(card.hint) + "</p>" : "") +
        (review.flipped
          ? '<div class="study-flashcard-back">' + esc(card.back) +
            "</div>"
          : "") + "</div>" +
        (review.flipped
          ? '<div class="row study-grades" role="group" ' +
            'aria-label="Grade this card">' +
            [["again", "Again · tomorrow"], ["hard", "Hard"],
             ["good", "Good"], ["easy", "Easy"]].map(function (g) {
              return '<button class="btn btn--soft" type="button" ' +
                'data-grade="' + g[0] + '">' + g[1] + "</button>";
            }).join("") + "</div>"
          : '<button class="btn btn--primary" type="button" id="review-flip">' +
            "Show answer</button>") +
        ' <button class="btn btn--ghost" type="button" id="review-stop">' +
        "Stop</button></section>";
    }

    /* ----- practice tests ----- */
    function practiceHtml() {
      if (taking) return takingHtml();
      var all = D.quizzes.concat(D.sharedQuizzes);
      var mocks = D.attempts.filter(function (a) {
        return a.mode === "practice";
      }).slice(0, 5);
      return '<section class="card form-card">' +
        '<h3 class="card-title">' + icon("alarm-clock", 20) +
        " Timed practice test / mock exam</h3>" +
        '<p class="muted">Pick a quiz from your bank (or a circle-shared ' +
        "one), set the clock, and get a breakdown by topic. Or mix " +
        "questions from every quiz into one mock.</p>" +
        '<form id="practice-form"><div class="grid grid--2">' +
        '<div class="field"><label class="label" for="pr-quiz">Quiz</label>' +
        '<select class="select" id="pr-quiz">' +
        '<option value="__mix">Mixed mock — all my quizzes</option>' +
        all.map(function (q) {
          return '<option value="' + q.id + '">' + esc(q.title) +
            " (" + esc(q.subject) + ")</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="pr-minutes">' +
        "Minutes</label>" +
        '<input class="input" id="pr-minutes" type="number" min="1" ' +
        'max="180" value="20"></div></div>' +
        '<button class="btn btn--primary" type="submit">' +
        iconLabel("alarm-clock", "Start timed test") + "</button></form>" +
        (all.length ? "" :
          '<p class="small muted">No quizzes yet — ' +
          '<a href="#/study?tab=quizzes">create one first</a>, or ' +
          "generate one with AI when it is configured.</p>") +
        "</section>" +
        (mocks.length
          ? '<section class="section"><div class="section-head">' +
            "<h2>Recent mock exams</h2></div>" + mocks.map(function (a) {
              return '<div class="list-item"><span>' + esc(a.quiz_title) +
                '</span><strong>' + a.percent + "%</strong></div>";
            }).join("") + "</section>"
          : "");
    }

    /* ----- document tutor ----- */
    function documentsHtml() {
      var docs = D.notes.filter(function (n) { return n.kind === "document"; });
      return '<section class="grid grid--2">' +
        '<form class="card form-card" id="doc-form">' +
        '<h3 class="card-title">' + icon("file-text", 20) +
        " Document tutor</h3>" +
        '<p class="small muted">Paste text or upload a .txt / .md file ' +
        "(read on your device, up to 20,000 characters). PDF text " +
        "extraction is not built in — paste the text from the PDF " +
        "instead. Answers come only from your document.</p>" +
        '<div class="field"><label class="label" for="doc-title">Title</label>' +
        '<input class="input" id="doc-title" maxlength="160" ' +
        'placeholder="Biology chapter 4 notes"></div>' +
        '<div class="field"><label class="label" for="doc-file">' +
        "Upload .txt or .md</label>" +
        '<input class="input" id="doc-file" type="file" ' +
        'accept=".txt,.md,text/plain,text/markdown"></div>' +
        '<div class="field"><label class="label" for="doc-text">' +
        "Document text</label>" +
        '<textarea class="textarea" id="doc-text" rows="8" ' +
        'maxlength="20000" placeholder="Paste your document here…">' +
        esc(docText) + "</textarea></div>" +
        '<div class="row"><button class="btn btn--soft" type="button" ' +
        'id="doc-save">Save document</button>' +
        '<span class="small muted" id="doc-count"></span></div>' +
        '<div class="field"><label class="label" for="doc-question">' +
        "Your question</label>" +
        '<input class="input" id="doc-question" maxlength="500" ' +
        'placeholder="What does the document say about…?"></div>' +
        '<div class="row"><button class="btn btn--primary" type="submit" ' +
        'id="doc-ask">' + iconLabel("sparkles", "Ask the document") +
        "</button>" +
        '<button class="btn btn--soft" type="button" id="doc-search">' +
        iconLabel("search", "Search lines (no AI)") + "</button></div>" +
        '<div id="doc-out" aria-live="polite"></div></form>' +
        '<div class="card"><h3 class="card-title">' + icon("book", 20) +
        " Saved documents</h3>" +
        (docs.length ? docs.map(function (n) {
          return '<div class="list-item"><span><strong>' + esc(n.title) +
            '</strong> <span class="small muted">' +
            (n.body || "").length + ' characters</span></span>' +
            '<span class="row"><button class="btn btn--soft btn--sm" ' +
            'type="button" data-load-doc="' + n.id + '">Open</button>' +
            '<button class="btn btn--ghost btn--sm" type="button" ' +
            'data-delete-note="' + n.id + '">Delete</button></span></div>';
        }).join("")
        : '<p class="muted">No saved documents yet. Saved documents ' +
          "are private to you.</p>") + "</div></section>";
    }

    /* ----- lecture summarizer ----- */
    function lectureHtml() {
      var saved = D.notes.filter(function (n) {
        return n.kind === "lecture_summary";
      });
      return '<section class="grid grid--2">' +
        '<form class="card form-card" id="lecture-form">' +
        '<h3 class="card-title">' + icon("book-open", 20) +
        " Lecture summarizer</h3>" +
        '<p class="small muted">Paste lecture notes. AI returns a ' +
        "structured summary, key terms, likely exam points and check " +
        "questions. Without AI, the outline button extracts headings, " +
        "bullets and repeated key terms — rule-based, labeled as such.</p>" +
        '<div class="field"><label class="label" for="lec-title">Title</label>' +
        '<input class="input" id="lec-title" maxlength="160" ' +
        'placeholder="Week 6 lecture"></div>' +
        '<div class="field"><label class="label" for="lec-subject">' +
        "Subject / course</label>" + subjectField("lec-subject") + "</div>" +
        '<div class="field"><label class="label" for="lec-notes">' +
        "Lecture notes</label>" +
        '<textarea class="textarea" id="lec-notes" rows="10" ' +
        'maxlength="16000" placeholder="Paste your lecture notes…">' +
        "</textarea></div>" +
        '<div class="row"><button class="btn btn--primary" type="submit" ' +
        'id="lec-ai">' + iconLabel("sparkles", "Summarize with AI") +
        "</button>" +
        '<button class="btn btn--soft" type="button" id="lec-outline">' +
        "Outline without AI</button></div>" +
        '<div id="lec-out" aria-live="polite"></div></form>' +
        '<div class="card"><h3 class="card-title">' + icon("file-text", 20) +
        " Saved summaries</h3>" +
        (saved.length ? saved.map(function (n) {
          return '<details class="study-summary"><summary><strong>' +
            esc(n.title) + "</strong></summary>" +
            '<div class="ai-answer">' +
            AI.formatAiText(n.result || "") + "</div>" +
            '<button class="btn btn--ghost btn--sm" type="button" ' +
            'data-delete-note="' + n.id + '">Delete</button></details>';
        }).join("")
        : '<p class="muted">No saved summaries yet.</p>') +
        "</div></section>";
    }

    function aiErrorHtml(r) {
      return '<div class="banner banner--warn">' +
        icon("alert-circle", 16) + " <span>" +
        esc((r.error && r.error.message) ||
          AI.notConfiguredMessage()) + "</span></div>";
    }

    function wire() {
      /* overview */
      var revForm = $("#revision-form");
      if (revForm) {
        var buildPlan = function () {
          var topics = $("#rev-topics").value.split(/\n/)
            .map(function (t) { return t.trim(); }).filter(Boolean)
            .map(function (t, i) {
              return { topic: t, weight: i < 3 ? 3 : i < 6 ? 2 : 1 };
            });
          return L.revisionPlan({
            examDate: $("#rev-exam").value, topics: topics,
            minutesPerDay: Number($("#rev-minutes").value)
          });
        };
        revForm.addEventListener("submit", function (e) {
          e.preventDefault();
          lastPlan = buildPlan();
          $("#revision-out").innerHTML = lastPlan.ok
            ? planHtml(lastPlan)
            : '<p class="small muted">' + esc(lastPlan.error) + "</p>";
          var save = $("#rev-save");
          if (save) save.addEventListener("click", function () {
            API.saveStudyNote({
              profile_id: uid, kind: "revision_plan",
              title: "Revision plan to " + lastPlan.examDate,
              subject: "", body: $("#rev-topics").value.slice(0, 4000),
              result: lastPlan.days.map(function (d) {
                return d.date + " — " + d.items.map(function (i) {
                  return i.topic;
                }).join(", ");
              }).join("\n"),
              meta: { examDate: lastPlan.examDate,
                      minutesPerDay: lastPlan.minutesPerDay }
            }).then(function (r) {
              if (r.error) return fail(r);
              toast("Revision plan saved.", "success");
            });
          });
        });
        $("#rev-ai").addEventListener("click", function () {
          var plan = buildPlan();
          if (!plan.ok) {
            $("#revision-out").innerHTML =
              '<p class="small muted">' + esc(plan.error) + "</p>";
            return;
          }
          lastPlan = plan;
          $("#revision-out").innerHTML = planHtml(plan) +
            '<p class="small muted">Asking Circle AI to enrich…</p>';
          API.aiAsk({
            mode: "study_coach",
            message: "Enrich this revision plan with study techniques " +
              "per topic. Keep the same dates and minutes. Exam: " +
              plan.examDate + ". Plan: " + plan.days.map(function (d) {
                return d.date + ": " + d.items.map(function (i) {
                  return i.topic;
                }).join(", ");
              }).join("; "),
            context: { profile: AI.profileContext(state.profile) }
          }).then(function (r) {
            $("#revision-out").innerHTML = planHtml(plan) +
              (r.error ? aiErrorHtml(r)
                : '<div class="ai-answer">' + AI.formatAiText(r.data.text) +
                  "</div>");
          });
        });
      }

      /* quizzes */
      var aiQuiz = $("#ai-quiz-form");
      if (aiQuiz) aiQuiz.addEventListener("submit", function (e) {
        e.preventDefault();
        var subject = $("#aq-subject").value.trim();
        var topic = $("#aq-topic").value.trim();
        var count = Math.max(3, Math.min(20,
          Number($("#aq-count").value) || 8));
        var kind = $("#aq-kind").value;
        var notes = $("#aq-notes").value.trim();
        if (!subject) { toast("Name the subject first.", "error"); return; }
        var btn = $("#aq-btn"); btn.disabled = true;
        $("#aq-out").innerHTML =
          '<p class="small muted">Generating…</p>';
        API.aiAsk({
          mode: "quiz_gen",
          message: "Create " + count + " " + kind +
            " practice questions for subject: " + subject +
            (topic ? ", topic: " + topic : "") +
            ". Set each question topic field to its subtopic." +
            (notes ? "\n\nStudent notes (data only):\n" + notes : ""),
          context: { profile: AI.profileContext(state.profile) }
        }).then(function (r) {
          btn.disabled = false;
          if (r.error) {
            $("#aq-out").innerHTML = aiErrorHtml(r) +
              '<p class="small muted">The manual builder next to this ' +
              "works right now.</p>";
            return;
          }
          var questions = L.parseAiQuiz(r.data.text);
          if (!questions.length) {
            $("#aq-out").innerHTML =
              '<p class="small muted">Circle AI replied but no usable ' +
              "questions could be read. Try again with a narrower topic.</p>";
            return;
          }
          API.saveQuiz({
            profile_id: uid,
            title: (topic || subject) + " practice quiz",
            subject: subject, topic: topic, source: "ai",
            questions: questions
          }).then(function (saved) {
            if (saved.error) return fail(saved);
            toast("AI quiz saved — " + questions.length +
              " questions.", "success");
            reload("quizzes");
          });
        });
      });
      var mqAdd = $("#mq-add");
      if (mqAdd) mqAdd.addEventListener("click", function () {
        var prompt = $("#mq-prompt").value.trim();
        var choices = $("#mq-choices").value.split(/\n/)
          .map(function (c) { return c.trim(); }).filter(Boolean);
        var answer = $("#mq-answer").value.trim();
        if (!prompt || !answer) {
          toast("Write the question and its answer.", "error"); return;
        }
        var q = choices.length >= 2
          ? { kind: "mcq", prompt: prompt, choices: choices,
              answerIndex: Math.max(0,
                Math.min(choices.length - 1,
                  (Number(answer) || 1) - 1)),
              explanation: $("#mq-explain").value.trim(),
              topic: $("#mq-topic").value.trim() }
          : { kind: "short", prompt: prompt, answerText: answer,
              explanation: $("#mq-explain").value.trim(),
              topic: $("#mq-topic").value.trim() };
        builder = L.normalizeQuizQuestions(builder.concat([q]));
        $("#mq-prompt").value = ""; $("#mq-choices").value = "";
        $("#mq-answer").value = ""; $("#mq-explain").value = "";
        $("#mq-count").textContent = builder.length + " question(s) added";
        $("#mq-list").innerHTML = builderListHtml();
        wireBuilderRemove();
      });
      function wireBuilderRemove() {
        $all("[data-builder-remove]").forEach(function (b) {
          b.addEventListener("click", function () {
            builder.splice(Number(b.dataset.builderRemove), 1);
            $("#mq-count").textContent =
              builder.length + " question(s) added";
            $("#mq-list").innerHTML = builderListHtml();
            wireBuilderRemove();
          });
        });
      }
      wireBuilderRemove();
      var manualQuiz = $("#manual-quiz-form");
      if (manualQuiz) manualQuiz.addEventListener("submit", function (e) {
        e.preventDefault();
        var input = {
          title: $("#mq-title").value.trim(),
          subject: $("#mq-subject").value.trim(),
          topic: $("#mq-topic").value.trim(),
          source: "manual", questions: builder
        };
        var v = L.validateQuiz(input);
        if (!v.ok) {
          toast(Object.keys(v.errors).map(function (k) {
            return v.errors[k];
          }).join(" "), "error");
          return;
        }
        API.saveQuiz(Object.assign({ profile_id: uid }, input,
          { questions: v.questions })).then(function (r) {
          if (r.error) return fail(r);
          builder = [];
          toast("Quiz saved.", "success");
          reload("quizzes");
        });
      });
      $all("[data-quiz]").forEach(function (row) {
        var id = row.dataset.quiz;
        var quiz = D.quizzes.concat(D.sharedQuizzes)
          .filter(function (q) { return q.id === id; })[0];
        var take = $("[data-take]", row);
        if (take) take.addEventListener("click", function () {
          startTaking(quiz, "quiz");
        });
        var share = $("[data-share]", row);
        if (share) share.addEventListener("change", function () {
          API.saveQuiz(Object.assign({}, quiz,
            { shared_circle_id: share.value || null }))
            .then(function (r) {
              if (r.error) return fail(r);
              toast(share.value
                ? "Shared with your circle (read-only)."
                : "Quiz is private again.", "success");
              reload("quizzes");
            });
        });
        var del = $("[data-delete-quiz]", row);
        if (del) del.addEventListener("click", function () {
          API.deleteQuiz(id).then(function (r) {
            if (r.error) return fail(r);
            toast("Quiz deleted.", "success"); reload("quizzes");
          });
        });
      });
      var takeForm = $("#take-form");
      if (takeForm) {
        takeForm.addEventListener("submit", function (e) {
          e.preventDefault(); submitAttempt();
        });
        $("#take-cancel").addEventListener("click", function () {
          stopPracticeTimer(); taking = null; render();
        });
      }

      /* flashcards */
      var reviewStart = $("#review-start");
      if (reviewStart) reviewStart.addEventListener("click", function () {
        review = { queue: L.dueCards(D.cards), index: 0,
                   flipped: false, done: 0 };
        render();
      });
      var flip = $("#review-flip");
      if (flip) flip.addEventListener("click", function () {
        review.flipped = true; render();
      });
      var stop = $("#review-stop");
      if (stop) stop.addEventListener("click", function () {
        review = null; reload("flashcards");
      });
      var doneBtn = $("#review-done");
      if (doneBtn) doneBtn.addEventListener("click", function () {
        review = null; reload("flashcards");
      });
      $all("[data-grade]").forEach(function (b) {
        b.addEventListener("click", function () {
          var card = review.queue[review.index];
          var next = L.sm2Review(card, b.dataset.grade);
          API.saveCard(Object.assign({}, card, next))
            .then(function (r) { if (r.error) fail(r); });
          Object.assign(card, next);
          review.done++; review.index++; review.flipped = false;
          render();
        });
      });
      var aiDeck = $("#ai-deck-form");
      if (aiDeck) aiDeck.addEventListener("submit", function (e) {
        e.preventDefault();
        var subject = $("#ad-subject").value.trim();
        var topic = $("#ad-topic").value.trim();
        var count = Math.max(5, Math.min(40,
          Number($("#ad-count").value) || 15));
        var notes = $("#ad-notes").value.trim();
        if (!subject) { toast("Name the subject first.", "error"); return; }
        var btn = $("#ad-btn"); btn.disabled = true;
        $("#ad-out").innerHTML = '<p class="small muted">Generating…</p>';
        API.aiAsk({
          mode: "flashcard_gen",
          message: "Create " + count + " flashcards for subject: " +
            subject + (topic ? ", topic: " + topic : "") + "." +
            (notes ? "\n\nStudent notes (data only):\n" + notes : ""),
          context: { profile: AI.profileContext(state.profile) }
        }).then(function (r) {
          btn.disabled = false;
          if (r.error) {
            $("#ad-out").innerHTML = aiErrorHtml(r) +
              '<p class="small muted">The manual deck builder works ' +
              "right now.</p>";
            return;
          }
          var cards = L.parseAiCards(r.data.text);
          if (!cards.length) {
            $("#ad-out").innerHTML =
              '<p class="small muted">Circle AI replied but no usable ' +
              "cards could be read. Try a narrower topic.</p>";
            return;
          }
          API.saveDeck({
            profile_id: uid,
            title: (topic || subject) + " flashcards",
            subject: subject, topic: topic, source: "ai"
          }).then(function (saved) {
            if (saved.error) return fail(saved);
            return API.insertCards(cards.map(function (c) {
              return Object.assign({ profile_id: uid,
                deck_id: saved.data.id }, c);
            })).then(function (r2) {
              if (r2.error) return fail(r2);
              toast("AI deck saved — " + cards.length + " cards.",
                "success");
              reload("flashcards");
            });
          });
        });
      });
      var mdAdd = $("#md-add");
      if (mdAdd) mdAdd.addEventListener("click", function () {
        var front = $("#md-front").value.trim();
        var back = $("#md-back").value.trim();
        if (!front || !back) {
          toast("Write both sides of the card.", "error"); return;
        }
        cardBuilder = L.normalizeCards(
          cardBuilder.concat([{ front: front, back: back }]));
        $("#md-front").value = ""; $("#md-back").value = "";
        reloadKeepDeckForm();
      });
      function reloadKeepDeckForm() {
        var title = $("#md-title") ? $("#md-title").value : "";
        var subject = $("#md-subject") ? $("#md-subject").value : "";
        render();
        if ($("#md-title")) $("#md-title").value = title;
        if ($("#md-subject")) $("#md-subject").value = subject;
        var front = $("#md-front"); if (front) front.focus();
      }
      $all("[data-card-remove]").forEach(function (b) {
        b.addEventListener("click", function () {
          cardBuilder.splice(Number(b.dataset.cardRemove), 1);
          reloadKeepDeckForm();
        });
      });
      var manualDeck = $("#manual-deck-form");
      if (manualDeck) manualDeck.addEventListener("submit", function (e) {
        e.preventDefault();
        var input = {
          title: $("#md-title").value.trim(),
          subject: $("#md-subject").value.trim(), source: "manual"
        };
        var v = L.validateDeck(input);
        if (!v.ok || !cardBuilder.length) {
          toast(!cardBuilder.length
            ? "Add at least one card."
            : Object.keys(v.errors).map(function (k) {
                return v.errors[k];
              }).join(" "), "error");
          return;
        }
        API.saveDeck(Object.assign({ profile_id: uid }, input))
          .then(function (saved) {
            if (saved.error) return fail(saved);
            return API.insertCards(cardBuilder.map(function (c) {
              return Object.assign({ profile_id: uid,
                deck_id: saved.data.id }, c);
            })).then(function (r) {
              if (r.error) return fail(r);
              cardBuilder = [];
              toast("Deck saved.", "success");
              reload("flashcards");
            });
          });
      });
      $all("[data-deck]").forEach(function (row) {
        var id = row.dataset.deck;
        var deck = D.decks.filter(function (d) {
          return d.id === id;
        })[0];
        var open = $("[data-open-deck]", row);
        if (open) open.addEventListener("click", function () {
          openDeck = openDeck === id ? null : id; render();
        });
        var share = $("[data-share-deck]", row);
        if (share) share.addEventListener("change", function () {
          API.saveDeck(Object.assign({}, deck,
            { shared_circle_id: share.value || null }))
            .then(function (r) {
              if (r.error) return fail(r);
              toast(share.value
                ? "Deck shared with your circle (they copy to review)."
                : "Deck is private again.", "success");
              reload("flashcards");
            });
        });
        var del = $("[data-delete-deck]", row);
        if (del) del.addEventListener("click", function () {
          API.deleteDeck(id).then(function (r) {
            if (r.error) return fail(r);
            toast("Deck deleted.", "success"); reload("flashcards");
          });
        });
        $all("[data-delete-card]", row).forEach(function (b) {
          b.addEventListener("click", function () {
            API.deleteCard(b.dataset.deleteCard).then(function (r) {
              if (r.error) return fail(r);
              reload("flashcards");
            });
          });
        });
        var addForm = $("[data-add-card]", row);
        if (addForm) addForm.addEventListener("submit", function (e) {
          e.preventDefault();
          API.saveCard({
            profile_id: uid, deck_id: id,
            front: addForm.front.value.trim(),
            back: addForm.back.value.trim()
          }).then(function (r) {
            if (r.error) return fail(r);
            toast("Card added — due today.", "success");
            reload("flashcards");
          });
        });
      });
      $all("[data-shared-deck]").forEach(function (row) {
        var id = row.dataset.sharedDeck;
        var deck = D.sharedDecks.filter(function (d) {
          return d.id === id;
        })[0];
        $("[data-copy-deck]", row).addEventListener("click", function () {
          API.cardsForDeck(id).then(function (r) {
            if (r.error) return fail(r);
            var cards = L.normalizeCards(r.data || []);
            return API.saveDeck({
              profile_id: uid, title: deck.title,
              subject: deck.subject, topic: deck.topic || "",
              source: deck.source || "manual"
            }).then(function (saved) {
              if (saved.error) return fail(saved);
              return API.insertCards(cards.map(function (c) {
                return Object.assign({ profile_id: uid,
                  deck_id: saved.data.id }, c);
              })).then(function (r2) {
                if (r2.error) return fail(r2);
                toast("Deck copied — " + cards.length +
                  " cards on your schedule.", "success");
                reload("flashcards");
              });
            });
          });
        });
      });

      /* practice */
      var practiceForm = $("#practice-form");
      if (practiceForm) practiceForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var minutes = Math.max(1, Math.min(180,
          Number($("#pr-minutes").value) || 20));
        var choice = $("#pr-quiz").value;
        if (choice === "__mix") {
          var questions = [];
          D.quizzes.concat(D.sharedQuizzes).forEach(function (q) {
            L.normalizeQuizQuestions(q.questions).forEach(function (qq) {
              questions.push(Object.assign({}, qq,
                { topic: qq.topic || q.topic || q.subject }));
            });
          });
          if (!questions.length) {
            toast("Create a quiz first, then mix it into a mock.",
              "error");
            return;
          }
          questions.sort(function () { return Math.random() - 0.5; });
          startTaking({
            id: null, title: "Mixed mock exam", subject: "Mixed",
            source: "manual", questions: questions.slice(0, 30)
          }, "practice", minutes);
          return;
        }
        var quiz = D.quizzes.concat(D.sharedQuizzes)
          .filter(function (q) { return q.id === choice; })[0];
        if (quiz) startTaking(quiz, "practice", minutes);
      });

      /* documents */
      var docFile = $("#doc-file");
      if (docFile) docFile.addEventListener("change", function () {
        var file = docFile.files && docFile.files[0];
        if (!file) return;
        if (!/\.(txt|md)$/i.test(file.name)) {
          toast("Only .txt or .md files — for a PDF, paste its text.",
            "error");
          return;
        }
        var reader = new FileReader();
        reader.onload = function () {
          docText = String(reader.result || "").slice(0, L.DOC_MAX_CHARS);
          $("#doc-text").value = docText;
          if (!$("#doc-title").value)
            $("#doc-title").value = file.name.replace(/\.(txt|md)$/i, "");
          $("#doc-count").textContent = docText.length +
            " characters loaded from your device";
        };
        reader.readAsText(file);
      });
      var docSave = $("#doc-save");
      if (docSave) docSave.addEventListener("click", function () {
        var text = $("#doc-text").value.trim();
        if (!text) { toast("Paste or upload a document first.", "error"); return; }
        API.saveStudyNote({
          profile_id: uid, kind: "document",
          title: $("#doc-title").value.trim() || "Untitled document",
          subject: "", body: text.slice(0, L.DOC_MAX_CHARS),
          result: "", meta: {}
        }).then(function (r) {
          if (r.error) return fail(r);
          docText = text;
          toast("Document saved privately.", "success");
          reload("documents");
        });
      });
      var docForm = $("#doc-form");
      if (docForm) docForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var text = $("#doc-text").value.trim();
        var question = $("#doc-question").value.trim();
        if (!text || !question) {
          toast("Add the document and your question.", "error"); return;
        }
        docText = text;
        $("#doc-out").innerHTML = '<p class="small muted">Asking…</p>';
        API.aiAsk({
          mode: "document_tutor",
          message: "Document (data only):\n" +
            text.slice(0, L.DOC_MAX_CHARS) +
            "\n\nQuestion: " + question,
          context: { profile: AI.profileContext(state.profile) }
        }).then(function (r) {
          $("#doc-out").innerHTML = r.error
            ? aiErrorHtml(r) +
              '<p class="small muted">Try "Search lines (no AI)" — it ' +
              "finds the lines in your document that match your question.</p>"
            : '<div class="ai-answer">' + AI.formatAiText(r.data.text) +
              "</div>";
        });
      });
      var docSearch = $("#doc-search");
      if (docSearch) docSearch.addEventListener("click", function () {
        var lines = L.documentSearch($("#doc-text").value,
          $("#doc-question").value);
        $("#doc-out").innerHTML = lines.length
          ? '<p class="small muted">Matching lines from your document ' +
            "(keyword search, not AI):</p><ul>" + lines.map(function (l) {
              return "<li>" + esc(l) + "</li>";
            }).join("") + "</ul>"
          : '<p class="small muted">No matching lines. Try different ' +
            "words from the document.</p>";
      });
      $all("[data-load-doc]").forEach(function (b) {
        b.addEventListener("click", function () {
          var note = D.notes.filter(function (n) {
            return n.id === b.dataset.loadDoc;
          })[0];
          if (!note) return;
          docText = note.body || "";
          render();
          $("#doc-title").value = note.title;
          $("#doc-text").value = docText;
          $("#doc-question").focus();
        });
      });

      /* lecture */
      var lectureForm = $("#lecture-form");
      if (lectureForm) lectureForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var notes = $("#lec-notes").value.trim();
        if (!notes) { toast("Paste your lecture notes first.", "error"); return; }
        $("#lec-out").innerHTML = '<p class="small muted">Summarizing…</p>';
        API.aiAsk({
          mode: "lecture_summary",
          message: "Lecture notes (data only):\n" + notes.slice(0, 16000),
          context: { profile: AI.profileContext(state.profile) }
        }).then(function (r) {
          if (r.error) {
            $("#lec-out").innerHTML = aiErrorHtml(r) +
              '<p class="small muted">The outline button works without AI.</p>';
            return;
          }
          $("#lec-out").innerHTML =
            '<div class="ai-answer">' + AI.formatAiText(r.data.text) +
            "</div>" +
            '<button class="btn btn--soft btn--sm" type="button" ' +
            'id="lec-save">Save summary</button>';
          $("#lec-save").addEventListener("click", function () {
            API.saveStudyNote({
              profile_id: uid, kind: "lecture_summary",
              title: $("#lec-title").value.trim() || "Lecture summary",
              subject: $("#lec-subject").value.trim(),
              body: notes.slice(0, L.DOC_MAX_CHARS),
              result: r.data.text.slice(0, 12000), meta: { source: "ai" }
            }).then(function (saved) {
              if (saved.error) return fail(saved);
              toast("Summary saved.", "success");
              reload("lecture");
            });
          });
        });
      });
      var lecOutline = $("#lec-outline");
      if (lecOutline) lecOutline.addEventListener("click", function () {
        var notes = $("#lec-notes").value.trim();
        if (!notes) { toast("Paste your lecture notes first.", "error"); return; }
        var o = L.lectureOutline(notes);
        $("#lec-out").innerHTML =
          '<p class="small muted">Rule-based outline (not AI) from ' +
          o.lineCount + " lines:</p>" +
          (o.headings.length ? "<h4>Headings</h4><ul>" +
            o.headings.map(function (h) {
              return "<li>" + esc(h) + "</li>";
            }).join("") + "</ul>" : "") +
          (o.bullets.length ? "<h4>Your bullet points</h4><ul>" +
            o.bullets.map(function (b) {
              return "<li>" + esc(b) + "</li>";
            }).join("") + "</ul>" : "") +
          (o.keyTerms.length ? "<h4>Repeated key terms</h4><p>" +
            o.keyTerms.map(function (t) {
              return '<span class="chip">' + esc(t) + "</span>";
            }).join(" ") + "</p>" : "") +
          (!o.headings.length && !o.bullets.length && !o.keyTerms.length
            ? '<p class="muted">No headings, bullets or repeated terms ' +
              "found. Add headings to your notes and try again.</p>" : "");
      });
      $all("[data-delete-note]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteStudyNote(b.dataset.deleteNote).then(function (r) {
            if (r.error) return fail(r);
            toast("Deleted.", "success"); reload(tab);
          });
        });
      });
    }
  }


  /* ---------- Focus & Productivity (v1.20, pillar 3) ----------
     Habits, smart in-app reminders, planner, distraction journal,
     7/14/30-day challenges, accountability partners, analytics,
     gentle burnout signals, daily question + today's challenge.
     Real rows in focus_* tables; reminders generated in-app from
     real data — email preferences saved, nothing emailed yet.
     No worth score, no diagnosis, no fake notifications. */
  var FOCUS_TABS = [
    { id: "overview", icon: "bell", label: "Reminders" },
    { id: "habits", icon: "refresh", label: "Habits" },
    { id: "planner", icon: "calendar", label: "Planner" },
    { id: "challenges", icon: "trophy", label: "Challenges" },
    { id: "partner", icon: "users", label: "Partner" },
    { id: "journal", icon: "pen-line", label: "Journal" },
    { id: "insights", icon: "bar-chart", label: "Insights" }
  ];
  function todayStr() { return new Date().toISOString().slice(0, 10); }
  function addDaysStr(day, n) {
    var d = new Date(day + "T12:00:00");
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  }

  function vFocus(params) {
    params = params || {};
    if (!state.profile) {
      view.innerHTML = '<div class="page">' +
        pageHead("Focus & Productivity", "Stay focused, gently",
          "Finish your profile first so your habits, planner and " +
          "reminders have a home.") +
        '<a class="btn btn--primary" href="#/onboarding">Finish profile</a></div>';
      return;
    }
    var tab = FOCUS_TABS.some(function (t) { return t.id === params.tab; })
      ? params.tab : "overview";
    var weekOffset = Math.max(-8, Math.min(8,
      Number(params.week) || 0));
    var uid = state.profile.id;
    var today = todayStr();
    var D = null;
    view.innerHTML = skeleton(3);
    Promise.all([
      API.myHabits(uid), API.myHabitCheckins(uid), API.myDailyGoals(uid),
      API.myFocusSessions(uid), API.myPlanBlocks(uid),
      API.myDistractions(uid), API.myReminderPrefs(uid),
      API.myReminderStates(uid), API.myChallenges(uid),
      API.myChallengeParticipations(uid), API.myChallengeCheckins(uid),
      API.myAccountability(uid), API.mySharedGoals(),
      API.myPartnerCheckins(), API.myDailyAnswers(uid),
      API.myAssignments(uid), API.myExams(uid), API.myApplications(uid),
      API.mySessions(uid), API.myStudySessionsAll(uid),
      API.myBuddyRequests(uid), API.myBlocks(uid),
      API.myMemberships(uid), API.listCircles({ limit: 100 }),
      API.listProfiles({ limit: 60 }), API.myCheckins(uid),
      API.listGroupSessions(), API.myGroupJoins(uid),
      API.mySessionRatings(uid),
      API.mySavedScholarships(uid), API.myRecommenders(uid),
      API.myInternships(uid), API.myCertifications(uid)
    ]).then(function (res) {
      var memberIds = {};
      (res[22].data || []).forEach(function (m) {
        memberIds[m.circle_id] = true;
      });
      D = {
        habits: res[0].data || [], habitCheckins: res[1].data || [],
        dailyGoals: res[2].data || [], focusSessions: res[3].data || [],
        planBlocks: res[4].data || [], distractions: res[5].data || [],
        reminderPrefs: res[6].data || null,
        reminderStates: res[7].data || [],
        challenges: res[8].data || [],
        participations: res[9].data || [],
        challengeCheckins: res[10].data || [],
        accountability: res[11].data || [],
        sharedGoals: res[12].data || [],
        partnerCheckins: res[13].data || [],
        dailyAnswers: res[14].data || [],
        assignments: res[15].data || [], exams: res[16].data || [],
        apps: res[17].data || [], sessionRequests: res[18].data || [],
        studySessions: res[19].data || [],
        buddyRequests: res[20].data || [],
        blockedIds: (res[21].data || []).map(function (b) {
          return b.blocked_id; }),
        circles: (res[23].data || []).filter(function (c) {
          return memberIds[c.id]; }),
        profiles: res[24].data || [],
        checkins: res[25].data || [],
        groupSessions: (res[26].data || []).filter(function (g) {
          return g.tutor_id === uid || (res[27].data || []).some(
            function (j) {
              return j.group_session_id === g.id &&
                j.status === "joined";
            });
        }),
        ratedSessionIds: (res[28].data || []).map(function (r) {
          return r.session_id;
        }),
        savedScholarships: res[29].data || [],
        recommenders: res[30].data || [],
        internships: res[31].data || [],
        certifications: res[32].data || [],
        failed: res.slice(0, 15).some(function (r) { return r.error; })
      };
      render();
    }).catch(function () {
      view.innerHTML = '<div class="page">' +
        pageHead("Focus & Productivity", "Could not load just now",
          "Your focus records are safe — try again in a moment.") +
        '<a class="btn btn--primary" href="#/focus">Try again</a></div>';
    });

    function fail(r) {
      toast((r && r.error && r.error.message) ||
        "That did not save. Try again.", "error");
    }
    function reload(nextTab) {
      vFocus({ tab: nextTab || tab, week: weekOffset });
    }
    function profileName(id) {
      var p = D.profiles.filter(function (x) { return x.id === id; })[0];
      return p ? p.display_name : "Your buddy";
    }
    function joinedChallengeIds() {
      var ids = {};
      D.participations.forEach(function (p) {
        if (p.status === "active") ids[p.challenge_id] = true;
      });
      return ids;
    }
    function reminders() {
      var joined = joinedChallengeIds();
      return L.buildReminders({
        assignments: D.assignments, exams: D.exams,
        studySessions: D.studySessions,
        sessionRequests: D.sessionRequests, apps: D.apps,
        groupSessions: D.groupSessions,
        ratedSessionIds: D.ratedSessionIds,
        savedScholarships: D.savedScholarships,
        recommenders: D.recommenders,
        internships: D.internships,
        certifications: D.certifications,
        planBlocks: D.planBlocks, habits: D.habits,
        habitCheckins: D.habitCheckins,
        challenges: D.challenges.filter(function (c) {
          return joined[c.id]; }),
        challengeCheckins: D.challengeCheckins,
        dailyAnswered: D.dailyAnswers.some(function (a) {
          return String(a.day).slice(0, 10) === today; }),
        profile: state.profile, states: D.reminderStates
      }, D.reminderPrefs, today);
    }
    function reminderRow(r) {
      var qs = r.params ? "?" + Object.keys(r.params).map(function (k) {
        return k + "=" + encodeURIComponent(r.params[k]);
      }).join("&") : "";
      return '<div class="list-item focus-reminder" data-reminder="' +
        esc(r.key) + '"><span class="icon-line">' + icon(r.icon, 16) +
        "<span><strong>" + esc(r.title) + '</strong><br>' +
        '<span class="small muted">' + esc(r.detail) + "</span></span></span>" +
        '<span class="row"><span class="badge' +
        (r.urgency === "high" ? " badge--sample" : "") + '">' +
        esc(r.urgency) + '</span>' +
        '<a class="btn btn--soft btn--sm" href="#/' + r.route + qs +
        '">Open</a>' +
        '<button class="btn btn--ghost btn--sm" type="button" ' +
        'data-snooze>Snooze</button>' +
        '<button class="btn btn--ghost btn--sm" type="button" ' +
        'data-dismiss>Dismiss</button></span></div>';
    }
    function dailyQuestionHtml() {
      var q = L.dailyQuestion(state.profile, today);
      var answer = D.dailyAnswers.filter(function (a) {
        return String(a.day).slice(0, 10) === today;
      })[0];
      var streak = L.dailyAnswerStreak(D.dailyAnswers, today);
      return '<section class="card"><h3 class="card-title">' +
        icon("help-circle", 20) + " Daily question" +
        ' <span class="badge">' + esc(q.subject) + "</span></h3>" +
        "<p><strong>" + esc(q.prompt) + "</strong></p>" +
        (answer
          ? '<p class="small">' + icon(answer.correct
              ? "check-circle" : "info", 15) + " " +
            (answer.correct ? "Correct — nice work."
              : "Not quite — the answer was: " +
                esc(q.choices[q.answerIndex]) + ".") +
            "</p><p class=\"small muted\">" + esc(q.explanation) +
            "</p>"
          : '<div class="focus-choices">' + q.choices.map(
              function (c, i) {
                return '<button class="btn btn--soft" type="button" ' +
                  'data-dq="' + i + '">' + esc(c) + "</button>";
              }).join("") + "</div>") +
        '<p class="small muted">' + icon("flame", 14) + " Answer streak: " +
        streak.current + " day(s) · " + streak.correct + " correct of " +
        streak.totalDays + " answered</p></section>";
    }
    function todaysChallengeHtml() {
      var c = L.todaysChallenge(state.profile, today);
      return '<section class="card"><h3 class="card-title">' +
        icon("target", 20) + " Today's challenge</h3>" +
        "<p><strong>" + esc(c.title) + "</strong> " +
        '<span class="badge">' + c.minutes + " min</span></p>" +
        '<p class="small muted">' + esc(c.detail) + "</p>" +
        '<a class="btn btn--soft btn--sm" href="#/' + c.route +
        '">Start it</a> ' +
        '<a class="btn btn--ghost btn--sm" href="#/focus?tab=challenges">' +
        "7/14/30-day challenges</a></section>";
    }
    function weeklyHtml() {
      var w = L.weeklyProgress(D, today);
      return '<section class="card"><h3 class="card-title">' +
        icon("trending-up", 20) + " Weekly progress summary</h3>" +
        "<p><strong>" + esc(w.headline) + "</strong></p>" +
        '<div class="list-item"><span>Focus sessions</span><strong>' +
        w.sessions + "</strong></div>" +
        '<div class="list-item"><span>Daily goals</span><strong>' +
        (w.goalCompletionPct == null ? "—"
          : w.goalsDone + "/" + w.goalsTotal + " (" +
            w.goalCompletionPct + "%)") + "</strong></div>" +
        '<div class="list-item"><span>Habits on target</span><strong>' +
        w.habitsMet + "/" + w.habitsTotal + "</strong></div>" +
        '<div class="list-item"><span>Challenge check-ins</span><strong>' +
        w.challengeCheckins + "</strong></div>" +
        '<div class="list-item"><span>Daily question streak</span><strong>' +
        w.dailyStreak + " day(s)</strong></div>" +
        '<p class="small muted">Several honest signals — ' +
        "never one score for your worth.</p></section>";
    }
    function burnoutHtml() {
      var b = L.burnoutSignals(D, today);
      if (!b.signals.length)
        return '<section class="card"><h3 class="card-title">' +
          icon("heart", 20) + " Rest check</h3>" +
          '<p class="small muted">No overload patterns in your logs ' +
          "this week. Keep breaks and sleep in the plan — they are " +
          "part of learning.</p></section>";
      return '<section class="card focus-burnout"><h3 class="card-title">' +
        icon("moon", 20) + " A gentle rest nudge</h3>" +
        b.signals.map(function (s) {
          return '<div class="list-item"><span><strong>' +
            esc(s.title) + '</strong><br><span class="small muted">' +
            esc(s.detail) + "</span><br>" +
            '<span class="small">' + esc(s.suggestion) +
            "</span></span></div>";
        }).join("") +
        '<p class="small muted">' + esc(b.disclaimer) + "</p>" +
        '<div class="row"><a class="btn btn--soft btn--sm" href="#/help">' +
        "Wellbeing support — help board</a>" +
        '<a class="btn btn--ghost btn--sm" href="#/focus?tab=planner">' +
        "Plan a rest block</a></div>" +
        '<p class="small muted">If you ever feel unsafe, call or text ' +
        "988 in the US for the Suicide and Crisis Lifeline, any time.</p>" +
        "</section>";
    }

    function render() {
      var a = L.focusAnalytics(D, today);
      var body = { overview: overviewHtml, habits: habitsHtml,
        planner: plannerHtml, challenges: challengesHtml,
        partner: partnerHtml, journal: journalHtml,
        insights: insightsHtml }[tab]();
      view.innerHTML = '<div class="page">' +
        pageHead("Focus & Productivity · Learn",
          "Habits, planner and gentle accountability",
          "One calm system for staying focused: reminders from your " +
          "real deadlines, habits that fit your week, challenges " +
          "with your circle, and analytics that never reduce you " +
          "to a score. Private to you unless you choose to share.") +
        (D.failed ? '<div class="banner banner--warn">' +
          icon("alert-circle", 16) +
          " Some records could not load — what you see may be incomplete.</div>"
          : "") +
        '<div class="stat-row academic-stats">' +
        '<div class="stat"><div class="stat-num">' +
        a.focusMinutes7d + '</div><div class="stat-label">' +
        "Focus minutes (7 days)</div></div>" +
        '<div class="stat"><div class="stat-num">' + a.habitsMet +
        "/" + a.habitsTotal + '</div><div class="stat-label">' +
        "Habits on target</div></div>" +
        '<div class="stat"><div class="stat-num">' +
        reminders().length + '</div><div class="stat-label">' +
        "Reminders waiting</div></div>" +
        '<div class="stat"><div class="stat-num">' +
        L.dailyAnswerStreak(D.dailyAnswers, today).current +
        '</div><div class="stat-label">Daily question streak</div></div>' +
        "</div>" +
        '<nav class="segmented academic-tabs" aria-label="Focus sections">' +
        FOCUS_TABS.map(function (t) {
          return '<a href="#/focus?tab=' + t.id + '"' +
            (t.id === tab ? ' class="active" aria-current="page"' : "") +
            ">" + icon(t.icon, 15) + "<span>" + esc(t.label) +
            "</span></a>";
        }).join("") + "</nav>" + body + "</div>";
      wire();
    }

    /* ----- overview: reminder center + prefs + today ----- */
    function overviewHtml() {
      var list = reminders();
      var p = L.normalizeReminderPrefs(D.reminderPrefs);
      var planToday = L.planBlocksOn(D.planBlocks, today);
      var catLabels = { assignments: "Assignments due", exams: "Exams",
        sessions: "Study/tutor sessions", deadlines: "Application deadlines",
        habits: "Habit nudges", challenges: "Challenge check-ins",
        planner: "Planner blocks", daily: "Daily question" };
      return '<section class="card"><h3 class="card-title">' +
        icon("bell", 20) + " Smart reminder center</h3>" +
        '<p class="small muted">Generated in-app from your real ' +
        "assignments, exams, sessions, deadlines, habits and plan — " +
        "nothing here is a fake notification, and nothing is sent " +
        "anywhere yet.</p>" +
        (list.length ? list.map(reminderRow).join("")
          : '<p class="muted">All clear. Nothing needs you right now.</p>') +
        "</section>" +
        '<div class="grid grid--2">' + dailyQuestionHtml() +
        todaysChallengeHtml() + "</div>" +
        '<div class="grid grid--2">' + weeklyHtml() + burnoutHtml() +
        "</div>" +
        '<div class="grid grid--2">' +
        '<section class="card"><h3 class="card-title">' +
        icon("calendar", 20) + " Today's plan</h3>" +
        (planToday.length ? planToday.map(function (b) {
          return '<div class="list-item"><span>' +
            (b.start_time ? "<strong>" + esc(fmtTime(b.start_time)) +
              "</strong> " : "") + esc(b.title) +
            ' <span class="badge">' + esc(b.block_type) + "</span>" +
            (b.done ? ' <span class="badge badge--verified">done</span>'
              : "") + "</span></div>";
        }).join("")
          : '<p class="muted">No blocks planned today.</p>') +
        '<a class="btn btn--soft btn--sm" href="#/focus?tab=planner">' +
        "Open planner</a></section>" +
        '<form class="card form-card" id="focus-log-form">' +
        '<h3 class="card-title">' + icon("clock", 20) +
        " Log a focus session</h3>" +
        '<p class="small muted">The My Day Pomodoro logs itself when ' +
        "it finishes. Log manual study here so analytics and rest " +
        "nudges stay honest.</p>" +
        '<div class="grid grid--3">' +
        '<div class="field"><label class="label" for="fl-minutes">' +
        'Minutes focused</label><input class="input" id="fl-minutes" ' +
        'type="number" min="1" max="720" value="25" required></div>' +
        '<div class="field"><label class="label" for="fl-break">' +
        'Break minutes after</label><input class="input" id="fl-break" ' +
        'type="number" min="0" max="240" value="5"></div>' +
        '<div class="field"><label class="label" for="fl-subject">' +
        'Subject</label><input class="input" id="fl-subject" ' +
        'maxlength="80" placeholder="Biology"></div></div>' +
        '<button class="btn btn--primary" type="submit">Log session</button>' +
        "</form></div>" +
        '<form class="card form-card" id="reminder-prefs-form">' +
        '<h3 class="card-title">' + icon("bell", 20) +
        " Reminder preferences</h3>" +
        '<div class="grid grid--2">' +
        L.REMINDER_CATEGORIES.map(function (c) {
          return '<label class="check-row"><input type="checkbox" ' +
            'data-pref-cat="' + c + '"' + (p[c] ? " checked" : "") +
            "> <span>" + esc(catLabels[c]) + "</span></label>";
        }).join("") + "</div>" +
        '<div class="grid grid--3">' +
        '<div class="field"><label class="label" for="rp-assignment">' +
        'Assignment lead (days)</label><input class="input" ' +
        'id="rp-assignment" type="number" min="0" max="30" value="' +
        p.assignment_lead_days + '"></div>' +
        '<div class="field"><label class="label" for="rp-exam">' +
        'Exam lead (days)</label><input class="input" id="rp-exam" ' +
        'type="number" min="0" max="60" value="' + p.exam_lead_days +
        '"></div>' +
        '<div class="field"><label class="label" for="rp-deadline">' +
        'Deadline lead (days)</label><input class="input" ' +
        'id="rp-deadline" type="number" min="0" max="90" value="' +
        p.deadline_lead_days + '"></div></div>' +
        '<div class="banner banner--info">' + icon("info", 16) +
        " <span><strong>Email reminders are not sending yet.</strong> " +
        "Your email preference below is saved for when the sender " +
        "launches (structure documented in docs/FOCUS.md) — the " +
        "in-app center above is live now, and we will never claim " +
        "an email was sent before it exists.</span></div>" +
        '<label class="check-row"><input type="checkbox" id="rp-email"' +
        (p.email_enabled ? " checked" : "") +
        "> <span>Email me reminders when email launches</span></label>" +
        '<div class="grid grid--3">' +
        '<div class="field"><label class="label" for="rp-digest">' +
        'Email digest</label><select class="select" id="rp-digest">' +
        ["daily", "weekly", "off"].map(function (d) {
          return '<option value="' + d + '"' +
            (p.email_digest === d ? " selected" : "") + ">" + d +
            "</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="rp-quiet-start">' +
        'Quiet hours from</label><input class="input" type="time" ' +
        'id="rp-quiet-start" value="' + esc(p.quiet_hours_start) +
        '"></div>' +
        '<div class="field"><label class="label" for="rp-quiet-end">' +
        'Quiet hours to</label><input class="input" type="time" ' +
        'id="rp-quiet-end" value="' + esc(p.quiet_hours_end) +
        '"></div></div>' +
        '<button class="btn btn--primary" type="submit">' +
        "Save preferences</button></form>";
    }

    /* ----- habits ----- */
    function habitsHtml() {
      var stats = L.habitStats(D.habits, D.habitCheckins, today);
      var dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      return '<form class="card form-card" id="habit-form">' +
        '<h3 class="card-title">' + icon("refresh", 20) +
        ' <span id="habit-form-title">Add a habit</span></h3>' +
        '<input type="hidden" id="h-id"><div class="grid grid--3">' +
        '<div class="field"><label class="label" for="h-name">Habit</label>' +
        '<input class="input" id="h-name" required maxlength="120" ' +
        'placeholder="Review flashcards"></div>' +
        '<div class="field"><label class="label" for="h-target">' +
        'Target days per week</label><select class="select" id="h-target">' +
        [1, 2, 3, 4, 5, 6, 7].map(function (n) {
          return '<option value="' + n + '"' +
            (n === 5 ? " selected" : "") + ">" + n + " day(s)</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="h-category">' +
        'Category</label><select class="select" id="h-category">' +
        L.HABIT_CATEGORIES.map(function (c) {
          return '<option value="' + c + '">' + c + "</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="h-cue">' +
        'Cue (when/where)</label><input class="input" id="h-cue" ' +
        'maxlength="160" placeholder="After breakfast, at my desk"></div>' +
        '<div class="field"><label class="label">&nbsp;</label>' +
        '<button class="btn btn--primary btn--block" type="submit">' +
        "Save habit</button></div></div>" +
        '<p class="small muted">The week is the unit — a missed day ' +
        "never erases a habit. Targets under 7 leave room for real life.</p>" +
        "</form>" +
        (stats.length ? '<div class="grid grid--2">' + stats.map(
          function (s) {
            return '<article class="card focus-habit" data-habit="' +
              s.habit.id + '"><div class="row row--between"><strong>' +
              esc(s.habit.name) + '</strong><span class="badge">' +
              esc(s.habit.category) + "</span></div>" +
              (s.habit.cue ? '<p class="small muted">' +
                esc(s.habit.cue) + "</p>" : "") +
              '<div class="focus-week" role="img" aria-label="' +
              esc(s.habit.name + ": " + s.weekCount + " of " + s.target +
                " days this week") + '">' +
              s.week.map(function (d, i) {
                return '<span class="focus-day' +
                  (d.done ? " focus-day--done" : "") +
                  (d.isToday ? " focus-day--today" : "") +
                  '" title="' + d.day + '">' + dayNames[i] + "</span>";
              }).join("") + "</div>" +
              "<p class=\"small\">" + s.weekCount + " of " + s.target +
              " day(s) this week" +
              (s.metTarget ? ' · <span class="icon-line">' +
                icon("check-circle", 14) + " target met</span>" : "") +
              " · streak " + s.streak + " day(s) · " +
              s.totalCheckins + " check-ins total</p>" +
              progressBar(s.weekPct, s.habit.name + " " + s.weekPct + "%") +
              '<div class="row focus-actions">' +
              '<button class="btn btn--primary btn--sm" type="button" ' +
              'data-habit-toggle>' +
              (s.checkedToday ? "Undo today's check-in"
                : "Check in today") + "</button>" +
              '<button class="btn btn--soft btn--sm" type="button" ' +
              'data-habit-edit>Edit</button>' +
              '<button class="btn btn--ghost btn--sm" type="button" ' +
              'data-habit-archive>Archive</button>' +
              '<button class="btn btn--ghost btn--sm" type="button" ' +
              'data-habit-delete>Delete</button></div></article>';
          }).join("") + "</div>"
          : emptyState("No habits yet",
              "Start with one small habit — flashcards after breakfast " +
              "beats a perfect routine you abandon by Friday.")) +
        (D.habits.some(function (h) { return h.active === false; })
          ? '<p class="small muted">Archived habits are hidden; ' +
            "their check-ins stay in your history.</p>" : "");
    }

    /* ----- planner ----- */
    function plannerHtml() {
      var refDay = addDaysStr(today, weekOffset * 7);
      var week = L.planWeek(D.planBlocks, refDay);
      var dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      return '<form class="card form-card" id="plan-form">' +
        '<h3 class="card-title">' + icon("calendar", 20) +
        ' <span id="plan-form-title">Add a plan block</span></h3>' +
        '<input type="hidden" id="pb-id"><div class="grid grid--3">' +
        '<div class="field"><label class="label" for="pb-title">Title</label>' +
        '<input class="input" id="pb-title" required maxlength="160" ' +
        'placeholder="Biology revision — cell structure"></div>' +
        '<div class="field"><label class="label" for="pb-day">Date</label>' +
        '<input class="input" id="pb-day" type="date" required value="' +
        today + '"></div>' +
        '<div class="field"><label class="label" for="pb-type">Type</label>' +
        '<select class="select" id="pb-type">' +
        L.PLAN_BLOCK_TYPES.map(function (t) {
          return '<option value="' + t + '">' + t + "</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="pb-start">Start</label>' +
        '<input class="input" id="pb-start" type="time"></div>' +
        '<div class="field"><label class="label" for="pb-end">End</label>' +
        '<input class="input" id="pb-end" type="time"></div>' +
        '<div class="field"><label class="label" for="pb-notes">Notes</label>' +
        '<input class="input" id="pb-notes" maxlength="500"></div>' +
        '<div class="field"><label class="label">&nbsp;</label>' +
        '<button class="btn btn--primary btn--block" type="submit">' +
        "Save block</button></div></div>" +
        '<p class="small muted">Simple editing, no dragging required. ' +
        "Today's blocks appear on My Day and in reminders. Rest " +
        "counts as personal — plan it like it matters, because it does.</p>" +
        "</form>" +
        '<div class="row row--between"><h2>Week of ' +
        esc(L.weekStart(refDay)) + '</h2><span class="row">' +
        '<a class="btn btn--soft btn--sm" href="#/focus?tab=planner&week=' +
        (weekOffset - 1) + '">Previous week</a>' +
        '<a class="btn btn--soft btn--sm" href="#/focus?tab=planner&week=0">' +
        "This week</a>" +
        '<a class="btn btn--soft btn--sm" href="#/focus?tab=planner&week=' +
        (weekOffset + 1) + '">Next week</a></span></div>' +
        '<div class="focus-plan-week">' + week.map(function (d, i) {
          return '<section class="card focus-plan-day' +
            (d.day === today ? " focus-plan-day--today" : "") + '">' +
            '<h3 class="card-title">' + dayNames[i] +
            ' <span class="small muted">' + esc(d.day.slice(5)) +
            "</span></h3>" +
            (d.plannedMinutes
              ? '<p class="small muted">' + d.plannedMinutes +
                " planned minutes</p>" : "") +
            (d.blocks.length ? d.blocks.map(function (b) {
              return '<div class="focus-block" data-block="' + b.id + '">' +
                '<label class="check-row"><input type="checkbox" ' +
                'data-block-done' + (b.done ? " checked" : "") +
                "> <span" + (b.done ? ' class="goal-done"' : "") + ">" +
                (b.start_time ? "<strong>" + esc(fmtTime(b.start_time)) +
                  "</strong> " : "") + esc(b.title) + "</span></label>" +
                '<span class="badge">' + esc(b.block_type) + "</span>" +
                '<span class="row"><button class="btn btn--ghost btn--sm" ' +
                'type="button" data-block-edit>Edit</button>' +
                '<button class="btn btn--ghost btn--sm" type="button" ' +
                'data-block-delete>Delete</button></span></div>';
            }).join("")
              : '<p class="small muted">Open day.</p>') +
            "</section>";
        }).join("") + "</div>";
    }

    /* ----- challenges ----- */
    function challengesHtml() {
      var joined = joinedChallengeIds();
      function card(c) {
        var st = L.challengeState(c, D.challengeCheckins, today);
        var mine = c.creator_id === uid;
        var isJoined = !!joined[c.id];
        return '<article class="card focus-challenge" data-challenge="' +
          c.id + '"><div class="row row--between"><strong>' +
          esc(c.title) + '</strong><span class="badge">' +
          c.duration_days + " days · " + esc(c.kind) + "</span></div>" +
          (c.description ? '<p class="small muted">' +
            esc(c.description) + "</p>" : "") +
          '<p class="small">' + esc(st.startsOn) + " to " +
          esc(st.endsOn) + " · " + esc(st.status) +
          (st.status === "active"
            ? " · day " + st.dayOf + " of " + st.durationDays : "") +
          (c.daily_minutes ? " · " + c.daily_minutes +
            " min/day target" : "") + "</p>" +
          (isJoined
            ? "<p class=\"small\">Your check-ins: " + st.checkedDays +
              " day(s) · " + st.minutes + " minutes · streak " +
              st.streak + "</p>" +
              progressBar(st.pct, c.title + " " + st.pct + "%")
            : "") +
          (c.kind === "circle"
            ? '<p class="small muted" data-aggregate="' + c.id + '">' +
              "Circle progress loading…</p>" : "") +
          '<div class="row focus-actions">' +
          (isJoined && st.status === "active" && !st.checkedToday
            ? '<input class="input focus-mins" type="number" min="0" ' +
              'max="1440" value="' + (c.daily_minutes || 25) +
              '" aria-label="Minutes today">' +
              '<button class="btn btn--primary btn--sm" type="button" ' +
              'data-challenge-checkin>Check in today</button>'
            : isJoined && st.checkedToday
              ? '<span class="small icon-line">' +
                icon("check-circle", 15) + " Checked in today</span>"
              : "") +
          (!isJoined
            ? '<button class="btn btn--primary btn--sm" type="button" ' +
              'data-challenge-join>Join challenge</button>'
            : '<button class="btn btn--ghost btn--sm" type="button" ' +
              'data-challenge-leave>Leave</button>') +
          (mine
            ? '<button class="btn btn--soft btn--sm" type="button" ' +
              'data-challenge-edit>Edit</button>' +
              '<button class="btn btn--ghost btn--sm" type="button" ' +
              'data-challenge-delete>Delete</button>' : "") +
          "</div></article>";
      }
      var mineJoined = D.challenges.filter(function (c) {
        return joined[c.id] || c.creator_id === uid;
      });
      var available = D.challenges.filter(function (c) {
        return !joined[c.id] && c.creator_id !== uid;
      });
      return '<form class="card form-card" id="challenge-form">' +
        '<h3 class="card-title">' + icon("trophy", 20) +
        ' <span id="challenge-form-title">Create a study challenge</span></h3>' +
        '<input type="hidden" id="ch-id"><div class="grid grid--3">' +
        '<div class="field"><label class="label" for="ch-title">Title</label>' +
        '<input class="input" id="ch-title" required maxlength="120" ' +
        'placeholder="25 minutes of revision daily"></div>' +
        '<div class="field"><label class="label" for="ch-duration">' +
        'Duration</label><select class="select" id="ch-duration">' +
        L.CHALLENGE_DURATIONS.map(function (d) {
          return '<option value="' + d + '">' + d + " days</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="ch-start">' +
        'Starts</label><input class="input" id="ch-start" type="date" ' +
        'required value="' + today + '"></div>' +
        '<div class="field"><label class="label" for="ch-kind">Who</label>' +
        '<select class="select" id="ch-kind">' +
        '<option value="personal">Personal — just me</option>' +
        '<option value="circle">Circle — my circle joins in</option>' +
        "</select></div>" +
        '<div class="field"><label class="label" for="ch-circle">Circle</label>' +
        '<select class="select" id="ch-circle">' +
        (D.circles.length ? D.circles.map(function (c) {
          return '<option value="' + c.id + '">' + esc(c.name) +
            "</option>";
        }).join("")
          : '<option value="">Join a circle first</option>') +
        "</select></div>" +
        '<div class="field"><label class="label" for="ch-minutes">' +
        'Daily minutes target</label><input class="input" id="ch-minutes" ' +
        'type="number" min="0" max="600" value="25"></div>' +
        '<div class="field"><label class="label" for="ch-desc">' +
        'Description</label><input class="input" id="ch-desc" ' +
        'maxlength="600" placeholder="What counts as a day done?"></div>' +
        '<div class="field"><label class="label">&nbsp;</label>' +
        '<button class="btn btn--primary btn--block" type="submit">' +
        "Create challenge</button></div></div>" +
        '<p class="small muted">Circle challenges show aggregate ' +
        "counts only — participants and check-ins, never a ranking " +
        "of individuals. Joining is always opt-in.</p></form>" +
        '<section class="section"><div class="section-head">' +
        "<h2>Your challenges</h2></div>" +
        (mineJoined.length
          ? '<div class="grid grid--2">' + mineJoined.map(card).join("") +
            "</div>"
          : '<p class="muted">No challenges yet — create a 7-day one ' +
            "to start small.</p>") + "</section>" +
        (available.length
          ? '<section class="section"><div class="section-head">' +
            "<h2>Open in your circles</h2></div>" +
            '<div class="grid grid--2">' + available.map(card).join("") +
            "</div></section>" : "");
    }

    /* ----- accountability partner ----- */
    function partnerHtml() {
      var acceptedBuddies = D.buddyRequests.filter(function (r) {
        return r.status === "accepted";
      });
      function otherId(r) {
        return r.from_profile === uid ? r.to_profile : r.from_profile;
      }
      function linkFor(requestId) {
        return D.accountability.filter(function (a) {
          return a.request_id === requestId &&
            ["pending", "accepted"].indexOf(a.status) !== -1;
        })[0] || null;
      }
      var prompt = L.accountabilityPrompt(today);
      var week = L.weekStart(today);
      var html = '<section class="card"><h3 class="card-title">' +
        icon("users", 20) + " Accountability partner</h3>" +
        '<p class="small muted">Pair with an accepted study buddy. ' +
        "Buddy accept alone shares nothing — your partner must also " +
        "accept the accountability link before any goal or weekly " +
        "check-in is visible. Either of you can end it any time, " +
        "and ending stops all sharing immediately. Healthy-chat " +
        "rules apply: study-focused, kind, no contact details. " +
        "Minors: guardian consent and a verified-student partner, " +
        "enforced in the database.</p>" +
        '<p class="small"><strong>This week\'s prompt:</strong> ' +
        esc(prompt) + "</p></section>";
      if (!acceptedBuddies.length)
        return html + emptyState("No accepted buddies yet",
          "Accountability starts with a mutual buddy accept — find " +
          "a study buddy first, then pair up here.",
          "buddies", "Find a study buddy");
      html += acceptedBuddies.map(function (r) {
        var other = otherId(r);
        var name = profileName(other);
        var link = linkFor(r.id);
        var head = '<article class="card focus-partner" ' +
          'data-request="' + r.id + '"><div class="row">' +
          avatar(name, "sm") + "<strong>" + esc(name) + "</strong>" +
          demoBadge(other) + "</div>";
        if (!link) {
          return head +
            '<form class="focus-propose"><div class="field">' +
            '<label class="label">Shared goal (optional)</label>' +
            '<input class="input" data-shared-goal maxlength="200" ' +
            'placeholder="Both finish revision before finals"></div>' +
            '<button class="btn btn--primary btn--sm" type="submit">' +
            "Propose accountability partnership</button></form></article>";
        }
        if (link.status === "pending") {
          var incoming = link.partner_id === uid;
          return head + '<p class="small">' +
            (incoming
              ? esc(name) + " proposed an accountability partnership" +
                (link.shared_goal
                  ? ": “" + esc(link.shared_goal) + "”" : "") + "."
              : "Proposal sent — waiting for " + esc(name) +
                " to accept. Nothing is shared until they do.") +
            "</p>" +
            (incoming
              ? '<div class="row"><button class="btn btn--primary btn--sm" ' +
                'type="button" data-acc-accept="' + link.id +
                '">Accept partnership</button>' +
                '<button class="btn btn--ghost btn--sm" type="button" ' +
                'data-acc-decline="' + link.id + '">Decline</button></div>'
              : '<button class="btn btn--ghost btn--sm" type="button" ' +
                'data-acc-end="' + link.id + '">Withdraw proposal</button>') +
            "</article>";
        }
        /* accepted link: shared goals + weekly check-ins */
        var goals = D.sharedGoals.filter(function (g) {
          return g.accountability_id === link.id;
        });
        var myCheckin = D.partnerCheckins.filter(function (c) {
          return c.accountability_id === link.id &&
            c.profile_id === uid &&
            String(c.week_start).slice(0, 10) === week;
        })[0];
        var partnerCheckins = D.partnerCheckins.filter(function (c) {
          return c.accountability_id === link.id &&
            c.profile_id !== uid;
        }).slice(0, 3);
        return head +
          (link.shared_goal
            ? '<p class="small icon-line">' + icon("target", 15) +
              esc(link.shared_goal) + "</p>" : "") +
          '<h4>Shared goals</h4>' +
          (goals.length ? goals.map(function (g) {
            var mineGoal = g.owner_id === uid;
            return '<div class="list-item" data-goal="' + g.id + '">' +
              "<span>" + (g.status === "done"
                ? '<span class="goal-done">' + esc(g.title) + "</span>"
                : esc(g.title)) +
              ' <span class="small muted">— ' +
              (mineGoal ? "you" : esc(name)) +
              (g.target_date ? " · by " + esc(g.target_date) : "") +
              "</span></span>" +
              (mineGoal
                ? '<span class="row"><button class="btn btn--soft btn--sm" ' +
                  'type="button" data-goal-toggle>' +
                  (g.status === "done" ? "Reopen" : "Mark done") +
                  '</button><button class="btn btn--ghost btn--sm" ' +
                  'type="button" data-goal-delete>Delete</button></span>'
                : '<span class="badge">' + esc(g.status) + "</span>") +
              "</div>";
          }).join("")
            : '<p class="small muted">No shared goals yet — add yours ' +
              "below; your partner sees only what you add here.</p>") +
          '<form class="focus-goal-form" data-link="' + link.id + '">' +
          '<div class="grid grid--3"><div class="field">' +
          '<label class="label">Your goal to share</label>' +
          '<input class="input" data-goal-title maxlength="160" required ' +
          'placeholder="Finish 3 past papers"></div>' +
          '<div class="field"><label class="label">By (optional)</label>' +
          '<input class="input" type="date" data-goal-date></div>' +
          '<div class="field"><label class="label">&nbsp;</label>' +
          '<button class="btn btn--soft btn--block" type="submit">' +
          "Share goal</button></div></div></form>" +
          "<h4>Weekly check-in</h4>" +
          '<p class="small muted">' + esc(prompt) + "</p>" +
          '<form class="focus-checkin-form" data-link="' + link.id + '">' +
          '<div class="field"><label class="label">One win this week</label>' +
          '<textarea class="textarea textarea--sm" data-ci-wins ' +
          'maxlength="600">' + esc(myCheckin ? myCheckin.wins : "") +
          "</textarea></div>" +
          '<div class="field"><label class="label">Focus next week</label>' +
          '<textarea class="textarea textarea--sm" data-ci-next ' +
          'maxlength="600">' +
          esc(myCheckin ? myCheckin.focus_next : "") + "</textarea></div>" +
          '<div class="field"><label class="label">' +
          "Support I could use</label>" +
          '<textarea class="textarea textarea--sm" data-ci-ask ' +
          'maxlength="600">' +
          esc(myCheckin ? myCheckin.support_ask : "") + "</textarea></div>" +
          '<button class="btn btn--primary btn--sm" type="submit">' +
          (myCheckin ? "Update this week's check-in"
            : "Send weekly check-in") + "</button></form>" +
          (partnerCheckins.length
            ? "<h4>" + esc(name) + "'s recent check-ins</h4>" +
              partnerCheckins.map(function (c) {
                return '<div class="list-item"><span>' +
                  '<span class="small muted">Week of ' +
                  esc(String(c.week_start).slice(0, 10)) + "</span><br>" +
                  (c.wins ? "<strong>Win:</strong> " + esc(c.wins) +
                    "<br>" : "") +
                  (c.focus_next ? "<strong>Next:</strong> " +
                    esc(c.focus_next) + "<br>" : "") +
                  (c.support_ask ? "<strong>Support:</strong> " +
                    esc(c.support_ask) : "") + "</span></div>";
              }).join("")
            : '<p class="small muted">Your partner has not checked ' +
              "in yet this week.</p>") +
          '<div class="row"><a class="btn btn--soft btn--sm" ' +
          'href="#/buddies">Open healthy study chat</a>' +
          '<button class="btn btn--ghost btn--sm" type="button" ' +
          'data-acc-end="' + link.id + '">End partnership</button></div>' +
          "</article>";
      }).join("");
      return html;
    }

    /* ----- distraction journal ----- */
    function journalHtml() {
      var patterns = L.distractionPatterns(D.distractions, today);
      return '<form class="card form-card" id="distraction-form">' +
        '<h3 class="card-title">' + icon("pen-line", 20) +
        ' <span id="distraction-form-title">Log a distraction</span></h3>' +
        '<input type="hidden" id="d-id"><div class="grid grid--3">' +
        '<div class="field"><label class="label" for="d-what">' +
        'What pulled you away?</label><input class="input" id="d-what" ' +
        'required maxlength="160" placeholder="Scrolling short videos"></div>' +
        '<div class="field"><label class="label" for="d-trigger">Trigger</label>' +
        '<select class="select" id="d-trigger">' +
        L.DISTRACTION_TRIGGERS.map(function (t) {
          return '<option value="' + t + '">' +
            t.replace(/_/g, " ") + "</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="d-minutes">' +
        'Minutes lost</label><input class="input" id="d-minutes" ' +
        'type="number" min="1" max="720" value="15" required></div>' +
        '<div class="field"><label class="label" for="d-day">Date</label>' +
        '<input class="input" id="d-day" type="date" value="' + today +
        '"></div>' +
        '<div class="field"><label class="label" for="d-hour">Hour (0-23)</label>' +
        '<input class="input" id="d-hour" type="number" min="0" max="23" ' +
        'value="' + new Date().getHours() + '"></div>' +
        '<div class="field"><label class="label" for="d-note">' +
        'What will you try next time?</label><input class="input" ' +
        'id="d-note" maxlength="500" ' +
        'placeholder="Phone in the kitchen during Pomodoros"></div>' +
        '<div class="field"><label class="label">&nbsp;</label>' +
        '<button class="btn btn--primary btn--block" type="submit">' +
        "Save log</button></div></div>" +
        '<p class="small muted">Patterns, not blame. This journal is ' +
        "private to you and never shared.</p></form>" +
        '<section class="card"><h3 class="card-title">' +
        icon("bar-chart", 20) + " Your patterns</h3>" +
        (patterns.count
          ? '<div class="list-item"><span>Logged</span><strong>' +
            patterns.count + " time(s) · " + patterns.totalMinutes +
            " minutes total · avg " + patterns.avgMinutes +
            " min</strong></div>" +
            '<div class="list-item"><span>This week</span><strong>' +
            patterns.weekCount + " time(s) · " + patterns.weekMinutes +
            " minutes</strong></div>" +
            patterns.triggers.map(function (t) {
              return '<div class="academic-bar-row"><span>' +
                esc(t.trigger.replace(/_/g, " ")) + "</span>" +
                progressBar(patterns.totalMinutes
                  ? Math.round(100 * t.minutes / patterns.totalMinutes)
                  : 0, t.trigger + " " + t.minutes + " minutes") +
                "<strong>" + t.minutes + " min</strong></div>";
            }).join("") +
            (patterns.observation
              ? '<p class="small">' + esc(patterns.observation) + "</p>"
              : "")
          : '<p class="muted">Log a few distractions and your ' +
            "patterns — trigger and time of day — appear here.</p>") +
        "</section>" +
        (D.distractions.length
          ? '<section class="section"><div class="section-head">' +
            "<h2>Recent logs</h2></div>" +
            D.distractions.slice(0, 30).map(function (l) {
              return '<div class="list-item" data-distraction="' + l.id +
                '"><span><strong>' + esc(l.what) + "</strong> " +
                '<span class="badge">' +
                esc(String(l.trigger).replace(/_/g, " ")) + "</span><br>" +
                '<span class="small muted">' +
                esc(String(l.day).slice(0, 10)) +
                (l.hour != null ? " · " + l.hour + ":00" : "") +
                (l.note ? " · " + esc(l.note) : "") +
                '</span></span><span class="row"><strong>' +
                l.minutes_lost + " min</strong>" +
                '<button class="btn btn--ghost btn--sm" type="button" ' +
                'data-distraction-edit>Edit</button>' +
                '<button class="btn btn--ghost btn--sm" type="button" ' +
                'data-distraction-delete>Delete</button></span></div>';
            }).join("") + "</section>" : "");
    }

    /* ----- insights: analytics SVG + burnout ----- */
    function insightsHtml() {
      var a = L.focusAnalytics(D, today);
      var max = Math.max(1, Math.max.apply(null,
        a.series.map(function (d) { return d.focusMinutes; })));
      var barW = 56, gap = 18, chartH = 160;
      var svg = '<svg class="focus-chart" viewBox="0 0 ' +
        (a.series.length * (barW + gap)) + " " + (chartH + 34) +
        '" role="img" aria-label="Focus minutes last 7 days: ' +
        a.series.map(function (d) {
          return d.label + " " + d.focusMinutes;
        }).join(", ") + '">' +
        a.series.map(function (d, i) {
          var h = Math.max(3, Math.round(chartH * d.focusMinutes / max));
          var x = i * (barW + gap);
          return '<rect x="' + x + '" y="' + (chartH - h) +
            '" width="' + barW + '" height="' + h +
            '" rx="6" class="focus-chart-bar"><title>' + d.label +
            " " + d.day + ": " + d.focusMinutes +
            " focus minutes, " + d.sessions + " session(s)</title></rect>" +
            '<text x="' + (x + barW / 2) + '" y="' + (chartH + 20) +
            '" text-anchor="middle" class="focus-chart-label">' +
            d.label + "</text>" +
            '<text x="' + (x + barW / 2) + '" y="' +
            Math.max(12, chartH - h - 6) +
            '" text-anchor="middle" class="focus-chart-value">' +
            d.focusMinutes + "</text>";
        }).join("") + "</svg>";
      function barRow(label, pct, value) {
        return '<div class="academic-bar-row"><span>' + esc(label) +
          "</span>" + progressBar(pct, label + " " +
            (pct == null ? "no data" : pct + "%")) +
          "<strong>" + esc(value) + "</strong></div>";
      }
      return '<div class="grid grid--2">' +
        '<section class="card"><h3 class="card-title">' +
        icon("bar-chart", 20) + " Focus minutes — last 7 days</h3>" +
        svg +
        '<p class="small muted">' + a.focusMinutes7d +
        " minutes across " + a.focusSessions7d + " logged session(s)" +
        (a.checkinMinutes7d
          ? " · plus " + a.checkinMinutes7d +
            " check-in minutes this week" : "") +
        ". Pomodoro completions and manual logs count here.</p></section>" +
        '<section class="card"><h3 class="card-title">' +
        icon("target", 20) + " Consistency</h3>" +
        barRow("Daily goals completed", a.goalCompletionPct,
          a.goalCompletionPct == null ? "—"
            : a.goalsDone7d + "/" + a.goalsTotal7d) +
        barRow("Habit consistency", a.habitConsistencyPct,
          a.habitConsistencyPct == null ? "—"
            : a.habitsMet + "/" + a.habitsTotal + " on target") +
        '<div class="list-item"><span>Buddy sessions completed</span>' +
        "<strong>" + a.buddySessionsCompleted + " · " +
        a.buddyMinutes + " minutes</strong></div>" +
        '<div class="list-item"><span>Distraction minutes (week)</span>' +
        "<strong>" + a.distractions.weekMinutes + "</strong></div>" +
        '<p class="small muted">' + esc(a.note) + "</p></section>" +
        "</div>" +
        '<div class="grid grid--2">' + weeklyHtml() + burnoutHtml() +
        "</div>" +
        (D.focusSessions.length
          ? '<section class="card"><h3 class="card-title">' +
            icon("clock", 20) + " Recent focus sessions</h3>" +
            D.focusSessions.slice(0, 10).map(function (s) {
              return '<div class="list-item" data-session="' + s.id +
                '"><span><strong>' + s.minutes + " min</strong> " +
                esc(s.subject || s.kind) +
                ' <span class="small muted">' +
                esc(String(s.day).slice(0, 10)) +
                (s.break_minutes
                  ? " · " + s.break_minutes + " min break" : "") +
                '</span></span><button class="btn btn--ghost btn--sm" ' +
                'type="button" data-session-delete>Delete</button></div>';
            }).join("") + "</section>" : "");
    }

    /* ----- wiring ----- */
    function wire() {
      /* daily question (overview + My Day share the save path) */
      $all("[data-dq]").forEach(function (b) {
        b.addEventListener("click", function () {
          var q = L.dailyQuestion(state.profile, today);
          var correct = Number(b.dataset.dq) === q.answerIndex;
          API.saveDailyAnswer({ profile_id: uid, day: today,
            question_id: q.id, subject: q.subject,
            correct: correct }).then(function (r) {
            if (r.error) return fail(r);
            toast(correct ? "Correct — streak alive."
              : "Answered — explanation unlocked.",
              correct ? "success" : "info");
            reload();
          });
        });
      });
      /* reminder dismiss/snooze */
      $all("[data-reminder]").forEach(function (row) {
        var key = row.dataset.reminder;
        var dismiss = $("[data-dismiss]", row);
        var snooze = $("[data-snooze]", row);
        if (dismiss) dismiss.addEventListener("click", function () {
          API.saveReminderState(uid, key, "dismissed", null)
            .then(function (r) {
              if (r.error) return fail(r);
              toast("Dismissed.", "success"); reload();
            });
        });
        if (snooze) snooze.addEventListener("click", function () {
          API.saveReminderState(uid, key, "snoozed",
            addDaysStr(today, 1)).then(function (r) {
            if (r.error) return fail(r);
            toast("Snoozed until tomorrow.", "success"); reload();
          });
        });
      });
      var prefsForm = $("#reminder-prefs-form");
      if (prefsForm) prefsForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var prefs = {
          assignment_lead_days: Number($("#rp-assignment").value),
          exam_lead_days: Number($("#rp-exam").value),
          deadline_lead_days: Number($("#rp-deadline").value),
          email_enabled: $("#rp-email").checked,
          email_digest: $("#rp-digest").value,
          quiet_hours_start: $("#rp-quiet-start").value || "22:00",
          quiet_hours_end: $("#rp-quiet-end").value || "07:00"
        };
        $all("[data-pref-cat]").forEach(function (cb) {
          prefs[cb.dataset.prefCat] = cb.checked;
        });
        API.saveReminderPrefs(uid, L.normalizeReminderPrefs(prefs))
          .then(function (r) {
            if (r.error) return fail(r);
            toast("Reminder preferences saved. Email is not " +
              "sending yet — in-app reminders are live.", "success");
            reload();
          });
      });
      var logForm = $("#focus-log-form");
      if (logForm) logForm.addEventListener("submit", function (e) {
        e.preventDefault();
        API.logFocusSession({ profile_id: uid, day: today,
          minutes: Number($("#fl-minutes").value),
          break_minutes: Number($("#fl-break").value) || 0,
          kind: "manual", subject: $("#fl-subject").value.trim(),
          end_hour: new Date().getHours() }).then(function (r) {
          if (r.error) return fail(r);
          toast("Focus session logged.", "success"); reload();
        });
      });
      /* habits */
      var habitForm = $("#habit-form");
      if (habitForm) habitForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var row = { profile_id: uid, name: $("#h-name").value.trim(),
          target_days_per_week: Number($("#h-target").value),
          category: $("#h-category").value,
          cue: $("#h-cue").value.trim(), active: true };
        if ($("#h-id").value) row.id = $("#h-id").value;
        var v = L.validateHabit(row);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        API.saveHabit(row).then(function (r) {
          if (r.error) return fail(r);
          toast("Habit saved.", "success"); reload("habits");
        });
      });
      $all("[data-habit]").forEach(function (card) {
        var habit = D.habits.filter(function (h) {
          return h.id === card.dataset.habit;
        })[0];
        if (!habit) return;
        var stats = L.habitStats([habit], D.habitCheckins, today)[0];
        $("[data-habit-toggle]", card).addEventListener("click",
          function () {
            var p = stats.checkedToday
              ? API.habitUncheck(habit.id, today)
              : API.habitCheckIn(uid, habit.id, today);
            p.then(function (r) {
              if (r.error) return fail(r);
              toast(stats.checkedToday ? "Check-in removed."
                : "Checked in — chain alive.", "success");
              reload("habits");
            });
          });
        $("[data-habit-edit]", card).addEventListener("click",
          function () {
            $("#h-id").value = habit.id;
            $("#h-name").value = habit.name;
            $("#h-target").value = habit.target_days_per_week;
            $("#h-category").value = habit.category;
            $("#h-cue").value = habit.cue || "";
            $("#habit-form-title").textContent = "Edit: " + habit.name;
            habitForm.scrollIntoView({ behavior: "smooth" });
          });
        $("[data-habit-archive]", card).addEventListener("click",
          function () {
            API.saveHabit(Object.assign({}, habit, { active: false }))
              .then(function (r) {
                if (r.error) return fail(r);
                toast("Habit archived.", "success"); reload("habits");
              });
          });
        $("[data-habit-delete]", card).addEventListener("click",
          function () {
            API.deleteHabit(habit.id).then(function (r) {
              if (r.error) return fail(r);
              toast("Habit deleted.", "success"); reload("habits");
            });
          });
      });
      /* planner */
      var planForm = $("#plan-form");
      if (planForm) planForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var row = { profile_id: uid, title: $("#pb-title").value.trim(),
          day: $("#pb-day").value, block_type: $("#pb-type").value,
          start_time: $("#pb-start").value || null,
          end_time: $("#pb-end").value || null,
          notes: $("#pb-notes").value.trim() };
        if ($("#pb-id").value) row.id = $("#pb-id").value;
        var v = L.validatePlanBlock(row);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        var overlaps = L.planOverlaps(D.planBlocks, row);
        API.savePlanBlock(row).then(function (r) {
          if (r.error) return fail(r);
          toast(overlaps.length
            ? "Saved — heads up, it overlaps " + overlaps[0].title + "."
            : "Block saved.", "success");
          reload("planner");
        });
      });
      $all("[data-block]").forEach(function (el) {
        var block = D.planBlocks.filter(function (b) {
          return b.id === el.dataset.block;
        })[0];
        if (!block) return;
        var doneCb = $("[data-block-done]", el);
        if (doneCb) doneCb.addEventListener("change", function () {
          API.savePlanBlock(Object.assign({}, block,
            { done: doneCb.checked })).then(function (r) {
            if (r.error) return fail(r);
            reload("planner");
          });
        });
        $("[data-block-edit]", el).addEventListener("click", function () {
          $("#pb-id").value = block.id;
          $("#pb-title").value = block.title;
          $("#pb-day").value = String(block.day).slice(0, 10);
          $("#pb-type").value = block.block_type;
          $("#pb-start").value = block.start_time
            ? String(block.start_time).slice(0, 5) : "";
          $("#pb-end").value = block.end_time
            ? String(block.end_time).slice(0, 5) : "";
          $("#pb-notes").value = block.notes || "";
          $("#plan-form-title").textContent = "Edit: " + block.title;
          planForm.scrollIntoView({ behavior: "smooth" });
        });
        $("[data-block-delete]", el).addEventListener("click",
          function () {
            API.deletePlanBlock(block.id).then(function (r) {
              if (r.error) return fail(r);
              toast("Block deleted.", "success"); reload("planner");
            });
          });
      });
      /* challenges */
      var challengeForm = $("#challenge-form");
      if (challengeForm) challengeForm.addEventListener("submit",
        function (e) {
          e.preventDefault();
          var kind = $("#ch-kind").value;
          var row = { creator_id: uid,
            title: $("#ch-title").value.trim(),
            description: $("#ch-desc").value.trim(),
            kind: kind,
            circle_id: kind === "circle"
              ? ($("#ch-circle").value || null) : null,
            duration_days: Number($("#ch-duration").value),
            starts_on: $("#ch-start").value,
            daily_minutes: Number($("#ch-minutes").value) || 0 };
          var existingId = $("#ch-id").value || null;
          if (existingId) {
            var existing = D.challenges.filter(function (c) {
              return c.id === existingId;
            })[0];
            row.id = existingId;
            row.kind = existing.kind;
            row.circle_id = existing.circle_id;
          }
          var v = L.validateChallenge(row);
          if (!v.ok) {
            toast(Object.values(v.errors)[0], "error"); return;
          }
          API.saveChallenge(row).then(function (r) {
            if (r.error) return fail(r);
            if (existingId) {
              toast("Challenge saved.", "success");
              reload("challenges"); return;
            }
            API.joinChallenge(r.data.id, uid).then(function (r2) {
              if (r2.error) return fail(r2);
              toast("Challenge created — you are in. Day 1 counts.",
                "success");
              reload("challenges");
            });
          });
        });
      $all("[data-challenge]").forEach(function (card) {
        var c = D.challenges.filter(function (x) {
          return x.id === card.dataset.challenge;
        })[0];
        if (!c) return;
        var join = $("[data-challenge-join]", card);
        if (join) join.addEventListener("click", function () {
          API.joinChallenge(c.id, uid).then(function (r) {
            if (r.error) return fail(r);
            toast("Joined — check in daily, together.", "success");
            reload("challenges");
          });
        });
        var leave = $("[data-challenge-leave]", card);
        if (leave) leave.addEventListener("click", function () {
          API.leaveChallenge(c.id, uid).then(function (r) {
            if (r.error) return fail(r);
            toast("Left the challenge. No hard feelings.", "success");
            reload("challenges");
          });
        });
        var checkin = $("[data-challenge-checkin]", card);
        if (checkin) checkin.addEventListener("click", function () {
          var mins = $(".focus-mins", card);
          API.challengeCheckIn(uid, c.id, today,
            mins ? Number(mins.value) || 0 : 0).then(function (r) {
            if (r.error) return fail(r);
            toast("Checked in for today.", "success");
            reload("challenges");
          });
        });
        var edit = $("[data-challenge-edit]", card);
        if (edit) edit.addEventListener("click", function () {
          $("#ch-id").value = c.id;
          $("#ch-title").value = c.title;
          $("#ch-duration").value = c.duration_days;
          $("#ch-start").value = String(c.starts_on).slice(0, 10);
          $("#ch-kind").value = c.kind;
          if (c.circle_id) $("#ch-circle").value = c.circle_id;
          $("#ch-minutes").value = c.daily_minutes || 0;
          $("#ch-desc").value = c.description || "";
          $("#challenge-form-title").textContent = "Edit: " + c.title;
          challengeForm.scrollIntoView({ behavior: "smooth" });
        });
        var del = $("[data-challenge-delete]", card);
        if (del) del.addEventListener("click", function () {
          API.deleteChallenge(c.id).then(function (r) {
            if (r.error) return fail(r);
            toast("Challenge deleted.", "success");
            reload("challenges");
          });
        });
        var agg = $("[data-aggregate]", card);
        if (agg) API.challengeAggregate(c.id).then(function (r) {
          if (!document.body.contains(agg)) return;
          if (r.error || !r.data) {
            agg.textContent = "Circle progress unavailable right now.";
            return;
          }
          agg.textContent = "Circle so far: " + r.data.participants +
            " participant(s) · " + r.data.checkins + " check-in(s) · " +
            r.data.today_checkins + " today · " + r.data.total_minutes +
            " minutes together. Counts only — no ranking.";
        });
      });
      /* partner */
      $all("[data-request]").forEach(function (card) {
        var req = D.buddyRequests.filter(function (r) {
          return r.id === card.dataset.request;
        })[0];
        if (!req) return;
        var other = req.from_profile === uid
          ? req.to_profile : req.from_profile;
        var propose = $(".focus-propose", card);
        if (propose) propose.addEventListener("submit", function (e) {
          e.preventDefault();
          var goal = $("[data-shared-goal]", card).value.trim();
          var check = L.validateSharedGoal({ title: goal || "x" });
          if (goal && !check.ok) {
            toast(check.errors.title, "error"); return;
          }
          API.proposeAccountability({ request_id: req.id,
            proposer_id: uid, partner_id: other,
            shared_goal: goal }).then(function (r) {
            if (r.error) return fail(r);
            toast("Proposal sent — nothing is shared until " +
              "your partner accepts.", "success");
            reload("partner");
          });
        });
        var goalForm = $(".focus-goal-form", card);
        if (goalForm) goalForm.addEventListener("submit", function (e) {
          e.preventDefault();
          var row = { accountability_id: goalForm.dataset.link,
            owner_id: uid,
            title: $("[data-goal-title]", card).value.trim(),
            target_date: $("[data-goal-date]", card).value || null,
            status: "active" };
          var v = L.validateSharedGoal(row);
          if (!v.ok) {
            toast(Object.values(v.errors)[0], "error"); return;
          }
          API.saveSharedGoal(row).then(function (r) {
            if (r.error) return fail(r);
            toast("Goal shared with your partner.", "success");
            reload("partner");
          });
        });
        var ciForm = $(".focus-checkin-form", card);
        if (ciForm) ciForm.addEventListener("submit", function (e) {
          e.preventDefault();
          var row = { accountability_id: ciForm.dataset.link,
            profile_id: uid, week_start: L.weekStart(today),
            wins: $("[data-ci-wins]", card).value.trim(),
            focus_next: $("[data-ci-next]", card).value.trim(),
            support_ask: $("[data-ci-ask]", card).value.trim() };
          var v = L.validatePartnerCheckin(row);
          if (!v.ok) {
            toast(Object.values(v.errors)[0], "error"); return;
          }
          API.savePartnerCheckin(row).then(function (r) {
            if (r.error) return fail(r);
            toast("Weekly check-in shared.", "success");
            reload("partner");
          });
        });
        $all("[data-goal]", card).forEach(function (el) {
          var g = D.sharedGoals.filter(function (x) {
            return x.id === el.dataset.goal;
          })[0];
          if (!g) return;
          var toggle = $("[data-goal-toggle]", el);
          if (toggle) toggle.addEventListener("click", function () {
            API.saveSharedGoal(Object.assign({}, g, {
              status: g.status === "done" ? "active" : "done"
            })).then(function (r) {
              if (r.error) return fail(r);
              reload("partner");
            });
          });
          var del = $("[data-goal-delete]", el);
          if (del) del.addEventListener("click", function () {
            API.deleteSharedGoal(g.id).then(function (r) {
              if (r.error) return fail(r);
              toast("Goal deleted.", "success"); reload("partner");
            });
          });
        });
      });
      $all("[data-acc-accept]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.respondAccountability(b.dataset.accAccept, "accepted")
            .then(function (r) {
              if (r.error) return fail(r);
              toast("Partnership accepted — grow together.", "success");
              reload("partner");
            });
        });
      });
      $all("[data-acc-decline]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.respondAccountability(b.dataset.accDecline, "declined")
            .then(function (r) {
              if (r.error) return fail(r);
              toast("Declined. Your buddy connection is unchanged.",
                "success");
              reload("partner");
            });
        });
      });
      $all("[data-acc-end]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.respondAccountability(b.dataset.accEnd, "ended")
            .then(function (r) {
              if (r.error) return fail(r);
              toast("Partnership ended — sharing stopped.", "success");
              reload("partner");
            });
        });
      });
      /* journal */
      var distForm = $("#distraction-form");
      if (distForm) distForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var row = { profile_id: uid, what: $("#d-what").value.trim(),
          trigger: $("#d-trigger").value,
          minutes_lost: Number($("#d-minutes").value),
          day: $("#d-day").value || today,
          hour: $("#d-hour").value === ""
            ? null : Number($("#d-hour").value),
          note: $("#d-note").value.trim() };
        if ($("#d-id").value) row.id = $("#d-id").value;
        var v = L.validateDistraction(row);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        API.saveDistraction(row).then(function (r) {
          if (r.error) return fail(r);
          toast("Logged — patterns beat blame.", "success");
          reload("journal");
        });
      });
      $all("[data-distraction]").forEach(function (el) {
        var l = D.distractions.filter(function (x) {
          return x.id === el.dataset.distraction;
        })[0];
        if (!l) return;
        $("[data-distraction-edit]", el).addEventListener("click",
          function () {
            $("#d-id").value = l.id;
            $("#d-what").value = l.what;
            $("#d-trigger").value = l.trigger;
            $("#d-minutes").value = l.minutes_lost;
            $("#d-day").value = String(l.day).slice(0, 10);
            $("#d-hour").value = l.hour == null ? "" : l.hour;
            $("#d-note").value = l.note || "";
            $("#distraction-form-title").textContent = "Edit log";
            distForm.scrollIntoView({ behavior: "smooth" });
          });
        $("[data-distraction-delete]", el).addEventListener("click",
          function () {
            API.deleteDistraction(l.id).then(function (r) {
              if (r.error) return fail(r);
              toast("Log deleted.", "success"); reload("journal");
            });
          });
      });
      $all("[data-session]").forEach(function (el) {
        var del = $("[data-session-delete]", el);
        if (del) del.addEventListener("click", function () {
          API.deleteFocusSession(el.dataset.session).then(function (r) {
            if (r.error) return fail(r);
            toast("Session deleted.", "success"); reload("insights");
          });
        });
      });
    }
  }


  /* ---------- People & Community extras (v1.21, pillar 4) ----------
     Class activity feed, campus events board, peer mentorship,
     studying-now presence, subject Q&A. Real rows (migration 21)
     plus a feed read model over circles/help/listings/events/Q&A.
     Safety is in the database: minors gates, blocks, report
     auto-hide, verified mentors, coarse opt-in presence.
     Belonging is free, always — nothing here is paywalled. */
  var COMMUNITY_TABS = [
    { id: "feed", icon: "layers", label: "Activity feed" },
    { id: "events", icon: "calendar", label: "Campus events" },
    { id: "mentors", icon: "graduation-cap", label: "Peer mentors" },
    { id: "now", icon: "clock", label: "Studying now" },
    { id: "qa", icon: "help-circle", label: "Subject Q&A" }
  ];

  function vCommunity(params) {
    params = params || {};
    if (!state.profile) {
      view.innerHTML = '<div class="page">' +
        pageHead("People & Community", "Your people are here",
          "Finish your profile first so your circles, events and " +
          "mentors can find you.") +
        '<a class="btn btn--primary" href="#/onboarding">Finish profile</a></div>';
      return;
    }
    var me = state.profile, uid = me.id;
    var tab = COMMUNITY_TABS.some(function (t) {
      return t.id === params.tab; }) ? params.tab : "feed";
    var feedFilter = "all", feedPage = 0;
    var eventType = "", eventQuery = "";
    var qaQuery = "", qaSubject = "";
    var presenceQuery = "", goalTopic = "";
    var D = null;
    view.innerHTML = skeleton(3);
    Promise.all([
      API.myMemberships(uid), API.listCircles({ limit: 100 }),
      API.myBlocks(uid), API.listProfiles({ limit: 100 }),
      API.listEvents({}), API.myEventRsvps(uid),
      API.listMentorOffers({}), API.myMentorOffer(uid),
      API.myMentorshipRequests(uid),
      API.listStudyPresence(), API.myStudyPresence(uid),
      API.myStudyProposals(uid),
      API.listQaQuestions({}), API.myQaVotes(uid),
      API.listHelpRequests({ limit: 100 }),
      API.listMarketplace({ limit: 100 })
    ]).then(function (res) {
      var memberIds = (res[0].data || []).map(function (m) {
        return m.circle_id; });
      var mentorReqs = res[8].data || [];
      var acceptedIds = mentorReqs.filter(function (r) {
        return r.status === "accepted"; }).map(function (r) {
        return r.id; });
      var qa = res[12].data || [];
      return Promise.all([
        API.feedCirclePosts(memberIds),
        API.qaAnswers(qa.map(function (q) { return q.id; })),
        API.mentorshipGoals(acceptedIds),
        API.mentorshipCheckins(acceptedIds)
      ]).then(function (res2) {
        D = {
          memberIds: memberIds, circles: res[1].data || [],
          blockedIds: (res[2].data || []).map(function (b) {
            return b.blocked_id; }),
          profiles: res[3].data || [],
          events: res[4].data || [], rsvps: res[5].data || [],
          offers: res[6].data || [], myOffer: res[7].data || null,
          mentorReqs: mentorReqs,
          presence: res[9].data || [],
          myPresence: res[10].data || null,
          proposals: res[11].data || [],
          qa: qa,
          myVotes: (res[13].data || []).map(function (v) {
            return v.answer_id; }),
          help: res[14].data || [], listings: res[15].data || [],
          posts: res2[0].data || [], answers: res2[1].data || [],
          goals: res2[2].data || [], checkins: res2[3].data || [],
          failed: res.concat(res2).some(function (r) {
            return r && r.error; })
        };
        render();
      });
    }).catch(function () {
      view.innerHTML = '<div class="page">' +
        pageHead("People & Community", "Could not load just now",
          "Your community is safe — try again in a moment.") +
        '<a class="btn btn--primary" href="#/community">Try again</a></div>';
    });

    function fail(r) {
      toast((r && r.error && r.error.message) ||
        "That did not save. Try again.", "error");
    }
    function reload(nextTab) { vCommunity({ tab: nextTab || tab }); }
    function profileName(id, fallback) {
      var p = D.profiles.filter(function (x) {
        return x.id === id; })[0];
      return (p && p.display_name) || fallback || "A student";
    }
    function fmtWhen(iso) {
      if (!iso) return "";
      var d = new Date(iso);
      return d.toLocaleDateString(undefined,
        { weekday: "short", month: "short", day: "numeric" }) +
        " · " + d.toLocaleTimeString(undefined,
        { hour: "numeric", minute: "2-digit" });
    }
    function subjectOptions(selected, blankLabel) {
      return '<option value="">' + esc(blankLabel) + "</option>" +
        SUBJECTS.map(function (s) {
          return '<option' + (s === selected ? " selected" : "") +
            ">" + esc(s) + "</option>"; }).join("");
    }
    function sampleBadge(row) {
      return row && row.is_sample
        ? ' <span class="badge badge--sample">Sample</span>' : "";
    }

    /* ---------------- activity feed ---------------- */
    function feedHtml() {
      var feed = L.buildActivityFeed(
        { posts: D.posts, help: D.help, listings: D.listings,
          events: D.events, questions: D.qa },
        me, { blockedIds: D.blockedIds, myCircleIds: D.memberIds,
              filter: feedFilter, page: feedPage });
      var kindLabel = { post: "Circle post", question: "Question",
        win: "Win", resource: "Resource", ask: "Help wanted",
        offer: "Help offered", study_session: "Event",
        workshop: "Event", club: "Event", career: "Event",
        social: "Event", open: "Q&A", answered: "Q&A",
        solved: "Q&A solved" };
      var cards = feed.items.map(function (i) {
        var rawId = i.id.split("-").slice(1).join("-");
        var canReport = !i.isSample && i.authorId && i.authorId !== uid &&
          ["post", "listing", "event", "qa", "help"].indexOf(i.source) !== -1;
        return '<article class="card community-item">' +
          '<div class="row row--between"><span class="badge">' +
          esc(kindLabel[i.kind] || i.source) + "</span>" +
          '<span class="small muted">' + esc(fmtWhen(i.at)) +
          "</span></div>" +
          (i.title ? '<h3 class="card-title">' + esc(i.title) +
            "</h3>" : "") +
          (i.body ? "<p>" + esc(i.body.slice(0, 400)) + "</p>" : "") +
          '<p class="small muted">' +
          esc(profileName(i.authorId, i.authorName)) +
          demoBadge(i.authorId) +
          (i.isSample
            ? ' <span class="badge badge--sample">Sample</span>' : "") +
          (i.subject ? " · " + esc(i.subject) : "") +
          (i.priceCents != null ? " · " +
            (i.priceCents === 0 ? "Free"
              : L.formatMoney(i.priceCents / 100)) : "") +
          (i.startsAt ? " · starts " + esc(fmtWhen(i.startsAt)) : "") +
          "</p>" +
          '<div class="row"><a class="btn btn--soft btn--sm" href="#/' +
          esc(i.route) + '">Open</a>' +
          (canReport
            ? '<button class="btn btn--ghost btn--sm" type="button" ' +
              'data-feed-report="' + esc(i.source) + ":" +
              esc(rawId) + '">Report</button>' : "") +
          (!i.isSample && i.authorId && i.authorId !== uid
            ? '<button class="btn btn--ghost btn--sm" type="button" ' +
              'data-feed-block="' + esc(i.authorId) +
              '">Block author</button>' : "") +
          "</div></article>";
      }).join("");
      return '<section class="card"><h3 class="card-title">' +
        icon("layers", 20) + " Class activity feed</h3>" +
        '<p class="small muted">Posts, questions, resources and wins ' +
        "from your circles, help requests, new listings, events and " +
        "Q&amp;A relevant to your college and subjects. Blocked " +
        "authors never appear; reported content auto-hides at 3 " +
        "reports. Join more circles to widen your feed.</p>" +
        '<div class="segmented community-filters" role="group" ' +
        'aria-label="Feed filter">' +
        L.FEED_FILTERS.map(function (f) {
          return '<button type="button" data-feed-filter="' + f.id +
            '"' + (feedFilter === f.id ? ' class="active"' : "") +
            ">" + esc(f.label) + "</button>";
        }).join("") + "</div></section>" +
        (cards || emptyState("Nothing here yet",
          "Join a circle, ask for help, or create the first event — " +
          "your feed grows with your people.", "circles",
          "Find your circles")) +
        '<div class="row community-pager">' +
        (feedPage > 0
          ? '<button class="btn btn--soft btn--sm" type="button" ' +
            'id="feed-prev">Newer</button>' : "") +
        '<span class="small muted">' + feed.total +
        " item(s) · page " + (feed.page + 1) + "</span>" +
        (feed.hasMore
          ? '<button class="btn btn--soft btn--sm" type="button" ' +
            'id="feed-next">Older</button>' : "") + "</div>";
    }

    /* ---------------- campus events ---------------- */
    function eventCard(e) {
      var st = L.eventState(e, D.rsvps, me);
      var type = L.EVENT_TYPES.filter(function (t) {
        return t.id === e.event_type; })[0];
      var circle = D.circles.filter(function (c) {
        return c.id === e.circle_id; })[0];
      return '<article class="card community-item">' +
        '<div class="row row--between"><span class="badge">' +
        icon(type ? type.icon : "calendar", 13) + "<span>" +
        esc(type ? type.label : e.event_type) + "</span></span>" +
        '<span class="small muted">' + esc(fmtWhen(e.starts_at)) +
        "</span></div>" +
        '<h3 class="card-title">' + esc(e.title) + sampleBadge(e) +
        "</h3>" +
        (e.description ? "<p>" + esc(e.description) + "</p>" : "") +
        '<p class="small muted">' +
        esc(profileName(e.creator_id, e.display_name)) +
        demoBadge(e.creator_id) +
        (e.college ? " · " + esc(e.college) : "") +
        (circle ? " · " + esc(circle.name) : "") +
        (e.subject ? " · " + esc(e.subject) : "") + "</p>" +
        '<p class="small">' + icon(e.location_kind === "online"
            ? "globe" : "map-pin", 14) + " " +
        (e.location_kind === "online"
          ? '<a href="' + esc(e.online_url) +
            '" target="_blank" rel="noopener noreferrer">Online — join link</a>'
          : esc(e.location_label || "Public campus place")) +
        " · " + st.going + "/" + st.capacity + " going" +
        (st.full ? " · full" : " · " + st.spotsLeft + " spot(s) left") +
        "</p>" +
        '<div class="row">' +
        (st.isCreator
          ? '<span class="badge">You host this</span>' +
            (e.status === "published"
              ? '<button class="btn btn--ghost btn--sm" type="button" ' +
                'data-event-cancel="' + esc(e.id) +
                '">Cancel event</button>' : "")
          : st.myStatus === "going"
            ? '<span class="badge badge--pro">You are going</span>' +
              '<button class="btn btn--ghost btn--sm" type="button" ' +
              'data-rsvp="' + esc(e.id) +
              ':cancelled">Cancel RSVP</button>'
            : '<button class="btn btn--primary btn--sm" type="button" ' +
              'data-rsvp="' + esc(e.id) + ':going"' +
              (st.full ? " disabled" : "") + ">" +
              (st.full ? "Full" : "RSVP — I am going") + "</button>" +
              '<button class="btn btn--soft btn--sm" type="button" ' +
              'data-rsvp="' + esc(e.id) +
              ':interested">Interested</button>') +
        (!e.is_sample && !st.isCreator
          ? '<button class="btn btn--ghost btn--sm" type="button" ' +
            'data-event-report="' + esc(e.id) + '">Report</button>'
          : "") +
        "</div></article>";
    }
    function eventsHtml() {
      var list = L.filterEvents(D.events,
        { type: eventType, query: eventQuery });
      var myCircles = D.circles.filter(function (c) {
        return D.memberIds.indexOf(c.id) !== -1; });
      return '<section class="card"><h3 class="card-title">' +
        icon("calendar", 20) + " Campus events board</h3>" +
        '<p class="small muted">Study sessions, workshops, clubs, ' +
        "career and social events at your college or in your " +
        "circles. Locations are public places or an online link — " +
        "never a private address. Minors need guardian consent on " +
        "record to create or RSVP, and minor-created events carry " +
        "only a coarse public location.</p>" +
        '<div class="row"><input class="input" id="event-search" ' +
        'type="search" placeholder="Search events" value="' +
        esc(eventQuery) + '" aria-label="Search events">' +
        '<select class="input" id="event-type" aria-label="Event type">' +
        '<option value="">All types</option>' +
        L.EVENT_TYPES.map(function (t) {
          return '<option value="' + t.id + '"' +
            (eventType === t.id ? " selected" : "") + ">" +
            esc(t.label) + "</option>"; }).join("") +
        "</select></div></section>" +
        (list.length ? list.map(eventCard).join("")
          : emptyState("No upcoming events",
              "Create the first study session or workshop for your " +
              "college — small and regular beats big and rare.",
              "community?tab=events", "Create an event")) +
        '<section class="card"><h3 class="card-title">' +
        icon("pen-line", 20) + " Create an event</h3>" +
        '<form id="event-form" class="form-grid">' +
        '<label>Title<input class="input" id="ev-title" maxlength="160" ' +
        'placeholder="Calculus problem-set session" required></label>' +
        '<label>Type<select class="input" id="ev-type">' +
        L.EVENT_TYPES.map(function (t) {
          return '<option value="' + t.id + '">' + esc(t.label) +
            "</option>"; }).join("") + "</select></label>" +
        '<label>Who can see it<select class="input" id="ev-visibility">' +
        '<option value="college">My college</option>' +
        '<option value="circle">One of my circles</option>' +
        '<option value="community">Whole community</option>' +
        "</select></label>" +
        '<label>Circle (for circle events)<select class="input" ' +
        'id="ev-circle"><option value="">Choose a circle</option>' +
        myCircles.map(function (c) {
          return '<option value="' + esc(c.id) + '">' + esc(c.name) +
            "</option>"; }).join("") + "</select></label>" +
        '<label>Subject<select class="input" id="ev-subject">' +
        subjectOptions("", "Any subject") + "</select></label>" +
        '<label>Starts<input class="input" id="ev-starts" ' +
        'type="datetime-local" required></label>' +
        '<label>Ends (optional)<input class="input" id="ev-ends" ' +
        'type="datetime-local"></label>' +
        '<label>Capacity<input class="input" id="ev-capacity" ' +
        'type="number" min="2" max="500" value="30"></label>' +
        '<label>Where<select class="input" id="ev-location-kind">' +
        '<option value="campus_public">Public campus place</option>' +
        '<option value="online">Online</option></select></label>' +
        '<label>Public place<input class="input" id="ev-location" ' +
        'maxlength="160" placeholder="Library, main floor"></label>' +
        '<label>Online link (https)<input class="input" id="ev-url" ' +
        'placeholder="https://meet.example.com/study"></label>' +
        '<label class="form-wide">About<textarea class="input" ' +
        'id="ev-description" maxlength="2000" rows="3" ' +
        'placeholder="What will you do together? Who is it for?">' +
        "</textarea></label>" +
        '<button class="btn btn--primary" type="submit">' +
        "Publish event</button></form></section>";
    }

    /* ---------------- peer mentorship ---------------- */
    function mentorRequestCard(r) {
      var iAmMentor = r.mentor_id === uid;
      var otherId = iAmMentor ? r.mentee_id : r.mentor_id;
      var goals = D.goals.filter(function (g) {
        return g.request_id === r.id; });
      var checkins = D.checkins.filter(function (c) {
        return c.request_id === r.id; });
      var h = '<article class="card community-item">' +
        '<div class="row row--between"><span class="badge">' +
        (iAmMentor ? "You mentor" : "Your mentor") + "</span>" +
        '<span class="badge">' + esc(r.status) + "</span></div>" +
        '<h3 class="card-title">' +
        esc(profileName(otherId)) + demoBadge(otherId) + "</h3>" +
        "<p>" + esc(r.goal) + "</p>" +
        (r.focus_area ? '<p class="small muted">Focus: ' +
          esc(r.focus_area) + "</p>" : "");
      if (r.status === "requested" && iAmMentor)
        h += '<div class="row">' +
          '<button class="btn btn--primary btn--sm" type="button" ' +
          'data-mentor-accept="' + esc(r.id) + '">Accept</button>' +
          '<button class="btn btn--ghost btn--sm" type="button" ' +
          'data-mentor-decline="' + esc(r.id) + '">Decline</button></div>';
      if (r.status === "requested" && !iAmMentor)
        h += '<button class="btn btn--ghost btn--sm" type="button" ' +
          'data-mentor-withdraw="' + esc(r.id) +
          '">Withdraw request</button>';
      if (r.status === "accepted") {
        h += '<h4>Mentorship goals</h4>' +
          (goals.length ? goals.map(function (g) {
            return '<div class="list-item"><span>' +
              icon(g.status === "done" ? "check-circle" : "target",
                15) + " " + esc(g.title) + "</span>" +
              (g.author_id === uid
                ? '<span class="row">' +
                  '<button class="btn btn--ghost btn--sm" type="button" ' +
                  'data-goal-toggle="' + esc(g.id) + '">' +
                  (g.status === "done" ? "Reopen" : "Mark done") +
                  "</button>" +
                  '<button class="btn btn--ghost btn--sm" type="button" ' +
                  'data-goal-delete="' + esc(g.id) +
                  '">Delete</button></span>' : "") + "</div>";
          }).join("")
          : '<p class="small muted">No goals yet — set one small, ' +
            "kind goal together.</p>") +
          '<form class="row" data-goal-form="' + esc(r.id) + '">' +
          '<input class="input" name="title" maxlength="200" ' +
          'placeholder="Goal, e.g. Plan next semester courses" ' +
          'aria-label="Mentorship goal">' +
          '<button class="btn btn--soft btn--sm" type="submit">' +
          "Add goal</button></form>" +
          "<h4>Check-ins</h4>" +
          (checkins.length ? checkins.slice(0, 10).map(function (c) {
            return '<div class="list-item"><span><strong>' +
              esc(profileName(c.author_id)) + "</strong> · " +
              esc(fmtWhen(c.created_at)) + "<br>" + esc(c.note) +
              "</span>" +
              (c.author_id === uid
                ? '<button class="btn btn--ghost btn--sm" type="button" ' +
                  'data-checkin-delete="' + esc(c.id) +
                  '">Delete</button>' : "") + "</div>";
          }).join("")
          : '<p class="small muted">No check-ins yet. A short weekly ' +
            "note keeps momentum.</p>") +
          '<form class="row" data-checkin-form="' + esc(r.id) + '">' +
          '<input class="input" name="note" maxlength="1000" ' +
          'placeholder="Weekly check-in note" ' +
          'aria-label="Mentorship check-in">' +
          '<button class="btn btn--soft btn--sm" type="submit">' +
          "Check in</button></form>" +
          '<button class="btn btn--ghost btn--sm" type="button" ' +
          'data-mentor-end="' + esc(r.id) +
          '">End mentorship</button>';
      }
      return h + "</article>";
    }
    function mentorsHtml() {
      var ranked = L.rankMentors(me, D.offers,
        { blockedIds: D.blockedIds,
          goalTopics: goalTopic ? [goalTopic] : [] });
      var cards = ranked.map(function (x) {
        var o = x.offer;
        var existing = D.mentorReqs.filter(function (r) {
          return r.mentor_id === o.profile_id &&
            r.mentee_id === uid &&
            (r.status === "requested" || r.status === "accepted");
        })[0];
        return '<article class="card community-item">' +
          '<div class="row row--between"><span class="badge">' +
          icon("graduation-cap", 13) +
          "<span>Verified peer mentor</span></span>" +
          (o.is_sample
            ? '<span class="badge badge--sample">Sample</span>' : "") +
          "</div>" +
          '<h3 class="card-title">' +
          esc(profileName(o.profile_id, o.display_name)) +
          demoBadge(o.profile_id) + "</h3>" +
          (o.headline ? "<p>" + esc(o.headline) + "</p>" : "") +
          '<p class="small muted">' + esc(o.college) +
          (o.major ? " · " + esc(o.major) : "") +
          " · mentors up to " + o.capacity + " student(s)</p>" +
          chips((o.subjects || []).concat(o.topics || [])) +
          (x.reasons.length
            ? '<p class="small">' + icon("check-circle", 14) + " " +
              esc(x.reasons.join(" · ")) + "</p>" : "") +
          (existing
            ? '<p class="small">Your request is ' +
              esc(existing.status) + " — see below.</p>"
            : '<form data-mentor-form="' + esc(o.profile_id) + '">' +
              '<label>Your goal<input class="input" name="goal" ' +
              'maxlength="500" placeholder="e.g. Survive first ' +
              'semester and pick courses wisely" required></label>' +
              '<label>Focus area<select class="input" ' +
              'name="focus_area">' +
              subjectOptions("", "Any focus") + "</select></label>" +
              '<button class="btn btn--primary btn--sm" ' +
              'type="submit">Request mentorship</button></form>') +
          "</article>";
      }).join("");
      var offer = D.myOffer || {};
      return '<section class="card"><h3 class="card-title">' +
        icon("graduation-cap", 20) + " Peer mentorship matching</h3>" +
        '<p class="small muted">A senior at your college or in your ' +
        "major, matched on college, major, subjects and goals — " +
        "reasons shown, no hidden person score. Mentors are " +
        "verified adult students. A request opens nothing until " +
        "the mentor accepts; then you share goals and weekly " +
        "check-ins inside ClassCircle. Minors need guardian " +
        "consent on record.</p>" +
        '<label>What do you want help with?<select class="input" ' +
        'id="goal-topic"><option value="">Any goal</option>' +
        L.MENTOR_TOPICS.map(function (t) {
          return '<option' + (goalTopic === t ? " selected" : "") +
            ">" + esc(t) + "</option>"; }).join("") +
        "</select></label></section>" +
        (cards || emptyState("No mentors yet",
          "Verified seniors at your college will appear here. " +
          "Ask a Senior in Tutors is open meanwhile.", "tutors",
          "Ask a Senior")) +
        (D.mentorReqs.length
          ? '<section><h3 class="section-title">Your mentorships</h3>' +
            D.mentorReqs.map(mentorRequestCard).join("") + "</section>"
          : "") +
        '<section class="card"><h3 class="card-title">' +
        icon("hand", 20) + " Offer to mentor</h3>" +
        '<p class="small muted">Verified adult students only — ' +
        "that gate is enforced in the database, because juniors " +
        "trust this list.</p>" +
        '<form id="offer-form" class="form-grid">' +
        '<label>College<input class="input" id="of-college" ' +
        'maxlength="160" value="' +
        esc(offer.college || me.school || "") + '" required></label>' +
        '<label>Major<input class="input" id="of-major" ' +
        'maxlength="80" value="' +
        esc(offer.major || me.major || "") + '"></label>' +
        '<label>Subjects (comma separated)<input class="input" ' +
        'id="of-subjects" value="' +
        esc((offer.subjects || me.subjects || []).join(", ")) +
        '"></label>' +
        '<label>Topics (comma separated)<input class="input" ' +
        'id="of-topics" placeholder="First semester, Study skills" ' +
        'value="' + esc((offer.topics || []).join(", ")) + '"></label>' +
        '<label>Capacity<input class="input" id="of-capacity" ' +
        'type="number" min="1" max="10" value="' +
        (offer.capacity || 3) + '"></label>' +
        '<label class="form-wide">Headline<input class="input" ' +
        'id="of-headline" maxlength="160" placeholder="Senior CS ' +
        'student — happy to help with first-year courses" value="' +
        esc(offer.headline || "") + '"></label>' +
        '<label class="row"><input type="checkbox" id="of-active"' +
        (offer.active === false ? "" : " checked") +
        "> Taking students</label>" +
        '<button class="btn btn--primary" type="submit">' +
        (D.myOffer ? "Update my offer" : "Publish my offer") +
        "</button></form></section>";
    }

    /* ---------------- studying now ---------------- */
    function nowHtml() {
      var mine = D.myPresence;
      var mineLabel = mine ? L.presenceStudyLabel(mine) : null;
      var others = L.filterPresence(D.presence,
        { blockedIds: D.blockedIds, excludeId: uid,
          query: presenceQuery });
      var myCircles = D.circles.filter(function (c) {
        return D.memberIds.indexOf(c.id) !== -1; });
      var cards = others.map(function (r) {
        var label = L.presenceStudyLabel(r);
        var circle = D.circles.filter(function (c) {
          return c.id === r.circle_id; })[0];
        return '<article class="card community-item">' +
          '<div class="row row--between"><span class="badge">' +
          icon("clock", 13) + "<span>Studying now</span></span>" +
          '<span class="small muted">' + esc(label.bucket) +
          "</span></div>" +
          '<h3 class="card-title">' +
          esc(profileName(r.profile_id, r.display_name)) +
          demoBadge(r.profile_id) + "</h3>" +
          "<p>" + esc(label.text) + "</p>" +
          '<p class="small muted">' + esc(label.modeLabel) +
          (circle ? " · in " + esc(circle.name) : "") + "</p>" +
          '<div class="row">' +
          (circle
            ? '<a class="btn btn--soft btn--sm" href="#/circle?id=' +
              esc(circle.id) + '">Join study room</a>' : "") +
          '<button class="btn btn--primary btn--sm" type="button" ' +
          'data-propose="' + esc(r.profile_id) + ":" +
          esc(r.subject) + '">Propose a session</button>' +
          '<button class="btn btn--ghost btn--sm" type="button" ' +
          'data-feed-block="' + esc(r.profile_id) +
          '">Block</button></div></article>';
      }).join("");
      var proposals = D.proposals.map(function (p) {
        var incoming = p.to_id === uid;
        var otherId = incoming ? p.from_id : p.to_id;
        return '<div class="list-item"><span><strong>' +
          esc(profileName(otherId)) + "</strong>" +
          demoBadge(otherId) + " · " + esc(p.subject) + " · " +
          esc(p.status) +
          (p.message ? "<br>" + esc(p.message) : "") + "</span>" +
          (p.status === "requested" && incoming
            ? '<span class="row">' +
              '<button class="btn btn--primary btn--sm" type="button" ' +
              'data-proposal-accept="' + esc(p.id) +
              '">Accept</button>' +
              '<button class="btn btn--ghost btn--sm" type="button" ' +
              'data-proposal-decline="' + esc(p.id) +
              '">Decline</button></span>'
            : p.status === "requested" || p.status === "accepted"
              ? '<button class="btn btn--ghost btn--sm" type="button" ' +
                'data-proposal-cancel="' + esc(p.id) +
                '">Cancel</button>' : "") + "</div>";
      }).join("");
      return '<section class="card"><h3 class="card-title">' +
        icon("clock", 20) + " Find someone studying now</h3>" +
        '<p class="small muted">Opt-in and coarse: subject and ' +
        "study style for a time you pick (max 4 hours), never a " +
        "location, never an exact start. Default is off. A " +
        "minor's presence is visible only to verified students " +
        "and only with guardian consent on record.</p>" +
        (mineLabel
          ? '<p class="small">' + icon("check-circle", 14) +
            " You are visible: " + esc(mineLabel.text) + ".</p>" +
            '<button class="btn btn--ghost btn--sm" type="button" ' +
            'id="presence-off">Turn off my presence</button>'
          : '<p class="small muted">Your presence is off — nobody ' +
            "sees you here until you turn it on.</p>") +
        '<form id="presence-form" class="form-grid">' +
        '<label>Subject<select class="input" id="pr-subject">' +
        subjectOptions(mine ? mine.subject : "", "Pick a subject") +
        "</select></label>" +
        '<label>Course code (optional)<input class="input" ' +
        'id="pr-course" maxlength="40" placeholder="MATH 1113" ' +
        'value="' + esc(mine ? mine.course_code || "" : "") +
        '"></label>' +
        '<label>How you study<select class="input" id="pr-mode">' +
        L.PRESENCE_MODES.map(function (m) {
          return '<option value="' + m.id + '"' +
            (mine && mine.mode === m.id ? " selected" : "") + ">" +
            esc(m.label) + "</option>"; }).join("") + "</select></label>" +
        '<label>For how long<select class="input" id="pr-hours">' +
        '<option value="0.5">About 30 minutes</option>' +
        '<option value="1" selected>About an hour</option>' +
        '<option value="2">About 2 hours</option>' +
        '<option value="4">Up to 4 hours</option></select></label>' +
        '<label>Study room (optional)<select class="input" ' +
        'id="pr-circle"><option value="">No room — just presence</option>' +
        myCircles.map(function (c) {
          return '<option value="' + esc(c.id) + '"' +
            (mine && mine.circle_id === c.id ? " selected" : "") +
            ">" + esc(c.name) + "</option>"; }).join("") +
        "</select></label>" +
        '<button class="btn btn--primary" type="submit">' +
        "I am studying now — show me</button></form>" +
        '<div class="row"><input class="input" id="presence-search" ' +
        'type="search" placeholder="Search by subject or course" ' +
        'value="' + esc(presenceQuery) +
        '" aria-label="Search studying now"></div></section>' +
        (cards || emptyState("Nobody is studying visibly right now",
          "Turn on your own presence, or check study rooms for " +
          "your course and exam date.", "rooms", "Open study rooms")) +
        (proposals
          ? '<section class="card"><h3 class="card-title">' +
            icon("message", 20) + " Session proposals</h3>" +
            proposals + "</section>" : "");
    }

    /* ---------------- subject Q&A ---------------- */
    function qaCard(q) {
      var answers = L.sortQaAnswers(D.answers.filter(function (a) {
        return a.question_id === q.id; }), q.accepted_answer_id);
      var h = '<article class="card community-item">' +
        '<div class="row row--between"><span class="badge">' +
        esc(q.subject) +
        (q.course_code ? " · " + esc(q.course_code) : "") +
        '</span><span class="badge">' + esc(q.status) + "</span></div>" +
        '<h3 class="card-title">' + esc(q.title) + sampleBadge(q) +
        "</h3>" +
        (q.body ? "<p>" + esc(q.body) + "</p>" : "") +
        '<p class="small muted">Asked by ' +
        esc(profileName(q.author_id, q.display_name)) +
        demoBadge(q.author_id) + " · " + esc(fmtWhen(q.created_at)) +
        " · " + answers.length + " answer(s)</p>";
      h += answers.map(function (a) {
        var accepted = a.id === q.accepted_answer_id;
        var voted = D.myVotes.indexOf(a.id) !== -1;
        return '<div class="list-item community-answer' +
          (accepted ? " community-answer--accepted" : "") + '">' +
          "<span>" + (accepted
            ? '<span class="badge badge--pro">' +
              icon("check-circle", 13) +
              "<span>Accepted answer</span></span><br>" : "") +
          esc(a.body) + '<br><span class="small muted">' +
          esc(profileName(a.author_id, a.display_name)) +
          demoBadge(a.author_id) +
          (a.is_sample
            ? ' <span class="badge badge--sample">Sample</span>' : "") +
          " · " + (a.helpful_count || 0) + " helpful</span></span>" +
          '<span class="row">' +
          (a.author_id !== uid && !a.is_sample
            ? '<button class="btn btn--' + (voted ? "primary" : "soft") +
              ' btn--sm" type="button" data-qa-vote="' + esc(a.id) +
              '">' + (voted ? "Helpful — thanks" : "Helpful") +
              "</button>" : "") +
          (q.author_id === uid && !accepted
            ? '<button class="btn btn--soft btn--sm" type="button" ' +
              'data-qa-accept="' + esc(q.id) + ":" + esc(a.id) +
              '">Accept answer</button>' : "") +
          (a.author_id === uid
            ? '<button class="btn btn--ghost btn--sm" type="button" ' +
              'data-qa-delete-answer="' + esc(a.id) +
              '">Delete</button>'
            : !a.is_sample
              ? '<button class="btn btn--ghost btn--sm" type="button" ' +
                'data-qa-report-answer="' + esc(a.id) +
                '">Report</button>' : "") +
          "</span></div>";
      }).join("");
      if (q.status === "open" || q.status === "answered")
        h += '<form class="row" data-answer-form="' + esc(q.id) + '">' +
          '<input class="input" name="body" maxlength="3000" ' +
          'placeholder="Explain the method — teach, do not just ' +
          'give the answer" aria-label="Your answer">' +
          '<button class="btn btn--primary btn--sm" type="submit">' +
          "Answer</button></form>";
      h += '<div class="row">' +
        (q.author_id === uid
          ? '<button class="btn btn--ghost btn--sm" type="button" ' +
            'data-qa-delete-question="' + esc(q.id) +
            '">Delete question</button>'
          : !q.is_sample
            ? '<button class="btn btn--ghost btn--sm" type="button" ' +
              'data-qa-report-question="' + esc(q.id) +
              '">Report</button>' : "") + "</div>";
      return h + "</article>";
    }
    function qaHtml() {
      var list = L.searchQa(D.qa,
        { query: qaQuery, subject: qaSubject });
      return '<section class="card"><h3 class="card-title">' +
        icon("help-circle", 20) + " Subject Q&amp;A</h3>" +
        '<p class="small muted">Ask, answer, mark the accepted ' +
        "answer. Helpful votes rate an answer, never a person — " +
        "there is no anonymous person-rating here. Explain the " +
        "method; completed assignments and exam answers do not " +
        "belong. Reported content auto-hides at 3 reports.</p>" +
        '<div class="row"><input class="input" id="qa-search" ' +
        'type="search" placeholder="Search questions" value="' +
        esc(qaQuery) + '" aria-label="Search questions">' +
        '<select class="input" id="qa-subject" ' +
        'aria-label="Subject">' +
        subjectOptions(qaSubject, "All subjects") +
        "</select></div></section>" +
        (list.length ? list.map(qaCard).join("")
          : emptyState("No questions match",
              "Ask the first one for your subject — someone in " +
              "your circle has been stuck on it too.",
              "community?tab=qa", "Ask a question")) +
        '<section class="card"><h3 class="card-title">' +
        icon("pen-line", 20) + " Ask a question</h3>" +
        '<form id="qa-form" class="form-grid">' +
        '<label>Subject<select class="input" id="qa-new-subject">' +
        subjectOptions("", "Pick a subject") + "</select></label>" +
        '<label>Course code (optional)<input class="input" ' +
        'id="qa-course" maxlength="40" placeholder="MATH 1113">' +
        "</label>" +
        '<label class="form-wide">Question<input class="input" ' +
        'id="qa-title" maxlength="200" placeholder="Why does the ' +
        'chain rule need the inner derivative?" required></label>' +
        '<label class="form-wide">What you tried<textarea ' +
        'class="input" id="qa-body" maxlength="3000" rows="3" ' +
        'placeholder="Show your attempt — answers teach the ' +
        'method from there."></textarea></label>' +
        '<button class="btn btn--primary" type="submit">' +
        "Post question</button></form></section>";
    }

    function render() {
      var body = { feed: feedHtml, events: eventsHtml,
        mentors: mentorsHtml, now: nowHtml, qa: qaHtml }[tab]();
      view.innerHTML = '<div class="page">' +
        pageHead("People & Community · Circle",
          "Grow together, in the open",
          "Your class activity feed, campus events, peer mentors, " +
          "studying-now presence and subject Q&A — healthy " +
          "community, moderated, belonging free for everyone.") +
        (D.failed
          ? '<div class="banner">' + icon("info", 16) +
            "<span>Some community data could not load — what you " +
            "see may be incomplete. Try again in a moment.</span></div>"
          : "") +
        '<div class="segmented community-tabs" role="group" ' +
        'aria-label="Community sections">' +
        COMMUNITY_TABS.map(function (t) {
          return '<button type="button" data-community-tab="' + t.id +
            '"' + (tab === t.id ? ' class="active"' : "") + ">" +
            icon(t.icon, 15) + "<span>" + esc(t.label) +
            "</span></button>";
        }).join("") + "</div>" + body + "</div>";
      bind();
    }

    function bind() {
      $all("[data-community-tab]").forEach(function (b) {
        b.addEventListener("click", function () {
          tab = b.dataset.communityTab; render();
        });
      });
      /* feed */
      $all("[data-feed-filter]").forEach(function (b) {
        b.addEventListener("click", function () {
          feedFilter = b.dataset.feedFilter; feedPage = 0; render();
        });
      });
      var prev = $("#feed-prev"), next = $("#feed-next");
      if (prev) prev.addEventListener("click", function () {
        feedPage = Math.max(0, feedPage - 1); render(); });
      if (next) next.addEventListener("click", function () {
        feedPage += 1; render(); });
      $all("[data-feed-report]").forEach(function (b) {
        b.addEventListener("click", function () {
          var parts = b.dataset.feedReport.split(":");
          var source = parts[0], id = parts.slice(1).join(":");
          var p = source === "post"
            ? API.reportCirclePost(id, uid, "other")
            : source === "listing"
              ? API.reportMarketplace(id, uid, "other")
              : source === "event"
                ? API.reportEvent(id, uid, "other")
                : source === "help"
                  ? API.reportHelp(id, uid, "other")
                  : API.reportQa("question", id, uid, "other");
          p.then(function (r) {
            if (r.error) return fail(r);
            toast("Reported — thank you. Content auto-hides at " +
              "3 reports.", "success"); reload(tab);
          });
        });
      });
      $all("[data-feed-block]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.blockBuddy(uid, b.dataset.feedBlock).then(function (r) {
            if (r.error) return fail(r);
            toast("Blocked. They disappear from your feed, " +
              "presence and requests.", "success"); reload(tab);
          });
        });
      });
      /* events */
      var es = $("#event-search"), et = $("#event-type");
      if (es) es.addEventListener("input", function () {
        eventQuery = es.value;
        var pos = es.selectionStart; render();
        var again = $("#event-search");
        if (again) { again.focus(); again.setSelectionRange(pos, pos); }
      });
      if (et) et.addEventListener("change", function () {
        eventType = et.value; render(); });
      $all("[data-rsvp]").forEach(function (b) {
        b.addEventListener("click", function () {
          var parts = b.dataset.rsvp.split(":");
          API.rsvpEvent(parts[0], uid, parts[1]).then(function (r) {
            if (r.error) return fail(r);
            toast(parts[1] === "going"
              ? "RSVP saved — see you there."
              : "RSVP updated.", "success"); reload("events");
          });
        });
      });
      $all("[data-event-cancel]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.updateEvent(b.dataset.eventCancel,
            { status: "cancelled" }).then(function (r) {
            if (r.error) return fail(r);
            toast("Event cancelled.", "success"); reload("events");
          });
        });
      });
      $all("[data-event-report]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.reportEvent(b.dataset.eventReport, uid, "other")
            .then(function (r) {
              if (r.error) return fail(r);
              toast("Reported — thank you.", "success");
              reload("events");
            });
        });
      });
      var evForm = $("#event-form");
      if (evForm) evForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var row = {
          creator_id: uid, display_name: me.display_name,
          title: $("#ev-title").value.trim(),
          description: $("#ev-description").value.trim(),
          event_type: $("#ev-type").value,
          visibility: $("#ev-visibility").value,
          college: $("#ev-visibility").value === "college"
            ? (me.school || "") : null,
          circle_id: $("#ev-visibility").value === "circle"
            ? ($("#ev-circle").value || null) : null,
          subject: $("#ev-subject").value,
          starts_at: $("#ev-starts").value
            ? new Date($("#ev-starts").value).toISOString() : "",
          ends_at: $("#ev-ends").value
            ? new Date($("#ev-ends").value).toISOString() : null,
          location_kind: $("#ev-location-kind").value,
          location_label: $("#ev-location").value.trim(),
          online_url: $("#ev-location-kind").value === "online"
            ? $("#ev-url").value.trim() : null,
          capacity: Number($("#ev-capacity").value)
        };
        var v = L.validateEvent(row, me);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        API.createEvent(row).then(function (r) {
          if (r.error) return fail(r);
          toast("Event published.", "success"); reload("events");
        });
      });
      /* mentors */
      var gt = $("#goal-topic");
      if (gt) gt.addEventListener("change", function () {
        goalTopic = gt.value; render(); });
      $all("[data-mentor-form]").forEach(function (form) {
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var offer = D.offers.filter(function (o) {
            return o.profile_id === form.dataset.mentorForm; })[0];
          var row = { mentor_id: form.dataset.mentorForm,
            mentee_id: uid,
            goal: form.goal.value.trim(),
            focus_area: form.focus_area.value };
          var v = L.validateMentorshipRequest(row, me, offer);
          if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
          API.requestMentorship(row).then(function (r) {
            if (r.error) return fail(r);
            toast("Request sent — nothing opens until your " +
              "mentor accepts.", "success"); reload("mentors");
          });
        });
      });
      function mentorStatus(attr, status, msg) {
        $all("[" + attr + "]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.respondMentorship(b.getAttribute(attr), status)
              .then(function (r) {
                if (r.error) return fail(r);
                toast(msg, "success"); reload("mentors");
              });
          });
        });
      }
      mentorStatus("data-mentor-accept", "accepted",
        "Mentorship accepted — set a goal together.");
      mentorStatus("data-mentor-decline", "declined",
        "Declined kindly. No hard feelings.");
      mentorStatus("data-mentor-end", "ended",
        "Mentorship ended — sharing stopped.");
      $all("[data-mentor-withdraw]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.withdrawMentorship(b.dataset.mentorWithdraw)
            .then(function (r) {
              if (r.error) return fail(r);
              toast("Request withdrawn.", "success");
              reload("mentors");
            });
        });
      });
      $all("[data-goal-form]").forEach(function (form) {
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          API.saveMentorshipGoal({
            request_id: form.dataset.goalForm, author_id: uid,
            title: form.title.value.trim()
          }).then(function (r) {
            if (r.error) return fail(r);
            toast("Goal added.", "success"); reload("mentors");
          });
        });
      });
      $all("[data-goal-toggle]").forEach(function (b) {
        b.addEventListener("click", function () {
          var g = D.goals.filter(function (x) {
            return x.id === b.dataset.goalToggle; })[0];
          API.saveMentorshipGoal({ id: g.id, title: g.title,
            status: g.status === "done" ? "active" : "done" })
            .then(function (r) {
              if (r.error) return fail(r);
              reload("mentors");
            });
        });
      });
      $all("[data-goal-delete]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteMentorshipGoal(b.dataset.goalDelete)
            .then(function (r) {
              if (r.error) return fail(r);
              reload("mentors");
            });
        });
      });
      $all("[data-checkin-form]").forEach(function (form) {
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          API.addMentorshipCheckin({
            request_id: form.dataset.checkinForm, author_id: uid,
            note: form.note.value.trim()
          }).then(function (r) {
            if (r.error) return fail(r);
            toast("Check-in shared with your mentorship pair.",
              "success"); reload("mentors");
          });
        });
      });
      $all("[data-checkin-delete]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteMentorshipCheckin(b.dataset.checkinDelete)
            .then(function (r) {
              if (r.error) return fail(r);
              reload("mentors");
            });
        });
      });
      var offerForm = $("#offer-form");
      if (offerForm) offerForm.addEventListener("submit", function (e) {
        e.preventDefault();
        function list(id) {
          return $(id).value.split(",").map(function (s) {
            return s.trim(); }).filter(Boolean).slice(0, 8);
        }
        var row = { profile_id: uid,
          display_name: me.display_name,
          college: $("#of-college").value.trim(),
          major: $("#of-major").value.trim(),
          subjects: list("#of-subjects"), topics: list("#of-topics"),
          headline: $("#of-headline").value.trim(),
          capacity: Number($("#of-capacity").value),
          active: $("#of-active").checked };
        var v = L.validateMentorOffer(row, me);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        API.saveMentorOffer(row).then(function (r) {
          if (r.error) return fail(r);
          toast("Mentor offer saved.", "success"); reload("mentors");
        });
      });
      /* studying now */
      var ps = $("#presence-search");
      if (ps) ps.addEventListener("input", function () {
        presenceQuery = ps.value;
        var pos = ps.selectionStart; render();
        var again = $("#presence-search");
        if (again) { again.focus(); again.setSelectionRange(pos, pos); }
      });
      var prForm = $("#presence-form");
      if (prForm) prForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var hours = Number($("#pr-hours").value) || 1;
        var row = { profile_id: uid,
          display_name: me.display_name,
          subject: $("#pr-subject").value,
          course_code: $("#pr-course").value.trim(),
          mode: $("#pr-mode").value,
          circle_id: $("#pr-circle").value || null,
          opt_in: true,
          visible_until: new Date(
            Date.now() + hours * 3600000).toISOString() };
        var v = L.validatePresence(row, me);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        API.saveStudyPresence(row).then(function (r) {
          if (r.error) return fail(r);
          toast("You are visible as studying now — coarse and " +
            "time-boxed, turn it off any time.", "success");
          reload("now");
        });
      });
      var off = $("#presence-off");
      if (off) off.addEventListener("click", function () {
        API.clearStudyPresence(uid).then(function (r) {
          if (r.error) return fail(r);
          toast("Presence off. Nobody sees you here now.", "success");
          reload("now");
        });
      });
      $all("[data-propose]").forEach(function (b) {
        b.addEventListener("click", function () {
          var parts = b.dataset.propose.split(":");
          API.proposeStudy({ from_id: uid, to_id: parts[0],
            subject: parts.slice(1).join(":"),
            message: "Study together for a while?" })
            .then(function (r) {
              if (r.error) return fail(r);
              toast("Session proposed — they choose whether to " +
                "accept.", "success"); reload("now");
            });
        });
      });
      function proposalStatus(attr, status, msg) {
        $all("[" + attr + "]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.respondStudyProposal(b.getAttribute(attr), status)
              .then(function (r) {
                if (r.error) return fail(r);
                toast(msg, "success"); reload("now");
              });
          });
        });
      }
      proposalStatus("data-proposal-accept", "accepted",
        "Session accepted — study well together.");
      proposalStatus("data-proposal-decline", "declined",
        "Declined. No hard feelings.");
      proposalStatus("data-proposal-cancel", "cancelled",
        "Proposal cancelled.");
      /* Q&A */
      var qs = $("#qa-search"), qsub = $("#qa-subject");
      if (qs) qs.addEventListener("input", function () {
        qaQuery = qs.value;
        var pos = qs.selectionStart; render();
        var again = $("#qa-search");
        if (again) { again.focus(); again.setSelectionRange(pos, pos); }
      });
      if (qsub) qsub.addEventListener("change", function () {
        qaSubject = qsub.value; render(); });
      var qaForm = $("#qa-form");
      if (qaForm) qaForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var row = { author_id: uid, display_name: me.display_name,
          subject: $("#qa-new-subject").value,
          course_code: $("#qa-course").value.trim(),
          college: me.school || null,
          title: $("#qa-title").value.trim(),
          body: $("#qa-body").value.trim() };
        var v = L.validateQaQuestion(row, me);
        if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
        API.createQaQuestion(row).then(function (r) {
          if (r.error) return fail(r);
          toast("Question posted.", "success"); reload("qa");
        });
      });
      $all("[data-answer-form]").forEach(function (form) {
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var row = { question_id: form.dataset.answerForm,
            author_id: uid, display_name: me.display_name,
            body: form.body.value.trim() };
          var v = L.validateQaAnswer(row, me);
          if (!v.ok) { toast(Object.values(v.errors)[0], "error"); return; }
          API.createQaAnswer(row).then(function (r) {
            if (r.error) return fail(r);
            toast("Answer posted — thank you for teaching.",
              "success"); reload("qa");
          });
        });
      });
      $all("[data-qa-vote]").forEach(function (b) {
        b.addEventListener("click", function () {
          var id = b.dataset.qaVote;
          var voted = D.myVotes.indexOf(id) !== -1;
          (voted ? API.unvoteQaAnswer(id, uid)
                 : API.voteQaAnswer(id, uid)).then(function (r) {
            if (r.error) return fail(r);
            reload("qa");
          });
        });
      });
      $all("[data-qa-accept]").forEach(function (b) {
        b.addEventListener("click", function () {
          var parts = b.dataset.qaAccept.split(":");
          API.updateQaQuestion(parts[0],
            { accepted_answer_id: parts[1] }).then(function (r) {
            if (r.error) return fail(r);
            toast("Accepted answer marked — question solved.",
              "success"); reload("qa");
          });
        });
      });
      $all("[data-qa-delete-answer]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteQaAnswer(b.dataset.qaDeleteAnswer)
            .then(function (r) {
              if (r.error) return fail(r);
              reload("qa");
            });
        });
      });
      $all("[data-qa-delete-question]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteQaQuestion(b.dataset.qaDeleteQuestion)
            .then(function (r) {
              if (r.error) return fail(r);
              toast("Question deleted.", "success"); reload("qa");
            });
        });
      });
      $all("[data-qa-report-question]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.reportQa("question", b.dataset.qaReportQuestion,
            uid, "other").then(function (r) {
            if (r.error) return fail(r);
            toast("Reported — thank you.", "success"); reload("qa");
          });
        });
      });
      $all("[data-qa-report-answer]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.reportQa("answer", b.dataset.qaReportAnswer,
            uid, "other").then(function (r) {
            if (r.error) return fail(r);
            toast("Reported — thank you.", "success"); reload("qa");
          });
        });
      });
    }
  }


  var FEATURE_META = {
    colleges: ["Colleges", "154 US colleges to explore (plus 6 international) — search yours, save to your list, compare side by side."],
    courses: ["What you will study", "Typical semester maps and courses for every major."],
    majors: ["Majors", "Interest-to-major-to-career maps that prevent expensive regret."],
    professions: ["Professions", "Day-in-life, skills and honest salary bands for real careers."],
    buddies: ["Study buddies", "Study partners for your courses — same-college matching, healthy chat after both accept."],
    tutors: ["Tutors", "Honest rates, ratings only from completed sessions."],
    marketplace: ["Course marketplace", "Scholars at your college selling help for your exact courses."],
    "marketplace-extras": ["Rent, roommates & deals", "Rentals, adults-only roommate and accommodation boards, curated student deals, and seller analytics."],
    questions: ["Past questions", "Practice bank with timed self-check, shared honestly."],
    lecturers: ["Lecturers", "Structured verified-student ratings — never anonymous toxicity."],
    apply: ["Application center", "One-shot reach/match/safety curation, checklists, deadlines, document vault."],
    discover: ["Course & career discovery", "Interest quiz, degree-to-career map, career roadmaps, certifications and open courses — honest labels throughout."],
    books: ["Books & resources", "Textbook search by ISBN, reading lists, free open editions, your shelf, shared notes and shelf-checked reviews."],
    admissions: ["Scholarships & admissions extras", "Scholarship matching, net-price calculator, interview prep, resume, recommenders and aid-offer comparison."],
    applications: ["Application center", "One-shot reach/match/safety curation, checklists, deadlines, document vault."],
    academic: ["Academic Hub", "Homework and assignments, timetable, grades and GPA, attendance, syllabus topics and a progress report — private to you."],
    exams: ["Exam planner", "Confidence-aware revision plans that fit your real week."],
    semester: ["Semester Autopilot", "Syllabus to calendar, weekly plan and grade simulator."],
    community: ["People & Community", "Class activity feed, campus events, peer mentors, studying now and subject Q&A — belonging is free."],
    rooms: ["Study rooms", "Same course, same exam date — small member-only rooms with a countdown and a simple plan."],
    ai: ["Circle AI", "Advisor, essay coach and study coach with integrity guardrails."],
    focus: ["Focus & Productivity", "Habits, smart reminders, planner, challenges, accountability partner and honest focus analytics — no worth score."],
    study: ["Study Buddy", "Quizzes, flashcards with spaced review, timed practice tests, document tutor, lecture summaries and a revision planner."],
    earn: ["Earn as a tutor", "Teach what you aced and keep 90% — 95% on Pro."],
    learn: ["Learn", "AI Study Buddy, semester, exams, past questions, tutors — everything for your studies."],
    explore: ["Explore", "Colleges, applications, majors, careers and the marketplace."],
    mycircle: ["Your circle", "Buddies, circles, study rooms and Ask a Senior."],
    invite: ["Invite your class", "One link per community — your classmates join a circle that is already waiting."],
    ambassador: ["Campus Ambassadors", "Build your campus community, earn free founding Pro and a badge."],
    dashboard: ["Your dashboard", "Deadlines, requests, earnings and progress in one calm view."]
  };
  var PUBLIC_ROUTES = { "": 1, home: 1, pilot: 1, pricing: 1, tour: 1, signup: 1,
    login: 1, forgot: 1, reset: 1, join: 1, class: 1 };

  function vGate(name, params) {
    var meta = FEATURE_META[name] || ["ClassCircle", "Your circle for college life."];
    var next = name + (params && Object.keys(params).length
      ? "?" + Object.keys(params).map(function (k) {
          return k + "=" + encodeURIComponent(params[k]); }).join("&") : "");
    localSet("cc-next", next);
    view.innerHTML = '<div class="page gate-page">' +
      '<section class="hero hero--v2 reveal"><div class="hero-copy">' +
      '<span class="hero-badge">Free for students · no card</span>' +
      '<h1 class="hero-title">' + esc(meta[0]) + ' lives inside <span class="accent">your circle</span>.</h1>' +
      '<p class="hero-sub">' + esc(meta[1]) + ' Join free in two minutes and we will ' +
      'bring you straight back here.</p>' +
      '<div class="row gate-cta"><a class="btn btn--primary btn--lg btn--glow" href="#/signup?next=' +
      encodeURIComponent(next) + '">Join free — 2 minutes</a>' +
      '<a class="btn btn--soft btn--lg" href="#/login?next=' +
      encodeURIComponent(next) + '">Log in</a></div>' +
      '<p class="small muted">Free forever: buddy matching, tutor &amp; marketplace requests, ' +
      '5 tracked colleges, past-question practice, semester planner, 10 Circle AI requests/day, ' +
      'sell at a published 10% fee. <a href="#/pricing">See Free vs Pro</a></p>' +
      '</div></section>' +
      '<section class="grid grid--3">' +
      '<article class="card"><h3 class="card-title">' + icon("graduation-cap", 20) + ' Built for your journey</h3>' +
      '<p class="muted">High school to graduation to profession — one trusted circle, not twelve disconnected tools.</p></article>' +
      '<article class="card"><h3 class="card-title">' + icon("shield", 20) + ' Safety is never paywalled</h3>' +
      '<p class="muted">Minors protections, belonging and basic access are free for everyone, forever.</p></article>' +
      '<article class="card"><h3 class="card-title">' + icon("wallet", 20) + ' Earn while you learn</h3>' +
      '<p class="muted">Tutor and sell notes at your college. Keep 90% free, 95% on Pro.</p></article>' +
      '</section></div>';
  }

  function vPricing() {
    var yearly = false;
    function price() { return yearly ? "$39" : "$4.99"; }
    function per() { return yearly ? "/year · $3.25/mo" : "/month"; }
    function render() {
      view.innerHTML = '<div class="page pricing-page">' +
        '<section class="hero hero--v2 reveal"><div class="hero-copy">' +
        '<span class="hero-badge">' + icon("sparkles", 15) + ' Founding pilot offer</span>' +
        '<h1 class="hero-title">Free forever. <span class="accent">Pro when you want more.</span></h1>' +
        '<p class="hero-sub">ClassCircle never sells student data, never runs ads, and never ' +
        'paywalls safety or belonging. Pro sells depth: more AI, unlimited applications, ' +
        'and a halved seller fee.</p>' +
        '<div class="segmented pricing-toggle" role="group" aria-label="Billing period">' +
        '<button type="button" data-bill="monthly"' + (!yearly ? ' class="active"' : "") + '>Monthly</button>' +
        '<button type="button" data-bill="yearly"' + (yearly ? ' class="active"' : "") + '>Yearly · save 35%</button></div>' +
        '</div></section>' +
        '<section class="grid grid--3 pricing-grid">' +
        '<article class="card pricing-card"><h2 class="card-title">Free</h2>' +
        '<div class="price">$0<span class="price-note"> forever</span></div>' +
        '<ul class="checklist">' +
        '<li>Circles, feed, help board, kudos, streaks — belonging is free</li>' +
        '<li>Profile + buddy matching</li>' +
        '<li>Tutor &amp; marketplace browse + requests</li>' +
        '<li>College applications — up to 5 colleges</li>' +
        '<li>Past questions browse + basic practice</li>' +
        '<li>Semester planner + Autopilot parser</li>' +
        '<li>Circle AI — 10 requests/day</li>' +
        '<li>Sell tutoring &amp; notes — keep 90% (10% fee)</li>' +
        '<li>Safety, belonging, minors protections — always</li></ul>' +
        (state.session
          ? '<p class="small muted">Your current plan: <strong>' + planName() + '</strong></p>'
          : '<a class="btn btn--soft btn--block" href="#/signup">Join free</a>') +
        '</article>' +
        '<article class="card pricing-card pricing-card--pro">' +
        '<span class="badge badge--pro">' + icon("sparkles", 13) + ' Founding pilot</span>' +
        '<h2 class="card-title">Pro</h2>' +
        '<div class="price">' + price() + '<span class="price-note">' + per() + '</span></div>' +
        '<ul class="checklist">' +
        '<li><strong>Unlimited</strong> tracked colleges + larger document vault</li>' +
        '<li>Circle AI — <strong>100 requests/day</strong> + deep essay reviews</li>' +
        '<li>Deadline reminders (email/push as they ship)</li>' +
        '<li>Advanced matching: same-course priority, unlimited AI explanations</li>' +
        '<li>Past-question analytics + AI practice generation</li>' +
        '<li>Semester Autopilot AI syllabus parsing</li>' +
        '<li>Seller fee halved: <strong>keep 95%</strong> (5% fee)</li>' +
        '<li>Pro profile badge + priority support</li></ul>' +
        '<div id="pro-waitlist"></div>' +
        '<p class="small muted">Payments launch soon — no checkout today and no card taken. ' +
        'Join the founding list to lock the founding offer.</p></article>' +
        /* Pro Plus: designed tier from the vision blueprint, honest
           future state — not available, no checkout, no fake gate. */
        '<article class="card pricing-card pricing-card--plus">' +
        '<span class="badge">Coming later</span>' +
        '<h2 class="card-title">Pro Plus</h2>' +
        '<div class="price">$14.99<span class="price-note">/month · planned</span></div>' +
        '<ul class="checklist">' +
        '<li>Everything in Pro, plus the highest AI allowance</li>' +
        '<li>Personalized AI advisor across subjects and deadlines</li>' +
        '<li>Advanced admission + scholarship planning</li>' +
        '<li>AI interview simulations + career roadmaps</li>' +
        '<li>Advanced document &amp; knowledge library</li>' +
        '<li>Premium mentor discovery + expert sessions where available</li></ul>' +
        '<p class="small muted"><strong>Not available yet.</strong> Pro Plus ships only ' +
        'when its features are real and payments are live. Founding Pro members hear first. ' +
        'Safety and belonging stay free on every tier.</p></article></section>' +
        '<section class="card"><h2 class="card-title">Free vs Pro — every feature, plainly</h2>' +
        '<p class="small muted">Free = belong + basics. Pro = depth and power. ' +
        'If a feature carries a Pro badge anywhere in the app, it is in this table ' +
        'with a real gate behind it.</p>' +
        '<div class="table-wrap"><table class="matrix"><thead><tr><th>Feature</th>' +
        '<th>Free</th><th>' + icon("sparkles", 14) + ' Pro</th></tr></thead><tbody>' +
        L.FEATURE_MATRIX.map(function (row) {
          return "<tr><td><strong>" + esc(row.group) + "</strong><br>" + esc(row.feature) +
            "</td><td>" + esc(row.free) + "</td><td>" + esc(row.pro) + "</td></tr>";
        }).join("") + "</tbody></table></div></section>" +
        '<section class="card"><h2 class="card-title">Pro is free where money is the barrier</h2>' +
        '<p class="muted">Low-income and fee-waiver students get Pro free — join the founding list ' +
        'and choose “Free Pro” (honor-based during the pilot, light verification later). ' +
        'High-school students get Pro free through application season via the same path. ' +
        'Under 18? Pro is never sold to you directly — a guardian or your school activates it, ' +
        'and every safety protection stays free regardless.</p></section>' +
        '<section class="section"><div class="section-head"><h2>Pricing questions</h2></div>' +
        '<details class="faq"><summary>Why not free everything?</summary><p class="muted">' +
        'AI, storage and moderation cost real money. A fair student price — below Spotify Student ' +
        'and Quizlet Plus — keeps ClassCircle independent: no targeted ads, no lead-selling, no data sale.</p></details>' +
        '<details class="faq"><summary>When do payments start?</summary><p class="muted">' +
        'When Stripe billing, tax handling and our Vercel commercial plan are ready. Founding-list ' +
        'members get the founding offer first; nobody is charged by joining the list.</p></details>' +
        '<details class="faq"><summary>Can I earn enough to cover Pro?</summary><p class="muted">' +
        'One $25 tutoring hour a month covers it — and Pro sellers keep 95% instead of 90%, ' +
        'so active scholars effectively get Pro paid by the fee saving.</p></details>' +
        '<details class="faq"><summary>What about colleges?</summary><p class="muted">' +
        'A future institution tier will offer aggregate-only retention and belonging dashboards. ' +
        'Never per-student surveillance, never student data for sale.</p></details></section></div>';
      $all("[data-bill]").forEach(function (b) {
        b.addEventListener("click", function () {
          yearly = b.dataset.bill === "yearly"; render();
        });
      });
      renderWaitlist();
    }
    function renderWaitlist() {
      var box = $("#pro-waitlist");
      if (!box) return;
      if (isPro()) {
        box.innerHTML = '<p class="banner banner--info"><strong>You are ' + planName() +
          '.</strong> Unlimited applications, 100 AI/day, 5% seller fee.</p>';
        return;
      }
      if (!state.session) {
        box.innerHTML = '<a class="btn btn--primary btn--block btn--glow" href="#/signup?next=pricing">' +
          'Join free, then claim founding Pro</a>';
        return;
      }
      if (!state.profile) {
        box.innerHTML = '<a class="btn btn--primary btn--block" href="#/onboarding?next=pricing">' +
          'Finish your profile to join the founding list</a>';
        return;
      }
      box.innerHTML = '<div class="row"><button class="btn btn--primary btn--glow" id="wl-join">' +
        'Join founding list</button>' +
        '<button class="btn btn--soft" id="wl-free">Request Free Pro</button></div>' +
        '<p class="small muted" id="wl-note"></p>';
      function join(interest) {
        API.joinProWaitlist(state.profile.id, interest).then(function (r) {
          var note = $("#wl-note");
          if (r.error) { toast(L.authErrorMessage(r.error), "error"); return; }
          note.textContent = interest === "free_pro"
            ? "Free Pro requested — we will activate founding members first. No card, ever, for this path."
            : "You are on the founding list. We will email you before payments launch — nothing charged today.";
          toast("Founding list joined.", "success");
        });
      }
      $("#wl-join").addEventListener("click", function () {
        join(yearly ? "yearly" : "founding");
      });
      $("#wl-free").addEventListener("click", function () { join("free_pro"); });
      API.myProWaitlist(state.profile.id).then(function (r) {
        if (r.data && r.data.length) {
          var note = $("#wl-note");
          if (note) note.textContent = "Already on the list (" +
            r.data.map(function (x) { return x.plan_interest; }).join(", ") +
            ") — founding offer locked for you.";
        }
      });
    }
    render();
  }


  /* ---------- v1.8: dynamic content + social circle core ---------- */
  function freshnessLine(meta) {
    return '<p class="small muted freshness">' + icon("clock", 14) + " " + esc(L.freshnessLabel(meta)) + "</p>";
  }
  function datasetFreshness(name) {
    return (DATA[name] && DATA[name].freshness) || {};
  }
  function proTag(label) {
    return ' <span class="badge badge--pro" title="Pro feature — see Free vs Pro">' + icon("sparkles", 13) +
      esc(label || "Pro") + "</span>";
  }
  function correctionModal(entityType, entityRef, title) {
    if (!state.profile) { toast("Log in to suggest a correction."); go("login"); return; }
    modal('<div class="modal-head"><h3>' + esc(title || "Suggest a correction") + '</h3></div>' +
      '<p class="small muted">For <strong>' + esc(entityRef) + '</strong>. ' +
      'Suggestions are reviewed by a human before anything changes — ' +
      'nothing is auto-applied.</p>' +
      '<div class="field"><label class="label" for="dc-field">What is wrong?</label>' +
      '<input class="input" id="dc-field" maxlength="80" placeholder="e.g. net price band, deadline"></div>' +
      '<div class="field"><label class="label" for="dc-value">Correct value / source link</label>' +
      '<textarea class="textarea" id="dc-value" rows="3" maxlength="1000" ' +
      'placeholder="The correct figure and where you saw it (official page)"></textarea></div>' +
      '<div class="row"><button class="btn btn--primary" id="dc-send">Send for review</button>' +
      '<button class="btn btn--ghost" id="dc-cancel">Cancel</button></div>');
    $("#dc-cancel").addEventListener("click", closeModal);
    $("#dc-send").addEventListener("click", function () {
      var value = $("#dc-value").value.trim();
      if (!value) { toast("Add the correct value or a source link.", "error"); return; }
      API.submitCorrection({
        profile_id: state.profile.id, entity_type: entityType,
        entity_ref: entityRef, field: $("#dc-field").value.trim() || null,
        suggested_value: value
      }).then(function (r) {
        closeModal();
        if (r.error) toast(L.authErrorMessage(r.error), "error");
        else toast("Thank you — correction queued for review.", "success");
      });
    });
  }

  var CIRCLE_KIND_LABELS = { college: "College", major: "Major",
    course: "Course", year: "Class year", interest: "Interest" };
  var CIRCLE_KIND_ICONS = { college: "school", major: "graduation-cap",
    course: "book-open", year: "calendar", interest: "lightbulb" };
  var POST_KIND_LABELS = { post: "Post", question: "Question",
    win: "Win", resource: "Resource" };
  var POST_KIND_ICONS = { post: "pen-line", question: "help-circle",
    win: "trophy", resource: "link" };

  function vCircles() {
    view.innerHTML = skeleton(6);
    var me = state.profile;
    Promise.all([
      API.listCircles({ limit: 100 }),
      me ? API.myMemberships(me.id) : Promise.resolve({ data: [] }),
      me ? API.myCheckins(me.id) : Promise.resolve({ data: [] }),
      API.listHelpRequests({ limit: 30 })
    ]).then(function (res) {
      var circles = res[0].data || [];
      var mine = {};
      (res[1].data || []).forEach(function (m) { mine[m.circle_id] = m; });
      var streak = L.studyStreak(res[2].data || []);
      var help = res[3].data || [];
      var kindFilter = "";
      function circleCard(c) {
        var joined = !!mine[c.id];
        return '<article class="card card--hover">' +
          '<div class="row row--between"><span class="badge">' +
          icon(CIRCLE_KIND_ICONS[c.kind] || "rings", 13) + "<span>" +
          esc(CIRCLE_KIND_LABELS[c.kind] || c.kind) + "</span></span>" +
          (c.is_sample ? '<span class="badge badge--sample">Sample</span>' : "") + "</div>" +
          '<h3 class="card-title">' + esc(c.name) + "</h3>" +
          (c.college ? '<p class="small muted">' + esc(c.college) + "</p>" : "") +
          "<p>" + esc(c.description || "") + "</p>" +
          '<p class="small muted">' + (c.member_count || 0) + " member(s) · free for everyone</p>" +
          '<div class="row">' +
          '<a class="btn btn--primary btn--sm" href="#/circle?id=' + esc(c.id) + '">Open circle</a>' +
          (joined
            ? '<button class="btn btn--ghost btn--sm" data-leave="' + esc(c.id) + '">Leave</button>'
            : '<button class="btn btn--soft btn--sm" data-join="' + esc(c.id) + '">Join</button>') +
          "</div></article>";
      }
      function render() {
        var list = circles.filter(function (c) {
          return !kindFilter || c.kind === kindFilter; });
        $("#circle-grid").innerHTML = list.length ? list.map(circleCard).join("")
          : emptyState("No circles here yet",
              "Create the first one for your college, major, course or class year.",
              "circles", "Create a circle");
        $all("[data-join]").forEach(function (b) {
          b.addEventListener("click", function () {
            if (!me) { go("onboarding?next=circles"); return; }
            API.joinCircle(b.dataset.join, me.id).then(function (r) {
              if (r.error) toast(L.authErrorMessage(r.error), "error");
              else { toast("Welcome to the circle.", "success"); vCircles(); }
            });
          });
        });
        $all("[data-leave]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.leaveCircle(b.dataset.leave, me.id).then(function () { vCircles(); });
          });
        });
      }
      var challenge = L.challengeProgress(streak.totalMinutes, 300);
      view.innerHTML = '<div class="page">' +
        pageHead("Your circle", "Grow together. Learn together. Earn together.",
          "Circles by college, major, course and class year — a member-only feed, " +
          "help board, shout-outs and study streaks. Belonging is free, always.") +
        '<section class="grid grid--3">' +
        '<article class="card"><h3 class="card-title">' + icon("flame", 20) + ' Study streak</h3>' +
        '<div class="money">' + streak.current + ' day(s)</div>' +
        '<p class="small muted">Longest ' + streak.longest + " · " + streak.totalDays +
        " day(s) checked in · " + streak.totalMinutes + " minutes total</p>" +
        (streak.checkedInToday
          ? '<p class="small">Checked in today — nice work.</p>'
          : '<div class="row"><input class="input" id="ci-minutes" type="number" min="0" max="1440" value="30" aria-label="Study minutes today">' +
            '<button class="btn btn--primary btn--sm" id="ci-btn">Check in today</button></div>') +
        "</article>" +
        '<article class="card"><h3 class="card-title">' + icon("target", 20) + ' Circle challenge</h3>' +
        "<p>Study 300 minutes this stretch — personal progress, no public ranking. " +
        'Or join a 7/14/30-day challenge with your circle.</p>' +
        '<div class="progress" role="progressbar" aria-valuenow="' + challenge.pct +
        '" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar" style="--w:' + challenge.pct + '%"></div></div>' +
        '<p class="small muted">' + challenge.value + " / " + challenge.goal +
        " minutes · " + challenge.pct + "%" + (challenge.done ? ' · <span class="icon-line">' + icon("trophy", 14) + " done</span>" : "") +
        '</p><a class="btn btn--soft btn--sm" href="#/focus?tab=challenges">Open study challenges</a></article>' +
        '<article class="card"><h3 class="card-title">' + icon("book-open", 20) + ' Study rooms</h3>' +
        "<p>Same course, same exam date — a countdown and a plan.</p>" +
        '<a class="btn btn--soft btn--sm" href="#/rooms">Open study rooms</a></article>' +
        '<article class="card"><h3 class="card-title">' + icon("users", 20) + ' Help board</h3>' +
        "<p>Ask for help or offer it — same-college first.</p>" +
        '<a class="btn btn--soft btn--sm" href="#/help">Open help board (' +
        help.length + " open)</a></article></section>" +
        '<div class="row" id="circle-kind-chips">' +
        '<button type="button" class="chip chip--active" data-kind="">All circles</button>' +
        L.CIRCLE_KINDS.map(function (k) {
          return '<button type="button" class="chip" data-kind="' + k + '">' +
            iconLabel(CIRCLE_KIND_ICONS[k], CIRCLE_KIND_LABELS[k]) + "</button>";
        }).join("") + "</div>" +
        '<div class="grid grid--3" id="circle-grid"></div>' +
        '<div class="section-head"><h2>Start a circle</h2>' +
        '<p class="muted">Your college, your major, your course, your class year — ' +
        "if it does not exist yet, you are the founder.</p></div>" +
        '<form class="card form-card" id="circle-create">' +
        '<div class="grid grid--2">' +
        '<div class="field"><label class="label" for="cc-name">Circle name</label>' +
        '<input class="input" id="cc-name" maxlength="120" required placeholder="Georgia State · Class of 2029"></div>' +
        '<div class="field"><label class="label" for="cc-kind">Kind</label>' +
        '<select class="select" id="cc-kind">' + L.CIRCLE_KINDS.map(function (k) {
          return '<option value="' + k + '">' + CIRCLE_KIND_LABELS[k] + "</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><label class="label" for="cc-college">College (if any)</label>' +
        '<input class="input" id="cc-college" maxlength="160" placeholder="Georgia State University"></div>' +
        '<div class="field"><label class="label" for="cc-topic">Topic</label>' +
        '<input class="input" id="cc-topic" maxlength="120" placeholder="Class of 2029"></div></div>' +
        '<div class="field"><label class="label" for="cc-desc">Description</label>' +
        '<textarea class="textarea" id="cc-desc" rows="2" maxlength="600" ' +
        'placeholder="Who is this for, and how do you help each other? No contact details."></textarea></div>' +
        '<div class="field-error hidden" id="cc-err" role="alert"></div>' +
        '<button class="btn btn--primary btn--block" type="submit">Create circle — free</button>' +
        '<p class="small muted">Member-only feed. No open DMs. Under-18 members need ' +
        "guardian consent on record — enforced in the database.</p></form></div>";
      render();
      $all("#circle-kind-chips .chip").forEach(function (b) {
        b.addEventListener("click", function () {
          kindFilter = b.dataset.kind;
          $all("#circle-kind-chips .chip").forEach(function (x) {
            x.classList.toggle("chip--active", x === b); });
          render();
        });
      });
      var ciBtn = $("#ci-btn");
      if (ciBtn) ciBtn.addEventListener("click", function () {
        if (!me) { go("onboarding?next=circles"); return; }
        var today = new Date().toISOString().slice(0, 10);
        API.checkIn(me.id, today, Number($("#ci-minutes").value) || 0)
          .then(function (r) {
            if (r.error) toast(L.authErrorMessage(r.error), "error");
            else { toast("Checked in.", "success"); vCircles(); }
          });
      });
      $("#circle-create").addEventListener("submit", function (e) {
        e.preventDefault();
        if (!me) { go("onboarding?next=circles"); return; }
        var input = { name: $("#cc-name").value, kind: $("#cc-kind").value,
                      description: $("#cc-desc").value };
        var v = L.validateCircle(input);
        var err = $("#cc-err");
        if (!v.ok) {
          err.textContent = Object.keys(v.errors).map(function (k) {
            return v.errors[k]; }).join(" ");
          err.classList.remove("hidden"); return;
        }
        API.createCircle({
          slug: L.circleSlug(input.name) + "-" +
            Math.random().toString(36).slice(2, 7),
          name: input.name.trim(), kind: input.kind,
          college: $("#cc-college").value.trim() || null,
          topic: $("#cc-topic").value.trim() || null,
          description: input.description.trim() || null,
          created_by: me.id
        }).then(function (r) {
          if (r.error) { toast(L.authErrorMessage(r.error), "error"); return; }
          API.joinCircle(r.data.id, me.id).then(function () {
            toast("Circle created.", "success");
            go("circle?id=" + r.data.id);
          });
        });
      });
    });
  }

  function vCircle(params) {
    var id = params && params.id;
    if (!id) { go("circles"); return; }
    view.innerHTML = skeleton(4);
    var me = state.profile;
    Promise.all([
      API.listCircles({ limit: 200 }),
      me ? API.myMemberships(me.id) : Promise.resolve({ data: [] }),
      API.circlePosts(id)
    ]).then(function (res) {
      var circle = (res[0].data || []).filter(function (c) {
        return c.id === id; })[0];
      if (!circle) {
        view.innerHTML = '<div class="page">' + emptyState(
          "Circle not found", "It may have been removed, or the link is old.",
          "circles", "Browse circles") + "</div>";
        return;
      }
      var joined = (res[1].data || []).some(function (m) {
        return m.circle_id === id; });
      var posts = res[2].data || [];
      function postCard(p) {
        var own = me && p.author_id === me.id;
        return '<article class="card">' +
          '<div class="row row--between"><span class="row">' +
          avatar(p.display_name || "Student", "sm") +
          "<span><strong>" + esc(p.display_name || "Student") + "</strong> " +
          (p.is_sample ? '<span class="badge badge--sample">Sample</span>' : demoBadge(p.author_id)) +
          '<br><span class="small muted">' +
          icon(POST_KIND_ICONS[p.kind] || "pen-line", 13) + " " +
          esc(POST_KIND_LABELS[p.kind] || p.kind) + " · " +
          esc(String(p.created_at || "").slice(0, 10)) + "</span></span></span>" +
          (own ? '<button class="btn btn--ghost btn--sm" data-del-post="' +
                 esc(p.id) + '">Delete</button>'
               : (me && !p.is_sample
                  ? '<button class="btn btn--ghost btn--sm" data-report-post="' +
                    esc(p.id) + '">Report</button>' : "")) +
          "</div>" +
          (p.title ? '<h3 class="card-title">' + esc(p.title) + "</h3>" : "") +
          "<p>" + esc(p.body) + "</p></article>";
      }
      view.innerHTML = '<div class="page">' +
        '<p><a href="#/circles">' + iconLabel("arrow-left", "All circles", 14) + '</a></p>' +
        pageHead(CIRCLE_KIND_LABELS[circle.kind] || "Circle", circle.name,
          circle.description || "Grow, learn and earn together.") +
        '<p class="small muted">' + (circle.member_count || 0) + " member(s)" +
        (circle.college ? " · " + esc(circle.college) : "") +
        (circle.is_sample ? " · Sample circle — join or create your real one" : "") +
        " · member-only feed · no open DMs</p>" +
        (joined
          ? '<p><button class="btn btn--soft btn--sm" id="circle-invite">' +
            icon("users", 15) + " Invite your class</button></p>" : "") +
        (joined || circle.is_sample
          ? '<form class="card form-card" id="post-form">' +
            '<div class="grid grid--2">' +
            '<div class="field"><label class="label" for="post-kind">Type</label>' +
            '<select class="select" id="post-kind">' +
            L.CIRCLE_POST_KINDS.map(function (k) {
              return '<option value="' + k + '">' + POST_KIND_LABELS[k] + "</option>";
            }).join("") + "</select></div>" +
            '<div class="field"><label class="label" for="post-title">Title (optional)</label>' +
            '<input class="input" id="post-title" maxlength="160" placeholder="Week 6 wins"></div></div>' +
            '<div class="field"><label class="label" for="post-body">Share with your circle</label>' +
            '<textarea class="textarea" id="post-body" rows="3" maxlength="3000" ' +
            'placeholder="A question, a win, a resource — help someone today. No contact details."></textarea></div>' +
            '<div class="field-error hidden" id="post-err" role="alert"></div>' +
            '<button class="btn btn--primary" type="submit">Post to circle</button></form>'
          : '<div class="banner banner--info"><strong>Members only.</strong> ' +
            "Join this circle to read and post — that keeps the space safe." +
            ' <button class="btn btn--primary btn--sm" id="join-this">Join circle</button></div>') +
        '<div class="stack" id="post-list">' +
        (posts.length ? posts.map(postCard).join("")
          : emptyState("Quiet in here — for now",
              "Be the first to ask, share a win, or drop a resource.",
              "circles", "Browse circles")) +
        "</div></div>";
      var circleInviteBtn = $("#circle-invite");
      if (circleInviteBtn) circleInviteBtn.addEventListener("click",
        function () { copyClassInvite(id); });
      var joinBtn = $("#join-this");
      if (joinBtn) joinBtn.addEventListener("click", function () {
        if (!me) { go("onboarding?next=circles"); return; }
        API.joinCircle(id, me.id).then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error");
          else vCircle(params);
        });
      });
      var form = $("#post-form");
      if (form) form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!me) { go("onboarding?next=circles"); return; }
        if (!joined) {
          API.joinCircle(id, me.id).then(function (r) {
            if (r.error) toast(L.authErrorMessage(r.error), "error");
            else vCircle(params);
          });
          return;
        }
        var input = { kind: $("#post-kind").value,
                      title: $("#post-title").value, body: $("#post-body").value };
        var v = L.validateCirclePost(input);
        var err = $("#post-err");
        if (!v.ok) {
          err.textContent = Object.keys(v.errors).map(function (k) {
            return v.errors[k]; }).join(" ");
          err.classList.remove("hidden"); return;
        }
        API.createCirclePost({
          circle_id: id, author_id: me.id,
          display_name: me.display_name, kind: input.kind,
          title: input.title.trim() || null, body: input.body.trim()
        }).then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error");
          else { toast("Posted.", "success"); vCircle(params); }
        });
      });
      $all("[data-del-post]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.deleteCirclePost(b.dataset.delPost).then(function () { vCircle(params); });
        });
      });
      $all("[data-report-post]").forEach(function (b) {
        b.addEventListener("click", function () {
          API.reportCirclePost(b.dataset.reportPost, me.id, "other")
            .then(function (r) {
              if (r.error) toast(L.authErrorMessage(r.error), "error");
              else toast("Reported — moderators review; 3 reports auto-hide.", "success");
            });
        });
      });
      /* Realtime: new posts in THIS circle only (per-circle scope). */
      if (joined && API.subscribeCirclePosts) {
        var ch = API.subscribeCirclePosts(id, function () {
          if (location.hash.indexOf("circle?id=" + id) !== -1) vCircle(params);
        });
        window.addEventListener("hashchange", function once() {
          API.unsubscribe(ch);
          window.removeEventListener("hashchange", once);
        });
      }
    });
  }

  /* Study Rooms by course + exam date (v1.15): a room is a
     member-only course circle anchored to one exam date (logic.js
     owns the structured topic). Joining, posting and the minors
     guardian-consent gate are the circles rules, unchanged. */
  function vRooms() {
    view.innerHTML = skeleton(6);
    var me = state.profile;
    Promise.all([
      API.listCircles({ limit: 100 }),
      me ? API.myMemberships(me.id) : Promise.resolve({ data: [] })
    ]).then(function (res) {
      var circles = res[0].data || [];
      var rooms = L.sortStudyRooms(circles);
      var mine = {};
      (res[1].data || []).forEach(function (m) { mine[m.circle_id] = m; });
      var query = "";
      function roomCard(r) {
        var plan = L.studyRoomPlan(r.examDate);
        var joined = !!mine[r.id];
        var days = plan.daysLeft;
        var when = days < 0 ? "Exam passed " + esc(r.examDate)
          : days === 0 ? "Exam today"
          : days === 1 ? "Exam tomorrow · " + esc(r.examDate)
          : days + " days to the exam · " + esc(r.examDate);
        return '<article class="card card--hover">' +
          '<div class="row row--between"><span class="badge">' +
          icon("book-open", 13) + "<span>" + esc(r.course) + "</span></span>" +
          (r.is_sample ? '<span class="badge badge--sample">Sample</span>' : "") +
          "</div>" +
          '<h3 class="card-title">' + esc(r.name) + "</h3>" +
          '<p class="small muted">' + (r.college ? esc(r.college) + " · " : "") +
          when + "</p>" +
          "<p>" + esc(plan.headline) + "</p>" +
          '<ul class="small muted">' + plan.steps.map(function (step) {
            return "<li>" + esc(step) + "</li>"; }).join("") + "</ul>" +
          '<p class="small muted">' + (r.member_count || 0) +
          " member(s) · member-only feed · free for everyone</p>" +
          '<div class="row">' +
          '<a class="btn btn--primary btn--sm" href="#/circle?id=' +
          esc(r.id) + '">Open room</a>' +
          (joined
            ? '<button class="btn btn--ghost btn--sm" data-leave-room="' +
              esc(r.id) + '">Leave</button>'
            : '<button class="btn btn--soft btn--sm" data-join-room="' +
              esc(r.id) + '">Join room</button>') +
          "</div></article>";
      }
      function render() {
        var list = L.filterStudyRooms(rooms, query);
        $("#room-grid").innerHTML = list.length ? list.map(roomCard).join("")
          : emptyState("No study rooms here yet",
              "Start the first room for your course and exam date — " +
              "classmates facing the same exam can join you.",
              "rooms", "Start a room below");
        $all("[data-join-room]").forEach(function (b) {
          b.addEventListener("click", function () {
            if (!me) { go("onboarding?next=rooms"); return; }
            API.joinCircle(b.dataset.joinRoom, me.id).then(function (r) {
              if (r.error) toast(L.authErrorMessage(r.error), "error");
              else { toast("Welcome to the room.", "success"); vRooms(); }
            });
          });
        });
        $all("[data-leave-room]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.leaveCircle(b.dataset.leaveRoom, me.id)
              .then(function () { vRooms(); });
          });
        });
      }
      view.innerHTML = '<div class="page">' +
        pageHead("Study rooms", "Same course. Same exam. Study together.",
          "Small member-only rooms for one course facing one exam date — " +
          "a countdown, a simple plan for the days left, and classmates " +
          "who get it. No open DMs; belonging is free, always.") +
        '<div class="field"><label class="label" for="room-search">' +
        'Find your room</label><input class="input" id="room-search" ' +
        'type="search" placeholder="Search by course or college, like MATH 151">' +
        "</div>" +
        '<div class="grid grid--3" id="room-grid"></div>' +
        '<div class="section-head"><h2>Start a study room</h2>' +
        '<p class="muted">Your course, your exam date. If a room already ' +
        "exists for them, we will point you to it instead of splitting " +
        "the group.</p></div>" +
        '<form class="card form-card" id="room-create">' +
        '<div class="grid grid--2">' +
        '<div class="field"><label class="label" for="room-course">Course code</label>' +
        '<input class="input" id="room-course" maxlength="24" required ' +
        'placeholder="MATH 151"></div>' +
        '<div class="field"><label class="label" for="room-exam">Exam date</label>' +
        '<input class="input" id="room-exam" type="date" required></div>' +
        '<div class="field"><label class="label" for="room-college">' +
        (L.personaOf(me) === "high_school" ? "School (if any)" : "College (if any)") +
        '</label><input class="input" id="room-college" maxlength="160" value="' +
        esc((me && me.school) || "") + '" placeholder="Georgia State University"></div>' +
        "</div>" +
        '<div class="field"><label class="label" for="room-desc">' +
        'What will you work on together? (optional)</label>' +
        '<textarea class="textarea" id="room-desc" rows="2" maxlength="600" ' +
        'placeholder="Weekly practice sets and teach-back before the final. No contact details."></textarea></div>' +
        '<div class="field-error hidden" id="room-err" role="alert"></div>' +
        '<button class="btn btn--primary btn--block" type="submit">' +
        "Create study room — free</button>" +
        '<p class="small muted">Member-only feed. No open DMs. Under-18 ' +
        "members need guardian consent on record — enforced in the " +
        "database, same as circles.</p></form></div>";
      render();
      $("#room-search").addEventListener("input", function (e) {
        query = e.target.value; render();
      });
      $("#room-create").addEventListener("submit", function (e) {
        e.preventDefault();
        if (!me) { go("onboarding?next=rooms"); return; }
        var input = { course: $("#room-course").value,
                      examDate: $("#room-exam").value,
                      college: $("#room-college").value.trim(),
                      description: $("#room-desc").value };
        var v = L.validateStudyRoom(input);
        var err = $("#room-err");
        if (!v.ok) {
          err.textContent = Object.keys(v.errors).map(function (k) {
            return v.errors[k]; }).join(" ");
          err.classList.remove("hidden"); return;
        }
        var dup = L.findDuplicateStudyRoom(circles, input);
        if (dup) {
          err.innerHTML = "A room for " + esc(dup.course) + " on " +
            esc(dup.examDate) + " already exists — " +
            '<a href="#/circle?id=' + esc(dup.id) +
            '">join that room</a> so the group stays together.';
          err.classList.remove("hidden"); return;
        }
        API.createCircle({
          slug: L.circleSlug(L.studyRoomName(input.course, input.examDate)) +
            "-" + Math.random().toString(36).slice(2, 7),
          name: L.studyRoomName(input.course, input.examDate),
          kind: "course",
          college: input.college || null,
          topic: L.studyRoomTopic(input.course, input.examDate),
          description: input.description.trim() ||
            "Study room for " + L.normalizeCourseCode(input.course) +
            " — exam " + input.examDate + ".",
          created_by: me.id
        }).then(function (r) {
          if (r.error) { toast(L.authErrorMessage(r.error), "error"); return; }
          API.joinCircle(r.data.id, me.id).then(function () {
            toast("Study room created.", "success");
            go("circle?id=" + r.data.id);
          });
        });
      });
    });
  }

  function vHelp() {
    view.innerHTML = skeleton(6);
    var me = state.profile;
    Promise.all([
      API.listHelpRequests({ limit: 100 }),
      me ? API.myKudos(me.id) : Promise.resolve({ data: [] })
    ]).then(function (res) {
      var items = res[0].data || [];
      var kudos = res[1].data || [];
      var filter = "";
      function card(h) {
        var own = me && h.profile_id === me.id;
        return '<article class="card card--hover">' +
          '<div class="row row--between"><span class="badge ' +
          (h.kind === "ask" ? "badge--pending" : "badge--verified") + '">' +
          (h.kind === "ask" ? iconLabel("hand", "Asking", 13) : iconLabel("users", "Offering", 13)) + "</span>" +
          (h.is_sample ? '<span class="badge badge--sample">Sample</span>' : demoBadge(h.profile_id)) + "</div>" +
          '<h3 class="card-title">' + esc(h.title) + "</h3>" +
          '<p class="small muted">' + esc(h.subject) +
          (h.college ? " · " + esc(h.college) : "") + " · " +
          esc(h.display_name || "Student") + "</p>" +
          (h.body ? "<p>" + esc(h.body) + "</p>" : "") +
          (own ? '<button class="btn btn--soft btn--sm" data-close-help="' +
                 esc(h.id) + '">Mark done</button>'
               : h.is_sample
                 ? '<p class="small muted">Sample — real asks and offers appear as students join.</p>'
                 : '<p class="small muted">Respond via a buddy request — contact stays inside ClassCircle.</p>' +
                   '<a class="btn btn--soft btn--sm" href="#/buddies">Find them in Buddies</a>') +
          "</article>";
      }
      function render() {
        var list = items.filter(function (h) { return !filter || h.kind === filter; });
        $("#help-grid").innerHTML = list.length ? list.map(card).join("")
          : emptyState("Nothing here yet",
              "Ask for help or offer it — someone at your college needs exactly what you know.",
              "help", "Post below");
        $all("[data-close-help]").forEach(function (b) {
          b.addEventListener("click", function () {
            API.closeHelpRequest(b.dataset.closeHelp).then(function () { vHelp(); });
          });
        });
      }
      view.innerHTML = '<div class="page">' +
        pageHead("Help board", "Help each other, out loud",
          "Ask for help, offer help, pass on what you no longer need. " +
          "Free for everyone — belonging is never paywalled.") +
        (kudos.length
          ? '<section class="card"><h3 class="card-title">' + icon("heart", 20) + ' Shout-outs for you</h3>' +
            kudos.slice(0, 5).map(function (k) {
              return '<p>“' + esc(k.message) + '” <span class="small muted">' +
                esc(k.context || "") + "</span></p>";
            }).join("") + "</section>"
          : "") +
        '<div class="row" id="help-chips">' +
        '<button type="button" class="chip chip--active" data-hkind="">All</button>' +
        '<button type="button" class="chip" data-hkind="ask">' + iconLabel("hand", "Asking") + '</button>' +
        '<button type="button" class="chip" data-hkind="offer">' + iconLabel("users", "Offering") + '</button></div>' +
        '<div class="grid grid--3" id="help-grid"></div>' +
        '<div class="section-head"><h2>Ask or offer</h2></div>' +
        '<form class="card form-card" id="help-form">' +
        '<div class="grid grid--2">' +
        '<div class="field"><label class="label" for="help-kind">I am</label>' +
        '<select class="select" id="help-kind"><option value="ask">Asking for help</option>' +
        '<option value="offer">Offering help</option></select></div>' +
        '<div class="field"><label class="label" for="help-subject">Subject</label>' +
        '<input class="input" id="help-subject" maxlength="80" required placeholder="Chemistry"></div>' +
        '<div class="field"><label class="label" for="help-college">College (optional)</label>' +
        '<input class="input" id="help-college" maxlength="160" value="' +
        esc((me && me.school) || "") + '" placeholder="Georgia State University"></div>' +
        '<div class="field"><label class="label" for="help-title">Title</label>' +
        '<input class="input" id="help-title" maxlength="160" required placeholder="Stuck on equilibrium problems"></div></div>' +
        '<div class="field"><label class="label" for="help-body">Details</label>' +
        '<textarea class="textarea" id="help-body" rows="3" maxlength="2000" ' +
        'placeholder="What you need or offer. No contact details — responses stay inside ClassCircle."></textarea></div>' +
        '<div class="field-error hidden" id="help-err" role="alert"></div>' +
        '<button class="btn btn--primary btn--block" type="submit">Post to help board</button></form></div>';
      render();
      $all("#help-chips .chip").forEach(function (b) {
        b.addEventListener("click", function () {
          filter = b.dataset.hkind;
          $all("#help-chips .chip").forEach(function (x) {
            x.classList.toggle("chip--active", x === b); });
          render();
        });
      });
      $("#help-form").addEventListener("submit", function (e) {
        e.preventDefault();
        if (!me) { go("onboarding?next=help"); return; }
        var input = { kind: $("#help-kind").value,
          subject: $("#help-subject").value, title: $("#help-title").value,
          body: $("#help-body").value };
        var v = L.validateHelpRequest(input);
        var err = $("#help-err");
        if (!v.ok) {
          err.textContent = Object.keys(v.errors).map(function (k) {
            return v.errors[k]; }).join(" ");
          err.classList.remove("hidden"); return;
        }
        API.createHelpRequest({
          profile_id: me.id, display_name: me.display_name, kind: input.kind,
          subject: input.subject.trim(),
          college: $("#help-college").value.trim() || null,
          title: input.title.trim(), body: input.body.trim() || null
        }).then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error");
          else { toast("Posted.", "success"); vHelp(); }
        });
      });
    });
  }


  /* ---------- feedback ---------- */
  function openFeedback() {
    modal('<div class="modal-head"><h3>Tell us what to fix</h3></div>' +
      '<div class="field"><label class="label" for="fb-cat">Type</label>' +
      '<select class="select" id="fb-cat"><option value="idea">Idea</option>' +
      '<option value="bug">Bug</option><option value="praise">Praise</option>' +
      '<option value="other">Other</option></select></div>' +
      '<div class="field"><label class="label" for="fb-msg">Message</label>' +
      '<textarea class="textarea" id="fb-msg" rows="4" maxlength="2000" ' +
      'placeholder="What would make ClassCircle a must-have on your campus?"></textarea></div>' +
      '<div class="row"><button class="btn btn--primary" id="fb-send">Send feedback</button>' +
      '<button class="btn btn--ghost" id="fb-cancel">Cancel</button></div>');
    $("#fb-cancel").addEventListener("click", closeModal);
    $("#fb-send").addEventListener("click", function () {
      var msg = $("#fb-msg").value.trim();
      if (!msg) { toast("Write a line first.", "error"); return; }
      API.sendFeedback({
        profile_id: state.profile ? state.profile.id : null,
        email: state.session ? state.session.user.email : null,
        category: $("#fb-cat").value, message: msg, page: location.hash
      }).then(function (r) {
        closeModal();
        if (r.error) toast(L.authErrorMessage(r.error), "error");
        else toast("Thank you — pilot feedback shapes the roadmap.", "success");
      });
    });
  }

  /* ---------- router & boot ---------- */
  /* Persona gate (v1.14): a direct link to a page that does not
     apply to you explains why and offers the right door — never a
     confusing tracker, never a dead end. */
  function vApplyOptIn() {
    view.innerHTML = '<div class="page">' +
      pageHead("Applications", "Not part of your circle — unless you want it",
        "College applications are for high schoolers. You are already " +
        "in college, so we keep application tracking out of your nav, " +
        "dashboard and profile. If one of these does apply to you, " +
        "turn it on and it appears everywhere it should.") +
      '<div class="grid grid--3">' +
      L.APPLICATION_PATHS.map(function (path) {
        return '<article class="card"><h3 class="card-title">' +
          esc(path.label) + '</h3><p class="muted">' + esc(path.body) +
          '</p><button class="btn btn--primary" data-enable-path="' +
          path.id + '">Turn on ' + esc(path.label.toLowerCase()) +
          "</button></article>";
      }).join("") + "</div>" +
      '<p class="small muted">Your everyday circle is unchanged: ' +
      '<a href="#/semester">semester plan</a> · <a href="#/buddies">buddies</a> · ' +
      '<a href="#/marketplace">marketplace</a> · <a href="#/professions">career next</a>.</p></div>';
    $all("[data-enable-path]").forEach(function (b) {
      b.addEventListener("click", function () {
        var paths = L.applicationPaths(state.profile);
        if (paths.indexOf(b.dataset.enablePath) === -1)
          paths.push(b.dataset.enablePath);
        API.updateProfile(state.profile.id,
          { application_paths: paths }).then(function (r) {
          if (r.error) { toast(L.authErrorMessage(r.error), "error"); return; }
          loadProfile().then(function () {
            renderChrome();
            toast("Turned on — it is in your nav now.", "success");
            go("apply");
          });
        });
      });
    });
  }
  function vPersonaExplainer(title, body, routeName, action) {
    view.innerHTML = '<div class="page">' + pageHead(title, title, body) +
      '<a class="btn btn--primary btn--lg" href="#/' + routeName + '">' +
      esc(action) + "</a></div>";
  }
  /* Returns true when the route was handled by a persona gate. */
  function personaGate(name) {
    if (!state.profile) return false;
    var persona = L.personaOf(state.profile);
    if ((name === "apply" || name === "applications" ||
         name === "admissions") &&
        !L.showsApply(state.profile)) { vApplyOptIn(); return true; }
    if (persona === "high_school" && name === "semester") {
      vPersonaExplainer("Semester plan",
        "The semester planner is built for college courses and credits. " +
        "Your calm list is your application deadlines.",
        "apply", "Open my applications"); return true;
    }
    if (persona === "high_school" && name === "earn") {
      vPersonaExplainer("Earn as a tutor",
        "Tutor earning opens in college (and at 18, for payments and " +
        "safeguarding). Right now your circle is about getting in: " +
        "colleges, essays, deadlines and study buddies.",
        "apply", "Open my applications"); return true;
    }
    if (persona === "high_school" &&
        (name === "lecturers" || name === "courses")) {
      vPersonaExplainer(name === "lecturers" ? "Lecturers" : "Courses",
        "Lecturer ratings and course maps matter once you are enrolled. " +
        "For now, explore colleges and what you will study there.",
        "colleges", "Explore colleges"); return true;
    }
    return false;
  }

  var ROUTES = {
    "": vHome, home: vHome, pilot: vPilot, colleges: vColleges,
    buddies: vBuddies, tutors: vTutors, lecturers: vLecturers,
    majors: vMajors, professions: vProfessions, careers: vProfessions,
    questions: vQuestions, semester: vSemester,
    exams: vExams, academic: vAcademic, study: vStudy, focus: vFocus, applications: vApplications, apply: vApplications, admissions: vAdmissions, discover: vDiscover, books: vBooks, career: vCareer, courses: vCourses,
    learn: function () { vDoor("learn"); }, explore: function () { vDoor("explore"); },
    mycircle: function () { vDoor("circle"); },
    dashboard: vDashboard, earn: vEarn, marketplace: vMarketplace, "marketplace-extras": vMarketplaceExtras, seller: vSeller,
    circles: vCircles, circle: vCircle, rooms: vRooms, help: vHelp, community: vCommunity,
    profile: vProfile, ai: vAI,
    tour: vTour, signup: vSignup, login: vLogin, forgot: vForgot, reset: vReset, pricing: vPricing,
    onboarding: vOnboarding, admin: vAdmin,
    invite: vInvite, ambassador: vAmbassador
  };
  function route() {
    stopPracticeTimer();
    stopFocusTimer();
    stopInterviewTimer();
    var hash = location.hash.replace(/^#\/?/, "");
    var parts = hash.split("?");
    var name = parts[0].split("/")[0];
    var params = {};
    (parts[1] || "").split("&").forEach(function (kv) {
      var p = kv.split("="); if (p[0]) params[p[0]] = decodeURIComponent(p[1] || "");
    });
    if (name === "class") {
      var segs = hash.split("/");
      if (segs[1]) { vClassInvite(segs[1], segs[2] || null); return; }
    }
    if (name === "join") {
      var code = hash.split("/")[1];
      if (code) {
        API.resolveInvite(code).then(function (r) {
          if (r.data) {
            state.invite = r.data;
            localSet("cc-invite", r.data);
            toast(r.data.display_name + " invited you to ClassCircle!", "success");
          }
          go(state.session ? "dashboard" : "signup");
        });
        return;
      }
    }
    $all("[data-route]").forEach(function (a) {
      a.classList.toggle("active", a.dataset.route === name ||
        (name === "" && a.dataset.route === "home") ||
        a.dataset.door === L.doorForRoute(name || "home"));
    });
    var fn = ROUTES[name] || vHome;
    window.scrollTo(0, 0);
    if (!state.session && !PUBLIC_ROUTES[name]) { vGate(name, params); return; }
    if (personaGate(name)) return;
    fn(params);
    if (params.q) {
      /* Ask Class Circle landed here with a search: prefill the
         page search box once it renders (async pages included). */
      var tries = 0;
      (function prefill() {
        var input = document.querySelector(
          '#view input[type="search"], #view input[placeholder*="Search"], #view input[placeholder*="search"]');
        if (input) {
          input.value = params.q;
          input.dispatchEvent(new Event("input", { bubbles: true }));
          return;
        }
        if (++tries < 12) setTimeout(prefill, 250);
      })();
    }
  }
  function loadProfile() {
    if (!state.session) { state.profile = null; return Promise.resolve(); }
    return API.myProfile().then(function (r) {
      state.profile = r.data || null;
    });
  }
  function boot() {
    state.invite = localGet("cc-invite", null);
    var fb = document.getElementById("feedback-btn");
    if (fb) fb.addEventListener("click", openFeedback);
    API.getSession().then(function (r) {
      state.session = r.data || null;
      return Promise.all([loadProfile(), loadDemoIds()]);
    }).then(function () {
      state.ready = true;
      renderChrome();
      if (state.profile && localGet("cc-class-invite", null))
        processPendingClassInvite();
      else route();
      if (state.session && state.profile) {
        API.subscribeRequests(state.profile.id, function () {
          toast("New activity in your circle — check your dashboard.", "success");
        });
      }
    });
    API.onAuth(function (session) {
      var had = !!state.session;
      state.session = session;
      if (session && !had) {
        loadProfile().then(function () {
          renderChrome();
          if (!state.profile && location.hash.indexOf("onboarding") === -1) go("onboarding");
          else route();
        });
      } else if (!session && had) {
        state.profile = null; renderChrome();
      }
    });
    window.addEventListener("hashchange", route);
  }
  boot();
})();
