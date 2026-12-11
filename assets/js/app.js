/* ClassCircle v1.2.0 — real product app.
   Hash routing, Supabase auth + data, guest exploration, pilot cohort. */
(function () {
  "use strict";
  var L = window.CCLogic, API = window.CCApi, DATA = window.CC_DATA || {};
  var view = document.getElementById("view");
  var state = { session: null, profile: null, ready: false, invite: null };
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
  function toast(msg, kind) {
    var t = document.createElement("div");
    t.className = "toast" + (kind ? " toast--" + kind : "");
    t.textContent = msg;
    document.getElementById("toasts").appendChild(t);
    setTimeout(function () { t.remove(); }, 4200);
  }
  function avatar(name, size) {
    return '<span class="avatar avatar--' + L.avatarVariant(name || "?") +
      (size ? " avatar--" + size : "") + '" aria-hidden="true">' +
      esc(L.initials(name || "?")) + "</span>";
  }
  function chips(list) {
    return '<div class="tag-list">' + (list || []).map(function (x) {
      return '<span class="chip">' + esc(x) + "</span>"; }).join("") + "</div>";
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

  function renderChrome() {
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
        ? '<strong>Invite your circle</strong><p class="small muted">Bring classmates in — your circle gets better with every friend.</p>' +
          '<button class="btn btn--primary btn--sm btn--block" id="side-invite">Copy invite link</button>'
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

  function bentoCard(icon, title, body, routeName, modifier, visual) {
    return '<a class="bento-card' + (modifier ? " " + modifier : "") + '" href="#/' + routeName + '">' +
      '<div class="bento-icon" aria-hidden="true">' + icon + '</div>' +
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

  function vHome() {
    var colleges = (DATA.colleges && DATA.colleges.colleges) || [];
    view.innerHTML =
    '<div class="page">' +
    (state.invite ? '<div class="banner banner--info"><strong>' + esc(state.invite.display_name) +
      '</strong> invited you to ClassCircle' +
      (state.invite.school ? " at " + esc(state.invite.school) : "") +
      '. <a href="#/signup">Join free</a> and find your circle.</div>' : "") +
    /* ---- hero v2 with CSS product-preview illustration ---- */
    '<section class="hero hero--v2 reveal"><div class="hero-copy">' +
      '<span class="hero-badge">Free for students · No ads · Built for your campus</span>' +
      '<h1 class="hero-title">College is hard.<br>Your <span class="accent">circle</span> makes it lighter.</h1>' +
      '<p class="hero-sub">Find study buddies in your classes, tutors who actually get it, ' +
      'deadlines that never sneak up on you — and earn by teaching what you know.</p>' +
      '<div class="hero-cta">' +
        (state.session
          ? '<a class="btn btn--primary btn--lg btn--glow" href="#/dashboard">Go to my dashboard</a>' +
            '<a class="btn btn--ghost btn--lg" href="#/buddies">Find a study buddy</a>'
          : '<a class="btn btn--primary btn--lg btn--glow" href="#/signup">Join free — 2 minutes</a>' +
            '<a class="btn btn--ghost btn--lg" href="#/colleges">Explore colleges</a>') +
      '</div>' +
      '<div class="trust-row">' +
        '<span class="trust-item">Free for students</span>' +
        '<span class="trust-item">No ads</span>' +
        '<span class="trust-item">Minors protected</span>' +
        '<span class="trust-item">Tutors keep 90%</span>' +
      '</ul></div>' +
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
        '<span class="preview-float preview-float--a">✓ Matched</span>' +
        '<span class="preview-float preview-float--b">90% kept</span>' +
        '<span class="preview-float preview-float--c" style="left:auto;right:1rem">+$45 earned</span>' +
      '</div></section>' +
    /* ---- real-numbers stats ---- */
    '<div class="stat-row reveal" aria-label="ClassCircle in numbers">' +
      '<div class="stat"><div class="stat-num">' + colleges.length + '</div><div class="stat-label">colleges to explore</div></div>' +
      '<div class="stat"><div class="stat-num">90%</div><div class="stat-label">tutors keep of every session</div></div>' +
      '<div class="stat"><div class="stat-num">10%</div><div class="stat-label">one published fee, nothing hidden</div></div>' +
      '<div class="stat"><div class="stat-num">$0</div><div class="stat-label">to join, forever for students</div></div>' +
    '</div>' +
    /* ---- bento features ---- */
    '<section class="section reveal"><div class="section-head"><div>' +
    '<div class="section-eyebrow">Your whole student life</div>' +
    '<h2>Everything student life throws at you</h2>' +
    '<p class="muted">One trusted circle — not ten apps, not an ad feed.</p></div></div>' +
    '<div class="bento">' +
      bentoCard("👥", "Study buddies that match",
        "Matched by subject, goal and study style — with the reasons shown, never a mystery score. " +
        "Requests only, never open stranger messaging.",
        "buddies", "bento-card--wide",
        '<div class="bento-visual" aria-hidden="true">' +
          '<span class="avatar-ring">' + avatar("Asha Patel") + '</span>' +
          '<span class="avatar-ring">' + avatar("Marcus Lee") + '</span>' +
          '<span class="avatar-ring">' + avatar("Priya Nair") + '</span>' +
          '<span class="avatar-ring">' + avatar("Jordan Kim") + '</span>' +
          '<span class="chip">Biology</span><span class="chip">Same dorm</span>' +
          '<span class="chip">92 match</span><span class="chip">Sample</span></div>') +
      bentoCard("💰", "Teach &amp; earn — keep 90%",
        "Turn the subject you already aced into income. One published 10% fee when payments launch; " +
        "listing is free today.",
        "earn", "bento-card--tall",
        '<div class="bento-visual" aria-hidden="true"><span class="preview-stat"><strong>90%</strong><small>kept</small></span>' +
          '<span class="chip">of every session</span><span class="chip">Listing free today</span></div>') +
      bentoCard("🎓", "Choose your college",
        "Compare colleges by strengths, cost and vibe — then track every application deadline in one calm place.",
        "colleges") +
      bentoCard("💡", "Tutors &amp; mentors",
        "Real students and lecturers, honest rates, ratings only from completed sessions.",
        "tutors") +
      bentoCard("📅", "Exam planner",
        "Tell us the date and your confidence — get a revision plan that fits the time you actually have.",
        "exams", "",
        '<div class="bento-visual" aria-hidden="true"><span class="chip">Exam in 6 days</span>' +
          '<span class="chip">Plan: 45 min/day</span></div>') +
      bentoCard("🧭", "Majors, decoded",
        "Interests to subjects to careers, with the honest note nobody puts in the brochure.",
        "majors") +
      bentoCard("🏫", "Pick lecturers wisely",
        "How to read a syllabus, grading split and teaching style before you commit a semester.",
        "lecturers") +
    "</div></section>" +
    /* ---- how it works ---- */
    '<section class="section reveal"><div class="section-head"><div>' +
    '<div class="section-eyebrow">Getting started</div><h2>How it works</h2></div></div>' +
    '<div class="steps">' +
      step(1, "Join in 2 minutes", "Google or email. Tell us your college, subjects and goals — skip anything, finish later.") +
      step(2, "Meet your circle", "Buddies and tutors from your college surface first. Send a request with a real intro.") +
      step(3, "Learn — and earn", "Book sessions, hit deadlines, and when you are ready, teach others and keep 90%.") +
    "</div></section>" +
    /* ---- earn visual ---- */
    '<section class="section reveal"><div class="section-head"><div>' +
    '<div class="section-eyebrow">Tutor earning</div>' +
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
      '<p class="small muted">90% to you · 10% published fee, charged only when payments launch</p>' +
      '<div class="row row--between"><strong>Typical marketplace</strong>' +
        '<span class="small muted">$50 session</span></div>' +
      '<div class="earn-bar" role="img" aria-label="Typical marketplace: platforms take 18 to 33 percent, so on a 50 dollar session the tutor keeps between 33 dollars 50 and 41 dollars">' +
        '<span class="earn-split earn-split--tutor" style="--w:67%;width:67%">You keep $33.50</span>' +
        '<span class="earn-split earn-split--platform" style="--w:33%;width:33%">Up to $16.50 taken</span></div>' +
      '<p class="small muted">Marketplaces take 18–33% — bar shown at 33%; even at 18% you would keep only $41</p>' +
      '<p class="small muted">Honest note: payments are not live yet. Listing as a tutor is free today, ' +
      'sessions are tracked, and no money moves until payments launch.</p>' +
    "</div></section>" +
    /* ---- student voices (illustrative, labeled) ---- */
    '<section class="section reveal"><div class="section-head"><div>' +
    '<div class="section-eyebrow">Student voices</div>' +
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
    '<div class="section-eyebrow">Questions</div><h2>Questions, answered</h2></div></div>' +
    '<div class="faq">' +
      faqItem("Is ClassCircle really free?",
        "Yes — free for students, forever: colleges, buddies, tutors, applications and exam planning. " +
        "No card to join, and no ads. The only planned charge is the published 10% tutor fee, " +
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
        "No ads, and no selling your data to recruiters or lead buyers — that is how college-search " +
        "sites elsewhere make money, and it is exactly what we refuse to do. Sample data is labeled " +
        "wherever it appears.") +
      faqItem("Which colleges are supported?",
        "We are starting with one campus pilot so circles form around real classes first, but any " +
        "student can join today and explore colleges, majors and lecturers. Add your college when you " +
        "join and your campus circle surfaces first as it grows.") +
    "</div></section>" +
    /* ---- honest by design + final CTA ---- */
    '<section class="section reveal"><div class="section-head"><div>' +
    '<div class="section-eyebrow">Trust</div><h2>Honest by design</h2></div></div>' +
    '<div class="grid grid--3">' +
      '<div class="card"><h3 class="card-title">No ads, no lead-selling</h3><p class="muted">College search elsewhere sells your data to recruiters. We do not.</p></div>' +
      '<div class="card"><h3 class="card-title">Minors are protected</h3><p class="muted">Under-18 profiles are never public, and contact needs guardian consent — enforced in the database.</p></div>' +
      '<div class="card"><h3 class="card-title">Sample data is labeled</h3><p class="muted">Anything fictional says so. Ratings come only from completed sessions.</p></div>' +
    "</div></section>" +
    '<section class="cta-band final-cta reveal"><div><h2>Your circle is waiting.</h2>' +
    '<p>Join free in two minutes. Find your people, calm your deadlines, ' +
    'and teach what you know — keeping 90%.</p></div>' +
    (state.session
      ? '<a class="btn btn--primary btn--lg btn--glow" href="#/dashboard">Go to my dashboard</a>'
      : '<a class="btn btn--primary btn--lg btn--glow" href="#/signup">Join free — 2 minutes</a>') +
    "</section></div>";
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
      '<div class="trust-row">' +
        '<span class="trust-item">Free for students</span>' +
        '<span class="trust-item">No ads</span>' +
        '<span class="trust-item">Minors protected</span>' +
        '<span class="trust-item">Tutors keep 90%</span>' +
      '</div>' +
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
  function vSignup() {
    if (state.session) { go(state.profile ? "dashboard" : "onboarding"); return; }
    view.innerHTML = authShell("Join your circle",
      "Free forever for students. Two minutes, no card, no ads.",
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
          go("onboarding");
        } else {
          view.innerHTML = authShell("Check your inbox",
            "We sent a confirmation link to " + email + ". Tap it, then log in — your circle is waiting.",
            '<a class="btn btn--primary btn--block" href="#/login">Go to log in</a>' +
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
      '<p class="small muted"><a href="#/forgot">Forgot password?</a> · New here? <a href="#/signup">Join free</a></p>');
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
  function vOnboarding() {
    if (!requireAuth("onboarding")) return;
    if (state.profile) { go("dashboard"); return; }
    var meta = state.session.user.user_metadata || {};
    var role = "student";
    view.innerHTML = '<div class="page auth-wrap"><div class="auth-card auth-card--wide">' +
      '<div class="eyebrow">Almost there</div><h1 class="page-title">Set up your circle</h1>' +
      '<p class="page-sub">Under two minutes. Skip anything optional — you can finish later.</p>' +
      '<form id="ob-form" novalidate>' +
      '<div class="field"><label class="label">I am here as a…</label>' +
      '<div class="segmented" id="ob-role" role="group" aria-label="Role">' +
      ["student","tutor","mentor"].map(function (r) {
        return '<button type="button" data-role="' + r + '"' +
          (r === role ? ' class="active"' : "") + ">" +
          (r === "student" ? "🎓 Student" : r === "tutor" ? "💡 Tutor (earn)" : "🧭 Mentor") + "</button>";
      }).join("") + "</div></div>" +
      '<div class="grid grid--2">' +
      '<div class="field"><label class="label" for="ob-name">Display name</label>' +
      '<input class="input" id="ob-name" value="' + esc(meta.display_name || meta.full_name || "") + '" required></div>' +
      '<div class="field"><label class="label" for="ob-dob">Date of birth</label>' +
      '<input class="input" id="ob-dob" type="date" required>' +
      '<div class="field-hint">Used only for safety: under-18 profiles stay private.</div></div>' +
      '<div class="field"><label class="label" for="ob-level">Level</label>' +
      '<select class="select" id="ob-level"><option value="college">College</option>' +
      '<option value="high_school">High school</option></select></div>' +
      '<div class="field"><label class="label" for="ob-school">Your college / school</label>' +
      '<input class="input" id="ob-school" list="college-list" placeholder="Start typing…" value="' +
      esc((state.invite && state.invite.school) || "") + '">' +
      '<datalist id="college-list">' + collegeNames().map(function (n) {
        return '<option value="' + esc(n) + '">'; }).join("") + "</datalist>" +
      '<div class="field-hint">Your campus circle surfaces first.</div></div></div>' +
      '<div class="field"><label class="label">Subjects you study or teach</label>' +
      subjectPicker([]) + "</div>" +
      '<div class="grid grid--2">' +
      '<div class="field"><label class="label" for="ob-goals">Your goal this term (optional)</label>' +
      '<input class="input" id="ob-goals" placeholder="Pass calculus, transfer, pre-med…"></div>' +
      '<div class="field"><label class="label" for="ob-style">Study style (optional)</label>' +
      '<select class="select" id="ob-style"><option value="">Choose later</option>' +
      STYLES.map(function (s) { return '<option>' + esc(s) + "</option>"; }).join("") + "</select></div></div>" +
      '<div class="field-error hidden" id="ob-err" role="alert"></div>' +
      '<button class="btn btn--primary btn--block btn--lg" type="submit">Enter my circle →</button>' +
      "</form></div></div>";
    wireSubjectPicker();
    $all("#ob-role button").forEach(function (b) {
      b.addEventListener("click", function () {
        role = b.dataset.role;
        $all("#ob-role button").forEach(function (x) { x.classList.toggle("active", x === b); });
      });
    });
    $("#ob-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var input = {
        displayName: $("#ob-name").value.trim(), role: role,
        level: $("#ob-level").value, birthDate: $("#ob-dob").value,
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
        subjects: input.subjects, goals: $("#ob-goals").value.trim() || null,
        study_style: $("#ob-style").value || null,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
        languages: ["English"]
      };
      if (state.invite && state.invite.id) row.invited_by = state.invite.id;
      API.createProfile(row).then(function (r) {
        if (r.error) {
          err.textContent = L.authErrorMessage(r.error);
          err.classList.remove("hidden"); return;
        }
        loadProfile().then(function () {
          renderChrome();
          if (L.isMinor(input.birthDate)) {
            toast("Welcome! Your profile is private until guardian consent is recorded.", "success");
          } else toast("Welcome to your circle!", "success");
          go(role === "tutor" ? "earn" : "dashboard");
        });
      });
    });
  }

  /* ---------- colleges ---------- */
  function vColleges() {
    var all = (DATA.colleges && DATA.colleges.colleges) || [];
    var bands = (DATA.colleges && DATA.colleges.acceptanceBands) || {};
    var saved = localGet("cc-saved-colleges", []);
    var compare = [];
    view.innerHTML = '<div class="page">' +
      pageHead("College explorer", "Find a college that fits your life",
        "Honest bands, real strengths, no recruiter spam. Save favorites, compare side by side, then track applications.") +
      '<div class="card filter-bar"><div class="grid grid--4">' +
      '<div class="field"><label class="label" for="f-q">Search</label><input class="input" id="f-q" placeholder="Name, city, major…"></div>' +
      '<div class="field"><label class="label" for="f-region">Region</label><select class="select" id="f-region"><option value="">Anywhere</option>' +
      ["South","Northeast","Midwest","West","Canada","UK","Europe","Asia"].map(function (r) {
        return "<option>" + r + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><label class="label" for="f-cost">Cost</label><select class="select" id="f-cost">' +
      '<option value="">Any cost</option><option value="$">$ · most affordable</option>' +
      '<option value="$$">$$ · mid</option><option value="$$$">$$$ · premium</option></select></div>' +
      '<div class="field"><label class="label" for="f-band">Selectivity</label><select class="select" id="f-band">' +
      '<option value="">Any</option>' + Object.keys(bands).map(function (b) {
        return '<option value="' + b + '">' + b + "</option>"; }).join("") + "</select></div>" +
      "</div></div>" +
      '<div id="compare-bar"></div><div class="grid grid--3" id="college-grid"></div>' +
      '<p class="small muted">Bands are approximate guidance, not admissions promises. ' +
      'Dataset is a curated seed — a sourced national dataset is on the roadmap.</p></div>';
    function render() {
      var list = L.filterColleges(all, {
        query: $("#f-q").value, region: $("#f-region").value,
        costBand: $("#f-cost").value, acceptanceBand: $("#f-band").value
      });
      $("#college-grid").innerHTML = list.length ? list.map(function (c) {
        var isSaved = saved.indexOf(c.id) !== -1;
        return '<article class="card card--hover college-card">' +
          '<div class="row row--between"><span class="badge">' + esc(c.acceptanceBand) + "</span>" +
          '<span class="price">' + esc(c.costBand) + "</span></div>" +
          '<h3 class="card-title">' + esc(c.name) + "</h3>" +
          '<p class="muted small">' + esc(c.city) + " · " + esc(c.region) + " · " + esc(c.type) + " · " + esc(c.size) + "</p>" +
          "<p>" + esc(c.vibe || "") + "</p>" + chips(c.strengths) +
          '<div class="row"><button class="btn btn--soft btn--sm" data-save="' + c.id + '">' +
          (isSaved ? "♥ Saved" : "♡ Save") + "</button>" +
          '<button class="btn btn--ghost btn--sm" data-compare="' + c.id + '">Compare</button>' +
          '<button class="btn btn--ghost btn--sm" data-track="' + esc(c.name) + '">Track application</button></div></article>';
      }).join("") : emptyState("No colleges match", "Loosen a filter or two — your fit is in here somewhere.");
      $all("[data-save]").forEach(function (b) { b.addEventListener("click", function () {
        var id = b.dataset.save;
        saved = saved.indexOf(id) !== -1 ? saved.filter(function (x) { return x !== id; }) : saved.concat(id);
        localSet("cc-saved-colleges", saved); render();
      }); });
      $all("[data-compare]").forEach(function (b) { b.addEventListener("click", function () {
        var id = b.dataset.compare;
        compare = compare.indexOf(id) !== -1 ? compare.filter(function (x) { return x !== id; })
          : compare.concat(id).slice(-3);
        renderCompare();
      }); });
      $all("[data-track]").forEach(function (b) { b.addEventListener("click", function () {
        localSet("cc-track-college", b.dataset.track); go("applications");
      }); });
    }
    function renderCompare() {
      var bar = $("#compare-bar");
      if (compare.length < 2) { bar.innerHTML = compare.length ?
        '<div class="banner banner--info">Pick one more college to compare.</div>' : ""; return; }
      var picks = compare.map(function (id) {
        return all.filter(function (c) { return c.id === id; })[0]; });
      bar.innerHTML = '<div class="card"><h3 class="card-title">Side by side</h3>' +
        '<div class="grid grid--' + picks.length + '">' + picks.map(function (c) {
          return "<div><strong>" + esc(c.name) + '</strong><p class="small muted">' +
            esc(c.city) + " · " + esc(c.costBand) + " · " + esc(c.acceptanceBand) +
            "</p>" + chips(c.strengths) + '<p class="small">' + esc(c.vibe || "") + "</p></div>";
        }).join("") + "</div></div>";
    }
    ["f-q","f-region","f-cost","f-band"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", render);
    });
    render();
  }

  /* ---------- buddies ---------- */
  function vBuddies() {
    view.innerHTML = skeleton(6);
    var sample = (DATA.buddies && DATA.buddies.buddies) || [];
    API.listProfiles({ limit: 60 }).then(function (r) {
      var real = (r.data || []).filter(function (p) {
        return !state.profile || p.id !== state.profile.id; });
      var me = state.profile;
      var ranked = me ? L.rankProfiles(me, real)
        : real.map(function (p) { return { profile: p, score: null, reasons: [] }; });
      if (me && me.school) {
        ranked.sort(function (a, b) {
          var as = a.profile.school === me.school ? 1 : 0;
          var bs = b.profile.school === me.school ? 1 : 0;
          return bs - as || (b.score || 0) - (a.score || 0);
        });
      }
      view.innerHTML = '<div class="page">' +
        pageHead("Study buddies", "People who make studying stick",
          me ? "Matched to your subjects and goals — your campus first, reasons always shown."
             : "Join free to get matched and send requests. Browsing is open to everyone.") +
        (me && me.is_minor ? '<div class="banner banner--warn">Your profile is private. ' +
          'Buddy requests need guardian consent on record — ask a parent/guardian to confirm with us.</div>' : "") +
        '<div class="section-head"><h2>Your circle</h2></div>' +
        (ranked.length ? '<div class="grid grid--3">' + ranked.map(function (x) {
          var p = x.profile;
          return '<article class="card card--hover person-card">' +
            '<div class="row">' + avatar(p.display_name, "lg") + "<div>" +
            '<h3 class="card-title">' + esc(p.display_name) + "</h3>" +
            '<p class="small muted">' + esc(p.headline || (p.role + " · " + (p.level || ""))) + "</p></div>" +
            (x.score != null ? '<span class="match-ring" style="--p:' + x.score + '">' +
              '<span class="match-score">' + x.score + "</span></span>" : "") + "</div>" +
            (p.bio ? "<p>" + esc(p.bio) + "</p>" : "") + chips(p.subjects) +
            (x.reasons.length ? '<p class="small muted">' + esc(x.reasons.join(" · ")) + "</p>" : "") +
            (p.verified_student ? '<span class="badge badge--verified">Verified student</span>' : "") +
            '<button class="btn btn--primary btn--block" data-buddy="' + p.id +
            '" data-name="' + esc(p.display_name) + '">Send buddy request</button></article>';
        }).join("") + "</div>"
        : emptyState("Your campus circle is just starting",
            "Be the first — invite classmates and this page fills with your people.",
            state.session ? "pilot" : "signup",
            state.session ? "Invite classmates" : "Join free")) +
        '<div class="section-head"><h2>How matching feels</h2>' +
        '<p class="muted">Sample profiles — labeled, fictional, just to show the idea.</p></div>' +
        '<div class="grid grid--3">' + sample.slice(0, 6).map(function (b) {
          return '<article class="card person-card"><div class="row">' + avatar(b.name, "lg") +
            "<div><h3 class=\"card-title\">" + esc(b.name) + '</h3><p class="small muted">' +
            esc(b.level) + '</p></div><span class="badge badge--sample">Sample</span></div>' +
            "<p>" + esc(b.about) + "</p>" + chips(b.subjects) +
            '<p class="small muted">' + esc(b.style) + " · " + esc(b.timezone) + "</p></article>";
        }).join("") + "</div></div>";
      $all("[data-buddy]").forEach(function (b) { b.addEventListener("click", function () {
        if (!requireAuth("buddies")) return;
        if (!state.profile) { go("onboarding"); return; }
        var name = b.dataset.name, toId = b.dataset.buddy;
        modal('<div class="modal-head"><h3>Buddy request to ' + esc(name) + "</h3></div>" +
          '<div class="field"><label class="label" for="intro">Your intro</label>' +
          '<textarea class="textarea" id="intro" rows="4" maxlength="500">' +
          esc(L.introMessage({ subjects: state.profile.subjects, goals: [state.profile.goals],
            level: state.profile.level }, { name: name }, "buddy")) + "</textarea>" +
          '<div class="field-hint">Requests only — no open messaging. They accept or decline.</div></div>' +
          '<div class="row"><button class="btn btn--primary" id="send-req">Send request</button>' +
          '<button class="btn btn--ghost" id="cancel-req">Cancel</button></div>');
        $("#cancel-req").addEventListener("click", closeModal);
        $("#send-req").addEventListener("click", function () {
          API.sendBuddyRequest(state.profile.id, toId, $("#intro").value).then(function (r2) {
            closeModal();
            if (r2.error) toast(L.authErrorMessage(r2.error), "error");
            else toast("Request sent to " + name + "!", "success");
          });
        });
      }); });
    });
  }

  /* ---------- tutors ---------- */
  function tutorCard(t, sample) {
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
        (t.rating ? '<span class="rating">★ ' + t.rating + "</span>" : "")
       : t.is_sample ? '<span class="badge badge--sample">Sample</span>'
       : '<span class="badge badge--pending">Verification pending</span>') +
      "</div>" +
      (sample || t.is_sample
        ? '<p class="small muted">Sample listing — real tutors appear here as they join.</p>'
        : '<button class="btn btn--primary btn--block" data-session="' + t.id +
          '" data-tutor="' + t.profile_id + '" data-name="' + esc(name) +
          '" data-subject="' + esc(t.subject) + '" data-rate="' + (t.rate_cents || 0) +
          '">Request a session</button>') +
      "</article>";
  }
  function vTutors() {
    view.innerHTML = skeleton(6);
    var sample = (DATA.tutors && DATA.tutors.tutors) || [];
    API.listTutorListings().then(function (r) {
      var real = (r.data || []).filter(function (t) { return !t.is_sample; });
      var seeded = (r.data || []).filter(function (t) { return t.is_sample; });
      view.innerHTML = '<div class="page">' +
        pageHead("Tutors & mentors", "Help from people who have been there",
          "Honest rates up front. Ratings only from completed sessions. Tutors keep 90%.") +
        '<div class="row row--between"><div class="field" style="flex:1"><label class="label" for="t-q">Search subject or name</label>' +
        '<input class="input" id="t-q" placeholder="Calculus, Spanish, nursing…"></div>' +
        '<a class="btn btn--soft" href="#/earn">Teach &amp; earn →</a></div>' +
        '<div class="section-head"><h2>Real tutors in your circle</h2></div>' +
        '<div class="grid grid--3" id="tutor-grid">' +
        (real.length ? real.map(function (t) { return tutorCard(t, false); }).join("")
          : emptyState("No real tutors yet — be the first",
              "List a subject you are great at. Free to list, you set the rate.",
              "earn", "Become a tutor")) +
        "</div>" +
        '<div class="section-head"><h2>Sample listings</h2>' +
        '<p class="muted">Labeled examples of how tutor cards look.</p></div>' +
        '<div class="grid grid--3" id="sample-grid">' +
        seeded.map(function (t) { return tutorCard(t, true); }).join("") +
        sample.slice(0, 6).map(function (t) { return tutorCard(t, true); }).join("") +
        "</div></div>";
      $("#t-q").addEventListener("input", function (e) {
        var q = e.target.value.toLowerCase();
        $all("#tutor-grid .tutor-card, #sample-grid .tutor-card").forEach(function (c) {
          c.style.display = c.textContent.toLowerCase().indexOf(q) === -1 ? "none" : "";
        });
      });
      $all("[data-session]").forEach(function (b) { b.addEventListener("click", function () {
        if (!requireAuth("tutors")) return;
        if (!state.profile) { go("onboarding"); return; }
        modal('<div class="modal-head"><h3>Request a session with ' + esc(b.dataset.name) + "</h3></div>" +
          '<p class="muted small">' + esc(b.dataset.subject) + " · " +
          (Number(b.dataset.rate) ? L.formatMoney(Number(b.dataset.rate)) + "/hour" : "Free") +
          ". No payment is taken today — you agree the details when they accept.</p>" +
          '<div class="field"><label class="label" for="s-msg">What do you need help with?</label>' +
          '<textarea class="textarea" id="s-msg" rows="3" maxlength="500" placeholder="Derivatives before Friday\'s quiz…"></textarea></div>' +
          '<div class="grid grid--2"><div class="field"><label class="label" for="s-when">Preferred time</label>' +
          '<input class="input" id="s-when" type="datetime-local"></div>' +
          '<div class="field"><label class="label" for="s-dur">Length</label>' +
          '<select class="select" id="s-dur"><option value="30">30 min</option>' +
          '<option value="60" selected>60 min</option><option value="90">90 min</option></select></div></div>' +
          '<div class="row"><button class="btn btn--primary" id="s-send">Send request</button>' +
          '<button class="btn btn--ghost" id="s-cancel">Cancel</button></div>');
        $("#s-cancel").addEventListener("click", closeModal);
        $("#s-send").addEventListener("click", function () {
          API.requestSession({
            student_id: state.profile.id, tutor_id: b.dataset.tutor,
            listing_id: b.dataset.session, subject: b.dataset.subject,
            message: $("#s-msg").value || null,
            proposed_time: $("#s-when").value ? new Date($("#s-when").value).toISOString() : null,
            duration_min: Number($("#s-dur").value),
            rate_cents: Number(b.dataset.rate) || 0
          }).then(function (r2) {
            closeModal();
            if (r2.error) toast(L.authErrorMessage(r2.error), "error");
            else toast("Session requested! Track it on your dashboard.", "success");
          });
        });
      }); });
    });
  }

  /* ---------- applications ---------- */
  function appSteps(app) {
    var c = app.checklist || app.steps || {};
    return L.APP_STEPS.map(function (s) { return !!c[s]; });
  }
  function vApplications() {
    view.innerHTML = skeleton(3);
    var load = state.profile
      ? API.myApplications(state.profile.id)
      : Promise.resolve({ data: localGet("cc-apps", []), error: null });
    load.then(function (r) {
      var apps = L.sortApplications(r.data || []);
      var trackName = localGet("cc-track-college", null);
      view.innerHTML = '<div class="page">' +
        pageHead("Application tracker", "Deadlines, handled calmly",
          state.profile ? "Synced to your account. Countdowns update daily."
                        : "Saved on this device. Join free to sync everywhere.") +
        '<form class="card form-card" id="app-form"><div class="grid grid--4">' +
        '<div class="field"><label class="label" for="a-name">College</label>' +
        '<input class="input" id="a-name" list="college-list" required value="' + esc(trackName || "") + '">' +
        '<datalist id="college-list">' + collegeNames().map(function (n) {
          return '<option value="' + esc(n) + '">'; }).join("") + "</datalist></div>" +
        '<div class="field"><label class="label" for="a-deadline">Deadline</label>' +
        '<input class="input" id="a-deadline" type="date"></div>' +
        '<div class="field"><label class="label" for="a-round">Round</label>' +
        '<select class="select" id="a-round"><option value="regular">Regular</option>' +
        '<option value="early">Early</option><option value="rolling">Rolling</option></select></div>' +
        '<div class="field"><label class="label">&nbsp;</label>' +
        '<button class="btn btn--primary btn--block" type="submit">Add application</button></div>' +
        "</div></form>" +
        '<div class="stack" id="app-list">' +
        (apps.length ? apps.map(function (a, i) {
          var days = a.deadline ? L.daysUntil(a.deadline) : null;
          var urg = L.deadlineUrgency(days);
          var steps = appSteps(a);
          var pct = Math.round(steps.filter(Boolean).length / L.APP_STEPS.length * 100);
          return '<article class="card"><div class="row row--between"><div>' +
            '<h3 class="card-title">' + esc(a.college_name) + '</h3>' +
            '<p class="small muted">' + esc(a.round || "regular") +
            (a.deadline ? " · due " + esc(a.deadline) : " · no deadline set") + "</p></div>" +
            (days != null ? '<span class="countdown' + (urg === "soon" || urg === "today" || urg === "overdue" ? " countdown--soon" : "") + '">' +
              (days < 0 ? Math.abs(days) + "d overdue" : days === 0 ? "Due today" : days + " days left") + "</span>" : "") +
            "</div>" +
            '<div class="progress"><div class="progress-bar" style="--w:' + pct + '%"></div></div>' +
            '<div class="checklist">' + L.APP_STEPS.map(function (s, j) {
              return '<label class="check-row"><input type="checkbox" data-app="' + i +
                '" data-step="' + s + '"' + (steps[j] ? " checked" : "") + "> " +
                s.replace(/([A-Z])/g, " $1").toLowerCase() + "</label>";
            }).join("") + "</div>" +
            '<button class="btn btn--ghost btn--sm" data-del-app="' + i + '">Remove</button></article>';
        }).join("")
        : emptyState("No applications yet", "Add your first college above — future you says thanks.")) +
        "</div></div>";
      localSet("cc-track-college", null);
      function persist(app) {
        if (state.profile) {
          return API.saveApplication({
            id: app.id || undefined, profile_id: state.profile.id,
            college_name: app.college_name, deadline: app.deadline || null,
            round: app.round || "regular", checklist: app.checklist || {},
            status: app.status || "planning"
          });
        }
        localSet("cc-apps", apps);
        return Promise.resolve({ error: null });
      }
      $("#app-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var app = { college_name: $("#a-name").value.trim(),
          deadline: $("#a-deadline").value || null, round: $("#a-round").value,
          checklist: {}, status: "planning" };
        if (!app.college_name) return;
        persist(app).then(function (r2) {
          if (r2.error) toast(L.authErrorMessage(r2.error), "error");
          else { toast("Application added.", "success"); vApplications(); }
        });
        if (!state.profile) { apps.push(app); localSet("cc-apps", apps); vApplications(); }
      });
      $all("[data-step]").forEach(function (cb) { cb.addEventListener("change", function () {
        var app = apps[Number(cb.dataset.app)];
        app.checklist = app.checklist || {};
        app.checklist[cb.dataset.step] = cb.checked;
        persist(app).then(function () { vApplications(); });
      }); });
      $all("[data-del-app]").forEach(function (b) { b.addEventListener("click", function () {
        var app = apps[Number(b.dataset.delApp)];
        if (state.profile && app.id) API.deleteApplication(app.id).then(vApplications);
        else { apps.splice(Number(b.dataset.delApp), 1); localSet("cc-apps", apps); vApplications(); }
      }); });
    });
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
            '<button class="btn btn--ghost btn--sm" data-del-exam="' + i + '">Remove</button></article>';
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

  /* ---------- majors & lecturers ---------- */
  function vMajors() {
    var majors = (DATA.majors && DATA.majors.majors) || [];
    view.innerHTML = '<div class="page">' +
      pageHead("Major guide", "Interests in, direction out",
        "What each major actually studies, where it leads, and the honest note.") +
      '<div class="grid grid--3">' + majors.map(function (m) {
        return '<article class="card card--hover"><h3 class="card-title">' + esc(m.name) + "</h3>" +
          '<p class="small muted">If you like: ' + esc((m.interests || []).join(", ")) + "</p>" +
          chips(m.subjects) +
          '<p><strong>Leads to:</strong> ' + esc((m.careers || []).join(", ")) + "</p>" +
          '<p class="muted">' + esc(m.honestNote) + "</p>" +
          '<p class="small"><strong>Try first:</strong> ' + esc(m.tryFirst) + "</p></article>";
      }).join("") + "</div></div>";
  }
  function vLecturers() {
    var d = DATA.lecturers || {};
    view.innerHTML = '<div class="page">' +
      pageHead("Lecturer insights", "Choose who teaches you, wisely",
        "No anonymous star ratings. Learn to read the signals that predict your semester.") +
      '<div class="grid grid--2">' + (d.howToChoose || []).map(function (g) {
        return '<article class="card"><h3 class="card-title">' + esc(g.title) + "</h3><p class=\"muted\">" +
          esc(g.detail) + "</p></article>";
      }).join("") + "</div>" +
      '<div class="section-head"><h2>What profiles will look like</h2>' +
      '<p class="muted">Fictional examples — real lecturer profiles arrive with campus verification.</p></div>' +
      '<div class="grid grid--3">' + (d.examples || []).map(function (x) {
        return '<article class="card person-card"><div class="row">' + avatar(x.name, "lg") +
          '<div><h3 class="card-title">' + esc(x.name) + '</h3><p class="small muted">' +
          esc(x.course) + '</p></div><span class="badge badge--sample">Fictional</span></div>' +
          '<p><strong>Style:</strong> ' + esc(x.style) + "</p>" +
          '<p><strong>Grading:</strong> ' + esc(x.grading) + "</p>" +
          '<p><strong>Workload:</strong> ' + esc(x.workload) + "</p>" +
          '<p class="muted">Best for: ' + esc(x.bestFor) + "</p></article>";
      }).join("") + "</div></div>";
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
      API.myExams(uid), API.inviteCount(), API.listProfiles({ limit: 60 })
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
      var nextDeadline = apps.filter(function (a) {
        return a.deadline && L.daysUntil(a.deadline) >= 0; })[0];
      view.innerHTML = '<div class="page">' +
        '<div class="page-head"><div class="eyebrow">Dashboard</div>' +
        '<h1 class="page-title">Hey, ' + esc(state.profile.display_name.split(" ")[0]) + ' 👋</h1>' +
        '<p class="page-sub">' + esc(state.profile.school || "Your circle") +
        " · " + esc(state.profile.role) + "</p></div>" +
        (state.profile.is_minor ? '<div class="banner banner--warn">Private profile (under 18). ' +
          "Requests need guardian consent on record.</div>" : "") +
        '<div class="dash-grid">' +
        '<section class="widget"><div class="row row--between"><h2 class="widget-title">Next deadline</h2>' +
        '<a class="small" href="#/applications">All applications</a></div>' +
        (nextDeadline
          ? '<div class="deadline-item"><strong>' + esc(nextDeadline.college_name) + "</strong>" +
            '<span class="countdown' + (L.daysUntil(nextDeadline.deadline) <= 7 ? " countdown--soon" : "") + '">' +
            L.daysUntil(nextDeadline.deadline) + " days</span></div>" +
            '<p class="small muted">Due ' + esc(nextDeadline.deadline) + " · " +
            esc(nextDeadline.round || "regular") + " round</p>"
          : emptyState("No deadlines coming", "Add an application and we will watch the clock.",
              "applications", "Add application")) +
        "</section>" +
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
          (accepted.length ? "You have " + accepted.length + " buddy connection(s). 🎉"
            : "Send your first request — activation starts there.") + "</p>") +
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
        '<section class="widget earnings-hero"><h2 class="widget-title">Tutor earnings</h2>' +
        '<div class="money">' + L.formatMoney(earn.netCents) + "</div>" +
        '<p class="small muted">' + earn.completedCount + " completed session(s) · " +
        L.formatMoney(earn.pendingCents) + " booked · you keep 90% when payments launch</p>" +
        '<a class="btn btn--soft btn--sm" href="#/earn">Manage listings</a></section>' +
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
          : '<a class="small" href="#/exams">Plan an exam →</a>') +
        "</section></div></div>";
      $("#dash-invite").addEventListener("click", copyInvite);
      $all("[data-accept]").forEach(function (b) { b.addEventListener("click", function () {
        API.respondBuddy(b.dataset.accept, "accepted").then(function (r) {
          if (r.error) toast(L.authErrorMessage(r.error), "error");
          else { toast("Buddy accepted! 🎉", "success"); vDashboard(); }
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

  /* ---------- earn ---------- */
  function vEarn() {
    var feePct = Math.round(L.PLATFORM_FEE_RATE * 100);
    view.innerHTML = '<div class="page">' +
      '<section class="hero hero--v2 reveal"><div class="hero-copy">' +
      '<span class="hero-badge">Tutor earning · ' + (100 - feePct) + "% kept</span>" +
      '<h1 class="hero-title">Teach what you know.<br>Keep <span class="accent">' +
      (100 - feePct) + "%</span>.</h1>" +
      '<p class="hero-sub">Marketplaces take 18–33% of tutor earnings. ClassCircle publishes ' +
      'one fee — ' + feePct + "% — charged only when payments launch. Today: list free, " +
      "get booked, build ratings from completed sessions.</p>" +
      '<div class="stat-row">' +
      '<div class="stat"><div class="stat-num">$25/hr</div><div class="stat-label">typical campus tutor rate</div></div>' +
      '<div class="stat"><div class="stat-num">' + feePct + '%</div><div class="stat-label">planned platform fee</div></div>' +
      '<div class="stat"><div class="stat-num">$0</div><div class="stat-label">to list, today</div></div></div>' +
      '<div class="trust-row">' +
        '<span class="trust-item">Listing free today</span>' +
        '<span class="trust-item">Payments not live yet</span>' +
        '<span class="trust-item">' + feePct + '% published fee</span>' +
        '<span class="trust-item">No ads</span>' +
      '</ul></div>' +
      '<div class="hero-art" aria-hidden="true"><div class="hero-card hero-card--b">' +
      "<strong>Example week</strong><div class=\"small muted\">4 sessions × $25 = $100 gross → " +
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
    Promise.all([API.myListings(state.profile.id), API.mySessions(state.profile.id)])
    .then(function (res) {
      var listings = res[0].data || [];
      var sessions = (res[1].data || []).filter(function (s) {
        return s.tutor_id === state.profile.id; });
      var earn = L.sessionEarnings(sessions);
      body.innerHTML =
        '<section class="widget earnings-hero"><h2 class="widget-title">Your earnings</h2>' +
        '<div class="money">' + L.formatMoney(earn.netCents) + "</div>" +
        '<p class="fee-note">' + earn.completedCount + " completed · gross " +
        L.formatMoney(earn.grossCents) + " · planned fee " + L.formatMoney(earn.feeCents) +
        " · booked " + L.formatMoney(earn.pendingCents) +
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
        '<p class="small muted">Listings show a “verification pending” badge until student verification launches.</p></form>' +
        "</div></section>";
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
      '<p class="page-sub">' + esc(p.role) + " · " + esc(p.school || "no college set") +
      (p.verified_student ? ' · <span class="badge badge--verified">Verified student</span>' : "") +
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
      '<select class="select" id="p-role">' + ["student","tutor","mentor"].map(function (r) {
        return '<option value="' + r + '"' + (p.role === r ? " selected" : "") + ">" + r + "</option>";
      }).join("") + "</select></div></div>" +
      '<div class="field"><label class="label" for="p-bio">Bio</label>' +
      '<textarea class="textarea" id="p-bio" rows="3" maxlength="600">' + esc(p.bio || "") + "</textarea></div>" +
      '<div class="field"><label class="label">Subjects</label>' + subjectPicker(p.subjects || []) + "</div>" +
      '<div class="grid grid--2">' +
      '<div class="field"><label class="label" for="p-goals">Goal this term</label>' +
      '<input class="input" id="p-goals" value="' + esc(p.goals || "") + '"></div>' +
      '<div class="field"><label class="label" for="p-style">Study style</label>' +
      '<select class="select" id="p-style"><option value="">Choose…</option>' +
      STYLES.map(function (s) {
        return "<option" + (p.study_style === s ? " selected" : "") + ">" + esc(s) + "</option>";
      }).join("") + "</select></div></div>" +
      '<button class="btn btn--primary btn--block" type="submit">Save profile</button></form>' +
      '<div class="section"><h3 class="card-title">Your invite link</h3>' +
      '<p class="small muted">' + esc(inviteLink()) + "</p>" +
      '<button class="btn btn--soft" id="profile-invite">Copy / share invite</button></div>' +
      "</div></div>";
    wireSubjectPicker();
    $("#profile-invite").addEventListener("click", copyInvite);
    $("#profile-form").addEventListener("submit", function (e) {
      e.preventDefault();
      API.updateProfile(p.id, {
        display_name: $("#p-name").value.trim(),
        headline: $("#p-headline").value.trim() || null,
        school: $("#p-school").value.trim() || null,
        role: $("#p-role").value,
        bio: $("#p-bio").value.trim() || null,
        subjects: pickedSubjects(),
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
        "</section></div>";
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
  var ROUTES = {
    "": vHome, home: vHome, pilot: vPilot, colleges: vColleges,
    buddies: vBuddies, tutors: vTutors, lecturers: vLecturers,
    majors: vMajors, exams: vExams, applications: vApplications,
    dashboard: vDashboard, earn: vEarn, profile: vProfile,
    signup: vSignup, login: vLogin, forgot: vForgot, reset: vReset,
    onboarding: vOnboarding, admin: vAdmin
  };
  function route() {
    var hash = location.hash.replace(/^#\/?/, "");
    var parts = hash.split("?");
    var name = parts[0].split("/")[0];
    var params = {};
    (parts[1] || "").split("&").forEach(function (kv) {
      var p = kv.split("="); if (p[0]) params[p[0]] = decodeURIComponent(p[1] || "");
    });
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
        (name === "" && a.dataset.route === "home"));
    });
    var fn = ROUTES[name] || vHome;
    window.scrollTo(0, 0);
    fn(params);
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
      return loadProfile();
    }).then(function () {
      state.ready = true;
      renderChrome();
      route();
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
