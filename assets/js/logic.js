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

  var api = {
    filterColleges: filterColleges,
    matchScore: matchScore,
    rankBuddies: rankBuddies,
    filterTutors: filterTutors,
    daysUntil: daysUntil,
    examPlan: examPlan,
    applicationProgress: applicationProgress,
    introMessage: introMessage,
    APP_STEPS: APP_STEPS
  };
  global.CCLogic = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
