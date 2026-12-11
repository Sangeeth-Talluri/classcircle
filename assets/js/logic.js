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

  /* ---- v1.3: past questions ---- */

  var EXAM_TYPES = ["midterm", "final", "quiz", "practice", "other"];

  /* Email-shaped text must never ride along in shared material or
     rating comments: no contact side-channel, minors-safe. Mirrors
     the check constraints in migration 6. */
  function containsContactInfo(text) {
    return /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(String(text || ""));
  }

  /* Normalize a question row from either source (static sample data
     uses camelCase, Postgres rows use snake_case) to one shape. */
  function normalizeQuestion(q) {
    q = q || {};
    return {
      id: q.id, subject: q.subject || "", course: q.course || "",
      examType: q.examType || q.exam_type || "practice",
      year: q.year == null ? null : Number(q.year),
      title: q.title || "", body: q.body || "", answer: q.answer || null,
      status: q.status || "approved",
      isSample: !!(q.isSample || q.is_sample)
    };
  }

  /* filters: {query, subject, course, examType, year}; empty matches all. */
  function filterPastQuestions(questions, filters) {
    filters = filters || {};
    var q = norm(filters.query);
    return (questions || []).map(normalizeQuestion).filter(function (x) {
      if (q && norm([x.title, x.body, x.course, x.subject].join(" ")).indexOf(q) === -1)
        return false;
      if (filters.subject && norm(x.subject) !== norm(filters.subject)) return false;
      if (filters.course && norm(x.course).indexOf(norm(filters.course)) === -1)
        return false;
      if (filters.examType && x.examType !== filters.examType) return false;
      if (filters.year && x.year !== Number(filters.year)) return false;
      return true;
    });
  }

  /* Validate a share submission before it reaches the API. The
     rights attestation is required here AND by DB check constraint;
     submissions still start pending moderation. */
  function validatePastQuestion(input) {
    input = input || {};
    var errors = {};
    if (!String(input.subject || "").trim()) errors.subject = "Pick a subject.";
    if (!String(input.course || "").trim()) errors.course = "Name the course.";
    if (EXAM_TYPES.indexOf(input.examType) === -1)
      errors.examType = "Pick an exam type.";
    if (input.year != null && input.year !== "" &&
        (!Number.isInteger(Number(input.year)) ||
         Number(input.year) < 1950 || Number(input.year) > 2100))
      errors.year = "Year looks off.";
    if (!String(input.title || "").trim()) errors.title = "Give it a short title.";
    if (String(input.title || "").length > 160) errors.title = "Title is too long (160 max).";
    if (!String(input.body || "").trim()) errors.body = "Write the question.";
    if (String(input.body || "").length > 8000) errors.body = "Question is too long (8000 max).";
    if (String(input.answer || "").length > 8000) errors.answer = "Answer is too long (8000 max).";
    if (!input.rightsAttested)
      errors.rightsAttested =
        "Confirm you have the right to share this (your own work, or material you may redistribute).";
    if (containsContactInfo(input.title) || containsContactInfo(input.body) ||
        containsContactInfo(input.answer))
      errors.body = "Remove contact details (email addresses) — shared questions carry no contact info.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* Practice self-check. marks: {questionId: true|false} for
     questions the student marked right/wrong after revealing the
     answer. Unmarked questions are simply not counted as answered. */
  function practiceScore(questions, marks) {
    marks = marks || {};
    var total = (questions || []).length, answered = 0, correct = 0;
    (questions || []).forEach(function (q) {
      var id = q && q.id;
      if (id != null && Object.prototype.hasOwnProperty.call(marks, id)) {
        answered++;
        if (marks[id]) correct++;
      }
    });
    return {
      total: total, answered: answered, correct: correct,
      percent: answered ? Math.round(correct / answered * 100) : 0
    };
  }

  /* ---- v1.3: lecturer ratings ---- */

  /* Guided tags only — mirrors the DB check constraint. No free-form
     tags, so feedback stays structured and hard to weaponize. */
  var LECTURER_TAGS = [
    "clear explanations", "worked examples", "fast pace", "slow pace",
    "generous office hours", "tough grading", "fair grading",
    "lots of homework", "project based", "exam heavy", "great feedback",
    "recorded lectures", "discussion based", "approachable"
  ];
  var LECTURER_AGGREGATE_THRESHOLD = 3;

  function validateLecturerRating(input) {
    input = input || {};
    var errors = {};
    if (!String(input.lecturerName || "").trim())
      errors.lecturerName = "Name the lecturer.";
    if (!String(input.course || "").trim()) errors.course = "Name the course.";
    if (!String(input.term || "").trim())
      errors.term = "Name the term (for example Fall 2026).";
    ["clarity", "fairness", "support", "workload"].forEach(function (k) {
      var v = Number(input[k]);
      if (!Number.isInteger(v) || v < 1 || v > 5)
        errors[k] = "Rate " + k + " from 1 to 5.";
    });
    var tags = input.tags || [];
    if (tags.length > 5) errors.tags = "Pick at most 5 tags.";
    if (tags.some(function (t) { return LECTURER_TAGS.indexOf(t) === -1; }))
      errors.tags = "Tags must come from the guided list.";
    if (String(input.comment || "").length > 500)
      errors.comment = "Comment is too long (500 max).";
    if (containsContactInfo(input.comment))
      errors.comment = "Remove contact details from the comment.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* Pure mirror of the lecturer_aggregates() RPC threshold rule, for
     sample/local display and tests: below the threshold there are no
     averages to show, only "not enough ratings yet". */
  function aggregateLecturerRatings(rows, threshold) {
    var min = threshold == null ? LECTURER_AGGREGATE_THRESHOLD : threshold;
    rows = rows || [];
    var count = rows.length;
    if (count < min)
      return { count: count, enough: false, clarity: null, fairness: null,
               support: null, workload: null, topTags: [] };
    function avg(k) {
      var s = rows.reduce(function (a, r) { return a + Number(r[k] || 0); }, 0);
      return Math.round(s / count * 10) / 10;
    }
    var tagCounts = {};
    rows.forEach(function (r) {
      (r.tags || []).forEach(function (t) { tagCounts[t] = (tagCounts[t] || 0) + 1; });
    });
    var topTags = Object.keys(tagCounts).map(function (t) {
      return { tag: t, count: tagCounts[t] };
    }).sort(function (a, b) {
      return b.count - a.count || (a.tag < b.tag ? -1 : 1);
    }).slice(0, 5);
    return { count: count, enough: true, clarity: avg("clarity"),
             fairness: avg("fairness"), support: avg("support"),
             workload: avg("workload"), topTags: topTags };
  }

  /* ---- v1.3: professions explorer ---- */

  /* filters: {query, majorId}; empty matches all. */
  function filterProfessions(professions, filters) {
    filters = filters || {};
    var q = norm(filters.query);
    return (professions || []).filter(function (p) {
      if (filters.majorId &&
          (p.majorIds || []).indexOf(filters.majorId) === -1) return false;
      if (q) {
        var hay = norm([p.title, p.dayInLife, p.entryPath]
          .concat(p.skills || []).join(" "));
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  /* ---- v1.3: semester journey ---- */

  var GRADE_POINTS = { "A": 4, "A-": 3.7, "B+": 3.3, "B": 3, "B-": 2.7,
                       "C+": 2.3, "C": 2, "C-": 1.7, "D": 1, "F": 0 };

  function defaultMilestones() {
    return [
      { label: "Syllabi read, key dates in calendar", done: false },
      { label: "Meet one study buddy per hard course", done: false },
      { label: "Office hours visited at least once", done: false },
      { label: "Midterm review plan made", done: false },
      { label: "Finals revision started two weeks out", done: false }
    ];
  }

  function validateSemesterPlan(input) {
    input = input || {};
    var errors = {};
    if (!String(input.termLabel || "").trim())
      errors.termLabel = "Name the term (for example Fall 2026).";
    if (input.creditsTarget != null && input.creditsTarget !== "" &&
        (!(Number(input.creditsTarget) > 0) || Number(input.creditsTarget) > 40))
      errors.creditsTarget = "Credit target must be between 1 and 40.";
    if (input.gpaGoal != null && input.gpaGoal !== "" &&
        (!(Number(input.gpaGoal) >= 0) || Number(input.gpaGoal) > 5))
      errors.gpaGoal = "GPA goal must be between 0 and 5.";
    var courses = input.courses || [];
    if (courses.length > 12) errors.courses = "At most 12 courses per plan.";
    if (courses.some(function (c) {
          return !String(c.name || "").trim() ||
                 !(Number(c.credits) > 0) || Number(c.credits) > 12 ||
                 (c.expectedGrade &&
                  !Object.prototype.hasOwnProperty.call(GRADE_POINTS, c.expectedGrade));
        }))
      errors.courses = "Each course needs a name, 1-12 credits, and a valid expected grade.";
    if ((input.milestones || []).length > 30)
      errors.milestones = "At most 30 milestones.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* Projected GPA from expected grades, credit-weighted. Null when
     no course carries an expected grade (no fake precision). */
  function projectedGpa(courses) {
    var pts = 0, credits = 0;
    (courses || []).forEach(function (c) {
      if (c.expectedGrade &&
          Object.prototype.hasOwnProperty.call(GRADE_POINTS, c.expectedGrade) &&
          Number(c.credits) > 0) {
        pts += GRADE_POINTS[c.expectedGrade] * Number(c.credits);
        credits += Number(c.credits);
      }
    });
    if (!credits) return null;
    return Math.round(pts / credits * 100) / 100;
  }

  /* Journey progress for the ring: milestones carry 70%, planned
     credits vs target 30% (capped). With only one of the two set,
     that one carries the whole ring; with neither, 0. */
  function semesterProgress(plan) {
    plan = plan || {};
    var milestones = plan.milestones || [];
    var done = milestones.filter(function (m) { return m && m.done; }).length;
    var creditsPlanned = (plan.courses || []).reduce(function (a, c) {
      return a + (Number(c.credits) > 0 ? Number(c.credits) : 0);
    }, 0);
    var target = Number(plan.creditsTarget || plan.credits_target) || 0;
    var milestonePct = milestones.length ? done / milestones.length * 100 : null;
    var creditPct = target > 0 ? Math.min(creditsPlanned / target, 1) * 100 : null;
    var percent;
    if (milestonePct != null && creditPct != null)
      percent = Math.round(milestonePct * 0.7 + creditPct * 0.3);
    else if (milestonePct != null) percent = Math.round(milestonePct);
    else if (creditPct != null) percent = Math.round(creditPct);
    else percent = 0;
    return {
      percent: percent,
      milestonesDone: done, milestonesTotal: milestones.length,
      creditsPlanned: creditsPlanned, creditsTarget: target || null,
      projectedGpa: projectedGpa(plan.courses)
    };
  }

  /* ---- v1.4 application command center ---- */

  function bandNumbers(value) {
    var nums = String(value || "").match(/\d+(?:\.\d+)?/g);
    return nums ? nums.map(Number) : [];
  }
  function bandMidpoint(value, fallback) {
    var nums = bandNumbers(value);
    if (!nums.length) return fallback == null ? null : fallback;
    if (/under|less|below|</i.test(String(value))) return nums[0] * 0.75;
    if (/\+|over|more|>/i.test(String(value)) && nums.length === 1) return nums[0] * 1.15;
    return nums.reduce(function (a, b) { return a + b; }, 0) / nums.length;
  }
  function moneyBandMidpoint(value) {
    var nums = bandNumbers(value);
    if (!nums.length) return null;
    var scaled = nums.map(function (n) {
      return /k/i.test(String(value)) && n < 1000 ? n * 1000 : n;
    });
    if (/under|less|below|</i.test(String(value))) return scaled[0] * 0.75;
    if (/\+|over|more|>/i.test(String(value)) && scaled.length === 1) return scaled[0] * 1.1;
    return scaled.reduce(function (a, b) { return a + b; }, 0) / scaled.length;
  }
  function acceptanceMidpoint(college) {
    var n = bandMidpoint(college && (college.acceptanceRateBand || college.acceptance_rate_band), null);
    if (n != null) return n;
    return { reach: 8, selective: 25, match: 55, safety: 82, open: 95 }[
      norm(college && college.acceptanceBand)] || 50;
  }
  function studentStrength(profile) {
    profile = profile || {};
    var parts = [];
    var gpa = Number(profile.gpa);
    if (gpa > 0) parts.push(Math.max(0, Math.min(100, (gpa - 2.0) / 2.0 * 100)));
    var sat = Number(profile.sat);
    if (sat >= 400) parts.push(Math.max(0, Math.min(100, (sat - 800) / 800 * 100)));
    var act = Number(profile.act);
    if (act >= 1) parts.push(Math.max(0, Math.min(100, (act - 16) / 20 * 100)));
    if (!parts.length) return null;
    return parts.reduce(function (a, b) { return a + b; }, 0) / parts.length;
  }
  function collegeFit(profile, college) {
    profile = profile || {}; college = college || {};
    var reasons = [], score = 45;
    var majors = profile.majors || profile.majorInterests || profile.subjects || [];
    var strengths = (college.strengths || []).concat(college.notablePrograms || []);
    var shared = overlap(majors, strengths);
    if (shared.length) { score += Math.min(24, shared.length * 12); reasons.push("Strong for " + shared.join(", ")); }
    var budget = Number(profile.budget || profile.annualBudget);
    var net = moneyBandMidpoint(college.netPriceBand || college.net_price_band);
    if (budget > 0 && net != null) {
      if (net <= budget) { score += 16; reasons.push("Estimated net price fits your budget band"); }
      else if (net <= budget * 1.25) { score += 6; reasons.push("Close to budget — aid could close the gap"); }
      else { score -= 10; reasons.push("Above budget before aid"); }
    }
    var places = profile.regions || profile.states || profile.locations || [];
    if (places.length && overlap(places, [college.region, college.state]).length) {
      score += 8; reasons.push("In your preferred area");
    }
    if (profile.size && norm(profile.size) === norm(college.size)) {
      score += 6; reasons.push("Campus size matches your preference");
    }
    if (profile.type && norm(college.type).indexOf(norm(profile.type)) !== -1) {
      score += 5; reasons.push("College type matches your preference");
    }
    if (profile.firstGen || profile.first_gen) {
      reasons.push("Ask about first-generation support and fee waivers");
      score += 2;
    }
    var accept = acceptanceMidpoint(college);
    var strength = studentStrength(profile);
    var category;
    if (strength == null) {
      category = accept < 20 ? "reach" : accept < 65 ? "match" : "safety";
    } else {
      var gap = strength - (100 - accept);
      category = (accept < 10 && strength < 94) || gap < -18 ? "reach" : gap > 28 ? "safety" : "match";
    }
    reasons.push(category === "reach" ? "Reach based on selectivity band" :
      category === "safety" ? "Safer admit band — still confirm fit and cost" :
      "Match based on selectivity band");
    return { college: college, category: category,
      score: Math.max(0, Math.min(100, Math.round(score))), reasons: reasons,
      acceptanceMidpoint: accept, estimatedNetPrice: net };
  }
  function curateCollegeList(profile, colleges, perCategory) {
    var limit = Math.max(1, Math.min(8, Number(perCategory) || 4));
    var ranked = (colleges || []).map(function (c) { return collegeFit(profile, c); })
      .sort(function (a, b) { return b.score - a.score; });
    var out = { reach: [], match: [], safety: [], all: [] };
    ["reach", "match", "safety"].forEach(function (cat) {
      out[cat] = ranked.filter(function (x) { return x.category === cat; }).slice(0, limit);
    });
    // Backfill from best remaining so one-shot list is useful even if a
    // category is thin; labels stay honest.
    var chosen = {};
    out.reach.concat(out.match, out.safety).forEach(function (x) { chosen[x.college.id || x.college.name] = true; });
    ranked.forEach(function (x) {
      if (out.reach.length + out.match.length + out.safety.length >= limit * 3) return;
      var key = x.college.id || x.college.name;
      if (!chosen[key]) { out[x.category].push(x); chosen[key] = true; }
    });
    out.all = out.reach.concat(out.match, out.safety);
    return out;
  }
  function supplementCount(college) {
    var raw = norm(college && (college.supplementBand || college.supplements));
    if (!raw || raw === "none" || raw === "0") return 0;
    if (raw.indexOf("many") !== -1) return 4;
    if (raw.indexOf("several") !== -1) return 3;
    if (raw.indexOf("few") !== -1) return 1;
    var n = bandMidpoint(raw, 1);
    return Math.max(0, Math.min(8, Math.round(n)));
  }
  function applicationComponentsFor(college, opts) {
    college = college || {}; opts = opts || {};
    var systems = college.applicationSystems || college.application_systems || [];
    var system = opts.system || systems[0] || "Direct / college portal";
    var deadline = opts.deadline || null;
    var items = [
      { kind: "essay", title: system.indexOf("UC") !== -1 ? "UC Personal Insight Questions" : "Main personal essay", status: "todo", due_date: deadline, sort_order: 10 },
      { kind: "recommendation", title: "Teacher / counselor recommendations", status: "todo", due_date: deadline, sort_order: 30 },
      { kind: "transcript", title: "Official transcript sent by school", status: "todo", due_date: deadline, sort_order: 40 },
      { kind: "test_scores", title: "Test scores (only if required or you choose to send)", status: "todo", due_date: deadline, sort_order: 50 },
      { kind: "fee", title: "Application fee or fee waiver", status: "todo", due_date: deadline, sort_order: 60 },
      { kind: "financial_aid", title: "FAFSA / CSS Profile / aid forms if applying for aid", status: "todo", due_date: deadline, sort_order: 70 }
    ];
    var n = supplementCount(college);
    for (var i = 1; i <= n; i++) {
      items.splice(i, 0, { kind: "supplement", title: "Supplemental essay " + i,
        status: "todo", due_date: deadline, sort_order: 10 + i });
    }
    if (/art|music|theatre|theater|design/i.test((college.strengths || []).join(" "))) {
      items.push({ kind: "portfolio", title: "Portfolio / audition if your program requires it",
        status: "todo", due_date: deadline, sort_order: 55 });
    }
    return items.sort(function (a, b) { return a.sort_order - b.sort_order; });
  }
  function componentProgress(components) {
    var list = components || [];
    if (!list.length) return 0;
    var done = list.filter(function (c) {
      return ["ready", "submitted", "waived"].indexOf(norm(c.status)) !== -1;
    }).length;
    return Math.round(done / list.length * 100);
  }
  function applicationCostSummary(apps) {
    var fees = 0, waived = 0, net = 0, netCount = 0;
    (apps || []).forEach(function (a) {
      if (a.fee_waiver || a.feeWaiver) waived += 1;
      else fees += Number(a.fee_cents || a.feeCents || 0);
      var n = Number(a.estimated_net_price_cents || a.estimatedNetPriceCents || 0);
      if (n > 0) { net += n; netCount += 1; }
    });
    return { feeTotalCents: fees, waivedCount: waived,
      averageNetPriceCents: netCount ? Math.round(net / netCount) : null,
      netPriceCount: netCount };
  }
  function deadlineCalendar(apps, components) {
    var events = [];
    (apps || []).forEach(function (a) {
      if (a.deadline) events.push({ date: a.deadline, title: a.college_name + " application deadline",
        kind: "application", applicationId: a.id || null, status: a.status || "researching" });
    });
    (components || []).forEach(function (c) {
      if (c.due_date && ["submitted", "waived"].indexOf(norm(c.status)) === -1) {
        events.push({ date: c.due_date, title: c.title, kind: c.kind,
          applicationId: c.application_id || null, status: c.status || "todo" });
      }
    });
    return events.sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
  }
  function filterCourses(courses, filters) {
    filters = filters || {};
    var q = norm(filters.query);
    return (courses || []).filter(function (c) {
      if (q && norm([c.title, c.subject, c.description]
        .concat(c.prerequisites || []).join(" ")).indexOf(q) === -1) return false;
      if (filters.subject && norm(c.subject) !== norm(filters.subject)) return false;
      if (filters.level && norm(c.level) !== norm(filters.level)) return false;
      if (filters.majorId && (c.majorIds || []).indexOf(filters.majorId) === -1) return false;
      return true;
    });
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
    avatarVariant: avatarVariant,
    EXAM_TYPES: EXAM_TYPES,
    containsContactInfo: containsContactInfo,
    normalizeQuestion: normalizeQuestion,
    filterPastQuestions: filterPastQuestions,
    validatePastQuestion: validatePastQuestion,
    practiceScore: practiceScore,
    LECTURER_TAGS: LECTURER_TAGS,
    LECTURER_AGGREGATE_THRESHOLD: LECTURER_AGGREGATE_THRESHOLD,
    validateLecturerRating: validateLecturerRating,
    aggregateLecturerRatings: aggregateLecturerRatings,
    filterProfessions: filterProfessions,
    GRADE_POINTS: GRADE_POINTS,
    defaultMilestones: defaultMilestones,
    validateSemesterPlan: validateSemesterPlan,
    projectedGpa: projectedGpa,
    semesterProgress: semesterProgress,
    bandMidpoint: bandMidpoint,
    moneyBandMidpoint: moneyBandMidpoint,
    acceptanceMidpoint: acceptanceMidpoint,
    studentStrength: studentStrength,
    collegeFit: collegeFit,
    curateCollegeList: curateCollegeList,
    applicationComponentsFor: applicationComponentsFor,
    componentProgress: componentProgress,
    applicationCostSummary: applicationCostSummary,
    deadlineCalendar: deadlineCalendar,
    filterCourses: filterCourses
  };
  global.CCLogic = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
