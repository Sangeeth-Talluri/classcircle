/* ClassCircle pure logic - no DOM, no storage. Loaded by the browser as
   window.CCLogic and by Node tests via module.exports. Keep functions pure
   so osf/oah feature work can test them in isolation. */
(function (global) {
  "use strict";

  function norm(s) { return String(s || "").trim().toLowerCase(); }

  function overlap(a, b) {
    var setB = {};
    (b || []).forEach(function (x) { setB[norm(x)] = true; });
    return (a || []).filter(function (x) { return setB[norm(x)]; });
  }

  /* Filter colleges. filters: {query, major, costBand, region, size, acceptanceBand}
     Empty/absent filter values match everything. */
  function filterColleges(colleges, filters) {
    filters = filters || {};
    var q = norm(filters.query);
    return (colleges || []).filter(function (c) {
      if (q) {
        var hay = norm([c.name, c.city, c.region, c.country, c.type]
          .concat(c.strengths || []).join(" "));
        if (hay.indexOf(q) === -1) return false;
      }
      if (filters.major && overlap([filters.major], c.strengths).length === 0) return false;
      if (filters.costBand && c.costBand !== filters.costBand) return false;
      if (filters.region && norm(c.region) !== norm(filters.region)) return false;
      if (filters.size && norm(c.size) !== norm(filters.size)) return false;
      if (filters.acceptanceBand && c.acceptanceBand !== filters.acceptanceBand) return false;
      return true;
    });
  }

  /* Explainable study-buddy match score, 0-100.
     profile/buddy: {level, subjects[], goals[], style, timezone, languages[]}
     Returns {score, reasons[]} - reasons are shown to the student. */
  function matchScore(profile, buddy) {
    var score = 0, reasons = [];
    var sharedSubjects = overlap(profile.subjects, buddy.subjects);
    if (sharedSubjects.length) {
      score += Math.min(40, sharedSubjects.length * 20);
      reasons.push("Shared subject" + (sharedSubjects.length > 1 ? "s" : "") +
        ": " + sharedSubjects.join(", "));
    }
    var sharedGoals = overlap(profile.goals, buddy.goals);
    if (sharedGoals.length) {
      score += Math.min(25, sharedGoals.length * 13);
      reasons.push("Same goal" + (sharedGoals.length > 1 ? "s" : "") +
        ": " + sharedGoals.join(", "));
    }
    if (profile.style && norm(profile.style) === norm(buddy.style)) {
      score += 15;
      reasons.push("Same study style: " + buddy.style);
    }
    if (profile.level && norm(profile.level) === norm(buddy.level)) {
      score += 10;
      reasons.push("Same level: " + buddy.level);
    }
    if (profile.timezone && norm(profile.timezone) === norm(buddy.timezone)) {
      score += 5;
      reasons.push("Same timezone - easy to schedule");
    }
    var sharedLangs = overlap(profile.languages, buddy.languages);
    if (sharedLangs.length) {
      score += 5;
      reasons.push("Shared language: " + sharedLangs.join(", "));
    }
    return { score: Math.min(100, score), reasons: reasons };
  }

  function rankBuddies(profile, buddies) {
    return (buddies || []).map(function (b) {
      var m = matchScore(profile, b);
      return { buddy: b, score: m.score, reasons: m.reasons };
    }).sort(function (a, b) { return b.score - a.score; });
  }

  /* Filter tutors. filters: {query, subject, level, role, maxRateBand}
     rateBand order: $ < $$ < $$$ */
  var RATE_ORDER = { "$": 1, "$$": 2, "$$$": 3 };
  function filterTutors(tutors, filters) {
    filters = filters || {};
    var q = norm(filters.query);
    return (tutors || []).filter(function (t) {
      if (q) {
        var hay = norm([t.name, t.role, t.about]
          .concat(t.subjects || []).concat(t.languages || []).join(" "));
        if (hay.indexOf(q) === -1) return false;
      }
      if (filters.subject && overlap([filters.subject], t.subjects).length === 0) return false;
      if (filters.level && overlap([filters.level], t.levels).length === 0) return false;
      if (filters.role && norm(t.role) !== norm(filters.role)) return false;
      if (filters.maxRateBand &&
          (RATE_ORDER[t.rateBand] || 99) > (RATE_ORDER[filters.maxRateBand] || 99)) return false;
      return true;
    });
  }

  /* Whole days from `today` (Date or ISO string) to `dateStr` (YYYY-MM-DD).
     Negative when the date has passed. Uses UTC midnights to avoid DST drift. */
  function daysUntil(dateStr, today) {
    var target = Date.parse(dateStr + "T00:00:00Z");
    var now = today ? new Date(today) : new Date();
    var start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    return Math.round((target - start) / 86400000);
  }

  /* Build a revision plan for one exam.
     exam: {subject, date, confidence 1-5}
     Returns {daysLeft, sessionsPerWeek, focus, milestones[{when, task}]}
     Honest rule: low confidence + little time = daily short sessions and
     past papers first; high confidence + lots of time = light weekly review. */
  function examPlan(exam, today) {
    var daysLeft = daysUntil(exam.date, today);
    var confidence = Math.max(1, Math.min(5, exam.confidence || 3));
    var sessionsPerWeek, focus;
    if (daysLeft < 0) {
      return { daysLeft: daysLeft, sessionsPerWeek: 0, focus: "Exam date passed",
               milestones: [] };
    }
    if (daysLeft <= 3) {
      sessionsPerWeek = 7;
      focus = "Past papers and weak spots only - no new topics";
    } else if (daysLeft <= 14) {
      sessionsPerWeek = confidence <= 2 ? 6 : 4;
      focus = "Timed practice + review every mistake";
    } else if (daysLeft <= 45) {
      sessionsPerWeek = confidence <= 2 ? 5 : 3;
      focus = "Topic rotation: learn, practice, teach-back";
    } else {
      sessionsPerWeek = confidence <= 2 ? 4 : 2;
      focus = "Build foundations slowly; weekly self-test";
    }
    var milestones = [];
    if (daysLeft >= 2) milestones.push({ when: "2 days before", task: "Full timed mock exam" });
    if (daysLeft >= 7) milestones.push({ when: "1 week before", task: "Finish first pass of all topics" });
    if (daysLeft >= 21) milestones.push({ when: "3 weeks before", task: "First full past paper, mark honestly" });
    milestones.push({ when: "Day before", task: "Light review, pack bag, sleep early" });
    return { daysLeft: daysLeft, sessionsPerWeek: sessionsPerWeek,
             focus: focus, milestones: milestones };
  }

  /* Application checklist progress, 0-100. steps: {essays, recommendations,
     scores, aidForms, submitted} booleans. */
  var APP_STEPS = ["essays", "recommendations", "scores", "aidForms", "submitted"];
  function applicationProgress(app) {
    var steps = (app && app.steps) || {};
    var done = APP_STEPS.filter(function (s) { return !!steps[s]; }).length;
    return Math.round((done / APP_STEPS.length) * 100);
  }

  /* Copyable, honest intro message for a buddy/tutor request.
     No backend exists in v0.1, so the student sends this themselves. */
  function introMessage(profile, target, kind) {
    var subjects = (profile.subjects || []).join(", ") || "my subjects";
    var goal = (profile.goals || [])[0] || "studying together";
    if (kind === "tutor") {
      return "Hi " + target.name.replace(/\s*\(sample\)\s*/i, "") +
        ", I found you on ClassCircle. I'm a " + (profile.level || "student") +
        " looking for help with " + subjects + ". My goal: " + goal +
        ". Could we do a first session this week? Thanks!";
    }
    return "Hi " + target.name.replace(/\s*\(sample\)\s*/i, "") +
      ", I found you on ClassCircle. I'm a " + (profile.level || "student") +
      " studying " + subjects + ", and my goal is " + goal +
      ". Want to try a study session this week and see if we click?";
  }

  /* ---- Onboarding / age ---- */

  /* Parse a Date or ISO date/datetime string to UTC {y, m, d} parts.
     Returns null when unparseable or not a real calendar date
     (e.g. 2026-02-30). UTC parts keep age math timezone-proof. */
  function parseDateParts(value) {
    if (!value) return null;
    if (value instanceof Date) {
      if (isNaN(value.getTime())) return null;
      return { y: value.getUTCFullYear(), m: value.getUTCMonth() + 1,
               d: value.getUTCDate() };
    }
    var s = String(value).trim();
    var match = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      var y = +match[1], m = +match[2], d = +match[3];
      var dt = new Date(Date.UTC(y, m - 1, d));
      if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 ||
          dt.getUTCDate() !== d) return null;
      return { y: y, m: m, d: d };
    }
    var parsed = new Date(s);
    if (isNaN(parsed.getTime())) return null;
    return { y: parsed.getUTCFullYear(), m: parsed.getUTCMonth() + 1,
             d: parsed.getUTCDate() };
  }

  /* Whole years old on `today` (Date or ISO string; defaults to now).
     Null when birthDate is invalid. On the birthday itself the new
     age already counts, so the 18th birthday is not a minor. */
  function ageFrom(birthDate, today) {
    var birth = parseDateParts(birthDate);
    var now = parseDateParts(today || new Date());
    if (!birth || !now) return null;
    var age = now.y - birth.y;
    if (now.m < birth.m || (now.m === birth.m && now.d < birth.d)) age -= 1;
    return age;
  }

  function isMinor(birthDate, today) {
    var age = ageFrom(birthDate, today);
    return age !== null && age < 18;
  }

  var ROLES = ["student", "tutor", "mentor"];
  var LEVELS = ["high_school", "college"];

  /* Validate onboarding input {displayName, role, level, birthDate,
     subjects[], school?}. Snake_case aliases (display_name, birth_date)
     are accepted too. Returns {ok, errors} with one message per bad
     field, keyed by the camelCase field name. Age must be 13-100. */
  function validateOnboarding(input, today) {
    input = input || {};
    var errors = {};
    var displayName = input.displayName != null ? input.displayName
                                                 : input.display_name;
    var birthDate = input.birthDate != null ? input.birthDate
                                            : input.birth_date;

    var name = String(displayName || "").trim();
    if (!name) errors.displayName = "Please enter your name.";
    else if (name.length > 80)
      errors.displayName = "Name must be 80 characters or fewer.";

    if (ROLES.indexOf(norm(input.role)) === -1)
      errors.role = "Please choose whether you are a student, tutor, or mentor.";

    if (LEVELS.indexOf(norm(input.level)) === -1)
      errors.level = "Please choose high school or college.";

    if (!birthDate || !String(birthDate).trim()) {
      errors.birthDate = "Please enter your date of birth.";
    } else if (!/^\d{4}-\d{2}-\d{2}([T ].*)?$/.test(String(birthDate).trim()) ||
               !parseDateParts(birthDate)) {
      errors.birthDate = "Please enter a valid date of birth.";
    } else {
      var age = ageFrom(birthDate, today);
      if (age === null || age < 0 || age > 100)
        errors.birthDate = "Please enter a valid date of birth.";
      else if (age < 13)
        errors.birthDate =
          "You must be at least 13 years old to use ClassCircle.";
    }

    var subjects = input.subjects;
    var cleanSubjects = Array.isArray(subjects)
      ? subjects.filter(function (s) { return String(s || "").trim(); })
      : [];
    if (cleanSubjects.length < 1)
      errors.subjects = "Pick at least one subject.";

    if (input.school != null && String(input.school).trim().length > 120)
      errors.school = "School name must be 120 characters or fewer.";

    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* ---- Profile completeness ---- */

  var PROFILE_FIELDS = ["display_name", "role", "level", "school",
    "subjects", "goals", "study_style", "timezone", "languages",
    "headline", "bio"];

  function fieldFilled(value) {
    if (Array.isArray(value))
      return value.some(function (x) { return String(x || "").trim(); });
    if (typeof value === "string") return value.trim().length > 0;
    return value != null && value !== false && value !== 0;
  }

  /* Evenly weighted completeness over PROFILE_FIELDS.
     Returns {percent (0-100, rounded), missing[fieldNames]}. */
  function profileCompleteness(profile) {
    profile = profile || {};
    var missing = PROFILE_FIELDS.filter(function (f) {
      return !fieldFilled(profile[f]);
    });
    var done = PROFILE_FIELDS.length - missing.length;
    return {
      percent: Math.round((done / PROFILE_FIELDS.length) * 100),
      missing: missing
    };
  }

  /* ---- Booking session state machine ---- */

  var SESSION_STATUSES = ["requested", "accepted", "declined",
                          "cancelled", "completed"];

  /* Allowed moves: from -> {to: [actors allowed]}.
     requested->accepted/declined: tutor only.
     requested->cancelled: student only.
     accepted->completed: tutor only.
     accepted->cancelled: either. Terminal states have no moves. */
  var SESSION_TRANSITIONS = {
    requested: { accepted: ["tutor"], declined: ["tutor"],
                 cancelled: ["student"] },
    accepted: { completed: ["tutor"], cancelled: ["student", "tutor"] },
    declined: {},
    cancelled: {},
    completed: {}
  };

  var TRANSITION_LABELS = {
    accepted: "Accept",
    declined: "Decline",
    cancelled: "Cancel",
    completed: "Mark completed"
  };

  function canTransition(from, to, actor) {
    var moves = SESSION_TRANSITIONS[norm(from)];
    if (!moves) return false;
    var actors = moves[norm(to)];
    return !!actors && actors.indexOf(norm(actor)) !== -1;
  }

  /* Buttons to show `actor` for a session in `status`:
     [{to, label}] in a sensible display order. */
  function nextActions(status, actor) {
    var order = ["accepted", "completed", "declined", "cancelled"];
    return order.filter(function (to) {
      return canTransition(status, to, actor);
    }).map(function (to) {
      return { to: to, label: TRANSITION_LABELS[to] };
    });
  }

  /* ---- Tutor earnings ---- */

  var PLATFORM_FEE_RATE = 0.10;

  /* Value of one session in cents: rate_cents is the hourly rate,
     prorated by duration_min (missing/invalid duration = 60 min),
     rounded to the nearest cent. */
  function sessionAmountCents(session) {
    var rate = Number(session && session.rate_cents) || 0;
    var minutes = Number(session && session.duration_min);
    if (!minutes || minutes < 0) minutes = 60;
    return Math.round(rate * minutes / 60);
  }

  /* Summarize a tutor's sessions [{status, rate_cents, duration_min}].
     gross/fee/net count completed sessions only; fee is
     PLATFORM_FEE_RATE of gross, rounded to the nearest cent, and
     net = gross - fee. pendingCents is the gross booked value of
     accepted (not yet completed) sessions. Declined/cancelled and
     unknown statuses earn nothing and are not counted. */
  function sessionEarnings(sessions) {
    var result = { completedCount: 0, grossCents: 0, feeCents: 0,
                   netCents: 0, pendingCents: 0, requestedCount: 0 };
    (sessions || []).forEach(function (s) {
      var status = norm(s && s.status);
      if (status === "completed") {
        result.completedCount += 1;
        result.grossCents += sessionAmountCents(s);
      } else if (status === "accepted") {
        result.pendingCents += sessionAmountCents(s);
      } else if (status === "requested") {
        result.requestedCount += 1;
      }
    });
    result.feeCents = Math.round(result.grossCents * PLATFORM_FEE_RATE);
    result.netCents = result.grossCents - result.feeCents;
    return result;
  }

  /* 123450 -> "$1,234.50"; 0/null/NaN -> "$0.00"; negatives "-$1.00". */
  function formatMoney(cents) {
    var value = Number(cents);
    if (!isFinite(value)) value = 0;
    value = Math.round(value);
    var sign = value < 0 ? "-" : "";
    var abs = Math.abs(value);
    var dollars = String(Math.floor(abs / 100))
      .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    var rest = abs % 100;
    return sign + "$" + dollars + "." + (rest < 10 ? "0" : "") + rest;
  }

  /* ---- Matching real (DB) profiles ---- */

  var GOAL_STOPWORDS = {};
  ("a an the to of in on for and or with my i me we want need help " +
   "looking improve get getting be is are at by from this that it")
    .split(" ").forEach(function (w) { GOAL_STOPWORDS[w] = true; });

  /* Meaningful lowercase keywords from a goals string (or array). */
  function goalKeywords(goals) {
    var text = Array.isArray(goals) ? goals.join(" ") : String(goals || "");
    var seen = {}, words = [];
    norm(text).split(/[^a-z0-9]+/).forEach(function (w) {
      if (w.length >= 3 && !GOAL_STOPWORDS[w] && !seen[w]) {
        seen[w] = true;
        words.push(w);
      }
    });
    return words;
  }

  /* matchScore for DB profiles {level, subjects[], languages[],
     study_style, timezone, goals (free-text string)}.
     Same weights as matchScore (subjects 40, goals 25, study style 15,
     level 10, timezone 5, languages 5); goals overlap is measured by
     shared keywords. Returns {score, reasons[]}. */
  function matchScoreReal(me, other) {
    me = me || {};
    other = other || {};
    var score = 0, reasons = [];
    var sharedSubjects = overlap(me.subjects, other.subjects);
    if (sharedSubjects.length) {
      score += Math.min(40, sharedSubjects.length * 20);
      reasons.push("Shared subject" + (sharedSubjects.length > 1 ? "s" : "") +
        ": " + sharedSubjects.join(", "));
    }
    var sharedGoals = overlap(goalKeywords(me.goals),
                              goalKeywords(other.goals));
    if (sharedGoals.length) {
      score += Math.min(25, sharedGoals.length * 13);
      reasons.push("Similar goals: " + sharedGoals.join(", "));
    }
    if (me.study_style && norm(me.study_style) === norm(other.study_style)) {
      score += 15;
      reasons.push("Same study style: " + other.study_style);
    }
    if (me.level && norm(me.level) === norm(other.level)) {
      score += 10;
      reasons.push("Same level: " + other.level);
    }
    if (me.timezone && norm(me.timezone) === norm(other.timezone)) {
      score += 5;
      reasons.push("Same timezone - easy to schedule");
    }
    var sharedLangs = overlap(me.languages, other.languages);
    if (sharedLangs.length) {
      score += 5;
      reasons.push("Shared language: " + sharedLangs.join(", "));
    }
    return { score: Math.min(100, score), reasons: reasons };
  }

  /* Rank DB profiles for `me`, best first, excluding me's own id.
     Returns [{profile, score, reasons}]. */
  function rankProfiles(me, profiles) {
    me = me || {};
    return (profiles || []).filter(function (p) {
      return p && !(me.id != null && p.id != null &&
                    String(p.id) === String(me.id));
    }).map(function (p) {
      var m = matchScoreReal(me, p);
      return { profile: p, score: m.score, reasons: m.reasons };
    }).sort(function (a, b) { return b.score - a.score; });
  }

  /* ---- Application deadlines ---- */

  /* Bucket days-until-deadline for badges/sorting. No deadline
     (null/NaN) counts as "later". */
  function deadlineUrgency(daysLeft) {
    var days = Number(daysLeft);
    if (daysLeft == null || isNaN(days)) return "later";
    if (days < 0) return "overdue";
    if (days === 0) return "today";
    if (days <= 7) return "soon";
    if (days <= 30) return "near";
    return "later";
  }

  function applicationDeadline(app) {
    if (!app) return null;
    var raw = app.deadline != null ? app.deadline
      : app.due_date != null ? app.due_date
      : app.dueDate != null ? app.dueDate
      : app.date;
    var parts = parseDateParts(raw);
    return parts ? Date.UTC(parts.y, parts.m - 1, parts.d) : null;
  }

  /* Copy of apps sorted by deadline ascending; missing/invalid
     deadlines last. Input array is not mutated. */
  function sortApplications(apps) {
    return (apps || []).slice().sort(function (a, b) {
      var da = applicationDeadline(a), db = applicationDeadline(b);
      if (da === null && db === null) return 0;
      if (da === null) return 1;
      if (db === null) return -1;
      return da - db;
    });
  }

  /* ---- Friendly auth errors ---- */

  /* Map a Supabase auth error (string or {message}) to a plain,
     friendly sentence. Unknown errors pass through trimmed; empty
     input gets a generic message. */
  function authErrorMessage(err) {
    var raw = "";
    if (typeof err === "string") raw = err;
    else if (err) raw = err.message || err.error_description || err.msg || "";
    var msg = String(raw || "").trim();
    var lower = msg.toLowerCase();
    if (!lower) return "Something went wrong. Please try again.";
    if (lower.indexOf("invalid login credentials") !== -1 ||
        lower.indexOf("invalid credentials") !== -1)
      return "Email or password is incorrect. Please check and try again.";
    if (lower.indexOf("email not confirmed") !== -1 ||
        lower.indexOf("not confirmed") !== -1)
      return "Please confirm your email first. " +
             "Check your inbox for the confirmation link.";
    if (lower.indexOf("already registered") !== -1 ||
        lower.indexOf("already exists") !== -1 ||
        lower.indexOf("user already") !== -1)
      return "An account with this email already exists. " +
             "Try signing in instead.";
    if ((lower.indexOf("password") !== -1 &&
         (lower.indexOf("weak") !== -1 || lower.indexOf("short") !== -1 ||
          lower.indexOf("at least") !== -1 ||
          lower.indexOf("should be") !== -1)) ||
        lower.indexOf("weak password") !== -1)
      return "That password is too weak. " +
             "Please choose a longer, stronger password.";
    if (lower.indexOf("provider") !== -1 &&
        (lower.indexOf("not enabled") !== -1 ||
         lower.indexOf("unsupported") !== -1 ||
         lower.indexOf("not supported") !== -1))
      return "Google sign-in is not available right now. " +
             "Please sign in with email and password.";
    if (lower.indexOf("rate limit") !== -1 ||
        lower.indexOf("too many") !== -1 ||
        lower.indexOf("429") !== -1)
      return "Too many attempts. Please wait a minute and try again.";
    if (lower.indexOf("failed to fetch") !== -1 ||
        lower.indexOf("network") !== -1 ||
        lower.indexOf("load failed") !== -1 ||
        lower.indexOf("timed out") !== -1 ||
        lower.indexOf("timeout") !== -1)
      return "Network problem. Check your connection and try again.";
    if (lower.indexOf("invalid email") !== -1 ||
        lower.indexOf("unable to validate email") !== -1)
      return "That email address does not look valid. Please check it.";
    return msg;
  }

  /* ---- Avatars ---- */

  /* Up to two uppercase initials: first + last name part.
     Empty/missing name -> "?". */
  function initials(name) {
    var parts = String(name || "").trim().split(/\s+/)
      .map(function (p) { return p.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, ""); })
      .filter(function (p) { return p.length > 0; });
    if (!parts.length) return "?";
    var first = parts[0].charAt(0).toUpperCase();
    if (parts.length === 1) return first;
    return first + parts[parts.length - 1].charAt(0).toUpperCase();
  }

  /* Deterministic avatar colour variant "a".."f" from the name.
     Case/whitespace-insensitive; empty name -> "a". */
  function avatarVariant(name) {
    var s = norm(name);
    var hash = 0;
    for (var i = 0; i < s.length; i++)
      hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
    return "abcdef".charAt(hash % 6);
  }

  var api = {
    filterColleges: filterColleges,
    matchScore: matchScore,
    rankBuddies: rankBuddies,
    filterTutors: filterTutors,
    daysUntil: daysUntil,
    examPlan: examPlan,
    applicationProgress: applicationProgress,
    introMessage: introMessage,
    APP_STEPS: APP_STEPS,
    validateOnboarding: validateOnboarding,
    isMinor: isMinor,
    ageFrom: ageFrom,
    profileCompleteness: profileCompleteness,
    PROFILE_FIELDS: PROFILE_FIELDS,
    SESSION_STATUSES: SESSION_STATUSES,
    canTransition: canTransition,
    nextActions: nextActions,
    PLATFORM_FEE_RATE: PLATFORM_FEE_RATE,
    sessionEarnings: sessionEarnings,
    formatMoney: formatMoney,
    matchScoreReal: matchScoreReal,
    rankProfiles: rankProfiles,
    deadlineUrgency: deadlineUrgency,
    sortApplications: sortApplications,
    authErrorMessage: authErrorMessage,
    initials: initials,
    avatarVariant: avatarVariant
  };
  global.CCLogic = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
