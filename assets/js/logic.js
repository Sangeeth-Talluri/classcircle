/* ClassCircle pure logic - no DOM, no storage. Loaded by the browser as
   window.CCLogic and by Node tests via module.exports. Keep functions pure
   so osf/oah feature work can test them in isolation. */
(function (global) {
  "use strict";

  function norm(s) { return String(s || "").trim().toLowerCase(); }


  /* ---------- search: aliases, synonyms, fuzzy matching (v1.6.1) ----------
     Students type "GSU", "GT", "math", "cs" — search must understand
     them. Matching ignores case and punctuation; college aliases and
     initials match; subject synonyms expand (math -> mathematics,
     calculus, statistics...). Pure functions, shared by every search
     box so the whole product speaks student. */
  function normalizeSearch(s) {
    return String(s || "").toLowerCase().replace(/\./g, "")
      .replace(/[^a-z0-9]+/g, " ").trim();
  }
  function searchTokens(s) {
    var n = normalizeSearch(s);
    return n ? n.split(" ") : [];
  }
  var SUBJECT_SYNONYMS = {
    math: ["mathematics", "calculus", "statistics", "algebra", "geometry",
           "trigonometry", "precalculus", "linear algebra"],
    maths: ["mathematics", "calculus", "statistics", "algebra"],
    calc: ["calculus"], stats: ["statistics", "probability"],
    cs: ["computer science", "programming", "coding", "data structures",
         "algorithms"], coding: ["computer science", "programming"],
    programming: ["computer science"],
    bio: ["biology", "anatomy", "physiology", "genetics"],
    chem: ["chemistry", "organic chemistry"], ochem: ["organic chemistry"],
    phys: ["physics"], econ: ["economics"], psych: ["psychology"],
    eng: ["english", "engineering", "composition", "writing"],
    english: ["composition", "writing", "literature"],
    history: ["historical"], gov: ["government", "political science"],
    polisci: ["political science"], nursing: ["health sciences", "anatomy"],
    premed: ["biology", "chemistry", "anatomy"],
    business: ["economics", "accounting", "finance", "marketing", "management"],
    acct: ["accounting"], fin: ["finance"]
  };
  function expandToken(tok) {
    return [tok].concat(SUBJECT_SYNONYMS[tok] || []);
  }
  /* Every query token must hit the text (directly or via synonym). */
  function textMatchesQuery(query, text) {
    var hay = " " + normalizeSearch(text) + " ";
    var toks = searchTokens(query);
    if (!toks.length) return true;
    return toks.every(function (tok) {
      return expandToken(tok).some(function (term) {
        return hay.indexOf(normalizeSearch(term)) !== -1;
      });
    });
  }
  function initialsOf(name) {
    return searchTokens(name).filter(function (w) {
      return ["of", "the", "at", "and"].indexOf(w) === -1;
    }).map(function (w) { return w[0]; }).join("");
  }
  var US_STATE_NAMES = {
    AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas",
    CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware",
    DC: "District of Columbia", FL: "Florida", GA: "Georgia",
    HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana",
    IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
    ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan",
    MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
    NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
    NM: "New Mexico", NY: "New York", NC: "North Carolina",
    ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
    PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina",
    SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
    VT: "Vermont", VA: "Virginia", WA: "Washington",
    WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming"
  };
  var US_REGIONS = ["South", "Northeast", "Midwest", "West"];
  function isUSCollege(c) {
    return !!c && ["usa", "us", "united states"].indexOf(norm(c.country)) !== -1;
  }
  function collegeHaystack(c) {
    return [c.name, c.city, c.state, US_STATE_NAMES[c.state] || "",
            c.region, c.country, c.type, c.id]
      .concat(c.aliases || []).concat(c.strengths || [])
      .concat(c.notablePrograms || []).join(" ");
  }
  /* Word-boundary token match (v1.11): a query token must start a word
     in the haystack (or equal a whole word when short), never hide
     inside one — "GT" must not match Washington, "GA" must not match
     Michigan, "MIT" must not match Smith. Synonyms still expand. */
  function tokenHitsWord(tok, words) {
    return expandToken(tok).some(function (term) {
      var termWords = searchTokens(term);
      if (!termWords.length) return false;
      if (termWords.length > 1) {
        var joined = " " + words.join(" ") + " ";
        return joined.indexOf(" " + termWords.join(" ") + " ") !== -1 ||
          joined.indexOf(" " + termWords.join(" ")) !== -1;
      }
      var t = termWords[0];
      return words.some(function (w) {
        return t.length <= 3 ? w === t : w.indexOf(t) === 0;
      });
    });
  }
  function collegeTokensMatch(query, c) {
    var words = searchTokens(collegeHaystack(c));
    var toks = searchTokens(query);
    return toks.length > 0 && toks.every(function (tok) {
      return tokenHitsWord(tok, words);
    });
  }
  /* Score > 0 means match; exact alias/name ranks highest so "GSU"
     resolves to Georgia State first (Georgia Southern shares the
     initials and follows), and city/state/major searches rank below
     name hits instead of flooding the list. */
  function collegeMatchScore(query, c) {
    var q = normalizeSearch(query);
    if (!q || !c) return 0;
    var name = normalizeSearch(c.name);
    var aliases = (c.aliases || []).map(normalizeSearch);
    if (q === name || aliases.indexOf(q) !== -1) return 100;
    if (q === normalizeSearch(c.id)) return 95;
    if (q.replace(/ /g, "") === initialsOf(c.name)) return 90;
    if (name.indexOf(q) === 0) return 80;
    if (aliases.some(function (a) { return a.indexOf(q) === 0; })) return 75;
    if ((" " + name + " ").indexOf(" " + q) !== -1) return 70;
    if (q === normalizeSearch(c.city)) return 72;
    if (q === norm(c.state) ||
        q === normalizeSearch(US_STATE_NAMES[c.state] || "")) return 60;
    if (collegeTokensMatch(q, c)) return 50;
    return 0;
  }
  function collegeMatches(query, c) { return collegeMatchScore(query, c) > 0; }
  /* Best canonical college for free text, or null when nothing is a
     confident match (exact alias/name/initials, or a single prefix hit).
     Dataset order breaks exact ties: GSU = Georgia State (listed first). */
  function resolveCollege(query, colleges) {
    var scored = (colleges || []).map(function (c, i) {
      return { college: c, score: collegeMatchScore(query, c), idx: i };
    }).filter(function (x) { return x.score >= 75; })
      .sort(function (a, b) { return b.score - a.score || a.idx - b.idx; });
    if (!scored.length) return null;
    if (scored.length > 1 && scored[0].score === scored[1].score &&
        scored[0].score < 100) return null; /* ambiguous, e.g. "State" */
    return scored[0].college;
  }
  function collegeSuggestions(query, colleges, limit) {
    var q = normalizeSearch(query);
    var pool = (colleges || []).map(function (c, i) {
      return { college: c, score: q ? collegeMatchScore(q, c) : 10, idx: i };
    }).filter(function (x) { return x.score > 0; })
      .sort(function (a, b) {
        return b.score - a.score || a.idx - b.idx;
      }).slice(0, limit || 8);
    return pool.map(function (x) {
      var c = x.college;
      return { value: c.name, label: c.name,
        detail: [c.city, c.state].filter(Boolean).join(", ") +
          (isUSCollege(c) ? "" : " · " + c.country) +
          ((c.aliases || []).length ? " · " + c.aliases[0] : "") };
    });
  }
  /* No dead ends (v1.11): when a search finds nothing, offer the
     closest honest alternatives — partial token hits first, then
     colleges strong in a related area for a known major with no tag
     (e.g. "math" has no strength tag; Physics/CS/Engineering are the
     closest tagged areas, labeled as closest, never as math itself). */
  var MAJOR_CLOSEST = {
    math: ["Physics", "Computer Science", "Engineering", "Economics"],
    mathematics: ["Physics", "Computer Science", "Engineering", "Economics"],
    statistics: ["Computer Science", "Economics", "Business"],
    calculus: ["Physics", "Engineering", "Computer Science"],
    chemistry: ["Biology", "Health Sciences", "Medicine"],
    psychology: ["Liberal Arts", "Biology", "Public Health"],
    history: ["Liberal Arts", "Political Science"],
    english: ["Liberal Arts", "Communications", "Journalism"],
    art: ["Arts", "Design", "Architecture"],
    music: ["Arts", "Liberal Arts"],
    finance: ["Business", "Economics"],
    accounting: ["Business", "Economics"],
    marketing: ["Business", "Communications"]
  };
  function collegeClosest(query, colleges, limit) {
    var q = normalizeSearch(query);
    var toks = searchTokens(q);
    var scored = (colleges || []).map(function (c, i) {
      var words = searchTokens(collegeHaystack(c));
      var hits = toks.filter(function (t) {
        return tokenHitsWord(t, words); }).length;
      var related = (MAJOR_CLOSEST[q] || []).some(function (area) {
        return (c.strengths || []).indexOf(area) !== -1; }) ? 1 : 0;
      return { college: c, hits: hits, related: related, idx: i,
               score: collegeMatchScore(q, c) };
    }).filter(function (x) { return x.hits > 0 || x.related; })
      .sort(function (a, b) {
        return b.hits - a.hits || b.score - a.score ||
          b.related - a.related || a.idx - b.idx;
      }).slice(0, limit || 6);
    return scored.map(function (x) { return x.college; });
  }
  /* Subject + course suggestions from the inventory. items:
     {subjects: [...], courses: [{title, subject}]} */
  function subjectSuggestions(query, subjects, courses, limit) {
    var q = normalizeSearch(query);
    var out = [], seen = {};
    (subjects || []).forEach(function (s) {
      if (!q || textMatchesQuery(q, s) ||
          expandToken(q).some(function (t) {
            return normalizeSearch(s).indexOf(normalizeSearch(t)) === 0;
          })) {
        if (!seen[norm(s)]) { seen[norm(s)] = 1;
          out.push({ value: s, label: s, detail: "Subject", rank: q && normalizeSearch(s).indexOf(q) === 0 ? 2 : 1 }); }
      }
    });
    (courses || []).forEach(function (c) {
      if (q && textMatchesQuery(q, c.title + " " + c.subject) &&
          !seen[norm(c.title)]) {
        seen[norm(c.title)] = 1;
        out.push({ value: c.title, label: c.title,
          detail: c.subject + " course", rank: 1 });
      }
    });
    return out.sort(function (a, b) { return b.rank - a.rank; })
      .slice(0, limit || 8)
      .map(function (x) { return { value: x.value, label: x.label, detail: x.detail }; });
  }
  /* Marketplace search with alias/synonym understanding. filters:
     {query, college, type, colleges} — college free text resolves
     against the inventory ("Gsu" -> Georgia State University) and
     then matches listing college names canonically. */
  function marketplaceSearch(listings, filters) {
    filters = filters || {};
    var canonical = filters.college
      ? resolveCollege(filters.college, filters.colleges || []) : null;
    return (listings || []).filter(function (l) {
      if (filters.type && l.listing_type !== filters.type) return false;
      if (filters.category &&
          (l.category || marketplaceCategory(l.listing_type)) !==
            filters.category) return false;
      if (filters.format && l.format !== filters.format &&
          l.format !== "both") return false;
      if (filters.freeOnly && Number(l.price_cents) > 0) return false;
      if (filters.maxPriceCents != null &&
          Number(l.price_cents) > filters.maxPriceCents) return false;
      if (filters.favoriteIds &&
          filters.favoriteIds.indexOf(l.id) === -1) return false;
      if (filters.college) {
        if (canonical) {
          if (normalizeSearch(l.college) !== normalizeSearch(canonical.name) &&
              !collegeMatches(filters.college,
                { name: l.college, aliases: [] })) return false;
        } else if (!textMatchesQuery(filters.college, l.college)) return false;
      }
      if (filters.query && !textMatchesQuery(filters.query,
          [l.title, l.subject, l.course_code, l.description, l.college,
           String(l.listing_type || "").replace(/_/g, " "),
           l.category || marketplaceCategory(l.listing_type)]
            .join(" "))) return false;
      return true;
    });
  }
  /* No dead ends: closest useful listings when a search is empty. */
  function marketplaceClosest(listings, filters, limit) {
    filters = filters || {};
    var all = listings || [];
    var bySubject = filters.query ? marketplaceSearch(all,
      { query: filters.query, type: filters.type, colleges: filters.colleges }) : [];
    var byCollege = filters.college ? marketplaceSearch(all,
      { college: filters.college, type: filters.type, colleges: filters.colleges }) : [];
    var seen = {}, out = [];
    bySubject.concat(byCollege).forEach(function (l) {
      if (!seen[l.id]) { seen[l.id] = 1; out.push(l); }
    });
    return { sameSubject: bySubject.slice(0, limit || 6),
             sameCollege: byCollege.slice(0, limit || 6),
             any: out.slice(0, limit || 6) };
  }
  function browseCounts(listings) {
    var colleges = {}, subjects = {};
    (listings || []).forEach(function (l) {
      if (l.college) colleges[l.college] = (colleges[l.college] || 0) + 1;
      if (l.subject) subjects[l.subject] = (subjects[l.subject] || 0) + 1;
    });
    function top(map) {
      return Object.keys(map).map(function (k) {
        return { name: k, count: map[k] };
      }).sort(function (a, b) { return b.count - a.count || a.name.localeCompare(b.name); });
    }
    return { colleges: top(colleges), subjects: top(subjects) };
  }

  function overlap(a, b) {
    var setB = {};
    (b || []).forEach(function (x) { setB[norm(x)] = true; });
    return (a || []).filter(function (x) { return setB[norm(x)]; });
  }

  /* Filter colleges. filters: {query, major, costBand, region, state,
     size, acceptanceBand, scope} — scope is "us" (USA only),
     "international" (outside the USA) or "all"/absent. The UI defaults
     to "us" (USA first, v1.11); the pure function stays neutral.
     Query results are ranked by match score, dataset order breaking
     ties, so the best answer is always first — never buried. */
  function filterColleges(colleges, filters) {
    filters = filters || {};
    var q = norm(filters.query);
    return (colleges || []).map(function (c, i) {
      return { college: c, idx: i, score: q ? collegeMatchScore(q, c) : 0 };
    }).filter(function (x) {
      var c = x.college;
      if (filters.scope === "us" && !isUSCollege(c)) return false;
      if (filters.scope === "international" && isUSCollege(c)) return false;
      if (q && x.score === 0) return false;
      if (filters.major &&
          !textMatchesQuery(filters.major,
            (c.strengths || []).concat(c.notablePrograms || []).join(" ")))
        return false;
      if (filters.costBand && c.costBand !== filters.costBand) return false;
      if (filters.region && norm(c.region) !== norm(filters.region)) return false;
      if (filters.state && norm(c.state) !== norm(filters.state) &&
          normalizeSearch(US_STATE_NAMES[c.state] || "") !==
            normalizeSearch(filters.state)) return false;
      if (filters.size && norm(c.size) !== norm(filters.size)) return false;
      if (filters.acceptanceBand && c.acceptanceBand !== filters.acceptanceBand) return false;
      return true;
    }).sort(function (a, b) {
      return q ? (b.score - a.score || a.idx - b.idx) : a.idx - b.idx;
    }).map(function (x) { return x.college; });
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
      if (q && !textMatchesQuery(q, [t.name, t.role, t.about]
          .concat(t.subjects || []).concat(t.languages || []).join(" ")))
        return false;
      if (filters.subject && !textMatchesQuery(filters.subject,
          (t.subjects || []).join(" "))) return false;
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

  var ROLES = ["student", "tutor", "mentor", "alumni"];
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
      errors.role = "Please choose whether you are a student, tutor, mentor, or alumni.";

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
  var PRO_FEE_RATE = 0.05;
  var PLAN_LIMITS = {
    free: { aiDaily: 10, applications: 5, feeRate: PLATFORM_FEE_RATE },
    pro: { aiDaily: 100, applications: Infinity, feeRate: PRO_FEE_RATE },
    founding: { aiDaily: 100, applications: Infinity, feeRate: PRO_FEE_RATE }
  };
  function normalizePlan(plan) {
    var p = norm(plan);
    return PLAN_LIMITS[p] ? p : "free";
  }
  function isProPlan(profile, now) {
    if (!profile) return false;
    var plan = normalizePlan(profile.plan);
    if (plan === "free") return false;
    if (!profile.plan_expires) return true;
    var exp = new Date(profile.plan_expires).getTime();
    var at = now ? new Date(now).getTime() : Date.now();
    return isFinite(exp) && exp > at;
  }
  function planLimits(profile, now) {
    return PLAN_LIMITS[isProPlan(profile, now) ? normalizePlan(profile.plan) : "free"];
  }
  function feeRateForPlan(profile, now) { return planLimits(profile, now).feeRate; }
  function canAddApplication(count, profile, now) {
    return Number(count || 0) < planLimits(profile, now).applications;
  }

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
  function sessionEarnings(sessions, profile) {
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
    result.feeCents = Math.round(result.grossCents * feeRateForPlan(profile));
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


  /* ---- Tutors & Mentors complete (v1.22, pillar 5) ----
     Availability windows + exceptions -> open slots; booking
     cancel/reschedule rules mirror the DB guard trigger; group
     seats, pricing/packages and the honest ledger (amounts are
     tracked, no money moves until payments launch). */

  var WEEKDAY_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday",
                        "Thursday", "Friday", "Saturday"];
  var BOOKING_RULES = {
    rescheduleNoticeHours: 12, maxReschedules: 2,
    lateCancelHours: 2, slotDaysAhead: 14
  };

  function timeToMinutes(t) {
    var m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
    if (!m) return null;
    var mins = Number(m[1]) * 60 + Number(m[2]);
    return mins >= 0 && mins < 24 * 60 ? mins : null;
  }

  function validateAvailability(input) {
    input = input || {};
    var errors = {};
    var weekday = Number(input.weekday);
    if (!(weekday >= 0 && weekday <= 6 && Math.floor(weekday) === weekday))
      errors.weekday = "Pick a weekday.";
    var start = timeToMinutes(input.start_time || input.startTime);
    var end = timeToMinutes(input.end_time || input.endTime);
    if (start === null) errors.start_time = "Use a start time like 16:00.";
    if (end === null) errors.end_time = "Use an end time like 18:00.";
    if (start !== null && end !== null && end <= start)
      errors.end_time = "End time must be after the start time.";
    if (start !== null && end !== null && end - start < 30)
      errors.end_time = "Give students at least a 30-minute window.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  function validateAvailabilityException(input) {
    input = input || {};
    var errors = {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(input.exception_date || "")))
      errors.exception_date = "Pick a date.";
    if (["unavailable", "extra"].indexOf(input.kind) === -1)
      errors.kind = "Choose unavailable or extra hours.";
    if (input.kind === "extra") {
      var v = validateAvailability({ weekday: 1,
        start_time: input.start_time, end_time: input.end_time });
      if (v.errors.start_time) errors.start_time = v.errors.start_time;
      if (v.errors.end_time) errors.end_time = v.errors.end_time;
    }
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* Open bookable slots for one tutor over the next `days` days.
     Weekly windows minus unavailable exceptions (whole-day when no
     times), plus extra-hours exceptions, minus overlapping
     requested/accepted bookings, past slots removed. Slots step by
     durationMin inside each window. Times are the viewer's local
     clock (the tutor's timezone label travels with the window).
     Returns [{start, end, availabilityId, weekday}] ISO strings. */
  function openSlots(availability, exceptions, bookings, now, opts) {
    opts = opts || {};
    var days = Math.min(28, Math.max(1, Number(opts.days) || 14));
    var duration = Math.min(240, Math.max(15,
      Number(opts.durationMin) || 60));
    var at = now ? new Date(now) : new Date();
    if (isNaN(at.getTime())) at = new Date();
    var busy = (bookings || []).filter(function (b) {
      return ["requested", "accepted"].indexOf(norm(b && b.status)) !== -1
        && b.proposed_time;
    }).map(function (b) {
      var start = new Date(b.proposed_time).getTime();
      return { start: start,
               end: start + (Number(b.duration_min) || 60) * 60000 };
    });
    var out = [], seen = {};
    for (var d = 0; d < days; d++) {
      var day = new Date(at.getFullYear(), at.getMonth(),
                         at.getDate() + d);
      var iso = day.getFullYear() + "-" +
        String(day.getMonth() + 1).padStart(2, "0") + "-" +
        String(day.getDate()).padStart(2, "0");
      var todays = (exceptions || []).filter(function (e) {
        return String(e.exception_date).slice(0, 10) === iso;
      });
      var blockedAllDay = todays.some(function (e) {
        return e.kind === "unavailable" && !e.start_time;
      });
      var windows = [];
      if (!blockedAllDay) {
        (availability || []).forEach(function (a) {
          if (a.active === false || Number(a.weekday) !== day.getDay())
            return;
          windows.push({ start: timeToMinutes(a.start_time),
                         end: timeToMinutes(a.end_time),
                         availabilityId: a.id || null });
        });
      }
      todays.forEach(function (e) {
        if (e.kind === "extra")
          windows.push({ start: timeToMinutes(e.start_time),
                         end: timeToMinutes(e.end_time),
                         availabilityId: null });
      });
      var blocked = todays.filter(function (e) {
        return e.kind === "unavailable" && e.start_time;
      }).map(function (e) {
        return { start: timeToMinutes(e.start_time),
                 end: timeToMinutes(e.end_time) };
      });
      windows.forEach(function (w) {
        if (w.start === null || w.end === null) return;
        for (var m = w.start; m + duration <= w.end; m += duration) {
          var slotStart = new Date(day.getFullYear(), day.getMonth(),
            day.getDate(), Math.floor(m / 60), m % 60);
          var slotEnd = new Date(slotStart.getTime() + duration * 60000);
          if (slotStart.getTime() <= at.getTime()) continue;
          if (blocked.some(function (b) {
            return b.start !== null && b.end !== null &&
              m < b.end && b.start < m + duration;
          })) continue;
          if (busy.some(function (b) {
            return slotStart.getTime() < b.end &&
                   b.start < slotEnd.getTime();
          })) continue;
          var key = slotStart.toISOString();
          if (seen[key]) continue;
          seen[key] = true;
          out.push({ start: key, end: slotEnd.toISOString(),
                     availabilityId: w.availabilityId,
                     weekday: day.getDay(), durationMin: duration });
        }
      });
    }
    return out.sort(function (a, b) {
      return a.start.localeCompare(b.start);
    }).slice(0, 100);
  }

  function isHttpsMeetingUrl(url) {
    return /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(
      String(url || "").trim()) && String(url).length <= 300;
  }

  /* Confirming a slot booking needs a real meeting place: the
     tutor's own https link (ClassCircle has no built-in video and
     never fakes one) or a campus public-place label. */
  function validateMeetingDetails(input) {
    input = input || {};
    var errors = {};
    var url = String(input.meeting_url || "").trim();
    var label = String(input.location_label || "").trim();
    if (url && !isHttpsMeetingUrl(url))
      errors.meeting_url = "Paste a full https meeting link.";
    if (label.length > 160)
      errors.location_label = "Keep the place label under 160 characters.";
    if (!url && !label)
      errors.meeting_url =
        "Add your https meeting link or a campus place (e.g. Library, main floor).";
    if (label && (containsContactInfo(label) ||
        /(\+?1[\s.-]?)?(\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}/.test(label)))
      errors.location_label =
        "Public place only — no phone, email or home address.";
    return { ok: Object.keys(errors).length === 0, errors: errors,
             locationKind: url ? "online" : "campus" };
  }

  function bookingCancelState(session, now) {
    var at = now ? new Date(now).getTime() : Date.now();
    var status = norm(session && session.status);
    if (["requested", "accepted"].indexOf(status) === -1)
      return { ok: false, late: false,
               reason: "Only a requested or confirmed session can be cancelled." };
    var start = session.proposed_time
      ? new Date(session.proposed_time).getTime() : null;
    var late = status === "accepted" && start !== null &&
      start < at + BOOKING_RULES.lateCancelHours * 3600000;
    return { ok: true, late: late,
             reason: late
               ? "Cancelling inside 2 hours is recorded as a late cancel."
               : "Free to cancel — no charge exists today." };
  }

  function bookingRescheduleState(session, now) {
    var at = now ? new Date(now).getTime() : Date.now();
    var status = norm(session && session.status);
    if (["requested", "accepted"].indexOf(status) === -1)
      return { ok: false, reason: "Only a requested or confirmed session can move." };
    if ((Number(session.reschedule_count) || 0) >=
        BOOKING_RULES.maxReschedules)
      return { ok: false, reason: "This booking already moved twice — cancel and rebook instead." };
    var start = session.proposed_time
      ? new Date(session.proposed_time).getTime() : null;
    if (start !== null &&
        start < at + BOOKING_RULES.rescheduleNoticeHours * 3600000)
      return { ok: false, reason: "Reschedule at least 12 hours before the session." };
    return { ok: true,
             reason: "Moving a confirmed session as the student asks the tutor to reconfirm." };
  }

  function validateGroupSession(input, now) {
    input = input || {};
    var errors = {};
    if (String(input.subject || "").trim().length < 1)
      errors.subject = "Pick a subject.";
    if (String(input.topic || "").trim().length < 3)
      errors.topic = "Name the topic students will master.";
    var starts = new Date(input.starts_at || "");
    var at = now ? new Date(now).getTime() : Date.now();
    if (isNaN(starts.getTime()) || starts.getTime() <= at)
      errors.starts_at = "Pick a future start time.";
    var capacity = Number(input.capacity);
    if (!(capacity >= 2 && capacity <= 30))
      errors.capacity = "Group size is 2–30 seats.";
    var price = Number(input.price_per_seat_cents);
    if (!(price >= 0 && price <= 50000))
      errors.price_per_seat_cents = "Seat price is $0–$500.";
    var meeting = validateMeetingDetails(input);
    if (!meeting.ok) Object.assign(errors, meeting.errors);
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  function groupSeatState(session, myJoin, now) {
    var capacity = Number(session && session.capacity) || 0;
    var taken = Number(session && session.seats_taken) || 0;
    var at = now ? new Date(now).getTime() : Date.now();
    var starts = session && session.starts_at
      ? new Date(session.starts_at).getTime() : 0;
    var joined = !!(myJoin && norm(myJoin.status) === "joined");
    var full = taken >= capacity;
    var open = norm(session && session.status) === "published" &&
      starts > at;
    return { capacity: capacity, taken: taken,
             left: Math.max(0, capacity - taken), full: full,
             joined: joined, open: open,
             canJoin: open && !full && !joined,
             label: joined ? "Seat reserved"
               : !open ? "Not open"
               : full ? "Full" : Math.max(0, capacity - taken) +
                 " of " + capacity + " seats left" };
  }

  /* Honest tutor pricing: hourly rate, bundle per-session price and
     saving, and the published commission split for both plans.
     Ledger only — no money moves until payments launch. */
  function tutorPricing(rateCents, packages, profile) {
    var hourly = Math.max(0, Math.round(Number(rateCents) || 0));
    var feeRate = feeRateForPlan(profile);
    function split(gross) {
      var fee = Math.round(gross * feeRate);
      return { grossCents: gross, feeCents: fee, netCents: gross - fee,
               feePct: Math.round(feeRate * 100) };
    }
    return {
      hourly: split(hourly),
      freeFeePct: 10, proFeePct: 5,
      packages: (packages || []).filter(function (p) {
        return p.active !== false;
      }).map(function (p) {
        var count = Math.max(1, Number(p.sessions_count) || 1);
        var price = Math.max(0, Math.round(Number(p.price_cents) || 0));
        var per = Math.round(price / count);
        return { id: p.id || null, title: p.title || "Session pack",
                 sessionsCount: count, priceCents: price,
                 perSessionCents: per,
                 savingPct: hourly > 0
                   ? Math.max(0, Math.round((1 - per / hourly) * 100))
                   : 0,
                 split: split(price) };
      }),
      note: "Ledger only today — amounts are tracked, no payment " +
            "moves until payments launch. Free tutors keep 90%, " +
            "Pro tutors keep 95%."
    };
  }

  function validateTutorPackage(input) {
    input = input || {};
    var errors = {};
    if (String(input.title || "").trim().length < 3)
      errors.title = "Name the pack, e.g. 4-session calculus pack.";
    var count = Number(input.sessions_count);
    if (!(count >= 2 && count <= 20))
      errors.sessions_count = "Packs are 2–20 sessions.";
    var price = Number(input.price_cents);
    if (!(price >= 0 && price <= 500000))
      errors.price_cents = "Pack price is $0–$5,000.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  function validateVerification(input) {
    input = input || {};
    var errors = {};
    if (String(input.qualification || "").trim().length < 3)
      errors.qualification = "Name your qualification (degree, certificate, course grade).";
    if (String(input.institution || "").trim().length < 2)
      errors.institution = "Name the institution that issued it.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* Badge label honesty: verified only after owner approval of a
     credential submission. Everyone else is plainly not verified
     yet — never a vague "pending" for someone who never submitted. */
  function verificationBadge(row, ownStatus) {
    if (row && (row.credential_verified || row.tutor_verified))
      return { verified: true, label: "Verified credentials" };
    if (ownStatus === "pending")
      return { verified: false, label: "Credential review pending" };
    if (ownStatus === "rejected")
      return { verified: false, label: "Credentials not approved yet" };
    return { verified: false, label: "Credentials not verified yet" };
  }

  /* Session history for student + tutor: upcoming first, then past,
     with the next honest action (confirm, join, notes, rating). */
  function sessionHistory(sessions, uid, now, ratedIds) {
    var at = now ? new Date(now).getTime() : Date.now();
    var rated = {};
    (ratedIds || []).forEach(function (id) { rated[id] = true; });
    var upcoming = [], past = [];
    (sessions || []).forEach(function (s) {
      var start = s.proposed_time
        ? new Date(s.proposed_time).getTime() : null;
      var item = Object.assign({}, s, {
        asTutor: s.tutor_id === uid,
        needsRating: norm(s.status) === "completed" &&
          s.student_id === uid && !rated[s.id],
        needsNotes: norm(s.status) === "completed" &&
          !(s.tutor_id === uid ? s.tutor_notes : s.student_notes),
        meetingLabel: s.meeting_url ? "Online meeting link saved"
          : s.location_label ? s.location_label : "Place not set yet"
      });
      if (["requested", "accepted"].indexOf(norm(s.status)) !== -1 &&
          (start === null || start >= at - 3600000))
        upcoming.push(item);
      else past.push(item);
    });
    upcoming.sort(function (a, b) {
      return String(a.proposed_time || "9999")
        .localeCompare(String(b.proposed_time || "9999"));
    });
    past.sort(function (a, b) {
      return String(b.proposed_time || b.created_at || "")
        .localeCompare(String(a.proposed_time || a.created_at || ""));
    });
    return { upcoming: upcoming, past: past };
  }

  /* Combined earnings ledger: completed 1:1 sessions + completed
     group seats; pending = confirmed 1:1 + published group seats.
     Commission by the tutor's plan; ledger only, no money moves. */
  function tutorLedger(sessions, groupSessions, profile) {
    var base = sessionEarnings(sessions, profile);
    var groupGross = 0, groupPending = 0, groupCompleted = 0;
    (groupSessions || []).forEach(function (g) {
      var seats = Number(g.seats_taken) || 0;
      var value = seats * (Number(g.price_per_seat_cents) || 0);
      if (norm(g.status) === "completed") {
        groupGross += value; groupCompleted += 1;
      } else if (norm(g.status) === "published") {
        groupPending += value;
      }
    });
    var gross = base.grossCents + groupGross;
    var fee = Math.round(gross * feeRateForPlan(profile));
    return { completedCount: base.completedCount,
             groupCompletedCount: groupCompleted,
             grossCents: gross, feeCents: fee,
             netCents: gross - fee,
             pendingCents: base.pendingCents + groupPending,
             requestedCount: base.requestedCount,
             feePct: Math.round(feeRateForPlan(profile) * 100),
             note: "Ledger only — no money has moved yet." };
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
    if (me.school && other.school &&
        normalizeSearch(me.school) === normalizeSearch(other.school)) {
      score += 25;
      reasons.push("Same college: " + other.school);
    }
    if (me.major && other.major &&
        normalizeSearch(me.major) === normalizeSearch(other.major)) {
      score += 15;
      reasons.push("Same major: " + other.major);
    }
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
      if (q && !textMatchesQuery(q, [x.title, x.body, x.course, x.subject].join(" ")))
        return false;
      if (filters.subject && !textMatchesQuery(filters.subject, x.subject)) return false;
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

  /* ---- v1.6: Semester Autopilot (syllabus parser, weekly plan,
     grade simulator). Pure and client-side: the parser only reports
     dates/weights actually present in the pasted text — it never
     invents a due date. AI assist (when configured) is layered on
     top in the UI; these functions are the honest baseline. ---- */

  var AUTOPILOT_TYPES = ["assignment", "exam", "quiz", "project",
                         "reading", "other"];
  var MONTHS = { jan: 1, january: 1, feb: 2, february: 2, mar: 3,
    march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7,
    july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
    oct: 10, october: 10, nov: 11, november: 11, dec: 12,
    december: 12 };

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function isoDate(y, m, d) {
    if (!(y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31))
      return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 ||
        dt.getUTCDate() !== d) return null; /* e.g. Feb 30 */
    return y + "-" + pad2(m) + "-" + pad2(d);
  }
  function isoToMs(iso) {
    var m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function msToIso(ms) {
    var d = new Date(ms);
    return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) +
           "-" + pad2(d.getUTCDate());
  }
  function round1(n) { return Math.round(n * 10) / 10; }

  /* Find every explicit date in a line. Returns [{iso, raw}] in
     order, de-duplicated. yearCtx: {year, term} — a bare "Sep 15"
     takes the context year; in a Fall term a Jan–May date belongs
     to the next calendar year (and vice versa for Spring). */
  function findDates(line, yearCtx) {
    var found = [], seen = {};
    function push(y, mo, d, raw) {
      var year = y;
      if (!year) {
        year = yearCtx.year;
        if (yearCtx.term === "fall" && mo <= 5) year += 1;
        if (yearCtx.term === "spring" && mo >= 8) year -= 1;
      }
      var iso = isoDate(year, mo, d);
      if (iso && !seen[iso + "|" + raw]) {
        seen[iso + "|" + raw] = true;
        found.push({ iso: iso, raw: raw, index: line.indexOf(raw) });
      } else if (!iso) {
        found.push({ iso: null, raw: raw, index: line.indexOf(raw) });
      }
    }
    var m, re;
    re = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g;               /* 2026-09-15 */
    while ((m = re.exec(line))) push(+m[1], +m[2], +m[3], m[0]);
    re = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g;      /* 9/15[/2026] */
    while ((m = re.exec(line))) {
      var yy = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : null;
      push(yy, +m[1], +m[2], m[0]);
    }
    var mon = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|" +
      "jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|" +
      "nov(?:ember)?|dec(?:ember)?)\\.?";
    re = new RegExp("\\b" + mon + "\\s+(\\d{1,2})(?:st|nd|rd|th)?" +
                    "(?:\\s*,?\\s*(\\d{4}))?\\b", "gi");   /* Sep 15th, 2026 */
    while ((m = re.exec(line)))
      push(m[3] ? +m[3] : null, MONTHS[m[1].toLowerCase()], +m[2], m[0]);
    re = new RegExp("\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?" + mon +
                    "(?:\\s*,?\\s*(\\d{4}))?\\b", "gi");   /* 15 September */
    while ((m = re.exec(line)))
      push(m[3] ? +m[3] : null, MONTHS[m[2].toLowerCase()], +m[1], m[0]);
    return found.sort(function (a, b) { return a.index - b.index; });
  }

  function classifyItem(line) {
    var s = " " + norm(line) + " ";
    if (/\b(midterm|final exam|final|exam|examination|test)\b/.test(s))
      return "exam";
    if (/\bquiz(zes)?\b/.test(s)) return "quiz";
    if (/\b(project|presentation|poster|capstone)\b/.test(s)) return "project";
    if (/\b(reading|read|chapter|ch\.)\b/.test(s)) return "reading";
    if (/\b(homework|assignment|problem set|pset|lab|paper|essay|report|worksheet|hw)\b/.test(s))
      return "assignment";
    return null;
  }

  /* Strip the date/weight/scaffolding out of a schedule line to
     leave a human title. Falls back to the keyword itself. */
  function cleanItemTitle(line, dates) {
    var t = " " + line + " ";
    (dates || []).forEach(function (d) { t = t.split(d.raw).join(" "); });
    t = t.replace(/\(\s*\d+(?:\.\d+)?\s*%\s*(?:of[^)]*)?\)/gi, " ")
         .replace(/\bworth\s+\d+(?:\.\d+)?\s*%.*/i, " ")
         .replace(/\b\d+(?:\.\d+)?\s*%\s*(?:of\s+(?:the\s+)?(?:final\s+)?grade)?\b/gi, " ")
         .replace(/^\s*(?:[-*•·>]|\d+[.)])\s*/, " ")
         .replace(/\bweek\s+\d+\b/gi, " ")
         .replace(/\b(due|deadline|on|by|at|in class)\b\s*[:\-]?\s*$/i, " ")
         .replace(/\b(due|deadline)\s*[:\-]/gi, " ")
         .replace(/\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day)?\b\.?/gi, " ")
         .replace(/\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/gi, " ")
         .replace(/\(?\s*(?:date\s*)?tba\s*\)?/gi, " ")
         .replace(/[|•·]+/g, " ")
         .replace(/\s+/g, " ")
         .replace(/^[\s:;,\-–—()]+|[\s:;,\-–—()]+$/g, "")
         .trim();
    if (t.length > 120) t = t.slice(0, 120).trim();
    return t;
  }

  /* One grading component from a dateless "%" line, or null.
     Handles "Midterm 20%", "Final Exam: 30%", "Assignments — 25% of
     grade", "20% — Homework". Grade-scale lines ("A = 90–100%") and
     penalty lines are not components. */
  function gradingFromLine(line) {
    if (/\b(penal|late|deduct|per day|grade scale|letter grade|curve)\b/i.test(line))
      return null;
    if (/^\s*[A-F][+-]?\s*[:=]/i.test(line)) return null;
    var m = line.match(/^(.*?)[\s:—–\-]*\(?\s*(\d+(?:\.\d+)?)\s*%\s*\)?\s*(?:of\s+(?:the\s+)?(?:final\s+)?grade)?\s*\.?\s*$/i) ||
            line.match(/^\s*(\d+(?:\.\d+)?)\s*%\s*(?:of\s+(?:the\s+)?(?:final\s+)?grade\s*)?[:—–\-]?\s*(.+?)\s*\.?\s*$/i);
    if (!m) return null;
    var label, weight;
    if (/^\d/.test(m[1].trim()) && m[2] && !/^\d+(?:\.\d+)?$/.test(m[2].trim())) {
      weight = Number(m[1]); label = m[2];
    } else { label = m[1]; weight = Number(m[2]); }
    label = String(label || "")
      .replace(/^\s*(?:[-*•·>]|\d+[.)])\s*/, "")
      .replace(/\b(grading|breakdown|weight|component)s?\s*[:\-]/gi, " ")
      .replace(/\s+/g, " ").replace(/^[\s:;,\-–—()]+|[\s:;,\-–—()]+$/g, "")
      .trim();
    if (!label || label.length > 48 || !(weight > 0) || weight > 100)
      return null;
    if (!/[a-z]/i.test(label)) return null;
    if (/\b(due|week\s+\d|chapter)\b/i.test(label)) return null;
    return { label: label, weightPct: weight };
  }

  /* Parse a pasted syllabus. opts: {year} — year for bare dates
     (defaults to a "Fall 2026"-style term in the text, else the
     current year). Returns {courseName, instructor, items,
     grading, warnings}; courseName/instructor are null when the
     text does not state them. */
  function parseSyllabus(text, opts) {
    opts = opts || {};
    var raw = String(text || "");
    var warnings = [];
    var termMatch = raw.match(/\b(fall|autumn|spring|summer|winter)\s+(20\d{2})\b/i);
    var yearCtx = {
      year: Number(opts.year) || (termMatch ? +termMatch[2]
                                            : new Date().getFullYear()),
      term: termMatch ? (/fall|autumn/i.test(termMatch[1]) ? "fall"
                        : /spring/i.test(termMatch[1]) ? "spring" : null)
                      : null
    };

    var lines = raw.split(/\r?\n/)
      .map(function (l) { return l.replace(/\t+/g, " ").trim(); })
      .filter(Boolean);

    /* Course code/name + instructor from the header area. */
    var courseName = null, instructor = null;
    lines.slice(0, 20).forEach(function (line) {
      if (!instructor) {
        var im = line.match(/\b(?:instructor|professor|prof\.?|teacher|lecturer)\s*[:\-]\s*(.+)$/i);
        if (im) {
          instructor = im[1].split(/\s{2,}|\||;/)[0]
            .replace(/\S+@\S+/g, "").replace(/\s+/g, " ")
            .replace(/[\s,;]+$/, "").trim().slice(0, 80) || null;
        }
      }
      if (!courseName) {
        var cm = line.match(/\bcourse\s*[:\-]\s*(.+)$/i);
        if (cm && cm[1].trim().length >= 3)
          courseName = cm[1].trim().slice(0, 90);
      }
    });
    if (!courseName) {
      for (var i = 0; i < Math.min(lines.length, 20) && !courseName; i++) {
        var code = lines[i].match(/\b([A-Z]{2,5})\s?-?\s?(\d{3,4}[A-Z]?)\b/);
        if (code && !/^(fall|spring|summer|winter)$/i.test(code[1])) {
          var rest = lines[i].replace(code[0], " ")
            .replace(/\b(fall|autumn|spring|summer|winter)\s+20\d{2}\b/i, " ")
            .replace(/\s+/g, " ").replace(/^[\s:;,\-–—|]+|[\s:;,\-–—|]+$/g, "")
            .trim();
          courseName = (code[1] + " " + code[2] +
                        (rest && rest.length > 2 ? " — " + rest : ""))
            .slice(0, 90);
        }
      }
    }

    var items = [], grading = [], gradingSeen = {}, itemSeen = {};
    var invalidDates = 0;
    lines.forEach(function (line) {
      var dates = findDates(line, yearCtx);
      var valid = dates.filter(function (d) { return d.iso; });
      invalidDates += dates.length - valid.length;
      var type = classifyItem(line);
      var weightM = line.match(/(\d+(?:\.\d+)?)\s*%/);
      var weight = weightM ? Number(weightM[1]) : null;

      if (!valid.length) {
        /* One component per line, or several on one line
           ("Grading: Midterm 20%, Final 30%, Assignments 50%"). */
        var foundGrading = false;
        line.split(/[,;|]/).forEach(function (seg) {
          var g = gradingFromLine(seg.trim());
          if (g && !gradingSeen[norm(g.label)]) {
            gradingSeen[norm(g.label)] = true;
            grading.push(g);
            foundGrading = true;
          }
        });
        if (foundGrading) return;
        /* Specific numbered work with no date in the text is kept
           with dueDate null — never a guessed date. Generic section
           headers ("Exams:") are not items. */
        if (type && /\b(homework|assignment|quiz|lab|project|paper|essay|problem set|hw|reading)\s*#?\s*\d+\b/i.test(line) ||
            type && /\bdue\b/i.test(line) && line.length > 12) {
          var t0 = cleanItemTitle(line, dates);
          if (t0 && !itemSeen[norm(t0) + "|"]) {
            itemSeen[norm(t0) + "|"] = true;
            items.push({ title: t0, type: type, dueDate: null,
                         weightPct: weight });
          }
        }
        return;
      }

      if (!type && !/\b(due|deadline)\b/i.test(line)) return;
      var title = cleanItemTitle(line, dates) ||
                  (type === "exam" ? "Exam" : type === "quiz" ? "Quiz"
                   : type === "project" ? "Project"
                   : type === "reading" ? "Reading" : "Assignment");
      valid.forEach(function (d, idx) {
        var t = valid.length > 1 && !/\d\s*$/.test(title)
          ? title + " " + (idx + 1) : title;
        var k = norm(t) + "|" + d.iso;
        if (itemSeen[k]) return;
        itemSeen[k] = true;
        items.push({ title: t, type: type || "other", dueDate: d.iso,
                     weightPct: weight });
      });
    });

    items.sort(function (a, b) {
      if (!a.dueDate && !b.dueDate) return a.title.localeCompare(b.title);
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1
        : a.title.localeCompare(b.title);
    });

    if (!items.length)
      warnings.push("No dated assignments or exams found — check the paste, or add dates in the preview.");
    var undated = items.filter(function (x) { return !x.dueDate; }).length;
    if (undated)
      warnings.push(undated + " item(s) had no date in the syllabus; set one in the preview if you know it.");
    if (invalidDates)
      warnings.push(invalidDates + " date(s) in the text were not real calendar dates and were skipped.");
    if (!grading.length)
      warnings.push("No grading weights found (lines like “Midterm 20%”).");
    else {
      var sum = grading.reduce(function (a, g) { return a + g.weightPct; }, 0);
      if (Math.abs(sum - 100) > 0.5)
        warnings.push("Grading weights add to " + round1(sum) +
                      "%, not 100% — the grade simulator normalizes them.");
    }
    return { courseName: courseName, instructor: instructor,
             items: items, grading: grading, warnings: warnings };
  }

  /* Validate/cap an autopilot payload before it is persisted in the
     courses jsonb (20 KB row cap) or rendered. Unknown shapes are
     dropped, never trusted. */
  function cleanAutopilot(raw) {
    if (!raw || typeof raw !== "object") return null;
    var items = (Array.isArray(raw.items) ? raw.items : [])
      .slice(0, 120).map(function (x) {
        if (!x || !String(x.title || "").trim()) return null;
        return {
          title: String(x.title).trim().slice(0, 120),
          type: AUTOPILOT_TYPES.indexOf(x.type) !== -1 ? x.type : "other",
          dueDate: isoToMs(x.dueDate) != null ? x.dueDate : null,
          weightPct: Number(x.weightPct) > 0 && Number(x.weightPct) <= 100
            ? Number(x.weightPct) : null
        };
      }).filter(Boolean);
    var grading = (Array.isArray(raw.grading) ? raw.grading : [])
      .slice(0, 30).map(function (g) {
        if (!g || !String(g.label || "").trim() ||
            !(Number(g.weightPct) > 0) || Number(g.weightPct) > 100)
          return null;
        return { label: String(g.label).trim().slice(0, 48),
                 weightPct: Number(g.weightPct) };
      }).filter(Boolean);
    if (!items.length && !grading.length) return null;
    var out = { items: items, grading: grading };
    if (raw.instructor) out.instructor = String(raw.instructor).slice(0, 80);
    return out;
  }

  /* Merge a parsed syllabus into a semester plan (new plan object;
     input untouched). Matches an existing course by name/code,
     else appends one (3 credits default). A re-parse replaces that
     course's autopilot data, keeping credits/expected grade. */
  function mergeAutopilot(plan, parsed, opts) {
    opts = opts || {};
    plan = plan || {};
    parsed = parsed || {};
    var name = String(opts.courseLabel || parsed.courseName || "").trim() ||
               "Course";
    var clean = cleanAutopilot({
      items: parsed.items, grading: parsed.grading,
      instructor: parsed.instructor
    }) || { items: [], grading: [] };
    var courses = (plan.courses || []).map(function (c) {
      var copy = Object.assign({}, c);
      var ap = cleanAutopilot(c && c.autopilot);
      if (ap) copy.autopilot = ap; else delete copy.autopilot;
      return copy;
    });
    var nameKey = norm(name);
    var codeKey = (name.match(/\b([A-Z]{2,5})\s?-?\s?(\d{3,4}[A-Z]?)\b/) || [])
      .slice(1).join(" ").toLowerCase();
    var idx = courses.findIndex(function (c) {
      var cn = norm(c.name);
      return cn === nameKey ||
        (codeKey && cn.replace(/[^a-z0-9]/g, "")
                        .indexOf(codeKey.replace(/[^a-z0-9]/g, "")) !== -1);
    });
    if (idx === -1) {
      courses.push({ name: name, credits: 3, expectedGrade: "",
                     autopilot: clean });
    } else {
      courses[idx] = Object.assign({}, courses[idx], { autopilot: clean });
    }
    return Object.assign({}, plan, { courses: courses });
  }

  /* Every autopilot item across courses, tagged with its course,
     chronological (undated last). */
  function autopilotItems(plan) {
    var out = [];
    ((plan && plan.courses) || []).forEach(function (c) {
      var ap = cleanAutopilot(c && c.autopilot);
      if (!ap) return;
      ap.items.forEach(function (x) {
        out.push(Object.assign({}, x, { course: c.name || "" }));
      });
    });
    return out.sort(function (a, b) {
      if (!a.dueDate && !b.dueDate) return a.title.localeCompare(b.title);
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1
        : a.title.localeCompare(b.title);
    });
  }

  /* Next-7-days view: overdue, one bucket per day (today..today+6),
     and counts for what sits beyond / has no date. */
  function weeklyPlan(items, todayISO) {
    var todayMs = isoToMs(todayISO);
    if (todayMs == null) {
      var now = new Date();
      todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(),
                         now.getUTCDate());
    }
    var days = [];
    for (var i = 0; i < 7; i++)
      days.push({ date: msToIso(todayMs + i * 86400000), items: [] });
    var overdue = [], upcomingCount = 0, undatedCount = 0;
    (items || []).slice().sort(function (a, b) {
      return String(a.dueDate || "9999") < String(b.dueDate || "9999") ? -1 : 1;
    }).forEach(function (x) {
      var ms = isoToMs(x && x.dueDate);
      if (ms == null) { undatedCount++; return; }
      var diff = Math.round((ms - todayMs) / 86400000);
      if (diff < 0) overdue.push(x);
      else if (diff < 7) days[diff].items.push(x);
      else upcomingCount++;
    });
    return {
      today: msToIso(todayMs), weekEnd: days[6].date,
      overdue: overdue, days: days,
      thisWeek: days.reduce(function (a, d) { return a.concat(d.items); }, []),
      upcomingCount: upcomingCount, undatedCount: undatedCount
    };
  }

  /* "What do I need on the rest to hit my target?"
     grading: [{label, weightPct}]; scoresByLabel: {label: pct}
     for completed components (case-insensitive); targetPct e.g. 90.
     Weights that do not sum to 100 are normalized, and said so. */
  function gradeSimulator(grading, scoresByLabel, targetPct) {
    var comps = (grading || []).filter(function (g) {
      return g && String(g.label || "").trim() && Number(g.weightPct) > 0;
    });
    var totalWeight = comps.reduce(function (a, g) {
      return a + Number(g.weightPct);
    }, 0);
    var scores = {};
    Object.keys(scoresByLabel || {}).forEach(function (k) {
      var v = scoresByLabel[k];
      if (v != null && v !== "" && isFinite(Number(v)))
        scores[norm(k)] = Math.max(0, Math.min(100, Number(v)));
    });
    var target = targetPct == null || targetPct === "" ||
                 !isFinite(Number(targetPct))
      ? null : Math.max(0, Math.min(100, Number(targetPct)));
    if (!comps.length || !totalWeight) {
      return { currentPct: null, earnedPct: 0, completedWeight: 0,
               remainingWeight: 100, neededAvgPct: null,
               feasibility: "no-grading", feasibilityLabel:
                 "Add grading weights to simulate.",
               totalWeight: 0, normalized: false,
               note: "No grading components yet." };
    }
    var earnedRaw = 0, completedRaw = 0;
    comps.forEach(function (g) {
      var s = scores[norm(g.label)];
      if (s != null) {
        earnedRaw += s * Number(g.weightPct);
        completedRaw += Number(g.weightPct);
      }
    });
    var normalized = Math.abs(totalWeight - 100) > 0.5;
    var earnedPct = earnedRaw / totalWeight;              /* of 100 */
    var completedWeight = completedRaw / totalWeight * 100;
    var remainingWeight = 100 - completedWeight;
    var currentPct = completedRaw ? earnedRaw / completedRaw : null;
    var needed = null, feasibility, label;
    if (target == null) {
      feasibility = "no-target";
      label = "Pick a target grade to see what you need.";
    } else if (remainingWeight <= 0.001) {
      feasibility = earnedPct >= target ? "complete-met" : "complete-missed";
      label = earnedPct >= target
        ? "Done — target reached at " + round1(earnedPct) + "%."
        : "Done — finished at " + round1(earnedPct) +
          "%, below the " + target + "% target.";
    } else {
      needed = (target - earnedPct) / remainingWeight * 100;
      if (needed <= 0) {
        feasibility = "already-secured";
        label = "Already secured — even 0% on the rest keeps you at " +
                round1(earnedPct) + "%.";
      } else if (needed <= 70) {
        feasibility = "comfortable";
        label = "Comfortable — average " + round1(needed) +
                "% on the rest to hit " + target + "%.";
      } else if (needed <= 85) {
        feasibility = "achievable";
        label = "Achievable — average " + round1(needed) +
                "% on the rest to hit " + target + "%.";
      } else if (needed <= 100) {
        feasibility = "challenging";
        label = "Challenging — you need " + round1(needed) +
                "% average on everything left.";
      } else {
        feasibility = "infeasible";
        label = "Not reachable — even 100% on the rest tops out at " +
                round1(earnedPct + remainingWeight) + "%.";
      }
    }
    return {
      currentPct: currentPct == null ? null : round1(currentPct),
      earnedPct: round1(earnedPct),
      completedWeight: round1(completedWeight),
      remainingWeight: round1(remainingWeight),
      neededAvgPct: needed == null ? null : round1(needed),
      feasibility: feasibility, feasibilityLabel: label,
      totalWeight: round1(totalWeight), normalized: normalized,
      note: normalized
        ? "Weights add to " + round1(totalWeight) +
          "%, so they were normalized to 100%."
        : "Weights add to 100%."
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
      if (q && !textMatchesQuery(q, [c.title, c.subject, c.description]
        .concat(c.prerequisites || []).join(" "))) return false;
      if (filters.subject && !textMatchesQuery(filters.subject, c.subject)) return false;
      if (filters.level && norm(c.level) !== norm(filters.level)) return false;
      if (filters.majorId && (c.majorIds || []).indexOf(filters.majorId) === -1) return false;
      return true;
    });
  }

  /* ---- v1.6: same-college course marketplace ---- */

  /* Help a scholar may honestly sell. There is deliberately no
     'completed_assignment' or 'exam_answers' type — mirrors the
     listing_type check constraint in migration 9. */
  var MARKETPLACE_TYPES = ["tutoring", "tutoring_pack", "notes",
    "study_guide", "practice_pack", "project_help", "essay_feedback",
    "resume_review", "career_prep", "language_practice", "translation",
    "music_lessons", "art_lessons", "creative_services",
    "event_services", "moving_help", "research_help",
    "used_book", "materials", "dorm_stuff", "furniture",
    "bike_scooter", "regalia", "free_giveaway"];
  /* v1.9 category taxonomy (docs/MARKETPLACE.md): Learn / Services /
     Stuff. Mirrors the DB trigger derivation — category is never
     client-chosen. Excluded by construction: completed assignments,
     exam answers, meal-swipe resale, scalping, policy violations. */
  var MARKETPLACE_CATEGORIES = {
    learn: ["tutoring", "tutoring_pack", "notes", "study_guide",
      "practice_pack", "project_help", "essay_feedback"],
    services: ["resume_review", "career_prep", "language_practice",
      "translation", "music_lessons", "art_lessons",
      "creative_services", "event_services", "moving_help",
      "research_help"],
    stuff: ["used_book", "materials", "dorm_stuff", "furniture",
      "bike_scooter", "regalia", "free_giveaway"]
  };
  function marketplaceCategory(type) {
    var t = norm(type);
    for (var cat in MARKETPLACE_CATEGORIES)
      if (MARKETPLACE_CATEGORIES[cat].indexOf(t) !== -1) return cat;
    return "";
  }
  function marketplaceCategoryCounts(listings) {
    var counts = { learn: 0, services: 0, stuff: 0, free: 0, total: 0 };
    (listings || []).forEach(function (l) {
      var cat = l.category || marketplaceCategory(l.listing_type);
      if (counts[cat] != null) counts[cat]++;
      if (!Number(l.price_cents)) counts.free++;
      counts.total++;
    });
    return counts;
  }
  var MARKETPLACE_FORMATS = ["online", "on_campus", "both"];
  var MARKETPLACE_MAX_PRICE_CENTS = 50000;

  /* Published commission split for one sale: platform keeps
     PLATFORM_FEE_RATE (10%), rounded to the nearest cent; the seller
     keeps the rest, so gross = platform + seller always. Invalid or
     negative prices count as free (0). Mirrors the per-request
     rounding in my_marketplace_earnings() (migration 9). */
  function commissionSplit(priceCents, profile) {
    var gross = Math.round(Number(priceCents));
    if (!isFinite(gross) || gross < 0) gross = 0;
    var platform = Math.round(gross * feeRateForPlan(profile));
    return { gross: gross, platform: platform, seller: gross - platform };
  }

  /* Validate a sell-form submission before it reaches the API.
     Input (camelCase; snake_case aliases accepted): {college,
     courseCode, subject, title, description, listingType, priceCents,
     format, ownWorkAttested, integrityAttested}. Both attestations
     are required here AND by DB check constraint; banned listing
     types (completed assignments, exam answers, anything outside
     MARKETPLACE_TYPES) are rejected with the integrity message.
     Returns {ok, errors} keyed by camelCase field, like the other
     validators. */
  function validateMarketplaceListing(input) {
    input = input || {};
    var errors = {};
    var courseCode = input.courseCode != null ? input.courseCode
                                              : input.course_code;
    var listingType = input.listingType != null ? input.listingType
                                                : input.listing_type;
    var priceCents = input.priceCents != null ? input.priceCents
                                              : input.price_cents;
    var ownWork = input.ownWorkAttested != null ? input.ownWorkAttested
                                                : input.own_work_attested;
    var integrity = input.integrityAttested != null
      ? input.integrityAttested : input.integrity_attested;

    if (!String(input.college || "").trim())
      errors.college = "Name your college — listings are for your own campus.";
    else if (String(input.college).trim().length > 160)
      errors.college = "College name is too long (160 max).";
    if (courseCode != null && String(courseCode).trim().length > 40)
      errors.courseCode = "Course code is too long (40 max).";
    if (!String(input.subject || "").trim())
      errors.subject = "Pick a subject.";
    else if (String(input.subject).trim().length > 80)
      errors.subject = "Subject is too long (80 max).";
    if (!String(input.title || "").trim())
      errors.title = "Give your listing a short title.";
    else if (String(input.title).trim().length > 160)
      errors.title = "Title is too long (160 max).";
    if (!String(input.description || "").trim())
      errors.description = "Describe the help you are offering.";
    else if (String(input.description).trim().length > 2000)
      errors.description = "Description is too long (2000 max).";
    if (MARKETPLACE_TYPES.indexOf(norm(listingType)) === -1)
      errors.listingType =
        "Choose a Learn, Services, or Stuff category from the list. " +
        "Completed assignments and exam answers cannot be sold here.";
    var price = Number(priceCents);
    if (typeof priceCents !== "number" ||
        !isFinite(price) || Math.round(price) !== price ||
        price < 0 || price > MARKETPLACE_MAX_PRICE_CENTS)
      errors.priceCents = "Price must be between $0 (free) and $500.";
    var packSessions = input.packSessions != null ? input.packSessions
                                                  : input.pack_sessions;
    if (packSessions != null && packSessions !== "" &&
        (norm(listingType) !== "tutoring_pack" ||
         !isFinite(Number(packSessions)) ||
         Math.round(Number(packSessions)) !== Number(packSessions) ||
         Number(packSessions) < 2 || Number(packSessions) > 20))
      errors.packSessions =
        "Session packs are tutoring bundles of 2–20 sessions.";
    if (norm(listingType) === "free_giveaway" && Number(priceCents) !== 0)
      errors.priceCents = "Free giveaways are always $0 — that is the point of passing it on.";
    if (input.format != null && input.format !== "" &&
        MARKETPLACE_FORMATS.indexOf(norm(input.format)) === -1)
      errors.format = "Choose online, on campus, or both.";
    if (!ownWork)
      errors.ownWorkAttested =
        "Confirm this is your own work and you have the right to share it.";
    if (!integrity)
      errors.integrityAttested =
        "Confirm you will not complete assignments or share exam answers " +
        "for buyers — help them learn, never do the work for them.";
    if (containsContactInfo(input.title) ||
        containsContactInfo(input.description))
      errors.description =
        "Remove contact details (email addresses) — requests stay inside ClassCircle.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* Same-college listings first (the marketplace promise), then
     cheapest first, then newest. myCollege may be empty (guest /
     no college set): then it is plain price order. Input array is
     not mutated. */
  function marketplaceSort(listings, myCollege) {
    var mine = norm(myCollege);
    return (listings || []).slice().sort(function (a, b) {
      var aSame = mine && norm(a && a.college) === mine ? 0 : 1;
      var bSame = mine && norm(b && b.college) === mine ? 0 : 1;
      if (aSame !== bSame) return aSame - bSame;
      var pa = Number(a && (a.price_cents != null ? a.price_cents
                                                  : a.priceCents)) || 0;
      var pb = Number(b && (b.price_cents != null ? b.price_cents
                                                  : b.priceCents)) || 0;
      if (pa !== pb) return pa - pb;
      return String((b && b.created_at) || "")
        .localeCompare(String((a && a.created_at) || ""));
    });
  }

  /* "$20.00" / "Free" — formatMoney with the marketplace zero case. */
  function formatPrice(cents) {
    var value = Math.round(Number(cents));
    if (!isFinite(value) || value <= 0) return "Free";
    return formatMoney(value);
  }

  /* ---- v1.8: dynamic content freshness + social circle + plan matrix ---- */

  /* Human freshness label for a dataset row/page. Input:
     {source, cycleYear|cycle_year, verifiedAt|verified_at, updatedAt}.
     Never claims verification that did not happen. */
  function freshnessLabel(meta) {
    meta = meta || {};
    var cycle = meta.cycleYear || meta.cycle_year || "";
    var verified = meta.verifiedAt || meta.verified_at || "";
    var source = meta.source || "";
    var parts = [];
    if (cycle) parts.push(cycle + " cycle");
    if (verified) parts.push("last verified " + String(verified).slice(0, 10));
    else parts.push("curated bands — verify on the official site");
    if (source) parts.push(source);
    return parts.join(" · ");
  }

  var CIRCLE_KINDS = ["college", "major", "course", "year", "interest"];
  var CIRCLE_POST_KINDS = ["post", "question", "win", "resource"];
  function validateCircle(input) {
    input = input || {}; var errors = {};
    if (!String(input.name || "").trim()) errors.name = "Name your circle.";
    else if (String(input.name).trim().length > 120) errors.name = "Name is too long (120 max).";
    if (CIRCLE_KINDS.indexOf(norm(input.kind)) === -1)
      errors.kind = "Choose college, major, course, class year, or interest.";
    if (containsContactInfo(input.name) || containsContactInfo(input.description))
      errors.description = "Remove contact details — circles stay inside ClassCircle.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function circleSlug(name) {
    return norm(name).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100)
      || "circle";
  }
  function validateCirclePost(input) {
    input = input || {}; var errors = {};
    if (CIRCLE_POST_KINDS.indexOf(norm(input.kind || "post")) === -1)
      errors.kind = "Choose post, question, win, or resource.";
    if (!String(input.body || "").trim()) errors.body = "Write something first.";
    else if (String(input.body).trim().length > 3000) errors.body = "Post is too long (3000 max).";
    if (containsContactInfo(input.body) || containsContactInfo(input.title))
      errors.body = "Remove contact details — keep it in the circle.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function validateHelpRequest(input) {
    input = input || {}; var errors = {};
    if (["ask", "offer"].indexOf(norm(input.kind)) === -1)
      errors.kind = "Choose ask or offer.";
    if (!String(input.subject || "").trim()) errors.subject = "Pick a subject.";
    if (!String(input.title || "").trim()) errors.title = "Give it a short title.";
    else if (String(input.title).trim().length > 160) errors.title = "Title is too long (160 max).";
    if (containsContactInfo(input.title) || containsContactInfo(input.body))
      errors.body = "Remove contact details — help stays inside ClassCircle.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* ---------- Study Rooms by course + exam date (v1.15) ----------
     A study room is a member-only course circle anchored to one
     exam date. It reuses the circles table (kind "course") with a
     structured topic, so the existing minors gates, member-only
     feed and report auto-hide apply unchanged — no new contact
     surface, no open DMs. Topic format:
       study-room|<COURSE CODE>|<YYYY-MM-DD>
     Pure helpers only; the UI in app.js owns rendering. */
  function normalizeCourseCode(s) {
    return String(s || "").trim().toUpperCase()
      .replace(/[^A-Z0-9 ]+/g, " ").replace(/\s+/g, " ").trim()
      .slice(0, 24);
  }
  function isValidDateStr(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ""))) return false;
    var t = new Date(s + "T00:00:00Z");
    return !isNaN(t.getTime()) && t.toISOString().slice(0, 10) === s;
  }
  function studyRoomTopic(course, examDate) {
    return "study-room|" + normalizeCourseCode(course) + "|" +
      String(examDate || "").slice(0, 10);
  }
  /* Parse a circle row into a study room, or null when it is not
     one. Returns the circle fields plus {course, examDate}. */
  function parseStudyRoom(circle) {
    if (!circle || norm(circle.kind) !== "course") return null;
    var parts = String(circle.topic || "").split("|");
    if (parts.length !== 3 || parts[0] !== "study-room") return null;
    var course = normalizeCourseCode(parts[1]);
    if (!course || !isValidDateStr(parts[2])) return null;
    var room = {};
    Object.keys(circle).forEach(function (k) { room[k] = circle[k]; });
    room.course = course;
    room.examDate = parts[2];
    return room;
  }
  function studyRoomName(course, examDate) {
    return normalizeCourseCode(course) + " study room · exam " +
      String(examDate || "").slice(0, 10);
  }
  function daysUntilExam(examDate, today) {
    if (!isValidDateStr(examDate)) return null;
    var t = today && isValidDateStr(String(today).slice(0, 10))
      ? String(today).slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    return Math.round((new Date(examDate + "T00:00:00Z") -
      new Date(t + "T00:00:00Z")) / 86400000);
  }
  function validateStudyRoom(input, today) {
    input = input || {}; var errors = {};
    var course = normalizeCourseCode(input.course);
    if (!course) errors.course = "Add your course, like MATH 151.";
    else if (!/[A-Z]/.test(course) || !/[0-9]/.test(course))
      errors.course = "Use the course code, like MATH 151 or BIOL 1108.";
    if (!isValidDateStr(String(input.examDate || "").slice(0, 10)))
      errors.examDate = "Pick the exam date.";
    else if (daysUntilExam(input.examDate, today) < 0)
      errors.examDate = "That exam date has passed — pick the next one.";
    else if (daysUntilExam(input.examDate, today) > 366)
      errors.examDate = "That date is over a year away — check it.";
    if (containsContactInfo(input.course) ||
        containsContactInfo(input.college) ||
        containsContactInfo(input.description))
      errors.description = "Remove contact details — rooms stay inside ClassCircle.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Same course + exam date + college = same room. College compare
     is case/space-insensitive; a room with no college only
     duplicates another room with no college. */
  function findDuplicateStudyRoom(circles, input) {
    input = input || {};
    var course = normalizeCourseCode(input.course);
    var date = String(input.examDate || "").slice(0, 10);
    var college = norm(input.college);
    var found = null;
    (circles || []).forEach(function (c) {
      if (found) return;
      var room = parseStudyRoom(c);
      if (room && room.course === course && room.examDate === date &&
          norm(room.college) === college) found = room;
    });
    return found;
  }
  /* Upcoming rooms first (soonest exam), then past rooms (most
     recent first). Non-room circles are dropped. */
  function sortStudyRooms(circles, today) {
    return (circles || []).map(parseStudyRoom).filter(Boolean)
      .sort(function (a, b) {
        var da = daysUntilExam(a.examDate, today);
        var db = daysUntilExam(b.examDate, today);
        if ((da < 0) !== (db < 0)) return da < 0 ? 1 : -1;
        if (da !== db) return da < 0 ? db - da : da - db;
        return (b.member_count || 0) - (a.member_count || 0);
      });
  }
  function filterStudyRooms(rooms, query) {
    var q = norm(query);
    if (!q) return (rooms || []).slice();
    return (rooms || []).filter(function (r) {
      return norm(r.course + " " + (r.college || "") + " " +
        (r.name || "")).indexOf(q) !== -1;
    });
  }
  /* A plain plan for the days left — small, honest steps, never a
     promise about grades. Phases shrink as the exam nears; the
     last evening is rest, not cramming. */
  function studyRoomPlan(examDate, today) {
    var days = daysUntilExam(examDate, today);
    if (days === null) return null;
    if (days < 0) return { daysLeft: days, phase: "past",
      headline: "This exam has passed.",
      steps: ["Thank your room, share what helped, and start a room " +
              "for the next exam when you are ready."] };
    if (days === 0) return { daysLeft: 0, phase: "exam-day",
      headline: "Exam day. You have done the work.",
      steps: ["Skim your one-page summary once, calmly.",
              "Eat, hydrate, and arrive a little early.",
              "Afterwards, post one win in the room — however small."] };
    if (days === 1) return { daysLeft: 1, phase: "final",
      headline: "Tomorrow is the exam. Light and steady today.",
      steps: ["One timed practice set, then check answers together.",
              "Teach-back: each person explains one hard topic aloud.",
              "Stop by early evening. Sleep is part of the plan."] };
    if (days <= 7) return { daysLeft: days, phase: "final-week",
      headline: days + " days left — practice beats re-reading now.",
      steps: ["Daily timed practice from past questions, in the room.",
              "Keep a shared list of topics that still feel shaky.",
              "Two teach-back sessions before the final evening."] };
    if (days <= 21) return { daysLeft: days, phase: "building",
      headline: days + " days left — build the habit together.",
      steps: ["Meet twice a week; end each session with 5 practice questions.",
              "Split the syllabus: each member owns one topic to teach.",
              "Post questions in the room as they come up, not the night before."] };
    return { daysLeft: days, phase: "early",
      headline: days + " days left — plenty of runway, use it gently.",
      steps: ["One session a week to stay ahead of lectures.",
              "Collect past questions and resources in the room early.",
              "Check in weekly: what is clear, what is not."] };
  }

  /* Study streak from check-in days (YYYY-MM-DD strings or {day} rows).
     Returns {current, longest, totalDays, totalMinutes, checkedInToday}.
     `today` injectable for tests. A streak ending yesterday still counts
     as current (today not over yet). */
  function studyStreak(checkins, today) {
    var days = {}, minutes = 0;
    (checkins || []).forEach(function (c) {
      var d = typeof c === "string" ? c : (c && c.day);
      if (!d) return;
      d = String(d).slice(0, 10);
      if (!days[d]) { days[d] = true; minutes += Number(c && c.minutes) || 0; }
    });
    var list = Object.keys(days).sort();
    function shift(dateStr, delta) {
      var t = new Date(dateStr + "T00:00:00Z").getTime() + delta * 86400000;
      return new Date(t).toISOString().slice(0, 10);
    }
    var longest = 0, run = 0, prev = null;
    list.forEach(function (d) {
      run = (prev && shift(prev, 1) === d) ? run + 1 : 1;
      if (run > longest) longest = run;
      prev = d;
    });
    var todayStr = today ? String(today).slice(0, 10)
                         : new Date().toISOString().slice(0, 10);
    var current = 0, cursor = days[todayStr] ? todayStr
      : (days[shift(todayStr, -1)] ? shift(todayStr, -1) : null);
    while (cursor && days[cursor]) { current++; cursor = shift(cursor, -1); }
    return { current: current, longest: longest, totalDays: list.length,
             totalMinutes: minutes, checkedInToday: !!days[todayStr] };
  }

  /* Circle challenge progress: personal/circle progress only, opt-in,
     no public ranking of individuals. */
  function challengeProgress(value, goal) {
    var v = Math.max(0, Number(value) || 0), g = Math.max(1, Number(goal) || 1);
    return { value: v, goal: g, pct: Math.min(100, Math.round(v / g * 100)),
             done: v >= g };
  }

  /* The single source of truth for Free vs Pro (v1.8 clarity review).
     Every row: feature, free, pro, and `gate` naming the real
     enforcement (or "label" when it is identity-only). A feature may
     not be tagged Pro in the UI unless it appears here with a gate. */
  var FEATURE_MATRIX = [
    { group: "Belong", feature: "Circles, feed, help board, kudos, streaks",
      free: "Full access", pro: "Full access", gate: "none — belonging is never paywalled" },
    { group: "Belong", feature: "Community (activity feed, events, mentorship, studying now, Q&A)",
      free: "Full access — belonging is never paywalled", pro: "Full access", gate: "none" },
    { group: "Belong", feature: "Buddy matching",
      free: "Matching + requests", pro: "Same-course priority + unlimited AI match explanations",
      gate: "AI daily cap" },
    { group: "Learn", feature: "Colleges, courses, majors, professions, lecturers",
      free: "Full inventory + freshness labels", pro: "Full inventory + freshness labels",
      gate: "none — inventory is free" },
    { group: "Learn", feature: "Academic Hub (assignments, timetable, grades, attendance, topics)",
      free: "Full access — your own records are never paywalled",
      pro: "Full access", gate: "none" },
    { group: "Learn", feature: "Study Buddy (quizzes, flashcards, practice tests, revision planner)",
      free: "Full manual + rule-based tools; AI generation within the daily AI cap",
      pro: "Same tools, 100 AI requests/day", gate: "AI daily cap" },
    { group: "Learn", feature: "Past questions",
      free: "Browse + basic practice", pro: "Analytics + AI practice generation",
      gate: "AI daily cap" },
    { group: "Learn", feature: "Semester planner + Autopilot parser",
      free: "Planner + smart parser", pro: "AI syllabus parsing", gate: "AI daily cap" },
    { group: "Apply", feature: "Application tracker",
      free: "Up to 5 colleges", pro: "Unlimited colleges + larger document vault",
      gate: "DB trigger free_plan_application_limit" },
    { group: "Learn", feature: "Focus & Productivity (habits, planner, challenges, analytics)",
      free: "Full access — focus tools are never paywalled",
      pro: "Full access", gate: "none" },
    { group: "Apply", feature: "Admissions extras (scholarships, net-price calculator, interview prep, resume, recommenders, aid comparison)",
      free: "Full access — your own applications are never paywalled",
      pro: "Full access", gate: "none" },
    { group: "Learn", feature: "Course & career discovery (assessment, mapping, roadmaps, certifications)",
      free: "Full access — guidance is never paywalled", pro: "Full access",
      gate: "none" },
    { group: "Learn", feature: "Books & Resources (textbook/ISBN search, reading lists, open resources, shelf, shared notes, reviews)",
      free: "Full access — your books and reading are never paywalled", pro: "Full access",
      gate: "none" },
    { group: "Learn", feature: "Career & Future (portfolio, internship tracker, mock interviews, LinkedIn, alumni mentors)",
      free: "Full access — your career is never paywalled", pro: "Full access",
      gate: "none" },
    { group: "Apply", feature: "Deadline reminders",
      free: "In-app reminder center (assignments, exams, sessions, deadlines, habits)",
      pro: "Email/push reminders as they ship — preferences saved, not sending yet",
      gate: "plan check at send time (future)" },
    { group: "AI", feature: "Circle AI advisor + coaches",
      free: "10 requests/day", pro: "100 requests/day + deep essay reviews",
      gate: "record_ai_usage plan cap" },
    { group: "Learn", feature: "Tutors & mentors (availability, booking, group sessions, verified credentials)",
      free: "Full access — booking and safety are never paywalled", pro: "Full access",
      gate: "none" },
    { group: "Earn", feature: "Tutor + marketplace selling (incl. pass-it-on)",
      free: "Sell, keep 90% (10% fee); free giveaways always $0 fee",
      pro: "Sell, keep 95% (5% fee)", gate: "earnings ledger fee by plan" },
    { group: "Earn", feature: "Marketplace extras (rentals, roommates, accommodation, student deals)",
      free: "Full access — safety gates are never paywalled; roommate/accommodation adults-only",
      pro: "Full access", gate: "none — adults-only + verified-poster gates in DB" },
    { group: "Earn", feature: "Seller analytics (views, requests, conversion)",
      free: "Earnings ledger totals", pro: "Per-listing views/requests/conversion from real events",
      gate: "my_seller_analytics plan check in DB" },
    { group: "Identity", feature: "Pro badge + priority support",
      free: "—", pro: "Included", gate: "label" },
    { group: "Belong", feature: "Wellbeing & Support (mood, journal, breathing, sleep, counseling directory, peer circles)",
      free: "Full access — wellbeing is never paywalled; crisis resources always visible",
      pro: "Full access", gate: "none — never paywalled" },
    { group: "AI", feature: "Intelligence layer (journey profile, consent toggles, recommendations with reasons, progress coach, data export)",
      free: "Full access — your data and consent controls are never paywalled; no data sale, no ad profiling",
      pro: "Full access", gate: "none — consent-gated, never paywalled" },
    { group: "Safety", feature: "Minors protections, moderation, reporting",
      free: "Always", pro: "Always — Pro never buys safety", gate: "none — never paywalled" }
  ];
  function proFeature(featureName) {
    var n = norm(featureName);
    for (var i = 0; i < FEATURE_MATRIX.length; i++)
      if (norm(FEATURE_MATRIX[i].feature) === n) return FEATURE_MATRIX[i];
    return null;
  }


  /* ---- v1.10: guided Apply journey (plain language, one next step) ---- */
  var APPLICATION_STATUS_LABELS = {
    researching: "Not started", drafting: "In progress",
    ready: "Ready to submit", submitted: "Submitted", decision: "Decision in"
  };
  var COMPONENT_STATUS_LABELS = {
    todo: "Not started", drafting: "Working on it", ready: "Ready",
    submitted: "Sent", waived: "Not needed"
  };
  function applicationStatusLabel(status) {
    return APPLICATION_STATUS_LABELS[norm(status)] || "Not started";
  }
  function componentStatusLabel(status) {
    return COMPONENT_STATUS_LABELS[norm(status)] || "Not started";
  }
  function plainRound(round) {
    return { regular: "Regular decision", early: "Early", ea: "Early Action",
      ed: "Early Decision", rea: "Restrictive Early Action",
      rolling: "Rolling admissions", transfer: "Transfer" }[norm(round)] || "Regular decision";
  }
  function allComponents(apps, components) {
    var fromApps = (apps || []).reduce(function (all, a) {
      return all.concat((a.components || []).map(function (c) {
        return Object.assign({}, c, { application_id: c.application_id || a.id || a.college_name,
          college_name: c.college_name || a.college_name });
      }));
    }, []);
    var names = {};
    (apps || []).forEach(function (a) { names[a.id] = a.college_name; });
    return fromApps.concat((components || []).map(function (c) {
      return Object.assign({}, c, { college_name: c.college_name || names[c.application_id] || "" });
    }));
  }
  /* Journey stages a family understands: list -> essays -> submitted -> decisions. */
  function applicationJourney(apps, components) {
    apps = apps || [];
    var comps = allComponents(apps, components);
    var essayDone = comps.some(function (c) {
      return /essay|supplement/.test(norm(c.kind)) &&
        ["ready", "submitted"].indexOf(norm(c.status)) !== -1;
    }) || apps.some(function (a) {
      return ["ready", "submitted", "decision"].indexOf(norm(a.status)) !== -1;
    });
    var stages = [
      { id: "list", label: "List built", done: apps.length > 0 },
      { id: "essays", label: "Essays underway", done: essayDone },
      { id: "submitted", label: "Applications sent", done: apps.some(function (a) {
          return ["submitted", "decision"].indexOf(norm(a.status)) !== -1; }) },
      { id: "decisions", label: "Decisions in", done: apps.some(function (a) {
          return norm(a.status) === "decision"; }) }
    ];
    var done = stages.filter(function (x) { return x.done; }).length;
    return { stages: stages, percent: Math.round(done / stages.length * 100),
      current: (stages.filter(function (x) { return !x.done; })[0] || {}).id || "done" };
  }
  /* The single most useful next action, in plain words. */
  function nextApplicationStep(apps, components, today) {
    apps = apps || [];
    if (!apps.length) return { title: "Build your college list",
      detail: "Answer a few questions and get a balanced list — reach, match and safety — in one go.",
      action: "Build my list", target: "build-list" };
    var comps = allComponents(apps, components).filter(function (c) {
      return ["ready", "submitted", "waived"].indexOf(norm(c.status)) === -1;
    }).sort(function (a, b) {
      return String(a.due_date || "9999").localeCompare(String(b.due_date || "9999"));
    });
    var open = apps.filter(function (a) {
      return ["submitted", "decision"].indexOf(norm(a.status)) === -1;
    }).sort(function (a, b) {
      return String(a.deadline || "9999").localeCompare(String(b.deadline || "9999"));
    });
    if (comps.length) {
      var c = comps[0];
      var days = c.due_date ? daysUntil(c.due_date, today) : null;
      return { title: c.title + (c.college_name ? " — " + c.college_name : ""),
        detail: days == null ? "This is the next unfinished piece on your list."
          : days < 0 ? "This was due " + Math.abs(days) + " day(s) ago. Do this first."
          : days === 0 ? "Due today. Do this first."
          : "Due in " + days + " day(s). Small steps beat panic season.",
        action: "Open my colleges", target: "my-colleges", college: c.college_name || "" };
    }
    if (open.length) {
      var a = open[0];
      var d = a.deadline ? daysUntil(a.deadline, today) : null;
      return { title: "Send your " + a.college_name + " application",
        detail: d == null ? "Everything on the checklist is ready. Submit on the official portal, then mark it sent here."
          : "Deadline in " + d + " day(s). Submit on the official portal, then mark it sent here.",
        action: "Open my colleges", target: "my-colleges", college: a.college_name };
    }
    if (apps.some(function (x) { return norm(x.status) === "submitted"; }))
      return { title: "Decisions are coming — compare your offers",
        detail: "When decisions land, compare real cost (net price), not sticker price, side by side.",
        action: "Compare money", target: "money" };
    return { title: "You did it — now choose your circle",
      detail: "Compare offers, accept your place, and meet buddies at your college before day one.",
      action: "Find buddies", target: "buddies" };
  }
  function groupDeadlines(events, today) {
    var groups = { overdue: [], thisWeek: [], thisMonth: [], later: [] };
    (events || []).forEach(function (e) {
      var d = daysUntil(e.date, today);
      if (d < 0) groups.overdue.push(e);
      else if (d <= 7) groups.thisWeek.push(e);
      else if (d <= 31) groups.thisMonth.push(e);
      else groups.later.push(e);
    });
    return groups;
  }
  /* Persona doors: painful problems as clear doors, not feature names. */
  function personaDoors(persona) {
    if (persona === "college") return [
      { icon: "book-open", title: "Help with a subject", body: "Tutors and buddies from your own college.", route: "tutors" },
      { icon: "users", title: "Study together", body: "Study rooms for your course and exam date, circles and past questions.", route: "rooms" },
      { icon: "wallet", title: "Sell & earn", body: "Tutor, sell notes, pass on books — keep 90%.", route: "marketplace" },
      { icon: "calendar", title: "My semester", body: "Syllabus in, calm weekly plan out.", route: "semester" },
      { icon: "compass", title: "Career next", body: "Professions, mentors and what comes after.", route: "professions" }
    ];
    return [
      { icon: "graduation-cap", title: "Find colleges", body: "Real cost, fit and vibe — no recruiter spam.", route: "colleges" },
      { icon: "clipboard-list", title: "Build my list", body: "Reach, match and safety in one go.", route: "apply" },
      { icon: "pen-line", title: "Essays", body: "Coach feedback on your words — never ghostwriting.", route: "apply" },
      { icon: "alarm-clock", title: "Deadlines", body: "One calm list. Nothing sneaks up on you.", route: "apply" },
      { icon: "banknote", title: "Money & aid", body: "Fees, waivers, net price and FAFSA, plainly.", route: "apply" }
    ];
  }

  /* ---------- study buddies + healthy chat (v1.11) ----------
     Buddies exist to grow together: same college/course/major study
     partners, accountability and exam prep — not dating, not open
     social chat. Chat opens only after a mutual buddy accept, is
     text-only, study-focused, filtered, reportable and blockable.
     These pure helpers mirror migration 14 so UI and DB agree. */

  var CHAT_STARTERS = [
    "What are you studying this week? Want to set a goal together?",
    "Which topic is hardest right now? Let's break it into small steps.",
    "Want a 45-minute focus session tomorrow? Pick a topic.",
    "What exam or deadline is coming up for you?",
    "Teach me one thing you learned this week — teach-back helps us both.",
    "What is one win from this week, however small?",
    "Stuck on a problem? Share your attempt and we will work it through.",
    "Shall we check in every evening this week on our goals?"
  ];

  /* Coarse presence only: never an exact time, never for minors,
     never without opt-in. profile: {is_online_optin, last_active_at,
     is_minor} or a server bucket in profile.presence. */
  function presenceLabel(profile, now) {
    if (!profile) return null;
    if (profile.presence) {
      return { online: "Online now", today: "Active today",
               this_week: "Active this week" }[profile.presence] || null;
    }
    if (!profile.is_online_optin || profile.is_minor) return null;
    var t = Date.parse(profile.last_active_at || "");
    if (!t) return null;
    var mins = ((now ? new Date(now).getTime() : Date.now()) - t) / 60000;
    if (mins < 0) return null;
    if (mins <= 5) return "Online now";
    if (mins <= 60 * 24) return "Active today";
    if (mins <= 60 * 24 * 7) return "Active this week";
    return null;
  }
  function isOnlineNow(profile, now) {
    return presenceLabel(profile, now) === "Online now";
  }

  /* Buddy discovery filters. filters: {query, onlineOnly,
     sameCollegeOnly, subject, blockedIds, now}; me for same-college. */
  function filterBuddies(me, profiles, filters) {
    filters = filters || {};
    var blocked = {};
    (filters.blockedIds || []).forEach(function (id) { blocked[id] = 1; });
    return (profiles || []).filter(function (p) {
      if (!p || blocked[p.id]) return false;
      if (me && p.id === me.id) return false;
      if (filters.onlineOnly && !isOnlineNow(p, filters.now)) return false;
      if (filters.verifiedOnly && !p.verified_student) return false;
      if (filters.sameCollegeOnly &&
          !(me && me.school && p.school &&
            normalizeSearch(me.school) === normalizeSearch(p.school)))
        return false;
      if (filters.subject &&
          !textMatchesQuery(filters.subject,
            (p.subjects || []).join(" ") + " " + (p.major || "")))
        return false;
      if (filters.query) {
        var canonical = filters.colleges
          ? resolveCollege(filters.query, filters.colleges) : null;
        var hay = [p.display_name, p.school, p.major, p.headline, p.bio,
                   p.goals, p.level].concat(p.subjects || []).join(" ");
        if (!textMatchesQuery(filters.query, hay) &&
            !(canonical && p.school &&
              normalizeSearch(p.school) === normalizeSearch(canonical.name)))
          return false;
      }
      return true;
    });
  }

  /* Healthy-chat moderation (client mirror of the DB trigger).
     Flagged messages are HELD for review in the database: the sender
     sees "held", the recipient never sees the content. Categories:
     profanity, harassment/threats, sexual content, contact details
     (moving off-platform is how harm starts). Leetspeak and repeated
     letters are normalized first so simple evasion fails. */
  var MODERATION_TERMS = {
    profanity: ["fuck", "shit", "bitch", "bastard", "asshole", "dick",
      "pussy", "whore", "slut", "motherfucker", "bullshit", "damn you"],
    harassment: ["kill yourself", "kys", "i will kill", "i'll kill",
      "hurt you", "beat you up", "you are worthless", "you're worthless",
      "nobody likes you", "go die", "hate you", "stupid idiot",
      "shut up loser"],
    sexual: ["send nudes", "send pics of yourself", "sex chat",
      "hook up", "hookup", "are you single", "you are hot",
      "you're hot", "sexy", "porn", "onlyfans", "date me",
      "be my girlfriend", "be my boyfriend"]
  };
  function normalizeForModeration(text) {
    return String(text || "").toLowerCase()
      .replace(/[@4]/g, "a").replace(/0/g, "o").replace(/[1!|]/g, "i")
      .replace(/3/g, "e").replace(/5/g, "s").replace(/\$/g, "s")
      .replace(/[^a-z ]+/g, " ")
      .replace(/(.)\1+/g, "$1")
      .replace(/\s+/g, " ").trim();
  }
  function moderateMessage(text) {
    var raw = String(text || "");
    var reasons = [];
    if (!raw.trim()) reasons.push("empty");
    if (raw.length > 1000) reasons.push("too_long");
    if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(raw) ||
        /(\+?\d[\s().-]?){7,}\d/.test(raw) ||
        /\bhttps?:\/\//i.test(raw) ||
        /\b(whatsapp|telegram|snapchat|instagram|signal|discord)\b/i.test(raw))
      reasons.push("contact_details");
    var normText = " " + normalizeForModeration(raw) + " ";
    Object.keys(MODERATION_TERMS).forEach(function (cat) {
      var hit = MODERATION_TERMS[cat].some(function (term) {
        var t = normalizeForModeration(term);
        return normText.indexOf(" " + t + " ") !== -1 ||
          normText.indexOf(" " + t + "s ") !== -1;
      });
      if (hit) reasons.push(cat);
    });
    return { ok: reasons.length === 0, reasons: reasons };
  }

  /* Who may chat: mutual accept only, never blocked, minors need
     guardian consent and a verified-student counterpart. The DB
     enforces the same rules; this drives honest UI states. */
  function canChat(me, other, request, blockedIds) {
    if (!me || !other || !request) return { ok: false, reason: "no_request" };
    if (request.status !== "accepted")
      return { ok: false, reason: "not_accepted" };
    var pair = [String(request.from_profile), String(request.to_profile)];
    if (pair.indexOf(String(me.id)) === -1 ||
        pair.indexOf(String(other.id)) === -1)
      return { ok: false, reason: "not_participants" };
    if ((blockedIds || []).map(String).indexOf(String(other.id)) !== -1)
      return { ok: false, reason: "blocked" };
    if (me.is_minor && !me.guardian_consent)
      return { ok: false, reason: "guardian_consent_needed" };
    if (other.is_minor && !other.guardian_consent)
      return { ok: false, reason: "guardian_consent_needed" };
    if (me.is_minor && !other.verified_student)
      return { ok: false, reason: "counterpart_not_verified" };
    if (other.is_minor && !me.verified_student)
      return { ok: false, reason: "counterpart_not_verified" };
    return { ok: true, reason: null };
  }

  function validateStudySession(input, now) {
    input = input || {};
    var errors = {};
    if (!String(input.topic || "").trim()) errors.topic = "Add a topic.";
    if (String(input.topic || "").length > 160)
      errors.topic = "Topic is too long (160 characters max).";
    var t = Date.parse(input.startsAt || input.starts_at || "");
    if (!t) errors.startsAt = "Pick a date and time.";
    else if (t < (now ? new Date(now).getTime() : Date.now()) - 60000)
      errors.startsAt = "Pick a time in the future.";
    var mins = Number(input.minutes || 45);
    if (!(mins >= 15 && mins <= 240))
      errors.minutes = "Sessions run 15 to 240 minutes.";
    if (input.topic && !moderateMessage(input.topic).ok)
      errors.topic = "Keep the topic study-focused and kind.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* Pair progress, visible to the pair: sessions done/upcoming and
     the shared goal they set together. */
  function pairProgress(sessions, now) {
    var t = now ? new Date(now).getTime() : Date.now();
    var list = sessions || [];
    var done = list.filter(function (s) { return s.status === "completed"; });
    var upcoming = list.filter(function (s) {
      return s.status === "accepted" &&
        Date.parse(s.starts_at || "") >= t;
    }).sort(function (a, b) {
      return String(a.starts_at).localeCompare(String(b.starts_at)); });
    var proposed = list.filter(function (s) { return s.status === "proposed"; });
    var goal = null;
    list.forEach(function (s) { if (s.shared_goal) goal = s.shared_goal; });
    return { completed: done.length,
             minutesStudied: done.reduce(function (a, s) {
               return a + (Number(s.minutes) || 0); }, 0),
             upcoming: upcoming[0] || null,
             proposedCount: proposed.length, sharedGoal: goal };
  }

  /* ---- v1.23: College/Admissions extras (pillar 7 complete) ----
     Scholarship search + eligibility matching, tuition/net-price
     calculator, interview prep, resume builder, recommendation
     tracker and financial-aid comparison. Honest rules throughout:
     scholarship amounts/deadlines are typical labels from the
     curated dataset (data/scholarships.json) — verify on the
     official site; net-price figures are band-based estimates,
     never offers; aid comparison uses only numbers the student
     typed from their own offer letters. Income band is optional
     and stays on the student's device (never sent to the server). */

  var SCHOLARSHIP_LEVELS = [
    { id: "high_school", label: "High school senior" },
    { id: "college", label: "College student" },
    { id: "transfer", label: "Transfer student" },
    { id: "graduate", label: "Graduate student" }
  ];
  var SCHOLARSHIP_BASES = [
    { id: "need", label: "Need-based" },
    { id: "merit", label: "Merit-based" },
    { id: "both", label: "Need + merit" }
  ];
  /* Optional, coarse, device-only. factor scales the college
     net-price band midpoint/range for the estimate; it is a
     planning assumption, stated in the UI, not an aid formula. */
  var INCOME_BANDS = [
    { id: "under_30k", label: "Under $30k", factor: 0.5 },
    { id: "30_60k", label: "$30k–$60k", factor: 0.7 },
    { id: "60_100k", label: "$60k–$100k", factor: 0.9 },
    { id: "100_150k", label: "$100k–$150k", factor: 1.1 },
    { id: "over_150k", label: "Over $150k", factor: 1.35 }
  ];
  function incomeBand(id) {
    return INCOME_BANDS.filter(function (b) { return b.id === id; })[0] ||
      null;
  }
  var SAVED_SCHOLARSHIP_STATUSES = [
    { id: "saved", label: "Saved" },
    { id: "applying", label: "Applying" },
    { id: "submitted", label: "Submitted" },
    { id: "awarded", label: "Awarded" },
    { id: "not_awarded", label: "Not awarded" }
  ];
  function savedScholarshipStatusLabel(status) {
    var hit = SAVED_SCHOLARSHIP_STATUSES.filter(function (s) {
      return s.id === norm(status); })[0];
    return hit ? hit.label : "Saved";
  }

  function scholarshipStates(s) {
    return (s && s.states && s.states.length) ? s.states : ["any"];
  }
  function scholarshipMajors(s) {
    return (s && s.majors && s.majors.length) ? s.majors : ["any"];
  }
  /* Hard filters for the search page. Empty filter = no constraint.
     state: a state program matches only its state; national ("any")
     programs always match. firstGenOnly keeps first-gen-focus
     programs. */
  function filterScholarships(list, filters) {
    filters = filters || {};
    var q = norm(filters.query);
    return (list || []).filter(function (s) {
      if (q && !textMatchesQuery(q,
          [s.name, s.sponsor, s.summary].join(" "))) return false;
      if (filters.level &&
          (s.levels || []).indexOf(filters.level) === -1) return false;
      if (filters.state) {
        var states = scholarshipStates(s);
        if (states.indexOf("any") === -1 &&
            states.indexOf(String(filters.state).toUpperCase()) === -1)
          return false;
      }
      if (filters.major) {
        var majors = scholarshipMajors(s);
        if (majors.indexOf("any") === -1 &&
            !overlap([filters.major], majors).length) return false;
      }
      if (filters.basis && norm(s.basis) !== norm(filters.basis) &&
          !(filters.basis !== "both" && norm(s.basis) === "both"))
        return false;
      if (filters.firstGenOnly && norm(s.firstGen) !== "preferred")
        return false;
      return true;
    });
  }

  /* Eligibility matching from the student's own profile inputs:
     {level, gpa, state, major, firstGen, incomeBand}. Returns
     {score, fit: likely|check|unlikely, reasons, blockers}.
     "likely" means nothing known rules them out — it is never a
     promise of an award. Unknown inputs are named as checks, not
     silently assumed. */
  function scholarshipMatch(profile, s) {
    profile = profile || {}; s = s || {};
    var reasons = [], blockers = [], score = 50;
    if (profile.level) {
      if ((s.levels || []).indexOf(profile.level) !== -1) {
        score += 15; reasons.push("Open to your level");
      } else {
        score -= 45;
        blockers.push("Not open to your level (" +
          (s.levels || []).join(", ").replace(/_/g, " ") + ")");
      }
    }
    var states = scholarshipStates(s);
    if (states.indexOf("any") !== -1) {
      score += 5; reasons.push("National program");
    } else if (profile.state) {
      if (states.indexOf(String(profile.state).toUpperCase()) !== -1) {
        score += 15; reasons.push("For " + states.join("/") +
          " residents — that is you");
      } else {
        score -= 45;
        blockers.push("Limited to " + states.join("/") + " residents");
      }
    } else {
      reasons.push("State-limited (" + states.join("/") +
        ") — add your state to check");
    }
    var majors = scholarshipMajors(s);
    if (majors.indexOf("any") !== -1) {
      score += 5; reasons.push("Open to all majors");
    } else if (profile.major) {
      if (overlap([profile.major], majors).length) {
        score += 15; reasons.push("For " + majors.join(", ") +
          " — matches your major");
      } else {
        score -= 35;
        blockers.push("For " + majors.join(", ") + " majors");
      }
    } else {
      reasons.push("Major-specific (" + majors.join(", ") +
        ") — add your major to check");
    }
    var gpa = Number(profile.gpa);
    if (s.minGpaTypical != null) {
      if (gpa > 0) {
        if (gpa >= s.minGpaTypical) {
          score += 10;
          reasons.push("Your GPA clears the typical " +
            s.minGpaTypical + " minimum");
        } else {
          score -= 30;
          blockers.push("Typical minimum GPA is " + s.minGpaTypical +
            " (verify — some programs flex)");
        }
      } else {
        reasons.push("Typical minimum GPA " + s.minGpaTypical +
          " — add your GPA to check");
      }
    }
    if (norm(s.firstGen) === "preferred") {
      if (profile.firstGen) {
        score += 12;
        reasons.push("First-generation students are a focus — that is you");
      } else {
        reasons.push("First-generation students are a focus");
      }
    }
    var band = incomeBand(profile.incomeBand);
    if (norm(s.basis) === "need" || norm(s.basis) === "both") {
      if (band && (band.id === "under_30k" || band.id === "30_60k")) {
        score += 12;
        reasons.push("Need-based — your income band is the group " +
          "these programs aim at");
      } else if (band && band.id === "over_150k" &&
                 norm(s.basis) === "need") {
        score -= 18;
        blockers.push("Need-based — higher-income families rarely " +
          "qualify; verify the income rules");
      } else if (!band) {
        reasons.push("Need-based — add an income band (stays on " +
          "this device) for a sharper match");
      } else {
        reasons.push("Need is part of the decision");
      }
    } else {
      reasons.push("Merit-based — achievement leads, income does not");
    }
    score = Math.max(0, Math.min(100, Math.round(score)));
    var fit = blockers.length && score < 45 ? "unlikely"
      : blockers.length ? "check"
      : score >= 65 ? "likely" : "check";
    return { scholarship: s, score: score, fit: fit,
             reasons: reasons, blockers: blockers };
  }
  function rankScholarships(profile, list) {
    return (list || []).map(function (s) {
      return scholarshipMatch(profile, s);
    }).sort(function (a, b) {
      return b.score - a.score ||
        String(a.scholarship.name).localeCompare(
          String(b.scholarship.name));
    });
  }
  function validateSavedScholarship(input) {
    input = input || {};
    var errors = {};
    if (!String(input.scholarship_id || input.scholarshipId || "").trim())
      errors.scholarship = "Pick a scholarship to save.";
    if (!String(input.scholarship_name || input.scholarshipName || "")
        .trim())
      errors.scholarship = "Pick a scholarship to save.";
    var status = norm(input.status || "saved");
    if (!SAVED_SCHOLARSHIP_STATUSES.some(function (s) {
          return s.id === status; }))
      errors.status = "Unknown status.";
    if (input.deadline &&
        !/^\d{4}-\d{2}-\d{2}$/.test(String(input.deadline)))
      errors.deadline = "Use a date like 2027-01-15 — the date YOU " +
        "verified on the official site.";
    if (input.official_url &&
        !/^https:\/\//i.test(String(input.official_url)))
      errors.official_url = "Official link must start with https://";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* ---- tuition / net-price calculator (estimate, not an offer) ---- */
  function moneyBandRange(value) {
    var nums = bandNumbers(value);
    if (!nums.length) return null;
    var scaled = nums.map(function (n) {
      return /k/i.test(String(value)) && n < 1000 ? n * 1000 : n;
    }).sort(function (a, b) { return a - b; });
    if (scaled.length === 1) {
      if (/\+|over|more|>/i.test(String(value)))
        return { low: scaled[0], high: Math.round(scaled[0] * 1.2) };
      if (/under|less|below|</i.test(String(value)))
        return { low: 0, high: scaled[0] };
      return { low: scaled[0], high: scaled[0] };
    }
    return { low: scaled[0], high: scaled[scaled.length - 1] };
  }
  /* Sticker tuition band vs estimated net-price range for an income
     band, from the college's curated bands. The estimate scales the
     net-price band by the income-band factor (a stated planning
     assumption) and projects four years at +3%/yr. It is guidance
     for comparing colleges — the college's own net price calculator
     and, later, the real aid offer are the truth. */
  function netPriceEstimate(college, incomeBandId, opts) {
    college = college || {}; opts = opts || {};
    var band = incomeBand(incomeBandId);
    var factor = band ? band.factor : 1;
    var sticker = moneyBandRange(college.tuitionBand);
    var net = moneyBandRange(college.netPriceBand);
    if (!net) return null;
    var estLow = Math.round(net.low * factor / 100) * 100;
    var estHigh = Math.round(net.high * factor / 100) * 100;
    var estMid = Math.round((estLow + estHigh) / 2 / 100) * 100;
    var growth = 1 + 1.03 + Math.pow(1.03, 2) + Math.pow(1.03, 3);
    return {
      collegeId: college.id || null, collegeName: college.name || "",
      stickerBandLabel: college.tuitionBand || "verify",
      stickerMid: sticker
        ? Math.round((sticker.low + sticker.high) / 2) : null,
      netBandLabel: college.netPriceBand || "verify",
      incomeBand: band ? band.id : null,
      incomeLabel: band ? band.label : "not set (band midpoint shown)",
      estNetLow: estLow, estNetHigh: estHigh, estNetMid: estMid,
      fourYearLow: Math.round(estLow * growth / 100) * 100,
      fourYearHigh: Math.round(estHigh * growth / 100) * 100,
      fourYearMid: Math.round(estMid * growth / 100) * 100,
      feeWaiver: college.feeWaiver || "varies",
      applicationFeeBand: college.applicationFeeBand || "verify",
      method: "Estimate from ClassCircle cost bands" +
        (band ? " scaled for the " + band.label + " income band" : "") +
        "; four-year total assumes +3% a year. Not an offer — run " +
        "the college's own net price calculator for your family."
    };
  }
  function compareNetPrice(colleges, incomeBandId) {
    return (colleges || []).map(function (c) {
      return netPriceEstimate(c, incomeBandId);
    }).filter(Boolean).sort(function (a, b) {
      return a.estNetMid - b.estNetMid;
    });
  }
  /* Plain fee-waiver guidance. Never a determination — the college
     and the application system decide. */
  function feeWaiverGuidance(profile, college) {
    profile = profile || {}; college = college || {};
    var out = [];
    var band = incomeBand(profile.incomeBand);
    if (band && (band.id === "under_30k" || band.id === "30_60k"))
      out.push("Your income band often qualifies for application " +
        "fee waivers — ask your counselor to confirm and submit " +
        "the waiver in Common App / Coalition / the college portal.");
    else if (!band)
      out.push("If application fees are a stretch, ask your " +
        "counselor about fee waivers — it is normal and free to ask.");
    else
      out.push("Fee waivers are usually income-based; if your " +
        "family situation changed, your counselor can still ask.");
    if (profile.firstGen)
      out.push("First-generation students: mention it when you ask " +
        "— many colleges and programs prioritize waiver help for you.");
    if (norm(college.feeWaiver) === "yes")
      out.push((college.name || "This college") +
        " commonly accepts fee waivers for eligible students (verify).");
    else if (college.name)
      out.push("Waiver policy at " + college.name +
        " varies — check its admissions page or email admissions.");
    out.push("CSS Profile (where required) is typically free for " +
      "lower-income families; FAFSA is always free — never pay to " +
      "file either.");
    return out;
  }

  /* ---- interview prep ---- */
  var INTERVIEW_CATEGORIES = [
    { id: "about_you", label: "About you" },
    { id: "why_college", label: "Why this college" },
    { id: "academics", label: "Academics & major" },
    { id: "activities", label: "Activities & community" },
    { id: "challenge", label: "Challenge & growth" },
    { id: "future", label: "Future & fit" }
  ];
  var INTERVIEW_QUESTIONS = [
    { id: "tell-about-yourself", category: "about_you", seconds: 120,
      question: "Tell me about yourself.",
      tip: "Past, present, future in about two minutes: where you come from, what you care about now, where you are heading." },
    { id: "three-words", category: "about_you", seconds: 90,
      question: "What three words would your friends use to describe you?",
      tip: "Pick words you can prove with a small story each." },
    { id: "proudest", category: "about_you", seconds: 120,
      question: "What are you most proud of, and why?",
      tip: "Choose effort over trophies; say what it cost you and what changed." },
    { id: "why-us", category: "why_college", seconds: 120,
      question: "Why do you want to attend this college?",
      tip: "Name specific programs, classes, clubs or people — things you could not say about every college." },
    { id: "contribute", category: "why_college", seconds: 90,
      question: "What will you contribute to our campus community?",
      tip: "Connect something you already do to something real on this campus." },
    { id: "visit-impression", category: "why_college", seconds: 90,
      question: "What have you learned about us that excites you?",
      tip: "Show homework: a course, a lab, a tradition, a professor's work." },
    { id: "major-why", category: "academics", seconds: 120,
      question: "Why this major? What sparked it?",
      tip: "Tell the origin story, then what you have done since to explore it." },
    { id: "favorite-class", category: "academics", seconds: 90,
      question: "Tell me about a class or book that changed how you think.",
      tip: "Be specific about the idea, not just the grade." },
    { id: "academic-challenge", category: "academics", seconds: 120,
      question: "What is the hardest academic challenge you have faced?",
      tip: "Name the struggle honestly, then the system you built to handle it." },
    { id: "activity-deep", category: "activities", seconds: 120,
      question: "Tell me about an activity that matters to you.",
      tip: "Depth beats a list: your role, a hard moment, what you learned." },
    { id: "leadership", category: "activities", seconds: 90,
      question: "Describe a time you led — or helped a team succeed without leading.",
      tip: "Small real examples beat titles." },
    { id: "community", category: "activities", seconds: 90,
      question: "How do you spend time in your community or family?",
      tip: "Work, caregiving and faith/community roles count — say them plainly." },
    { id: "failure", category: "challenge", seconds: 120,
      question: "Tell me about a time you failed or fell short.",
      tip: "Own your part, skip blaming others, land on what you do differently now." },
    { id: "disagreement", category: "challenge", seconds: 90,
      question: "How do you handle disagreement with people you work with?",
      tip: "Show listening first, then a concrete example." },
    { id: "obstacle", category: "challenge", seconds: 120,
      question: "What obstacle has shaped who you are?",
      tip: "Only share what you are comfortable sharing; focus on response, not pity." },
    { id: "ten-years", category: "future", seconds: 90,
      question: "Where do you hope to be in ten years?",
      tip: "A direction with reasons is fine — nobody expects a fixed plan." },
    { id: "questions-for-us", category: "future", seconds: 60,
      question: "What questions do you have for me?",
      tip: "Always ask two or three real questions: advising, first-year support, research access, community." },
    { id: "anything-else", category: "future", seconds: 90,
      question: "Is there anything else you want us to know?",
      tip: "One true thing your application could not show." }
  ];
  function interviewQuestions(category) {
    if (!category) return INTERVIEW_QUESTIONS.slice();
    return INTERVIEW_QUESTIONS.filter(function (q) {
      return q.category === category; });
  }
  /* Honest self-review checklist from the typed answer itself —
     structure signals only, never a score of the student. */
  function interviewSelfReview(answer, secondsUsed) {
    var text = String(answer || "").trim();
    var words = text ? text.split(/\s+/).length : 0;
    var lower = " " + text.toLowerCase() + " ";
    function has(list) {
      return list.some(function (w) { return lower.indexOf(w) !== -1; });
    }
    var checks = [
      { id: "length", label: "About 1–2 minutes spoken (roughly 130–300 words)",
        ok: words >= 90 && words <= 340,
        hint: words < 90 ? "Too short — add one concrete example."
          : words > 340 ? "Long — cut to the strongest example."
          : "Good length." },
      { id: "example", label: "A specific example or story",
        ok: has([" when ", " once ", " last year", " for example",
                 " i remember", " one time", " during "]),
        hint: "Anchor it: 'When I…' beats general claims." },
      { id: "action", label: "What YOU did (not just what happened)",
        ok: has([" i decided", " i started", " i built", " i led",
                 " i asked", " i learned", " i changed", " i joined",
                 " i created", " i helped"]),
        hint: "Use 'I' verbs so your role is clear." },
      { id: "reflection", label: "What it taught you / why it matters",
        ok: has([" taught me", " learned", " realized", " now i",
                 " because", " that is why", " it showed me"]),
        hint: "End with the lesson or the link to this college." },
      { id: "no_cliches", label: "No empty filler ('passionate', 'since I was little')",
        ok: !has(["passionate about", "since i was little",
                  "ever since i was", "dream school", "perfect fit"]),
        hint: "Replace filler with one true detail." }
    ];
    if (secondsUsed != null && Number(secondsUsed) > 0)
      checks.push({ id: "timing", label: "Finished inside the practice timer",
        ok: Number(secondsUsed) <= 150,
        hint: "Practice again aiming to land the ending before time." });
    return { words: words, checks: checks,
             ready: checks.filter(function (c) { return c.ok; }).length,
             total: checks.length };
  }
  /* College-specific prep notes from the curated college row —
     prompts to research, not claims about interview policy. */
  function collegeInterviewNotes(college) {
    college = college || {};
    var notes = [];
    var strengths = (college.strengths || college.notablePrograms || [])
      .slice(0, 3);
    if (strengths.length)
      notes.push("Be ready to talk about " + strengths.join(", ") +
        " — why they draw you, with one thing you have already done " +
        "in that direction.");
    if (college.type)
      notes.push("It is a " + String(college.type).toLowerCase() +
        (college.size ? ", " + college.size + " campus" : "") +
        " — prepare one honest sentence on why that setting fits you.");
    if (college.city)
      notes.push("Know where " + (college.name || "the college") +
        " is (" + college.city +
        (college.state ? ", " + college.state : "") +
        ") and one real thing about student life there.");
    notes.push("Check the official admissions page: many colleges " +
      "offer optional or alumni interviews, some offer none — " +
      "never assume, and missing an optional interview is rarely " +
      "held against you.");
    notes.push("Prepare your questions for them: advising, first-year " +
      "support, research/internship access, and how students like " +
      "you find community.");
    return notes;
  }
  function validateInterviewPractice(input) {
    input = input || {};
    var errors = {};
    if (!String(input.question || "").trim())
      errors.question = "Pick a question to practice.";
    if (String(input.answer || "").trim().length < 20)
      errors.answer = "Write your practice answer first (a few " +
        "sentences at least).";
    if (String(input.answer || "").length > 6000)
      errors.answer = "Answer is too long (6000 characters max).";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* ---- resume builder ---- */
  var RESUME_TEMPLATES = [
    { id: "classic", label: "Classic" },
    { id: "modern", label: "Modern" },
    { id: "compact", label: "Compact" }
  ];
  var RESUME_SECTIONS = ["education", "activities", "awards",
                         "experience", "skills"];
  function emptyResume() {
    return { name: "", headline: "", email: "", city: "",
             education: [], activities: [], awards: [],
             experience: [], skills: [] };
  }
  function cleanResume(content) {
    content = content || {};
    var out = emptyResume();
    ["name", "headline", "email", "city"].forEach(function (k) {
      out[k] = String(content[k] || "").slice(0, 160);
    });
    RESUME_SECTIONS.forEach(function (sec) {
      var rows = Array.isArray(content[sec]) ? content[sec] : [];
      out[sec] = rows.slice(0, 20).map(function (r) {
        if (sec === "skills")
          return String((r && r.title) || r || "").slice(0, 80);
        r = r || {};
        return { title: String(r.title || "").slice(0, 160),
                 org: String(r.org || "").slice(0, 160),
                 dates: String(r.dates || "").slice(0, 60),
                 detail: String(r.detail || "").slice(0, 500) };
      }).filter(function (r) {
        return sec === "skills" ? !!r : !!(r.title || r.org);
      });
    });
    return out;
  }
  function validateResume(input) {
    input = input || {};
    var errors = {};
    if (!String(input.title || "").trim())
      errors.title = "Name this version (e.g. 'College applications').";
    var template = norm(input.template || "classic");
    if (!RESUME_TEMPLATES.some(function (t) { return t.id === template; }))
      errors.template = "Pick a template.";
    var content = cleanResume(input.content);
    if (!content.name) errors.name = "Add your name.";
    if (content.email &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(content.email))
      errors.email = "That email does not look complete.";
    return { ok: Object.keys(errors).length === 0, errors: errors,
             content: content };
  }
  function resumeCompleteness(content) {
    var c = cleanResume(content);
    var parts = [
      { id: "name", label: "Name", done: !!c.name },
      { id: "headline", label: "One-line headline", done: !!c.headline },
      { id: "education", label: "Education", done: c.education.length > 0 },
      { id: "activities", label: "Activities", done: c.activities.length > 0 },
      { id: "awards", label: "Awards / honors", done: c.awards.length > 0 },
      { id: "experience", label: "Experience / work / service",
        done: c.experience.length > 0 },
      { id: "skills", label: "Skills", done: c.skills.length >= 3 }
    ];
    var done = parts.filter(function (p) { return p.done; }).length;
    return { parts: parts, done: done, total: parts.length,
             percent: Math.round(done / parts.length * 100) };
  }
  function resumePlainText(content) {
    var c = cleanResume(content);
    var lines = [c.name || "Your name"];
    if (c.headline) lines.push(c.headline);
    var contact = [c.email, c.city].filter(Boolean).join(" · ");
    if (contact) lines.push(contact);
    var titles = { education: "EDUCATION", activities: "ACTIVITIES",
                   awards: "AWARDS & HONORS",
                   experience: "EXPERIENCE", skills: "SKILLS" };
    RESUME_SECTIONS.forEach(function (sec) {
      if (!c[sec].length) return;
      lines.push("", titles[sec]);
      if (sec === "skills") { lines.push(c.skills.join(", ")); return; }
      c[sec].forEach(function (r) {
        lines.push([r.title, r.org].filter(Boolean).join(" — ") +
          (r.dates ? " (" + r.dates + ")" : ""));
        if (r.detail) lines.push("  " + r.detail);
      });
    });
    return lines.join("\n");
  }

  /* ---- recommendation tracker ---- */
  var RECOMMENDER_STATUSES = [
    { id: "to_ask", label: "To ask" },
    { id: "asked", label: "Asked" },
    { id: "agreed", label: "Agreed" },
    { id: "reminded", label: "Reminded" },
    { id: "received", label: "Received / submitted" },
    { id: "thanked", label: "Thanked" }
  ];
  function recommenderStatusLabel(status) {
    var hit = RECOMMENDER_STATUSES.filter(function (s) {
      return s.id === norm(status); })[0];
    return hit ? hit.label : "To ask";
  }
  function validateRecommender(input) {
    input = input || {};
    var errors = {};
    if (!String(input.name || "").trim())
      errors.name = "Who is writing for you?";
    var status = norm(input.status || "to_ask");
    if (!RECOMMENDER_STATUSES.some(function (s) { return s.id === status; }))
      errors.status = "Unknown status.";
    ["asked_on", "remind_on", "deadline"].forEach(function (k) {
      if (input[k] && !/^\d{4}-\d{2}-\d{2}$/.test(String(input[k])))
        errors[k] = "Use a date like 2027-01-15.";
    });
    if (input.email &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(input.email)))
      errors.email = "That email does not look complete.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* The one next step for a recommender, from status + dates.
     today: ISO day string. */
  function recommenderNextStep(rec, today) {
    rec = rec || {};
    var day = isoDay(today);
    var status = norm(rec.status || "to_ask");
    var name = rec.name || "your recommender";
    if (status === "to_ask")
      return { action: "Ask " + name + " in person if you can",
        detail: "Ask at least 3–4 weeks before the deadline; bring " +
          "your resume and a short list of what you hope they can " +
          "speak to. Always give them an easy 'no'.",
        urgency: rec.deadline && daysBetween(day, rec.deadline) <= 21
          ? "high" : "low" };
    if (status === "asked")
      return { action: "Send " + name + " the details",
        detail: "Colleges, deadlines, submission links (Common App " +
          "invite), and your resume/brag sheet — one tidy message.",
        urgency: "medium" };
    if (status === "agreed" || status === "reminded") {
      var d = rec.deadline ? daysBetween(day, rec.deadline) : null;
      if (d != null && d < 0)
        return { action: "Deadline passed — check the portal today",
          detail: "If it is missing, politely ask " + name +
            " and email admissions about a short grace period.",
          urgency: "high" };
      if (d != null && d <= 7)
        return { action: "Gentle reminder to " + name,
          detail: "Due in " + d + " day(s). Thank them, restate the " +
            "deadline and link, and offer anything they need.",
          urgency: "high" };
      return { action: "Waiting on " + name,
        detail: "One polite reminder about a week before the " +
          "deadline is enough; do not chase daily.",
        urgency: "low" };
    }
    if (status === "received")
      return { action: "Thank " + name,
        detail: "A short, specific thank-you note within a week — " +
          "and tell them your decision when it comes.",
        urgency: "medium" };
    return { action: "All done with " + name,
      detail: "Share your final college choice with them — " +
        "recommenders love hearing the ending.",
      urgency: "low" };
  }
  function thankYouNote(rec, studentName, collegeName) {
    rec = rec || {};
    var who = rec.name || "Teacher";
    var me = studentName || "Your student";
    return "Dear " + who + ",\n\n" +
      "Thank you for writing a letter of recommendation for me" +
      (collegeName ? " for " + collegeName : "") +
      ". I know your time is valuable, and I am grateful you " +
      "spoke to my work and character.\n\n" +
      "I will let you know my decision as soon as I hear. " +
      "Thank you again for believing in me.\n\n" +
      "With gratitude,\n" + me;
  }

  /* ---- financial-aid offer comparison (student-entered numbers) ---- */
  function cents(v) {
    var n = Math.round(Number(v));
    return isFinite(n) && n > 0 ? n : 0;
  }
  function validateAidOffer(input) {
    input = input || {};
    var errors = {};
    if (!String(input.college_name || input.collegeName || "").trim())
      errors.college_name = "Which college made this offer?";
    if (!(cents(input.cost_of_attendance_cents) > 0))
      errors.cost_of_attendance_cents =
        "Enter the yearly cost of attendance from the offer letter.";
    ["grants_cents", "scholarships_cents", "loans_cents",
     "work_study_cents", "other_cents"].forEach(function (k) {
      var v = Number(input[k] || 0);
      if (!isFinite(v) || v < 0) errors[k] = "Amounts cannot be negative.";
    });
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Net cost counts only gift aid (grants + scholarships + other
     gift) against cost. Loans and work-study are shown separately —
     they are not discounts. Four-year figures assume the same offer
     renews; the guidance says to verify renewability. */
  function aidOfferSummary(offer) {
    offer = offer || {};
    var cost = cents(offer.cost_of_attendance_cents);
    var gift = cents(offer.grants_cents) +
      cents(offer.scholarships_cents) + cents(offer.other_cents);
    var loans = cents(offer.loans_cents);
    var work = cents(offer.work_study_cents);
    var net = Math.max(0, cost - gift);
    var flags = [];
    if (cost > 0 && loans > net && net > 0)
      flags.push("Loans would cover more than the net cost — check " +
        "whether you need to borrow that much.");
    if (loans * 4 > 4000000)
      flags.push("Four years of these loans passes $40,000 — " +
        "compare the monthly payment against likely first-job pay " +
        "for your major before deciding.");
    if (work > 0)
      flags.push("Work-study is earned, not given — it depends on " +
        "finding a campus job and hours.");
    if (gift > 0)
      flags.push("Ask which grants/scholarships renew for four " +
        "years and what GPA keeps them.");
    return { collegeName: offer.college_name || "",
             costCents: cost, giftAidCents: gift, loansCents: loans,
             workStudyCents: work, netCostCents: net,
             outOfPocketAfterLoansWorkCents:
               Math.max(0, net - loans - work),
             fourYearNetCents: net * 4,
             fourYearLoansCents: loans * 4,
             giftShare: cost ? Math.round(gift / cost * 100) : 0,
             flags: flags };
  }
  function compareAidOffers(offers) {
    var rows = (offers || []).map(function (o) {
      return { offer: o, summary: aidOfferSummary(o) };
    }).sort(function (a, b) {
      return a.summary.netCostCents - b.summary.netCostCents ||
        a.summary.fourYearLoansCents - b.summary.fourYearLoansCents;
    });
    rows.forEach(function (r, i) { r.rank = i + 1; });
    return rows;
  }

  /* One merged admissions calendar: application deadlines (from
     deadlineCalendar) plus saved-scholarship deadlines the student
     verified and recommender deadlines. */
  function admissionsCalendar(apps, components, savedScholarships,
                              recommenders) {
    var events = deadlineCalendar(apps || [], components || []);
    (savedScholarships || []).forEach(function (s) {
      if (s.deadline &&
          ["submitted", "awarded", "not_awarded"].indexOf(
            norm(s.status)) === -1)
        events.push({ date: s.deadline,
          title: (s.scholarship_name || "Scholarship") + " deadline",
          kind: "scholarship", status: s.status || "saved",
          route: "admissions", tab: "scholarships" });
    });
    (recommenders || []).forEach(function (r) {
      if (r.deadline &&
          ["received", "thanked"].indexOf(norm(r.status)) === -1)
        events.push({ date: r.deadline,
          title: "Recommendation from " + (r.name || "recommender") +
            " due",
          kind: "recommendation", status: r.status || "to_ask",
          route: "admissions", tab: "recommenders" });
    });
    return events.sort(function (a, b) {
      return String(a.date).localeCompare(String(b.date));
    });
  }


  /* ---- v1.24: Course & Career Discovery (pillar 8 complete) ----
     Interest/skills assessment (RIASEC-style), degree-to-career
     mapping, career roadmaps, salary/demand labels, certification
     and course discovery. Honesty rules: the assessment is GUIDANCE
     for exploration — never a diagnosis, aptitude verdict or
     destiny; salary/growth/cost figures are typical ranges/labels
     summarized from BLS OOH / provider pages, never precise current
     figures (verify on the official site linked per row). */

  var RIASEC_TYPES = [
    { code: "R", label: "Realistic", body: "Hands-on: building, fixing, outdoors, machines" },
    { code: "I", label: "Investigative", body: "Curious: science, data, how things work" },
    { code: "A", label: "Artistic", body: "Creative: design, writing, music, ideas" },
    { code: "S", label: "Social", body: "People: helping, teaching, caring, guiding" },
    { code: "E", label: "Enterprising", body: "Leading: persuading, selling, starting things" },
    { code: "C", label: "Conventional", body: "Organized: detail, systems, accuracy, order" }
  ];
  var ASSESSMENT_STRENGTHS = [
    { id: "analytical", label: "Analytical thinking" },
    { id: "creative", label: "Creativity" },
    { id: "people", label: "Working with people" },
    { id: "communication", label: "Communication" },
    { id: "hands-on", label: "Hands-on / practical" },
    { id: "organized", label: "Organization & detail" }
  ];
  var ASSESSMENT_WORK_STYLES = [
    { id: "independent", label: "Independent deep work" },
    { id: "team", label: "Team collaboration" },
    { id: "structured", label: "Structured, predictable days" },
    { id: "flexible", label: "Flexible, varied days" },
    { id: "people-facing", label: "People-facing all day" }
  ];
  /* 22 short statements, rated 1 (not me) .. 5 (very me). Two per
     RIASEC type, one per strength, four work-style. Short on
     purpose: a starting compass, not a clinical instrument. */
  var ASSESSMENT_QUESTIONS = [
    { id: "r1", kind: "riasec", key: "R", text: "I enjoy building, fixing or working with my hands." },
    { id: "r2", kind: "riasec", key: "R", text: "I would rather be outdoors or in a workshop than at a desk all day." },
    { id: "i1", kind: "riasec", key: "I", text: "I love figuring out how things work and asking why." },
    { id: "i2", kind: "riasec", key: "I", text: "Puzzles, experiments or data problems pull me in." },
    { id: "a1", kind: "riasec", key: "A", text: "I express myself through design, writing, music or art." },
    { id: "a2", kind: "riasec", key: "A", text: "I prefer open-ended projects over step-by-step instructions." },
    { id: "s1", kind: "riasec", key: "S", text: "Helping, teaching or caring for people energizes me." },
    { id: "s2", kind: "riasec", key: "S", text: "Friends come to me when they need advice or support." },
    { id: "e1", kind: "riasec", key: "E", text: "I enjoy leading a team, pitching ideas or selling." },
    { id: "e2", kind: "riasec", key: "E", text: "Starting my own project or business sounds exciting." },
    { id: "c1", kind: "riasec", key: "C", text: "I like order: lists, systems, accurate records." },
    { id: "c2", kind: "riasec", key: "C", text: "I am careful with details and finish what I start." },
    { id: "st-analytical", kind: "strength", key: "analytical", text: "Math, logic or analysis is a strength for me." },
    { id: "st-creative", kind: "strength", key: "creative", text: "Coming up with original ideas is a strength for me." },
    { id: "st-people", kind: "strength", key: "people", text: "Understanding and supporting people is a strength for me." },
    { id: "st-communication", kind: "strength", key: "communication", text: "Explaining, writing or presenting is a strength for me." },
    { id: "st-hands-on", kind: "strength", key: "hands-on", text: "Practical, hands-on skills are a strength for me." },
    { id: "st-organized", kind: "strength", key: "organized", text: "Planning and organizing is a strength for me." },
    { id: "ws-independent", kind: "workStyle", key: "independent", text: "I do my best work alone, in deep focus." },
    { id: "ws-team", kind: "workStyle", key: "team", text: "I do my best work collaborating with a team." },
    { id: "ws-structured", kind: "workStyle", key: "structured", text: "I like clear routines and predictable expectations." },
    { id: "ws-flexible", kind: "workStyle", key: "flexible", text: "I like variety — no two days the same." }
  ];
  var ASSESSMENT_GUIDANCE_NOTE =
    "Guidance, not destiny: this short quiz suggests directions to " +
    "explore. It is not a diagnosis, an aptitude test, or a verdict " +
    "on what you can become. Try real classes, talk to people in " +
    "the field, and retake it as you grow — interests change.";

  function validateAssessmentAnswers(answers) {
    var errors = {};
    answers = answers || {};
    var missing = ASSESSMENT_QUESTIONS.filter(function (q) {
      var v = Number(answers[q.id]);
      return !(v >= 1 && v <= 5);
    });
    if (missing.length)
      errors.answers = "Answer every statement (1–5) — " +
        missing.length + " left. There are no wrong answers.";
    return { ok: Object.keys(errors).length === 0, errors: errors,
             missing: missing.map(function (q) { return q.id; }) };
  }

  /* Score answers into RIASEC / strength / work-style profiles.
     Scores are 0–100 for display; ranking is what matters. */
  function scoreAssessment(answers) {
    answers = answers || {};
    function bucket(kind, keys) {
      var out = {};
      keys.forEach(function (k) { out[k] = { sum: 0, n: 0 }; });
      ASSESSMENT_QUESTIONS.forEach(function (q) {
        if (q.kind !== kind) return;
        var v = Number(answers[q.id]);
        if (v >= 1 && v <= 5 && out[q.key]) {
          out[q.key].sum += v; out[q.key].n++;
        }
      });
      var scored = {};
      keys.forEach(function (k) {
        scored[k] = out[k].n
          ? Math.round((out[k].sum / out[k].n - 1) / 4 * 100) : 0;
      });
      return scored;
    }
    var riasec = bucket("riasec",
      RIASEC_TYPES.map(function (t) { return t.code; }));
    var strengths = bucket("strength",
      ASSESSMENT_STRENGTHS.map(function (s) { return s.id; }));
    var workStyles = bucket("workStyle",
      ASSESSMENT_WORK_STYLES.map(function (s) { return s.id; }));
    /* people-facing is inferred from Social + people strength so
       the quiz stays short; labeled as part of the profile. */
    workStyles["people-facing"] = Math.round(
      (riasec.S + strengths.people) / 2);
    var topCodes = Object.keys(riasec).sort(function (a, b) {
      return riasec[b] - riasec[a] || (a < b ? -1 : 1);
    }).slice(0, 3);
    function topOf(map, n) {
      return Object.keys(map).sort(function (a, b) {
        return map[b] - map[a] || (a < b ? -1 : 1);
      }).slice(0, n);
    }
    return { riasec: riasec, strengths: strengths,
      workStyles: workStyles, topCodes: topCodes,
      topStrengths: topOf(strengths, 3),
      topWorkStyles: topOf(workStyles, 2) };
  }

  function strengthLabel(id) {
    var s = ASSESSMENT_STRENGTHS.filter(function (x) {
      return x.id === id; })[0];
    return s ? s.label : id;
  }
  function workStyleLabel(id) {
    var s = ASSESSMENT_WORK_STYLES.filter(function (x) {
      return x.id === id; })[0];
    return s ? s.label : id;
  }
  function riasecLabel(code) {
    var t = RIASEC_TYPES.filter(function (x) {
      return x.code === code; })[0];
    return t ? t.label : code;
  }

  /* Map a scored profile to majors + careers WITH reasons. Major
     score: RIASEC overlap (weighted by the major's code order) +
     strength/work-style overlap. Careers inherit their best major
     score. Every suggestion carries its reasons — no black box. */
  function assessmentMatches(profile, majors, professions) {
    profile = profile || scoreAssessment({});
    var majorRows = (majors || []).map(function (m) {
      var score = 0, reasons = [];
      (m.riasec || []).forEach(function (code, i) {
        var w = [3, 2, 1][i] || 1;
        var v = profile.riasec[code] || 0;
        score += v * w / 10;
        if (v >= 60 && reasons.length < 2)
          reasons.push("Your " + riasecLabel(code) + " interest (" +
            code + ") is strong, and " + m.name + " leans " +
            riasecLabel(code) + ".");
      });
      (m.strengths || []).forEach(function (s) {
        var v = profile.strengths[s] || 0;
        score += v / 10;
        if (v >= 60)
          reasons.push("Uses your strength: " + strengthLabel(s) + ".");
      });
      (m.workStyles || []).forEach(function (s) {
        var v = profile.workStyles[s] || 0;
        score += v / 20;
        if (v >= 70 && reasons.length < 4)
          reasons.push("Fits your work style: " +
            workStyleLabel(s).toLowerCase() + ".");
      });
      return { major: m, score: Math.round(score),
               reasons: reasons.slice(0, 4) };
    }).sort(function (a, b) {
      return b.score - a.score ||
        String(a.major.name).localeCompare(String(b.major.name));
    });
    var scoreByMajor = {};
    majorRows.forEach(function (r) { scoreByMajor[r.major.id] = r; });
    var careerRows = (professions || []).map(function (p) {
      var best = null;
      (p.majorIds || []).forEach(function (id) {
        if (scoreByMajor[id] &&
            (!best || scoreByMajor[id].score > best.score))
          best = scoreByMajor[id];
      });
      return { profession: p,
        score: best ? best.score : 0,
        viaMajor: best ? best.major : null,
        reasons: best ? ["Reached through " + best.major.name +
          ", one of your stronger matches."] : [] };
    }).sort(function (a, b) {
      return b.score - a.score ||
        String(a.profession.title)
          .localeCompare(String(b.profession.title));
    });
    return { majors: majorRows, careers: careerRows };
  }

  /* ---- degree <-> career mapping explorer ---- */
  function careersForMajor(professions, majorId) {
    return (professions || []).filter(function (p) {
      return (p.majorIds || []).indexOf(majorId) !== -1;
    });
  }
  function majorsForCareer(majors, profession) {
    var ids = (profession && profession.majorIds) || [];
    return (majors || []).filter(function (m) {
      return ids.indexOf(m.id) !== -1;
    });
  }
  function typicalCoursesForMajor(catalog, majorId, limit) {
    return (catalog || []).filter(function (c) {
      return (c.majorIds || []).indexOf(majorId) !== -1;
    }).sort(function (a, b) {
      return (a.level || 0) - (b.level || 0) ||
        String(a.title).localeCompare(String(b.title));
    }).slice(0, limit || 8);
  }
  function filterMajors(majors, filters) {
    filters = filters || {};
    var q = norm(filters.query);
    return (majors || []).filter(function (m) {
      if (filters.maxMath && (m.mathLevel || 0) > filters.maxMath)
        return false;
      if (filters.riasec &&
          (m.riasec || []).indexOf(filters.riasec) === -1)
        return false;
      if (q) {
        var hay = norm([m.name, m.honestNote]
          .concat(m.interests || [], m.subjects || [],
                  m.careers || []).join(" "));
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }
  /* Side-by-side major comparison rows (workload, math, outcomes
     labeled, careers, typical courses). Labels stay labels. */
  function compareMajors(majors, professions, catalog, ids) {
    return (ids || []).slice(0, 3).map(function (id) {
      var m = (majors || []).filter(function (x) {
        return x.id === id; })[0];
      if (!m) return null;
      return { major: m,
        workloadLevel: m.workloadLevel || null,
        workloadLabel: m.workloadLabel || "Varies by college",
        mathLevel: m.mathLevel || null,
        mathLabel: m.mathLabel || "Varies by college",
        outcomesLabel: m.outcomesLabel || m.honestNote || "",
        careers: careersForMajor(professions, id)
          .map(function (p) { return p.title; }),
        typicalCourses: typicalCoursesForMajor(catalog, id, 6)
          .map(function (c) { return c.title; }) };
    }).filter(Boolean);
  }

  /* ---- salary / demand labels ---- */
  var GROWTH_OUTLOOKS = [
    { id: "much-faster", label: "Much faster than average" },
    { id: "faster", label: "Faster than average" },
    { id: "about-average", label: "About as fast as average" },
    { id: "slower", label: "Slower than average" }
  ];
  function growthOutlookLabel(id) {
    var g = GROWTH_OUTLOOKS.filter(function (x) {
      return x.id === id; })[0];
    return g ? g.label : "Outlook varies — check BLS";
  }
  var SALARY_SOURCE_NOTE =
    "Approximate US ranges summarized from the BLS Occupational " +
    "Outlook Handbook — typical orientation, never a precise " +
    "current figure or a promise. Verify at bls.gov/ooh.";

  /* ---- career roadmaps ---- */
  var ROADMAP_STAGES = [
    { id: "high_school", label: "High school" },
    { id: "college_early", label: "College years 1–2" },
    { id: "college_late", label: "College years 3–4" },
    { id: "experience", label: "Experience" },
    { id: "first_job", label: "First job" }
  ];
  function roadmapSteps(profession) {
    return ((profession && profession.roadmap) || []).slice()
      .sort(function (a, b) {
        var order = ROADMAP_STAGES.map(function (s) { return s.id; });
        return order.indexOf(a.stage) - order.indexOf(b.stage);
      });
  }
  function roadmapProgress(profession, doneStepIds) {
    var steps = roadmapSteps(profession);
    var done = {};
    (doneStepIds || []).forEach(function (id) { done[id] = true; });
    var doneCount = steps.filter(function (s) {
      return done[s.id]; }).length;
    var next = steps.filter(function (s) { return !done[s.id]; })[0]
      || null;
    return { total: steps.length, done: doneCount,
      percent: steps.length
        ? Math.round(doneCount / steps.length * 100) : 0,
      nextStep: next };
  }
  function validateRoadmapProgress(row) {
    var errors = {};
    row = row || {};
    if (!String(row.career_id || "").trim())
      errors.career = "Pick a career for this roadmap.";
    if (!Array.isArray(row.done_steps) ||
        row.done_steps.length > 20 ||
        row.done_steps.some(function (s) {
          return typeof s !== "string" || s.length > 60; }))
      errors.done_steps = "Checklist steps look wrong — reload and retry.";
    if (row.notes && String(row.notes).length > 2000)
      errors.notes = "Notes are too long (2000 max).";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function validateAssessmentRow(row) {
    var errors = {};
    row = row || {};
    var v = validateAssessmentAnswers(row.answers);
    if (!v.ok) errors.answers = v.errors.answers;
    if (!Array.isArray(row.top_codes) || row.top_codes.length > 3 ||
        row.top_codes.some(function (c) {
          return "RIASEC".indexOf(c) === -1 || c.length !== 1; }))
      errors.top_codes = "Result codes look wrong — retake the quiz.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* ---- certifications + online courses ---- */
  var CERT_FIELDS = [
    { id: "it", label: "IT & tech" },
    { id: "health", label: "Health" },
    { id: "business", label: "Business" },
    { id: "trades", label: "Trades" }
  ];
  function certFieldLabel(id) {
    var f = CERT_FIELDS.filter(function (x) { return x.id === id; })[0];
    return f ? f.label : id;
  }
  function filterCertifications(certs, filters) {
    filters = filters || {};
    var q = norm(filters.query);
    return (certs || []).filter(function (c) {
      if (filters.field && c.field !== filters.field) return false;
      if (filters.level && c.level !== filters.level) return false;
      if (filters.majorId &&
          (c.majorIds || []).indexOf(filters.majorId) === -1)
        return false;
      if (q && norm([c.name, c.provider, c.note].join(" "))
          .indexOf(q) === -1) return false;
      return true;
    });
  }
  function filterOnlineCourses(courses, filters) {
    filters = filters || {};
    var q = norm(filters.query);
    return (courses || []).filter(function (c) {
      if (filters.majorId &&
          (c.majorIds || []).indexOf(filters.majorId) === -1)
        return false;
      if (filters.freeOnly &&
          norm(c.costLabel).indexOf("free") !== 0) return false;
      if (q && norm([c.title, c.provider, c.subject, c.note]
          .join(" ")).indexOf(q) === -1) return false;
      return true;
    });
  }

  /* ---- course discovery upgrade ---- */
  /* Prerequisite chain for a course, deepest first, cycle-safe.
     Returns ordered steps with depth for the visual chain. */
  function prerequisiteChain(catalog, courseId) {
    var byId = {};
    (catalog || []).forEach(function (c) { byId[c.id] = c; });
    var target = byId[courseId];
    if (!target) return { course: null, chain: [], missing: [] };
    var seen = {}, chain = [], missing = [];
    function visit(id, depth) {
      if (seen[id]) return;
      seen[id] = true;
      var c = byId[id];
      if (!c) { missing.push(id); return; }
      (c.prerequisites || []).forEach(function (p) {
        visit(p, depth + 1);
      });
      chain.push({ course: c, depth: depth,
                   isTarget: id === courseId });
    }
    visit(courseId, 0);
    var maxDepth = chain.reduce(function (a, s) {
      return Math.max(a, s.depth); }, 0);
    chain.forEach(function (s) { s.levelFromStart = maxDepth - s.depth; });
    return { course: target, chain: chain, missing: missing };
  }
  function coursesUnlockedBy(catalog, courseId) {
    return (catalog || []).filter(function (c) {
      return (c.prerequisites || []).indexOf(courseId) !== -1;
    });
  }
  /* Major + minor pairing: overlap (courses counting for both),
     added courses, and an honest load label. Typical catalog
     patterns only — the student's college catalog decides. */
  function majorMinorCompare(catalog, majorId, minorId) {
    var majorCourses = typicalCoursesForMajor(catalog, majorId, 100);
    var minorCourses = typicalCoursesForMajor(catalog, minorId, 100);
    var majorIds = {};
    majorCourses.forEach(function (c) { majorIds[c.id] = true; });
    var overlap = minorCourses.filter(function (c) {
      return majorIds[c.id]; });
    var added = minorCourses.filter(function (c) {
      return !majorIds[c.id]; });
    var addedCredits = added.reduce(function (a, c) {
      return a + (Number(c.credits) || 3); }, 0);
    var loadLabel = added.length <= 4
      ? "Light add-on — likely fits in electives (typical pattern)"
      : added.length <= 8
        ? "Moderate add-on — plan electives carefully (typical pattern)"
        : "Heavy add-on — may need extra terms; talk to an advisor (typical pattern)";
    return { majorCourseCount: majorCourses.length,
      minorCourseCount: minorCourses.length,
      overlap: overlap, added: added,
      addedCredits: addedCredits, loadLabel: loadLabel };
  }


  /* ---------- personas: relevance by who you are (v1.14) ----------
     Owner point, Dec 11 2026: applications are for high schoolers.
     A student already in college should not carry a high-school
     application tracker in their nav, dashboard or profile — it
     makes no sense for them. One persona model drives nav, home
     doors, dashboard widgets, profile sections and page guards so
     every surface agrees. College students can opt INTO the
     application paths that do apply to them (transfer, graduate
     school, scholarships); those are off by default. See
     docs/PERSONAS.md for the full matrix. */

  var PERSONAS = ["high_school", "college", "tutor", "mentor", "alumni"];
  var APPLICATION_PATHS = [
    { id: "transfer", label: "Transfer to another college",
      body: "Moving colleges — deadlines, credits and essays for the move." },
    { id: "grad_school", label: "Graduate school",
      body: "Master's, PhD or professional programs after your degree." },
    { id: "scholarships", label: "Scholarships",
      body: "Scholarship applications and their deadlines, tracked calmly." }
  ];

  /* Who is this profile? Tutor/mentor role wins (their earning
     surfaces lead), then school level. No profile = guest, who sees
     the public discovery product. */
  function personaOf(profile) {
    if (!profile) return "guest";
    var role = norm(profile.role);
    if (role === "tutor" || role === "mentor" || role === "alumni") return role;
    return norm(profile.level) === "high_school" ? "high_school" : "college";
  }
  function personaLabel(profile) {
    return { guest: "Guest", high_school: "High school student",
      college: "College student", tutor: "Tutor", mentor: "Mentor",
      alumni: "Alumni"
    }[personaOf(profile)];
  }
  /* Sanitized opt-in application paths for a profile. */
  function applicationPaths(profile) {
    var valid = APPLICATION_PATHS.map(function (p) { return p.id; });
    var raw = (profile && profile.application_paths) || [];
    if (!Array.isArray(raw)) raw = [raw];
    return raw.map(norm).filter(function (p, i, a) {
      return valid.indexOf(p) !== -1 && a.indexOf(p) === i;
    });
  }
  /* The Apply journey belongs to high schoolers. Everyone else sees
     it only after opting into a path that applies to them. */
  function showsApply(profile) {
    if (!profile) return true; /* guest discovery / signup wall */
    if (personaOf(profile) === "high_school") return true;
    return applicationPaths(profile).length > 0;
  }
  function applyLabel(profile) {
    if (personaOf(profile) === "high_school" || !profile) return "Apply";
    var paths = applicationPaths(profile);
    if (paths.length === 1)
      return { transfer: "Transfer", grad_school: "Grad school",
               scholarships: "Scholarships" }[paths[0]];
    return "Applications";
  }
  /* Selling/earning surfaces: college students and up. High
     schoolers buy and pass things on; they are never prompted to
     sell dorm furniture or tutor for money (minors cannot sell at
     all — the database enforces that separately). */
  function showsEarn(profile) {
    return personaOf(profile) !== "high_school";
  }

  /* Nav visibility matrix. Route names match data-route in
     index.html. Guests keep full discovery (signup wall handles
     access); signed-in personas see only what makes sense. */
  var PERSONA_NAV = {
    guest: ["home", "learn", "mycircle", "explore", "profile", "journey", "colleges", "circles", "rooms", "help", "wellbeing", "buddies", "community", "tutors",
      "marketplace", "marketplace-extras", "apply", "admissions", "exams", "majors", "discover", "lecturers", "office-hours", "grade-rescue", "questions", "books",
      "professions", "career", "courses", "ai", "academic", "study", "focus", "semester", "earn", "pricing", "summer-bridge", "major-fit", "group-project", "money-companion", "housing-safety", "campus-offices", "course-drop", "roommate-agreement", "textbook-saver", "study-memory", "registration", "aid-appeal", "transfer-credit", "degree-progress", "study-abroad", "research-opportunities", "grad-school", "access-plan", "commute-plan",
      "dashboard", "pilot", "tour", "signup", "login", "invite", "ambassador", "class"],
    high_school: ["home", "learn", "mycircle", "explore", "profile", "journey", "colleges", "apply", "admissions", "circles", "help", "wellbeing",
      "buddies", "community", "tutors", "marketplace", "marketplace-extras", "questions", "books", "exams", "majors", "discover",
      "professions", "career", "ai", "academic", "study", "focus", "office-hours", "grade-rescue", "pricing", "dashboard", "pilot", "tour", "invite", "ambassador", "class", "summer-bridge", "major-fit", "group-project", "money-companion", "housing-safety", "campus-offices", "course-drop", "roommate-agreement", "study-memory", "registration", "aid-appeal", "transfer-credit", "degree-progress", "study-abroad", "research-opportunities", "access-plan", "commute-plan"],
    college: ["home", "learn", "mycircle", "explore", "profile", "journey", "circles", "rooms", "help", "wellbeing", "buddies", "community", "tutors",
      "marketplace", "marketplace-extras", "semester", "questions", "books", "courses", "lecturers", "office-hours", "grade-rescue",
      "exams", "majors", "discover", "professions", "career", "ai", "academic", "study", "focus", "earn", "pricing", "summer-bridge", "major-fit", "group-project", "money-companion", "housing-safety", "campus-offices", "course-drop", "roommate-agreement", "textbook-saver", "study-memory", "registration", "aid-appeal", "transfer-credit", "degree-progress", "study-abroad", "research-opportunities", "grad-school", "access-plan", "commute-plan",
      "dashboard", "pilot", "tour", "invite", "ambassador", "class"],
    tutor: ["home", "learn", "mycircle", "explore", "profile", "journey", "earn", "marketplace", "marketplace-extras", "circles", "rooms", "help", "wellbeing", "buddies",
      "community", "tutors", "semester", "questions", "books", "courses", "lecturers", "office-hours", "grade-rescue", "exams",
      "professions", "career", "discover", "ai", "academic", "study", "focus", "pricing", "dashboard", "pilot", "tour", "invite", "ambassador", "class"],
    mentor: ["home", "learn", "mycircle", "explore", "profile", "journey", "earn", "circles", "rooms", "help", "wellbeing", "buddies", "community", "tutors",
      "marketplace", "marketplace-extras", "professions", "career", "discover", "questions", "books", "ai", "academic", "study", "focus", "pricing",
      "dashboard", "pilot", "tour", "invite", "ambassador", "class"],
    alumni: ["home", "learn", "mycircle", "explore", "profile", "journey", "earn", "circles", "rooms", "help", "wellbeing", "buddies", "community", "tutors",
      "marketplace", "marketplace-extras", "professions", "career", "discover", "questions", "books", "ai", "academic", "study", "focus", "pricing",
      "dashboard", "pilot", "tour", "invite", "ambassador", "class"]
  };
  function navForPersona(profile) {
    var routes = (PERSONA_NAV[personaOf(profile)] || PERSONA_NAV.guest).slice();
    /* Opted-in application paths bring Colleges + Apply back for
       college students, tutors and mentors. */
    if (profile && showsApply(profile) &&
        personaOf(profile) !== "high_school") {
      if (routes.indexOf("apply") === -1) routes.push("apply");
      if (routes.indexOf("admissions") === -1) routes.push("admissions");
      if (routes.indexOf("colleges") === -1) routes.push("colleges");
    }
    return routes;
  }
  function navShows(profile, route) {
    return navForPersona(profile).indexOf(norm(route)) !== -1;
  }

  /* Dashboard widgets per persona, in display order. A college
     student never gets an essay-deadline widget; a high schooler
     never gets seller earnings; tutors/mentors lead with requests
     and earnings. */
  function dashboardWidgets(profile) {
    var persona = personaOf(profile);
    if (persona === "high_school")
      return ["next_step", "applications", "buddies", "sessions",
              "exams", "ai", "invite", "profile"];
    if (persona === "tutor" || persona === "mentor" || persona === "alumni")
      return ["earnings", "sessions", "buddies", "semester", "ai",
              "invite", "profile"];
    var widgets = ["next_step", "semester", "buddies", "sessions",
                   "exams", "ai", "invite", "profile"];
    if (showsApply(profile)) widgets.splice(1, 0, "applications");
    return widgets;
  }

  /* One clear next step, persona-specific. data: {apps, components,
     exams, sessions, semesterPlan, pendingRequests} — all optional. */
  function dashboardNextStep(profile, data, today) {
    data = data || {};
    var persona = personaOf(profile);
    if (persona === "high_school" ||
        (showsApply(profile) && (data.apps || []).length)) {
      var step = nextApplicationStep(data.apps || [],
                                     data.components || [], today);
      return { title: step.title, detail: step.detail,
               action: step.action, route: "apply" };
    }
    if (persona === "alumni") {
      return { title: "Give back: mentor one student",
        detail: "List yourself in the alumni directory, hold office " +
                "hours, and explain how hiring really works.",
        action: "Open alumni mentors", route: "career" };
    }
    if (persona === "tutor" || persona === "mentor") {
      var pending = Number(data.pendingRequests || 0);
      if (pending > 0)
        return { title: pending + " session request(s) waiting on you",
          detail: "Students asked for your help. Answering fast keeps " +
                  "your circle — and your earnings — growing.",
          action: "See requests", route: "dashboard" };
      return { title: "Your next student is one listing away",
        detail: "Keep your subjects and availability fresh so students " +
                "at your college find you first.",
        action: "Manage listings", route: "earn" };
    }
    var exam = (data.exams || []).filter(function (e) {
      return daysUntil(e.exam_date, today) >= 0;
    }).sort(function (a, b) {
      return String(a.exam_date).localeCompare(String(b.exam_date));
    })[0];
    if (exam)
      return { title: exam.subject + " exam in " +
                 daysUntil(exam.exam_date, today) + " day(s)",
        detail: "Your revision plan fits the time you actually have.",
        action: "Open exam plan", route: "exams" };
    var sem = semesterProgress(data.semesterPlan || {});
    if (!sem.milestonesTotal)
      return { title: "Plan your semester in minutes",
        detail: "Paste a syllabus and get a calm weekly plan with " +
                "every deadline in one place.",
        action: "Open semester plan", route: "semester" };
    return { title: "Study together, not alone",
      detail: "Find a buddy in your hardest course and set a shared goal.",
      action: "Find study buddies", route: "buddies" };
  }

  /* Test-date windows that belong to each persona: SAT/ACT/AP are
     high-school concerns; college students get midterms/finals. */
  function examWindowsFor(profile) {
    if (personaOf(profile) === "high_school")
      return "SAT/ACT run most months of the school year; AP exams " +
             "sit in early May.";
    if (!profile)
      return "SAT/ACT run most months of the school year; AP exams " +
             "sit in early May; college finals cluster in Dec/May.";
    return "Midterms cluster mid-term; finals cluster in Dec/May. " +
           "Add your exact dates and the plan counts down to them.";
  }

  /* Profile sections per persona: what the settings page shows.
     Major is a college concept; application paths are a college
     opt-in; high schoolers get their college list instead. */
  function profileSections(profile) {
    var persona = personaOf(profile);
    if (persona === "high_school")
      return ["identity", "subjects", "college_list", "presence",
              "plan", "invite"];
    if (persona === "tutor" || persona === "mentor" || persona === "alumni")
      return ["identity", "subjects", "major", "earning", "presence",
              "application_paths", "plan", "invite"];
    return ["identity", "subjects", "major", "presence",
            "application_paths", "plan", "invite"];
  }

  /* ---------- vision blueprint: 12 pillars, 5 doors (v1.16) ----------
     Owner blueprint Dec 11 2026: one student, one platform, every
     step HS -> college -> graduation -> first career. Twelve
     pillars, one AI intelligence layer, five navigation doors
     (Home/My Day, Learn, Circle, Explore, Profile). Full map and
     gaps: docs/VISION.md. Status is honest: shipped / partial /
     missing — a pillar is never called shipped for a stub. */
  var PILLARS = [
    { n: 1, id: "academic-hub", title: "Academic Hub", icon: "book-open",
      status: "shipped", routes: ["academic", "semester", "exams", "courses"],
      shipped: "Assignment/homework/project tracker, timetable, grade/GPA + forecast, attendance, syllabus topics, progress report (v1.18), semester planner, exam planner, course catalog, document vault",
      missing: "Transcript/LMS import" },
    { n: 2, id: "ai-study-buddy", title: "AI Study Buddy", icon: "sparkles",
      status: "shipped", routes: ["ai", "study", "questions"],
      shipped: "Circle AI advisor/essay coach/study coach/deadline plan, quiz generator + manual builder, flashcards with spaced review, timed practice tests, document tutor, lecture summarizer, weak-topic detection, revision planner, explain-like-15 (v1.19; AI generation live when the owner adds the Gemini key, manual/rule-based paths work now)",
      missing: "Voice learning" },
    { n: 3, id: "focus", title: "Focus & Productivity", icon: "target",
      status: "shipped", routes: ["home", "focus", "circles"],
      shipped: "Habit tracker, in-app smart reminder center, daily/weekly planner, distraction journal, 7/14/30-day personal + circle challenges, accountability partners, focus analytics, gentle burnout signals, daily question + today's challenge (v1.20); daily goals + Pomodoro timer + streaks in My Day",
      missing: "Email/push reminder delivery (preferences saved, email-ready structure documented, not sending yet), calendar sync" },
    { n: 4, id: "community", title: "People & Community", icon: "users",
      status: "shipped", routes: ["circles", "buddies", "rooms", "help", "community"],
      shipped: "Circles + class activity feed, study buddies + healthy chat, study rooms, help board, kudos, campus events with RSVP, peer mentorship matching with goals/check-ins, studying-now presence, subject Q&A with accepted answers (v1.21)",
      missing: "Subject communities at scale, group messaging" },
    { n: 5, id: "tutors-mentors", title: "Tutors & Mentors", icon: "graduation-cap",
      status: "shipped", routes: ["tutors", "earn"],
      shipped: "Tutor directory, weekly availability + exceptions, slot booking with confirm/decline, meeting link or campus place, cancel/reschedule rules, group tutoring with DB capacity, session history + notes + rating prompts, credential verification with owner review, bundle packages, commission ledger, peer mentorship, Ask a Senior (v1.22)",
      missing: "Payments live (Stripe gate), built-in video (tutor pastes their own https link today), background checks" },
    { n: 6, id: "college-discovery", title: "College Discovery", icon: "school",
      status: "shipped", routes: ["colleges", "journey"],
      shipped: "154 US colleges, aliases/autocomplete, compare, save list, freshness labels, corrections; eligibility assessment (GPA/scores vs admitted bands, reach/target/likely with honest uncertainty), journey-profile college recommendations with reasons, official/virtual-tour link-outs (moderated links + labeled searches + College Scorecard), verified enrolled-student reviews (teaching/campus/support, moderated, never person ratings), community accommodation/campus-life info (moderated) (v1.29). Intelligence layer: journey profile with per-type consent, rule-based recommendations with reasons on My Day, weekly progress coach, export/delete controls",
      missing: "Live College Scorecard API data (link-out + importer ready, API key pending), institution-verified accommodation data (community-contributed, moderated today)" },
    { n: 7, id: "admissions", title: "Admissions & Scholarships", icon: "clipboard-list",
      status: "shipped", routes: ["apply", "admissions"],
      shipped: "Guided apply journey, checklists, deadlines, essay coach, money/aid, document vault, scholarship search + eligibility matching with deadline tracker, tuition/net-price calculator with saved-college comparison, interview prep (question bank, timed practice, self-review, AI feedback), resume builder with print/PDF, recommendation tracker, financial-aid offer comparison (v1.23)",
      missing: "Live scholarship deadline feed, institution-verified aid data (estimates and student-entered offers today)" },
    { n: 8, id: "course-career-discovery", title: "Course & Career Discovery", icon: "compass",
      status: "shipped", routes: ["discover", "majors", "courses", "professions"],
      shipped: "Interest/skills assessment (RIASEC-style, guidance not destiny, saved + retake), degree-to-career mapping explorer with major comparison (workload/math/outcomes labeled), career roadmaps HS to first job with saved checklist, approximate salary bands + growth-outlook labels sourced to BLS OOH, certification discovery (IT/health/business/trades, typical cost ranges, official links), course discovery upgrade (prerequisite chains, major/minor comparison, open online courses) (v1.24)",
      missing: "Live labor-market feed, institution-specific program outcomes (curated typical labels today)" },
    { n: 9, id: "books-resources", title: "Books & Resources", icon: "book",
      status: "shipped", routes: ["books", "questions", "marketplace"],
      shipped: "Textbook search by title/author/ISBN (Open Library, cached with freshness, marketplace + library + open-edition options), required reading lists per course/college with owned/needed marks, curated open educational resources library (OpenStax, MIT OCW, Khan and more, license-labeled), personal shelf (want/reading/done, progress, notes, wishlist), shared original notes with attribution, helpful/save signals and report/takedown, shelf-checked book reviews, past questions bank, pass-it-on (v1.25)",
      missing: "Live library availability, e-book lending (links out to library/Open Library today; never unauthorized copies)" },
    { n: 10, id: "career-future", title: "Career & Future", icon: "briefcase",
      status: "shipped", routes: ["career", "professions", "marketplace"],
      shipped: "Portfolio builder (public/private, share link, print), internship program discovery (official links, typical windows) + student-added tracker pipeline with reminders, mock interview practice by field (behavioral/technical, timed, self-review, AI feedback), LinkedIn guidance checklist + templates, alumni mentor role + opt-in directory + give-back, career progress dashboard with certifications tracked (v1.26); professions explorer, resume builder (v1.23), roadmaps (v1.24)",
      missing: "Live job/internship listing feed, employer partnerships (curated program types + official links today; never fake listings or referrals)" },
    { n: 11, id: "marketplace", title: "Student Marketplace", icon: "shopping-bag",
      status: "shipped", routes: ["marketplace", "earn", "marketplace-extras"],
      shipped: "Learn/Services/Stuff/Wanted, storefronts, favorites, commission ledger, integrity exclusions; rentals with deposit labels and return confirmation, adults-only roommate discovery and accommodation listings (coarse area only, scam-safety, report auto-hide), curated student deals board (official links, verify on provider, sponsored-label framework with none sponsored), Pro seller analytics from real events and points-based featured listings (v1.27)",
      missing: "Payments live (Stripe gate) — no money moves today; deposits are handled between students, never held by ClassCircle" },
    { n: 12, id: "wellbeing", title: "Wellbeing & Support", icon: "heart",
      status: "shipped", routes: ["wellbeing", "help"],
      shipped: "Daily mood/energy/stress check-in with private history and gentle trends, private journal with prompts/search/export/delete, guided breathing (box, 4-7-8, calm) and mindfulness library with break reminders, sleep log with consistency chart and wind-down checklist, moderated campus counseling directory with curated national crisis resources (988, Crisis Text Line, SAMHSA) always visible, exam-stress toolkit with grounding and study-break planner, pseudonym peer-support circles with extra moderation and minors gates (v1.28); help board, kudos, AI self-harm safe completion. Never diagnoses, never paywalled",
      missing: "Institution-verified counseling listings (student-added resources are owner-moderated today), wearable sleep import" }
  ];
  function pillarSummary() {
    var counts = { shipped: 0, partial: 0, missing: 0 };
    PILLARS.forEach(function (p) { counts[p.status]++; });
    return counts;
  }

  /* Five doors. Every existing route lives under exactly one door;
     persona rules still decide which items a student sees inside. */
  var DOORS = [
    { id: "home", label: "Home", icon: "home", route: "home",
      tagline: "My Day — today, next step, progress" },
    { id: "learn", label: "Learn", icon: "book-open", route: "learn",
      tagline: "Subjects, AI study buddy, tutors, planner" },
    { id: "circle", label: "Circle", icon: "rings", route: "mycircle",
      tagline: "Buddies, circles, rooms, Ask a Senior" },
    { id: "explore", label: "Explore", icon: "compass", route: "explore",
      tagline: "Colleges, courses, careers, marketplace" },
    { id: "profile", label: "Profile", icon: "users", route: "profile",
      tagline: "Journey, goals, membership, settings" }
  ];
  var DOOR_ROUTES = {
    home: ["home", "dashboard", "tour", "pilot"],
    learn: ["learn", "ai", "academic", "study", "focus", "semester", "exams", "questions", "books", "courses",
            "tutors", "lecturers", "office-hours", "grade-rescue", "group-project", "money-companion", "housing-safety", "campus-offices", "course-drop", "textbook-saver", "study-memory", "registration", "degree-progress"],
    circle: ["mycircle", "circles", "circle", "rooms", "buddies", "help", "community", "wellbeing", "invite", "class", "roommate-agreement"],
    explore: ["explore", "colleges", "apply", "applications", "admissions", "discover", "majors",
              "professions", "careers", "career", "marketplace", "marketplace-extras", "seller", "earn", "summer-bridge", "major-fit", "aid-appeal", "transfer-credit", "study-abroad", "research-opportunities", "grad-school", "access-plan", "commute-plan"],
    profile: ["profile", "journey", "pricing", "onboarding", "admin", "signup", "login", "ambassador"]
  };
  function doorForRoute(route) {
    var r = norm(route) || "home";
    var ids = Object.keys(DOOR_ROUTES);
    for (var i = 0; i < ids.length; i++)
      if (DOOR_ROUTES[ids[i]].indexOf(r) !== -1) return ids[i];
    return "home";
  }
  /* Door contents, persona-aware: items the persona's nav excludes
     never appear (college student: no Apply; HS: no Earn). */
  var DOOR_ITEMS = [
    { door: "learn", route: "ai", icon: "sparkles", title: "AI Study Buddy",
      body: "Ask, understand step by step, practice — a tutor, not an answer machine." },
    { door: "learn", route: "academic", icon: "clipboard-list", title: "Academic Hub",
      body: "Homework and assignments, timetable, grades and GPA, attendance, syllabus topics — one calm place." },
    { door: "learn", route: "study", icon: "layers", title: "Study Buddy",
      body: "Quizzes, flashcards with spaced review, timed practice, document tutor and a revision planner." },
    { door: "learn", route: "focus", icon: "target", title: "Focus & Productivity",
      body: "Habits, planner, reminders, challenges, an accountability partner and honest focus analytics — no worth score." },
    { door: "learn", route: "semester", icon: "calendar", title: "My semester",
      body: "Syllabus in, calm weekly plan out. Assignments and milestones in one place." },
    { door: "learn", route: "exams", icon: "alarm-clock", title: "Exam planner",
      body: "Revision plans that fit the days you actually have." },
    { door: "learn", route: "questions", icon: "pen-line", title: "Past questions",
      body: "Honest practice bank, timed self-check, rights-checked sharing." },
    { door: "learn", route: "books", icon: "book", title: "Books & resources",
      body: "Find your textbook by ISBN, reading lists, free open editions, your shelf and shared notes." },
    { door: "learn", route: "courses", icon: "book", title: "What you will study",
      body: "Course maps and typical semester loads for your major." },
    { door: "learn", route: "tutors", icon: "graduation-cap", title: "Tutors & mentors",
      body: "Help from your own college, honest rates, ratings from completed sessions." },
    { door: "learn", route: "office-hours", icon: "lightbulb", title: "Office-Hours Prep",
      body: "Nobody taught you the script — opener, questions, what to bring, and a thank-you, ready before you knock." },
    { door: "learn", route: "grade-rescue", icon: "flag", title: "Grade Rescue Plan",
      body: "Behind in a course? Honest math on what the remaining work needs, plus a calm week-by-week plan." },
    { door: "learn", route: "lecturers", icon: "school", title: "Lecturers",
      body: "Structured verified-student ratings — never anonymous toxicity." },
    { door: "learn", route: "group-project", icon: "users", title: "Group-Project Team Planner",
      body: "Roles sized to your real team, milestones backwards from the due date, and a fair team contract." },
    { door: "learn", route: "money-companion", icon: "wallet", title: "Money Companion",
      body: "Your numbers in, one calm weekly safe-to-spend number out — no products, no shame, nothing sent anywhere." },
    { door: "learn", route: "housing-safety", icon: "key", title: "Housing & Lease Safety",
      body: "True monthly cost per person, move-in cash, and the lease red flags to check before you sign — no listings, no matching." },
    { door: "learn", route: "campus-offices", icon: "compass", title: "Campus Office Navigator",
      body: "Who owns my problem? The right office, what to bring, exact questions, and a polite email script — nothing is sent for you." },
    { door: "learn", route: "course-drop", icon: "clipboard-list", title: "Course Drop Decision",
      body: "Before you drop or withdraw: your credits after, the checks that can change the answer, and exact questions — a thinking aid, not a decision." },
    { door: "learn", route: "textbook-saver", icon: "book", title: "Textbook Cost Saver",
      body: "Cheapest legitimate copy from prices you saw, with the access-code trap flagged — nothing bought, no invented prices." },
    { door: "learn", route: "study-memory", icon: "layers", title: "Study Memory Inbox",
      body: "Capture quick notes in seconds, then a calm weekly review: promote what matters, archive what is done — on this device only." },
    { door: "learn", route: "registration", icon: "calendar", title: "Registration Planner",
      body: "Will my classes fit, and what is my backup if a section fills? Time conflicts, total credits, and a before-you-register checklist — on this device only." },
    { door: "learn", route: "degree-progress", icon: "flag", title: "Degree Progress Planner",
      body: "Am I on track? Requirement categories from your own degree audit: credits required, done, in progress, and what remains — a thinking aid, nothing sent." },
    { door: "circle", route: "circles", icon: "rings", title: "Circles",
      body: "College, major, course and class-year circles. Grow together." },
    { door: "circle", route: "rooms", icon: "book-open", title: "Study With Me",
      body: "Rooms for your course and exam date — study with people on the same clock." },
    { door: "circle", route: "buddies", icon: "users", title: "Study buddies",
      body: "Same-course partners, accountability, healthy chat after both accept." },
    { door: "circle", route: "help", icon: "heart", title: "Help board",
      body: "Ask for help, offer help. Small kindness, compounding." },
    { door: "circle", route: "wellbeing", icon: "heart", title: "Wellbeing & support",
      body: "Mood check-in, private journal, breathing, sleep, campus counseling and peer support — free, private, never a diagnosis." },
    { door: "circle", route: "community", icon: "calendar", title: "Community",
      body: "Class activity feed, campus events, peer mentors, studying now and subject Q&A." },
    { door: "circle", route: "tutors", icon: "lightbulb", title: "Ask a Senior",
      body: "Mentors and seniors who already walked your path — ask before you guess." },
    { door: "circle", route: "roommate-agreement", icon: "users", title: "Roommate Agreement Planner",
      body: "Split costs exactly, rotate chores, agree quiet hours and guests — a thinking aid, not a legal lease, nothing sent." },
    { door: "explore", route: "colleges", icon: "school", title: "Colleges",
      body: "154 US colleges, real cost and fit — no recruiter spam, no data sale." },
    { door: "explore", route: "admissions", icon: "trophy", title: "Scholarships & admissions extras",
      body: "Scholarship matching, net-price calculator, interview prep, resume, recommenders and aid comparison." },
    { door: "explore", route: "apply", icon: "clipboard-list", title: "Apply",
      body: "List, essays, deadlines and money — one guided journey." },
    { door: "explore", route: "discover", icon: "compass", title: "Course & career discovery",
      body: "Interest quiz, degree-to-career map, roadmaps, certifications and open courses — honest labels throughout." },
    { door: "explore", route: "majors", icon: "compass", title: "Majors",
      body: "Interests to subjects to careers, honestly mapped." },
    { door: "explore", route: "professions", icon: "briefcase", title: "Careers",
      body: "Day-in-life, skills and honest salary bands." },
    { door: "explore", route: "career", icon: "briefcase", title: "Career & future",
      body: "Portfolio, internship tracker, mock interviews, LinkedIn, alumni mentors — launch honestly." },
    { door: "explore", route: "marketplace", icon: "shopping-bag", title: "Marketplace",
      body: "Buy help, sell what you know, pass it on. Keep 90%." },
    { door: "explore", route: "marketplace", href: "marketplace?tab=materials",
      icon: "book-open", title: "Books & materials",
      body: "Seniors pass textbooks, notes, lab kits and instruments down — by course or ISBN, same-college pickup." },
    { door: "explore", route: "marketplace-extras", icon: "key", title: "Rent, roommates & deals",
      body: "Rent textbooks and dorm gear, find adult roommates and rooms safely, and claim curated student deals." },
    { door: "explore", route: "earn", icon: "wallet", title: "Sell & earn",
      body: "Tutor, sell notes and services. One published fee." },
    { door: "explore", route: "summer-bridge", icon: "flag", title: "Summer Bridge",
      body: "Deposited? One calm checklist from deposit to move-in — aid, housing, orientation, holds, billing." },
    { door: "explore", route: "major-fit", icon: "compass", title: "Major Fit Validator",
      body: "Thinking of switching majors? Honest credit math and fit signals, side by side — a thinking aid, never a promise." },
    { door: "explore", route: "aid-appeal", icon: "wallet", title: "Financial Aid Appeal Planner",
      body: "Ask a college to look again: your facts, documents, and remaining gap in order, plus a letter script from your own entries — the college decides, nothing sent." },
    { door: "explore", route: "transfer-credit", icon: "clipboard-list", title: "Transfer Credit Planner",
      body: "Track courses you hope will transfer: credits by status, document checklist by name only, and a registrar script from your own entries — the receiving college decides, nothing sent." },
    { door: "explore", route: "study-abroad", icon: "compass", title: "Study Abroad Planner",
      body: "Compare programs from your own entered facts: deadline, estimated cost minus aid, course-approval checks, and an advisor script — your college and program decide, nothing sent." },
    { door: "explore", route: "research-opportunities", icon: "flask", title: "Research Opportunity Planner",
      body: "Track labs and programs from your own entered facts: deadline, hours per week, eligibility checks, and an introduction script — the lab and college decide, nothing sent." },
    { door: "explore", route: "grad-school", icon: "graduation-cap", title: "Graduate School Application Planner",
      body: "Track graduate programs from your own entered facts: deadline, yearly cost minus funding, checks, and an advisor script — the program decides, nothing sent." },
    { door: "explore", route: "access-plan", icon: "shield", title: "Accessibility Support Planner",
      body: "Plan support requests from your own entered facts: support needed, checks, and a review date — never a diagnosis, the accessibility office decides, nothing sent." },
    { door: "explore", route: "commute-plan", icon: "map-pin", title: "Commuter Student Planner",
      body: "Plan your commute from your own entered facts: route, weekly minutes, monthly cost you enter, checks, and a review date — no live transit data, nothing sent." },
    { door: "profile", route: "journey", icon: "compass", title: "My journey & consent",
      body: "Goals, struggles, interests, target colleges and careers — plus exactly what recommendations and AI may use." },
    { door: "profile", route: "profile", icon: "users", title: "Profile & settings",
      body: "Who you are, your persona, plan and invite link." }
  ];
  function doorItems(profile, door) {
    return DOOR_ITEMS.filter(function (item) {
      return item.door === door && navShows(profile, item.route);
    });
  }

  /* Ask Class Circle: one universal entry. Search-shaped queries go
     to the right inventory; everything else goes to Circle AI with
     the question prefilled. Never a dead end. */
  function askRoute(query, profile) {
    var q = String(query || "").trim();
    if (!q) return { route: "ai", params: {}, kind: "ai" };
    var n = norm(q);
    function has(words) {
      return words.some(function (w) { return n.indexOf(w) !== -1; });
    }
    if (has(["journey profile", "my journey", "consent", "export my data",
             "delete my data", "recommendations for me", "progress coach",
             "weekly summary", "what should i do next"]))
      return { route: "journey", params: {}, kind: "journey" };
    if (has(["reach target likely", "eligibility", "virtual tour",
             "college review", "campus life", "accommodation at",
             "dorms at", "housing at"]))
      return showsApply(profile)
        ? { route: "colleges", params: { q: q }, kind: "colleges" }
        : { route: "ai", params: { prompt: q }, kind: "ai" };
    if (has(["office hours", "office-hours", "talk to my professor",
             "talk to my teacher", "ask my professor", "ask my teacher",
             "recommendation letter prep", "meet my lecturer"]))
      return { route: "office-hours", params: {}, kind: "office-hours" };
    if (has(["grade rescue", "rescue my grade", "save my grade",
             "failing", "fail this", "raise my grade",
             "improve my grade", "bring my grade up",
             "get my grade up", "what do i need to pass",
             "need to pass", "pass this class", "pass this course",
             "grade plan", "behind in my class", "behind in class"]))
      return { route: "grade-rescue", params: {}, kind: "grade-rescue" };
    if (has(["major fit", "switch majors", "switch my major",
             "switching majors", "should i switch", "change my major",
             "changing majors", "changing my major", "wrong major",
             "major regret", "regret my major", "hate my major",
             "drop my major", "leave my major", "is my major right",
             "major validator", "credits lost if i switch"]))
      return { route: "major-fit", params: {}, kind: "major-fit" };
    if (has(["drop a class", "drop my class",
             "drop this class", "drop a course",
             "drop my course", "drop this course",
             "dropping a class", "dropping a course",
             "withdraw from a course",
             "withdraw from my class",
             "withdraw from this course",
             "course withdrawal", "should i drop",
             "w on my transcript", "add drop deadline",
             "add/drop"]))
      return { route: "course-drop", params: {},
               kind: "course-drop" };
    if (has(["registration planner", "registration",
             "register for classes", "register for class",
             "registering for classes", "add drop",
             "waitlist", "wait list",
             "class schedule conflict",
             "schedule conflict", "classes conflict",
             "will my classes fit",
             "backup section", "section fills",
             "section is full"]))
      return { route: "registration", params: {},
               kind: "registration" };
    if (has(["group project", "team project", "group work",
             "group assignment", "team assignment",
             "group presentation", "team contract",
             "project roles", "silent teammate",
             "teammate not helping", "teammates not helping",
             "group member not", "team planner"]))
      return { route: "group-project", params: {},
               kind: "group-project" };
    if (has(["study memory", "memory inbox",
             "capture a note", "capture inbox",
             "note inbox", "notes inbox",
             "weekly review", "review my notes",
             "organize my notes", "organise my notes",
             "quick note inbox"]))
      return { route: "study-memory", params: {},
               kind: "study-memory" };
    if (has(["textbook cost", "access code",
             "cheaper textbook", "textbook too expensive",
             "expensive textbook", "rent or buy textbook",
             "textbook saver", "save on textbooks",
             "save money on textbook",
             "do i need the textbook",
             "older edition textbook",
             "library reserve textbook"]))
      return { route: "textbook-saver", params: {},
               kind: "textbook-saver" };
    if (has(["grad school", "graduate school",
             "grad-school", "graduate program",
             "grad program", "phd program",
             "ph.d program", "masters program",
             "master's program", "graduate application",
             "grad application", "apply to grad",
             "applying to grad"]))
      return { route: "grad-school", params: {},
               kind: "grad-school" };
    if (has(["research opportunity",
             "research opportunities",
             "undergraduate research", "research lab",
             "join a lab", "joining a lab",
             "research position", "research program",
             "reu program", "faculty research",
             "research experience for undergraduates"]))
      return { route: "research-opportunities",
               params: {},
               kind: "research-opportunities" };
    if (has(["study abroad", "semester abroad",
             "summer abroad", "year abroad",
             "exchange program", "exchange semester",
             "study overseas", "program abroad"]))
      return { route: "study-abroad", params: {},
               kind: "study-abroad" };
    if (has(["degree progress", "am i on track to graduate",
             "on track to graduate", "credits remaining",
             "how many credits do i have left",
             "credits left to graduate",
             "graduation requirements",
             "degree requirements",
             "remaining requirements",
             "requirements remaining",
             "am i on track"]))
      return { route: "degree-progress", params: {},
               kind: "degree-progress" };
    if (has(["transfer credit", "will my credits transfer",
             "will my credit transfer",
             "will this course transfer",
             "will these courses transfer",
             "transfer my credits", "transfer courses",
             "transfer course", "credit evaluation",
             "transfer evaluation", "credits transfer",
             "course transfer"]))
      return { route: "transfer-credit", params: {},
               kind: "transfer-credit" };
    if (has(["aid appeal", "financial aid appeal",
             "appeal my financial aid", "appeal my aid",
             "appeal aid", "aid reconsideration",
             "financial aid reconsideration",
             "reconsider my aid", "reconsideration request",
             "competing offer", "other college offered",
             "negotiate financial aid", "negotiate my aid",
             "ask for more aid", "appeal letter",
             "more aid from"]))
      return { route: "aid-appeal", params: {},
               kind: "aid-appeal" };
    if (has(["money companion", "budget", "meal plan",
             "meal-plan", "meal swipes", "student loan",
             "loan payoff", "pay off my loan", "loan payment",
             "safe to spend", "weekly spending", "spending plan",
             "money plan", "semester budget", "ran out of money",
             "out of money", "emergency fund",
             "emergency cushion", "food pantry", "basic needs",
             "how much can i spend", "save money",
             "saving money", "my savings", "afford rent"]))
      return { route: "money-companion", params: {},
               kind: "money-companion" };
    if (has(["summer bridge", "summer melt", "melt away",
             "deposited", "paid my deposit", "enrollment deposit",
             "after deposit", "move-in", "move in day",
             "before college starts", "admitted what next",
             "orientation checklist", "first week of college"]))
      return { route: "summer-bridge", params: {}, kind: "summer-bridge" };
    if (has(["landlord", "apartment", "security deposit",
             "rent deposit", "deposit back", "my deposit",
             "housing safety", "lease safety", "housing planner",
             "housing costs", "true cost of housing",
             "move-in costs", "move in costs", "renters insurance",
             "renter insurance", "guarantor", "early termination",
             "sublet rule", "subletting rules"]) ||
        /(^|[^a-z])lease([^a-z]|$)/.test(n) ||
        n === "housing" || n === "deposit")
      return { route: "housing-safety", params: {},
               kind: "housing-safety" };
    if (has(["mood check", "check in with myself", "journal", "breathing",
             "mindfulness", "meditation", "sleep tracker", "sleep log",
             "counseling", "counselling", "crisis line", "988",
             "exam stress", "feeling stressed", "anxious", "wellbeing",
             "well-being", "peer support", "wind down"]))
      return { route: "wellbeing", params: {}, kind: "wellbeing" };
    if (has(["campus office", "campus offices", "office navigator",
             "who do i ask", "who should i ask", "which office",
             "who handles", "who owns my problem", "bursar",
             "registrar", "hold on my account", "account hold",
             "dean of students", "which department handles",
             "who do i contact about", "who is responsible for my"]))
      return { route: "campus-offices", params: {},
               kind: "campus-offices" };
    if (has(["accessibility", "access-plan",
             "disability support", "disability services",
             "accommodation letter",
             "exam accommodation",
             "classroom accommodation",
             "testing accommodation"]))
      return { route: "access-plan", params: {},
               kind: "access-plan" };
    if (has(["commute", "commuter", "commute-plan",
             "bus pass", "parking pass",
             "transit pass", "getting to campus",
             "get to campus", "drive to campus",
             "bus to campus", "train to campus"]))
      return { route: "commute-plan", params: {},
               kind: "commute-plan" };
    if (has(["roommate agreement", "roommate conflict",
             "roommate chores", "chores", "quiet hours",
             "split rent with roommates",
             "split rent with my roommate",
             "split bills with roommates",
             "roommate split", "guests staying over",
             "roommate guests", "roommate rules"]))
      return { route: "roommate-agreement", params: {},
               kind: "roommate-agreement" };
    if (has(["habit", "reminder", "remind me", "distraction", "burnout", "pomodoro",
             "accountability", "daily question", "focus timer",
             "study challenge", "weekly planner", "day planner"]))
      return { route: "focus", params: {}, kind: "focus" };
    if (has(["quiz", "flashcard", "flash card", "practice test",
             "mock exam", "revision plan", "summarize my lecture",
             "document tutor"]))
      return { route: "study", params: {}, kind: "study" };
    if (has(["campus event", "events board", "rsvp", "activity feed",
             "studying now", "peer mentor", "mentorship", "q&a",
             "ask a question"]))
      return { route: "community", params: {}, kind: "community" };
    if (has(["portfolio", "internship", "linkedin", "alumni",
             "mock interview", "career dashboard", "first job",
             "job application", "referral"]))
      return { route: "career", params: {}, kind: "career" };
    if (has(["tutor", "mentor", "senior", "teach me", "help with"]))
      return { route: "tutors", params: { q: q }, kind: "people" };
    if (has(["buddy", "study partner", "study group", "classmate", "friend"]))
      return { route: "buddies", params: { q: q }, kind: "people" };
    if (has(["isbn", "reading list", "open textbook", "open resources",
             "oer", "my shelf", "wishlist", "wish list", "shared notes",
             "book review", "find my textbook", "required reading",
             "free textbook"]))
      return { route: "books", params: { q: q }, kind: "books" };
    if (has(["rent a", "rental", "roommate", "sublet", "accommodation",
             "student discount", "student deal", "seller analytics",
             "featured listing", "room near campus", "housing near"]))
      return { route: "marketplace-extras", params: { q: q }, kind: "extras" };
    if (has(["buy", "sell", "book", "textbook", "notes", "dorm", "furniture", "cheap"]))
      return { route: "marketplace", params: { q: q }, kind: "listings" };
    if (has(["scholarship", "net price", "tuition calculator",
             "interview prep", "resume builder",
             "recommendation letter", "recommender", "aid offer",
             "financial aid comparison"]))
      return showsApply(profile)
        ? { route: "admissions", params: {}, kind: "admissions" }
        : { route: "ai", params: { prompt: q }, kind: "ai" };
    if (has(["college", "university", "school", "admission", "apply"]))
      return showsApply(profile)
        ? { route: "colleges", params: { q: q }, kind: "colleges" }
        : { route: "ai", params: { prompt: q }, kind: "ai" };
    if (has(["interest quiz", "career quiz", "what should i study",
             "what major", "which major", "riasec", "assessment",
             "certification", "certificate course", "roadmap",
             "salary", "how much do", "online course", "open course",
             "prerequisite", "minor in"]))
      return { route: "discover", params: {}, kind: "discover" };
    if (has(["course", "major", "subject", "degree", "career", "job"]))
      return { route: "majors", params: { q: q }, kind: "courses" };
    if (has(["assignment", "homework", "timetable", "schedule", "grades",
             "gpa", "attendance", "syllabus", "due"]))
      return { route: "academic", params: {}, kind: "academic" };
    if (has(["exam", "test", "deadline", "plan"]))
      return { route: "ai", params: { prompt: q, mode: "deadline_plan" }, kind: "ai" };
    return { route: "ai", params: { prompt: q }, kind: "ai" };
  }

  /* My Day: today's command center from real data. data: {apps,
     components, exams, sessions, semesterPlan, pendingRequests,
     goals, streak}. Persona-specific via dashboardNextStep; HS
     never sees earnings, college never sees essay deadlines. */
  function myDay(profile, data, today) {
    data = data || {};
    var items = [];
    (data.exams || []).forEach(function (e) {
      var d = daysUntil(e.exam_date, today);
      if (d >= 0 && d <= 14) items.push({ kind: "exam", icon: "alarm-clock",
        title: e.subject + " exam", detail: d === 0 ? "Today" : "in " + d + " day(s)",
        days: d, route: "exams" });
    });
    if (showsApply(profile)) {
      (data.apps || []).forEach(function (a) {
        if (!a.deadline) return;
        var d = daysUntil(a.deadline, today);
        if (d >= 0 && d <= 30) items.push({ kind: "deadline",
          icon: "clipboard-list", title: a.college_name + " application",
          detail: d === 0 ? "Due today" : "Due in " + d + " day(s)",
          days: d, route: "apply" });
      });
    }
    (data.sessions || []).forEach(function (s) {
      if (s.status === "requested" || s.status === "accepted")
        items.push({ kind: "session", icon: "users",
          title: (s.subject || "Study") + " session",
          detail: s.status === "requested" ? "Request pending" : "Accepted — show up for each other",
          days: 99, route: "dashboard" });
    });
    /* Academic Hub (v1.18): overdue + due work and today's
       classes from real rows. */
    var workGroups = groupAssignments(data.assignments || [], today);
    workGroups.overdue.slice(0, 3).forEach(function (a) {
      items.push({ kind: "overdue", icon: "alert-circle",
        title: a.subject + ": " + a.title, detail: "Overdue",
        days: -1, route: "academic" });
    });
    workGroups.today.forEach(function (a) {
      items.push({ kind: "assignment", icon: "clipboard-list",
        title: a.subject + ": " + a.title, detail: "Due today",
        days: 0, route: "academic" });
    });
    workGroups.week.slice(0, 3).forEach(function (a) {
      items.push({ kind: "assignment", icon: "clipboard-list",
        title: a.subject + ": " + a.title,
        detail: "Due " + String(a.due_at).slice(0, 10),
        days: Math.max(1, daysUntil(String(a.due_at).slice(0, 10), today)),
        route: "academic" });
    });
    var todayClasses = classesToday(data.classes || [], today);
    items.sort(function (a, b) { return a.days - b.days; });
    var goals = normalizeDailyGoals(data.goals);
    /* Focus & Productivity (v1.20): today's plan blocks, reminder
       center summary, daily question + today's challenge, weekly
       progress — all from real rows when the caller loaded them. */
    var focusDay = null;
    if (data.focus) {
      var f = data.focus;
      var reminders = buildReminders({
        assignments: data.assignments, exams: data.exams,
        studySessions: f.studySessions,
        sessionRequests: data.sessions, apps: data.apps,
        planBlocks: f.planBlocks, habits: f.habits,
        habitCheckins: f.habitCheckins, challenges: f.challenges,
        challengeCheckins: f.challengeCheckins,
        dailyAnswered: !!f.dailyAnswered, profile: profile,
        states: f.reminderStates
      }, f.reminderPrefs, today);
      focusDay = {
        planToday: planBlocksOn(f.planBlocks, today),
        reminders: reminders.slice(0, 5),
        reminderCount: reminders.length,
        dailyQuestion: dailyQuestion(profile, today),
        dailyAnswered: !!f.dailyAnswered,
        answerStreak: dailyAnswerStreak(f.dailyAnswers, today),
        todaysChallenge: todaysChallenge(profile, today),
        weekly: weeklyProgress(f, today),
        burnout: burnoutSignals(f, today),
        habitsDue: habitStats(f.habits, f.habitCheckins, today)
          .filter(function (h) {
            return !h.checkedToday && !h.metTarget;
          }).length
      };
    }
    return {
      nextStep: dashboardNextStep(profile, data, today),
      items: items.slice(0, 6),
      todayClasses: todayClasses,
      overdueCount: workGroups.overdue.length,
      dueTodayCount: workGroups.today.length,
      goals: goals,
      goalsDone: goals.filter(function (g) { return g.done; }).length,
      streak: data.streak || null,
      focus: focusDay,
      persona: personaOf(profile)
    };
  }
  /* Daily goals: small, honest, stored per day on the device until
     synced goals ship. Max 5 — a day you can actually win. */
  function normalizeDailyGoals(goals) {
    return (Array.isArray(goals) ? goals : [])
      .map(function (g) {
        return { text: String((g && g.text) || "").trim().slice(0, 120),
                 done: !!(g && g.done) };
      })
      .filter(function (g) { return g.text; }).slice(0, 5);
  }
  function toggleDailyGoal(goals, index) {
    var list = normalizeDailyGoals(goals);
    if (list[index]) list[index].done = !list[index].done;
    return list;
  }
  /* Focus timer (Pomodoro): plan only — the UI runs the clock.
     25/5 classic, 50/10 deep; break is part of the work. */
  function focusPlan(minutes) {
    var m = Math.max(5, Math.min(120, Number(minutes) || 25));
    return { focusMinutes: m, breakMinutes: m >= 45 ? 10 : 5,
             label: m + " min focus · " + (m >= 45 ? 10 : 5) + " min break" };
  }

  /* Membership tiers (vision): Free / Pro / Pro Plus. Founding Pro
     keeps $4.99/$39 — below the vision's $7.99 anchor on purpose
     (docs/PRICING.md). Pro Plus is designed, not yet available:
     honest future tier, no fake checkout. */
  var PRICING_TIERS = [
    { id: "free", name: "Circle Free", monthly: 0, yearly: 0,
      status: "live", tagline: "The everyday student experience" },
    { id: "pro", name: "Circle Pro", monthly: 4.99, yearly: 39,
      status: "founding", tagline: "For students who want to perform better" },
    { id: "pro_plus", name: "Circle Pro Plus", monthly: 14.99, yearly: 119,
      status: "future", tagline: "A personal academic ecosystem — coming later" }
  ];

  /* ---------- growth engine (v1.17, docs/STRATEGY.md) ----------
     Acquisition -> engagement -> retention -> monetization, built
     on the network effect. Points are non-cash recognition only:
     badges now, Pro trial days when payments launch. Points are
     earned for activated referrals (profile + first real action),
     never for raw signups — no spam, no fake accounts. */
  var GROWTH = {
    pointsPerActivatedReferral: 10,
    pointsPerAmbassador: 50,
    activationDefinition: "profile created + first real action " +
      "(buddy/session/marketplace request, circle join or post, " +
      "help post, application, study check-in, listing)",
    adsPolicy: "Contextual and clearly labeled sponsored placements " +
      "only, later. Never in AI chat, private messages, grades, " +
      "wellbeing or financial surfaces. Minors: no behavioral " +
      "advertising, no profiling. No pay-to-rank in organic results."
  };
  function referralPoints(activated, isAmbassador) {
    var n = Math.max(0, Math.floor(Number(activated) || 0));
    return n * GROWTH.pointsPerActivatedReferral +
      (isAmbassador ? GROWTH.pointsPerAmbassador : 0);
  }
  function retentionPct(retained, eligible) {
    var e = Number(eligible) || 0;
    if (e <= 0) return null;
    return Math.round(1000 * (Number(retained) || 0) / e) / 10;
  }
  /* Invite Your Class link: one link per community, personal
     attribution rides along when the inviter is known. */
  function classInvitePath(circleCode, inviterCode) {
    if (!circleCode) return "pilot";
    return "class/" + encodeURIComponent(circleCode) +
      (inviterCode ? "/" + encodeURIComponent(inviterCode) : "");
  }
  function ambassadorEligible(profile) {
    if (!profile) return { ok: false, reason: "Join free first." };
    if (profile.is_minor)
      return { ok: false, reason: "Ambassadors represent ClassCircle " +
        "on campus, so the role is for students 18 and over." };
    if (profile.is_ambassador)
      return { ok: false, reason: "You already are a Campus Ambassador." };
    return { ok: true, reason: "" };
  }
  function validateAmbassadorApplication(input) {
    input = input || {};
    var errors = {};
    var campus = String(input.campus || "").trim();
    var pitch = String(input.pitch || "").trim();
    if (campus.length < 2 || campus.length > 160)
      errors.campus = "Name your school or college.";
    if (pitch.length < 20 || pitch.length > 1000)
      errors.pitch = "Tell us your plan in a sentence or two (20+ characters).";
    if (containsContactInfo(pitch))
      errors.pitch = "No contact details in the pitch — we reach you in-app.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }


  /* ---------- Academic Hub (v1.18, pillar 1) ----------
     Assignment/homework/project tracker, timetable, grades/GPA,
     attendance, syllabus topics, progress report. One system for
     every persona: high-school homework and college assignments
     are the same rows, only the labels change (academicLabels).
     All pure; rows come from academic_* tables (owner-only RLS).
     Grades are the student's own records — never ranked, never
     compared, never fed to ads or matching (docs/STRATEGY.md). */

  var ACADEMIC_KINDS = ["homework", "assignment", "project"];
  var ACADEMIC_STATUSES = ["not_started", "in_progress", "submitted",
                           "graded"];
  var ACADEMIC_PRIORITIES = ["low", "normal", "high"];
  var ATTENDANCE_STATUSES = ["present", "absent", "late"];
  var TOPIC_CONFIDENCE = ["not_started", "learning", "confident"];
  var DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday",
                   "Thursday", "Friday", "Saturday"];
  /* Attendance shortage warning below this percent (common school
     floor; the UI labels it as a guide, not a school rule). */
  var ATTENDANCE_WARN_PCT = 75;

  function academicLabels(profile) {
    var hs = personaOf(profile) === "high_school";
    return {
      hub: "Academic Hub",
      work: hs ? "Homework" : "Assignments",
      workSingular: hs ? "homework" : "assignment",
      subject: hs ? "Subject" : "Course",
      timetable: hs ? "My timetable" : "Class schedule",
      teacher: hs ? "Teacher" : "Instructor",
      grades: "Grades & GPA"
    };
  }

  function validateAssignment(input) {
    input = input || {};
    var errors = {};
    var subject = String(input.subject || "").trim();
    var title = String(input.title || "").trim();
    if (subject.length < 1 || subject.length > 80)
      errors.subject = "Name the subject or course.";
    if (title.length < 1 || title.length > 160)
      errors.title = "Give it a short title.";
    if (!input.due_at || isNaN(Date.parse(input.due_at)))
      errors.due_at = "Pick a due date and time.";
    if (ACADEMIC_KINDS.indexOf(input.kind || "assignment") === -1)
      errors.kind = "Unknown type.";
    if (ACADEMIC_STATUSES.indexOf(input.status || "not_started") === -1)
      errors.status = "Unknown status.";
    if (ACADEMIC_PRIORITIES.indexOf(input.priority || "normal") === -1)
      errors.priority = "Unknown priority.";
    if (String(input.notes || "").length > 1000)
      errors.notes = "Notes are capped at 1000 characters.";
    if (String(input.group_members || "").length > 300)
      errors.group_members = "Member names are capped at 300 characters.";
    if (containsContactInfo(input.group_members || "") ||
        containsContactInfo(input.notes || ""))
      errors.notes = "No contact details here — names only, please.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Milestones/tasks: [{label, done}], capped like daily goals. */
  function normalizeSubtasks(subtasks) {
    return (Array.isArray(subtasks) ? subtasks : [])
      .map(function (s) {
        return { label: String((s && s.label) || "").trim().slice(0, 120),
                 done: !!(s && s.done) };
      })
      .filter(function (s) { return s.label; }).slice(0, 20);
  }
  function subtaskProgress(subtasks) {
    var list = normalizeSubtasks(subtasks);
    var done = list.filter(function (s) { return s.done; }).length;
    return { done: done, total: list.length,
             pct: list.length ? Math.round(100 * done / list.length) : null };
  }
  function assignmentDone(a) {
    return a && (a.status === "submitted" || a.status === "graded");
  }
  /* Group open work the way a student scans it: overdue first,
     then due today, this week, later; finished work last.
     Sort inside a group: due time, then high priority first. */
  function groupAssignments(assignments, now) {
    var t = now ? new Date(now).getTime() : Date.now();
    var dayMs = 86400000;
    var startToday = new Date(t); startToday.setHours(0, 0, 0, 0);
    var groups = { overdue: [], today: [], week: [], later: [], done: [] };
    (assignments || []).forEach(function (a) {
      if (assignmentDone(a)) { groups.done.push(a); return; }
      var due = Date.parse(a.due_at);
      if (isNaN(due)) { groups.later.push(a); return; }
      if (due < t) groups.overdue.push(a);
      else if (due < startToday.getTime() + dayMs) groups.today.push(a);
      else if (due < startToday.getTime() + 7 * dayMs) groups.week.push(a);
      else groups.later.push(a);
    });
    var pri = { high: 0, normal: 1, low: 2 };
    Object.keys(groups).forEach(function (k) {
      groups[k].sort(function (a, b) {
        return (Date.parse(a.due_at) - Date.parse(b.due_at)) ||
          ((pri[a.priority] != null ? pri[a.priority] : 1) -
           (pri[b.priority] != null ? pri[b.priority] : 1));
      });
    });
    return groups;
  }
  function assignmentStats(assignments, now) {
    var list = assignments || [];
    var g = groupAssignments(list, now);
    var done = g.done.length;
    return { total: list.length, done: done, open: list.length - done,
      overdue: g.overdue.length, dueToday: g.today.length,
      dueThisWeek: g.today.length + g.week.length,
      completionPct: list.length ? Math.round(100 * done / list.length)
                                  : null };
  }

  function validateClassSlot(input) {
    input = input || {};
    var errors = {};
    if (String(input.course || "").trim().length < 1 ||
        String(input.course || "").trim().length > 80)
      errors.course = "Name the course or subject.";
    var day = Number(input.day_of_week);
    if (!(day >= 0 && day <= 6) || Math.floor(day) !== day)
      errors.day_of_week = "Pick a day.";
    var timeRe = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
    if (!timeRe.test(String(input.start_time || "")))
      errors.start_time = "Pick a start time.";
    if (!timeRe.test(String(input.end_time || "")))
      errors.end_time = "Pick an end time.";
    if (!errors.start_time && !errors.end_time &&
        String(input.end_time) <= String(input.start_time))
      errors.end_time = "End time must be after start time.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Weekly timetable grouped Mon..Sun (students read weeks that
     way), each day sorted by start time. */
  function timetableByDay(classes) {
    var order = [1, 2, 3, 4, 5, 6, 0];
    return order.map(function (day) {
      return { day: day, name: DAY_NAMES[day],
        slots: (classes || []).filter(function (c) {
          return Number(c.day_of_week) === day;
        }).sort(function (a, b) {
          return String(a.start_time).localeCompare(String(b.start_time));
        }) };
    });
  }
  function classesToday(classes, today) {
    var day = (today ? new Date(today) : new Date()).getDay();
    return timetableByDay(classes).filter(function (d) {
      return d.day === day;
    })[0].slots;
  }

  /* ---- grades & GPA (4.0 scale, standard US letter bands) ---- */
  var GRADE_POINTS = { "A+": 4.0, "A": 4.0, "A-": 3.7, "B+": 3.3,
    "B": 3.0, "B-": 2.7, "C+": 2.3, "C": 2.0, "C-": 1.7,
    "D+": 1.3, "D": 1.0, "D-": 0.7, "F": 0.0 };
  var LETTER_MIDPOINT = { "A+": 98, "A": 95, "A-": 91, "B+": 88,
    "B": 85, "B-": 81, "C+": 78, "C": 75, "C-": 71, "D+": 68,
    "D": 65, "D-": 61, "F": 50 };
  function letterForPercent(pct) {
    var p = Number(pct);
    if (isNaN(p)) return null;
    if (p >= 97) return "A+"; if (p >= 93) return "A";
    if (p >= 90) return "A-"; if (p >= 87) return "B+";
    if (p >= 83) return "B";  if (p >= 80) return "B-";
    if (p >= 77) return "C+"; if (p >= 73) return "C";
    if (p >= 70) return "C-"; if (p >= 67) return "D+";
    if (p >= 63) return "D";  if (p >= 60) return "D-";
    return "F";
  }
  function gradePercent(grade) {
    if (!grade) return null;
    var earned = Number(grade.points_earned);
    var possible = Number(grade.points_possible);
    if (grade.points_earned != null && grade.points_possible != null &&
        possible > 0)
      return Math.round(1000 * earned / possible) / 10;
    if (grade.percent != null && !isNaN(Number(grade.percent)))
      return Number(grade.percent);
    if (grade.letter && LETTER_MIDPOINT[grade.letter] != null)
      return LETTER_MIDPOINT[grade.letter];
    return null;
  }
  function validateGrade(input) {
    input = input || {};
    var errors = {};
    if (String(input.course || "").trim().length < 1)
      errors.course = "Name the course or subject.";
    var hasPercent = input.percent != null && input.percent !== "";
    var hasPoints = input.points_earned != null &&
      input.points_earned !== "" && input.points_possible != null &&
      input.points_possible !== "";
    var hasLetter = !!input.letter;
    if (!hasPercent && !hasPoints && !hasLetter)
      errors.percent = "Add a percent, points, or a letter grade.";
    if (hasPercent && !(Number(input.percent) >= 0 &&
                        Number(input.percent) <= 110))
      errors.percent = "Percent must be between 0 and 110.";
    if (hasPoints && !(Number(input.points_possible) > 0 &&
                       Number(input.points_earned) >= 0))
      errors.points_possible = "Points possible must be above zero.";
    if (hasLetter && GRADE_POINTS[input.letter] == null)
      errors.letter = "Unknown letter grade.";
    var credits = Number(input.credits == null ? 3 : input.credits);
    if (!(credits > 0 && credits <= 12))
      errors.credits = "Credits must be between 0.5 and 12.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Per-course standing: points-weighted when points exist,
     otherwise the average of percents. Credits = max on the
     course's rows (the course's credit value, entered once). */
  function courseGrades(grades) {
    var byCourse = {};
    (grades || []).forEach(function (g) {
      var key = String(g.course || "").trim();
      if (!key) return;
      if (!byCourse[key]) byCourse[key] = { course: key, items: [],
        credits: 0, earned: 0, possible: 0, pctSum: 0, pctCount: 0 };
      var c = byCourse[key];
      c.items.push(g);
      c.credits = Math.max(c.credits, Number(g.credits) || 0);
      if (g.points_earned != null && g.points_possible != null &&
          Number(g.points_possible) > 0) {
        c.earned += Number(g.points_earned);
        c.possible += Number(g.points_possible);
      } else {
        var p = gradePercent(g);
        if (p != null) { c.pctSum += p; c.pctCount++; }
      }
    });
    return Object.keys(byCourse).sort().map(function (key) {
      var c = byCourse[key];
      var pct = c.possible > 0
        ? Math.round(1000 * c.earned / c.possible) / 10
        : (c.pctCount ? Math.round(10 * c.pctSum / c.pctCount) / 10
                      : null);
      var letter = pct == null ? null : letterForPercent(pct);
      return { course: c.course, items: c.items,
        credits: c.credits || 3, percent: pct, letter: letter,
        points: letter ? GRADE_POINTS[letter] : null,
        earned: c.earned, possible: c.possible };
    });
  }
  /* Credit-weighted GPA on the 4.0 scale. Null when no grades —
     never invent a number. */
  function gpa(grades) {
    var courses = courseGrades(grades).filter(function (c) {
      return c.points != null;
    });
    if (!courses.length) return null;
    var weighted = 0, credits = 0;
    courses.forEach(function (c) {
      weighted += c.points * c.credits; credits += c.credits;
    });
    return { gpa: Math.round(100 * weighted / credits) / 100,
             credits: credits, courses: courses.length };
  }
  /* What-if: percent needed on the remaining points to finish at
     targetPercent. Honest states: already secured, reachable,
     or mathematically out of reach (needed > 100). */
  function gradeForecast(earned, possible, remainingPoints,
                         targetPercent) {
    var e = Number(earned) || 0, p = Number(possible) || 0;
    var r = Number(remainingPoints) || 0;
    var target = Number(targetPercent);
    if (!(target >= 0 && target <= 110) || p + r <= 0)
      return { ok: false, reason: "Add your points so far, the " +
        "points still to come, and a target percent." };
    var neededPoints = target / 100 * (p + r) - e;
    if (r <= 0) {
      var finalPct = Math.round(1000 * e / p) / 10;
      return { ok: true, state: finalPct >= target ? "secured"
        : "missed", neededPercent: null, finalPercent: finalPct,
        targetPercent: target };
    }
    var neededPercent = Math.round(1000 * neededPoints / r) / 10;
    return { ok: true,
      state: neededPercent <= 0 ? "secured"
        : neededPercent > 100 ? "out_of_reach" : "reachable",
      neededPercent: Math.max(0, neededPercent),
      currentPercent: p > 0 ? Math.round(1000 * e / p) / 10 : null,
      targetPercent: target };
  }
  /* Grade trend: percent by graded date, oldest first, capped. */
  function gradeTrend(grades) {
    return (grades || []).map(function (g) {
      return { date: String(g.graded_on || "").slice(0, 10),
               course: g.course, percent: gradePercent(g) };
    }).filter(function (g) { return g.date && g.percent != null; })
      .sort(function (a, b) { return a.date.localeCompare(b.date); })
      .slice(-30);
  }

  /* ---- attendance ---- */
  function attendanceSummary(rows, warnPct) {
    var warn = warnPct == null ? ATTENDANCE_WARN_PCT : warnPct;
    var byCourse = {};
    (rows || []).forEach(function (r) {
      var key = String(r.course || "").trim();
      if (!key) return;
      if (!byCourse[key]) byCourse[key] = { course: key, present: 0,
        absent: 0, late: 0, total: 0 };
      var c = byCourse[key];
      if (ATTENDANCE_STATUSES.indexOf(r.status) !== -1) {
        c[r.status]++; c.total++;
      }
    });
    var courses = Object.keys(byCourse).sort().map(function (key) {
      var c = byCourse[key];
      /* Late still attended; the percent counts present + late. */
      c.pct = c.total
        ? Math.round(1000 * (c.present + c.late) / c.total) / 10 : null;
      c.warning = c.pct != null && c.pct < warn;
      /* Classes that can still be missed while staying at/above
         the warning line, assuming every future class is attended
         is the wrong frame — instead: how many straight attended
         classes to climb back to the line. */
      c.classesToRecover = 0;
      if (c.warning) {
        var attended = c.present + c.late, total = c.total, n = 0;
        while (100 * (attended + n) / (total + n) < warn && n < 365) n++;
        c.classesToRecover = n;
      }
      return c;
    });
    var total = courses.reduce(function (s, c) { return s + c.total; }, 0);
    var attended = courses.reduce(function (s, c) {
      return s + c.present + c.late; }, 0);
    return { courses: courses, total: total,
      overallPct: total ? Math.round(1000 * attended / total) / 10
                         : null,
      warnings: courses.filter(function (c) { return c.warning; })
        .map(function (c) { return c.course; }) };
  }

  /* ---- syllabus topics ---- */
  function topicProgress(topics) {
    var bySubject = {};
    (topics || []).forEach(function (t) {
      var key = String(t.subject || "").trim();
      if (!key) return;
      if (!bySubject[key]) bySubject[key] = { subject: key, total: 0,
        not_started: 0, learning: 0, confident: 0, topics: [] };
      var s = bySubject[key];
      s.topics.push(t); s.total++;
      if (TOPIC_CONFIDENCE.indexOf(t.confidence) !== -1)
        s[t.confidence]++;
      else s.not_started++;
    });
    var subjects = Object.keys(bySubject).sort().map(function (key) {
      var s = bySubject[key];
      /* Progress: confident counts full, learning counts half. */
      s.pct = s.total ? Math.round(100 *
        (s.confident + 0.5 * s.learning) / s.total) : null;
      return s;
    });
    var total = subjects.reduce(function (n, s) { return n + s.total; }, 0);
    var score = subjects.reduce(function (n, s) {
      return n + s.confident + 0.5 * s.learning; }, 0);
    return { subjects: subjects, total: total,
      overallPct: total ? Math.round(100 * score / total) : null };
  }

  /* ---- progress report: one honest summary, no single score
     for a student's worth (docs/VISION.md) ---- */
  function academicReport(data, now) {
    data = data || {};
    var work = assignmentStats(data.assignments || [], now);
    var g = gpa(data.grades || []);
    var att = attendanceSummary(data.attendance || []);
    var topics = topicProgress(data.topics || []);
    var trend = gradeTrend(data.grades || []);
    var half = Math.floor(trend.length / 2);
    function avg(list) {
      return list.length ? Math.round(10 * list.reduce(function (s, x) {
        return s + x.percent; }, 0) / list.length) / 10 : null;
    }
    return {
      completionPct: work.completionPct, openWork: work.open,
      overdue: work.overdue, dueThisWeek: work.dueThisWeek,
      gpa: g ? g.gpa : null, gpaCredits: g ? g.credits : null,
      attendancePct: att.overallPct, attendanceWarnings: att.warnings,
      topicPct: topics.overallPct, topicsTotal: topics.total,
      trend: trend,
      trendDelta: trend.length >= 4
        ? Math.round(10 * (avg(trend.slice(half)) -
                           avg(trend.slice(0, half)))) / 10
        : null,
      streak: data.streak || null
    };
  }


  /* ---------- AI Study Buddy (v1.19, pillar 2) ----------
     Quizzes, flashcards with spaced review, timed practice,
     document/lecture notes, weak topics, revision planner.
     Pure functions; rows live in study_* tables (owner RLS,
     circle-shared read for quizzes/decks). AI generation goes
     through /api/ai modes; everything here also works without
     AI (manual builder, rule-based planner, keyword search) —
     no fake AI answers anywhere. */

  var STUDY_SOURCES = ["manual", "ai"];
  var CARD_GRADES = ["again", "hard", "good", "easy"];
  var STUDY_NOTE_KINDS = ["document", "lecture_summary",
                          "revision_plan"];
  var QUIZ_MAX_QUESTIONS = 30;
  var DECK_MAX_CARDS = 200;
  var DOC_MAX_CHARS = 20000;

  function cleanText(v, max) {
    return String(v == null ? "" : v).trim().slice(0, max);
  }

  /* One quiz question shape everywhere (manual, AI, demo seed):
     {kind:"mcq"|"short", prompt, choices[], answerIndex,
      answerText, explanation, topic}. Invalid rows are dropped,
     never repaired into something the student did not write. */
  function normalizeQuizQuestions(questions) {
    return (Array.isArray(questions) ? questions : [])
      .map(function (q) {
        q = q || {};
        var kind = q.kind === "short" ? "short" : "mcq";
        var choices = (Array.isArray(q.choices) ? q.choices : [])
          .map(function (c) { return cleanText(c, 300); })
          .filter(Boolean).slice(0, 6);
        var answerIndex = Number(q.answerIndex);
        if (!isFinite(answerIndex)) answerIndex = 0;
        answerIndex = Math.max(0, Math.min(choices.length - 1,
                                           Math.floor(answerIndex)));
        return {
          kind: kind,
          prompt: cleanText(q.prompt, 600),
          choices: kind === "mcq" ? choices : [],
          answerIndex: kind === "mcq" ? answerIndex : null,
          answerText: cleanText(q.answerText, 300),
          explanation: cleanText(q.explanation, 800),
          topic: cleanText(q.topic, 120)
        };
      })
      .filter(function (q) {
        if (!q.prompt) return false;
        if (q.kind === "mcq") return q.choices.length >= 2;
        return !!q.answerText;
      })
      .slice(0, QUIZ_MAX_QUESTIONS);
  }

  function validateQuiz(input) {
    input = input || {};
    var errors = {};
    if (!cleanText(input.title, 160)) errors.title = "Give the quiz a title.";
    if (!cleanText(input.subject, 80)) errors.subject = "Name the subject or course.";
    var questions = normalizeQuizQuestions(input.questions);
    if (!questions.length)
      errors.questions = "Add at least one complete question.";
    if (STUDY_SOURCES.indexOf(input.source || "manual") === -1)
      errors.source = "Unknown source.";
    return { ok: Object.keys(errors).length === 0, errors: errors,
             questions: questions };
  }

  function normAnswer(s) {
    return String(s == null ? "" : s).toLowerCase()
      .replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  }
  /* Short answers: exact normalized match, or the expected answer
     appears inside the student's (multi-word) answer. The UI
     always shows the expected answer + explanation, so a strict
     miss is a learning moment, not a hidden grade. */
  function shortAnswerCorrect(given, expected) {
    var g = normAnswer(given), e = normAnswer(expected);
    if (!g || !e) return false;
    if (g === e) return true;
    return e.length >= 4 && (" " + g + " ").indexOf(" " + e + " ") !== -1;
  }

  /* answers: array aligned with questions — choice index for
     mcq, text for short. Returns score + per-question results +
     per-topic breakdown (the practice-test report). */
  function scoreQuiz(questions, answers) {
    var qs = normalizeQuizQuestions(questions);
    var given = Array.isArray(answers) ? answers : [];
    var results = qs.map(function (q, i) {
      var a = given[i];
      var correct = q.kind === "mcq"
        ? Number(a) === q.answerIndex
        : shortAnswerCorrect(a, q.answerText);
      return { index: i, kind: q.kind, prompt: q.prompt,
               topic: q.topic || "General", correct: correct,
               given: a == null ? "" : a,
               expected: q.kind === "mcq"
                 ? q.choices[q.answerIndex] : q.answerText,
               explanation: q.explanation };
    });
    var score = results.filter(function (r) { return r.correct; }).length;
    var byTopic = {};
    results.forEach(function (r) {
      var t = byTopic[r.topic] ||
        (byTopic[r.topic] = { topic: r.topic, correct: 0, total: 0 });
      t.total++; if (r.correct) t.correct++;
    });
    var breakdown = Object.keys(byTopic).map(function (k) {
      var t = byTopic[k];
      t.pct = t.total ? Math.round(100 * t.correct / t.total) : null;
      return t;
    }).sort(function (a, b) { return a.pct - b.pct; });
    return {
      score: score, total: qs.length,
      percent: qs.length ? Math.round(100 * score / qs.length) : null,
      results: results, breakdown: breakdown
    };
  }

  function normalizeCards(cards) {
    return (Array.isArray(cards) ? cards : [])
      .map(function (c) {
        c = c || {};
        return { front: cleanText(c.front, 600),
                 back: cleanText(c.back, 1200),
                 hint: cleanText(c.hint, 300) };
      })
      .filter(function (c) { return c.front && c.back; })
      .slice(0, DECK_MAX_CARDS);
  }

  function validateDeck(input) {
    input = input || {};
    var errors = {};
    if (!cleanText(input.title, 160)) errors.title = "Give the deck a title.";
    if (!cleanText(input.subject, 80)) errors.subject = "Name the subject or course.";
    if (STUDY_SOURCES.indexOf(input.source || "manual") === -1)
      errors.source = "Unknown source.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  function isoDay(d) {
    var x = d ? new Date(d) : new Date();
    if (isNaN(x)) x = new Date();
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" +
      pad(x.getDate());
  }
  function addDays(day, n) {
    var d = new Date(String(day) + "T12:00:00");
    if (isNaN(d)) d = new Date();
    d.setDate(d.getDate() + n);
    return isoDay(d);
  }

  /* SM-2-lite: again resets to tomorrow and counts a lapse;
     hard/good/easy grow the interval by the ease factor.
     Ease is clamped [1.3, 2.8]; intervals cap at 180 days so a
     school term never schedules past itself. */
  function sm2Review(card, grade, today) {
    card = card || {};
    var ease = Number(card.ease);
    if (!isFinite(ease) || ease <= 0) ease = 2.5;
    var interval = Math.max(0, Math.floor(Number(card.interval_days) || 0));
    var reps = Math.max(0, Math.floor(Number(card.repetitions) || 0));
    var lapses = Math.max(0, Math.floor(Number(card.lapses) || 0));
    var day = isoDay(today);
    var next;
    if (grade === "again") {
      ease = Math.max(1.3, ease - 0.2);
      reps = 0; lapses++; next = 1;
    } else if (grade === "hard") {
      ease = Math.max(1.3, ease - 0.15);
      reps++; next = interval < 1 ? 1
        : Math.max(1, Math.round(interval * 1.2));
    } else if (grade === "easy") {
      ease = Math.min(2.8, ease + 0.15);
      reps++; next = interval < 1 ? 4
        : Math.round(interval * ease * 1.3);
    } else { /* good (default) */
      grade = "good";
      reps++; next = interval < 1 ? 1
        : interval === 1 ? 3 : Math.round(interval * ease);
    }
    next = Math.max(1, Math.min(180, next));
    return {
      ease: Math.round(ease * 100) / 100,
      interval_days: next, repetitions: reps, lapses: lapses,
      due_on: addDays(day, next), last_grade: grade
    };
  }

  function dueCards(cards, today) {
    var day = isoDay(today);
    return (cards || []).filter(function (c) {
      return !c.due_on || String(c.due_on) <= day;
    }).sort(function (a, b) {
      return String(a.due_on || "").localeCompare(String(b.due_on || ""));
    });
  }
  function deckStats(decks, cards, today) {
    var day = isoDay(today);
    var byDeck = {};
    (cards || []).forEach(function (c) {
      var s = byDeck[c.deck_id] ||
        (byDeck[c.deck_id] = { total: 0, due: 0, mastered: 0 });
      s.total++;
      if (!c.due_on || String(c.due_on) <= day) s.due++;
      if ((Number(c.interval_days) || 0) >= 21) s.mastered++;
    });
    return (decks || []).map(function (d) {
      var s = byDeck[d.id] || { total: 0, due: 0, mastered: 0 };
      return { deck: d, total: s.total, due: s.due,
               mastered: s.mastered };
    });
  }

  /* Weak topics: quiz topic breakdowns (attempts carry
     topic_breakdown) merged with syllabus confidence. A topic is
     weak when scored under 70% across attempts, or confidence is
     not_started/learning with no strong quiz evidence. Sorted
     weakest first; every row carries next actions, not a label
     on the student. */
  function weakTopics(attempts, topics) {
    var byKey = {};
    function slot(subject, topic) {
      var key = norm(subject) + "|" + norm(topic);
      return byKey[key] || (byKey[key] = {
        subject: subject || "", topic: topic || "General",
        correct: 0, total: 0, confidence: null });
    }
    (attempts || []).forEach(function (a) {
      (Array.isArray(a.topic_breakdown) ? a.topic_breakdown : [])
        .forEach(function (t) {
          var s = slot(a.subject || "", t.topic);
          s.correct += Number(t.correct) || 0;
          s.total += Number(t.total) || 0;
        });
    });
    (topics || []).forEach(function (t) {
      var s = slot(t.subject, t.topic);
      s.confidence = t.confidence || null;
      if (!s.subject) s.subject = t.subject || "";
    });
    return Object.keys(byKey).map(function (k) {
      var s = byKey[k];
      s.pct = s.total ? Math.round(100 * s.correct / s.total) : null;
      s.weak = (s.pct !== null && s.pct < 70) ||
        (s.confidence === "not_started") ||
        (s.confidence === "learning" &&
         (s.pct === null || s.pct < 85));
      s.reason = s.pct !== null && s.pct < 70
        ? "Scored " + s.pct + "% across " + s.total +
          " practice question(s)"
        : s.confidence === "not_started"
          ? "Not started in your syllabus topics"
          : "Still marked as learning";
      s.actions = [
        { label: "Explain it simply", route: "ai",
          params: { mode: "explain15",
                    prompt: "Explain " + s.topic +
                      (s.subject ? " (" + s.subject + ")" : "") +
                      " like I am 15, step by step" } },
        { label: "Make flashcards", route: "study",
          params: { tab: "flashcards" } },
        { label: "Practice questions", route: "questions", params: {} },
        { label: "Find a tutor", route: "tutors", params: {} },
        { label: "Study with a buddy", route: "buddies", params: {} }
      ];
      return s;
    }).filter(function (s) { return s.weak; })
      .sort(function (a, b) {
        var pa = a.pct === null ? 50 : a.pct;
        var pb = b.pct === null ? 50 : b.pct;
        return pa - pb;
      }).slice(0, 12);
  }

  /* Rule-based revision planner (works with no AI): spread
     topics across the days before the exam, weakest first,
     interleaved so no day is one topic only, lighter final day,
     rest-aware minutes. AI may enrich the text, never replace
     the plan's honesty. */
  function revisionPlan(input, today) {
    input = input || {};
    var topics = (Array.isArray(input.topics) ? input.topics : [])
      .map(function (t) {
        if (typeof t === "string") return { topic: cleanText(t, 120), weight: 1 };
        return { topic: cleanText(t && t.topic, 120),
                 subject: cleanText(t && t.subject, 80),
                 weight: Math.max(1, Math.min(3,
                   Number(t && t.weight) || 1)) };
      }).filter(function (t) { return t.topic; }).slice(0, 30);
    var start = isoDay(today);
    var exam = input.examDate ? isoDay(input.examDate) : null;
    var minutes = Math.max(15, Math.min(480,
      Math.floor(Number(input.minutesPerDay) || 60)));
    if (!topics.length || !exam || exam <= start)
      return { ok: false, days: [],
               error: !topics.length
                 ? "Add at least one topic."
                 : "Pick an exam date after today." };
    var totalDays = Math.round(
      (Date.parse(exam + "T12:00:00") -
       Date.parse(start + "T12:00:00")) / 86400000);
    totalDays = Math.min(totalDays, 60);
    /* Weighted queue: heavier topics appear more often. */
    var queue = [];
    topics.forEach(function (t) {
      for (var i = 0; i < t.weight; i++) queue.push(t);
    });
    var days = [];
    for (var d = 0; d < totalDays; d++) {
      var isLast = d === totalDays - 1;
      var slots = isLast ? 1 : Math.min(3, queue.length);
      var picks = [];
      for (var s = 0; s < slots; s++)
        picks.push(queue[(d * slots + s) % queue.length]);
      var per = Math.max(10, Math.round(minutes / slots / 5) * 5);
      days.push({
        date: addDays(start, d),
        label: isLast ? "Light review + early night"
          : d === 0 ? "Start with the weakest topics"
          : "Learn, then test yourself",
        minutes: isLast ? Math.min(30, minutes) : minutes,
        items: picks.map(function (t) {
          return { topic: t.topic, subject: t.subject || "",
                   minutes: per,
                   task: isLast
                     ? "Skim notes + flashcards for " + t.topic
                     : "Study " + t.topic +
                       ", then answer practice questions from memory" };
        })
      });
    }
    return { ok: true, examDate: exam, totalDays: totalDays,
             minutesPerDay: minutes, days: days };
  }

  /* AI output parsing: the endpoint prompts for JSON only, but
     models wrap things — extract the first JSON array/object,
     then run the same normalizers as manual input. Anything
     unparseable returns [] and the UI says so honestly. */
  function extractJson(text) {
    var raw = String(text || "");
    var start = raw.search(/[\[{]/);
    if (start === -1) return null;
    for (var end = raw.length; end > start; end--) {
      try { return JSON.parse(raw.slice(start, end)); }
      catch (e) { /* shrink until valid */ }
    }
    return null;
  }
  function parseAiQuiz(text) {
    var data = extractJson(text);
    var list = Array.isArray(data) ? data
      : data && Array.isArray(data.questions) ? data.questions : [];
    return normalizeQuizQuestions(list.map(function (q) {
      q = q || {};
      /* Accept answer-as-text from the model too. */
      var choices = Array.isArray(q.choices) ? q.choices
        : Array.isArray(q.options) ? q.options : [];
      var idx = Number(q.answerIndex);
      if (!isFinite(idx) && q.answer != null)
        idx = choices.indexOf(q.answer);
      return {
        kind: q.kind === "short" || !choices.length ? "short" : "mcq",
        prompt: q.prompt || q.question || "",
        choices: choices, answerIndex: idx,
        answerText: q.answerText || (choices.length ? "" : q.answer) || "",
        explanation: q.explanation || "", topic: q.topic || ""
      };
    }));
  }
  function parseAiCards(text) {
    var data = extractJson(text);
    var list = Array.isArray(data) ? data
      : data && Array.isArray(data.cards) ? data.cards : [];
    return normalizeCards(list.map(function (c) {
      c = c || {};
      return { front: c.front || c.question || c.term || "",
               back: c.back || c.answer || c.definition || "",
               hint: c.hint || "" };
    }));
  }

  /* Non-AI document fallback: keyword line search so the
     document tutor still helps before the AI key exists.
     Labeled as search, never dressed up as an AI answer. */
  function documentSearch(text, query, limit) {
    var words = normAnswer(query).split(" ")
      .filter(function (w) { return w.length > 2; });
    if (!words.length) return [];
    return String(text || "").split(/\r?\n/)
      .map(function (line) { return line.trim(); })
      .filter(function (line) { return line.length > 3; })
      .map(function (line) {
        var low = " " + normAnswer(line) + " ";
        var score = words.filter(function (w) {
          return low.indexOf(w) !== -1;
        }).length;
        return { line: line.slice(0, 400), score: score };
      })
      .filter(function (x) { return x.score > 0; })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, Math.min(limit || 6, 12))
      .map(function (x) { return x.line; });
  }

  /* Non-AI lecture fallback: outline from headings/bullets and
     repeated key terms. Rule-based and labeled as such. */
  function lectureOutline(text) {
    var lines = String(text || "").split(/\r?\n/)
      .map(function (l) { return l.trim(); }).filter(Boolean);
    var headings = lines.filter(function (l) {
      return /^#{1,3}\s+/.test(l) ||
        (l.length <= 70 && /:$/.test(l)) ||
        (l.length <= 60 && l === l.toUpperCase() && /[A-Z]/.test(l));
    }).map(function (l) { return l.replace(/^#{1,3}\s+/, ""); })
      .slice(0, 12);
    var bullets = lines.filter(function (l) {
      return /^[-*•]\s+/.test(l);
    }).map(function (l) { return l.replace(/^[-*•]\s+/, ""); })
      .slice(0, 12);
    var counts = {};
    normAnswer(text).split(" ").forEach(function (w) {
      if (w.length >= 5) counts[w] = (counts[w] || 0) + 1;
    });
    var terms = Object.keys(counts)
      .filter(function (w) { return counts[w] >= 3; })
      .sort(function (a, b) { return counts[b] - counts[a]; })
      .slice(0, 10);
    return { headings: headings, bullets: bullets, keyTerms: terms,
             lineCount: lines.length };
  }

  function studyStats(quizzes, attempts, decks, cards, today) {
    var due = dueCards(cards, today).length;
    var percents = (attempts || [])
      .map(function (a) { return Number(a.percent); })
      .filter(function (p) { return isFinite(p); });
    return {
      quizzes: (quizzes || []).length,
      attempts: (attempts || []).length,
      decks: (decks || []).length,
      cards: (cards || []).length,
      dueCards: due,
      avgPercent: percents.length
        ? Math.round(percents.reduce(function (s, p) {
            return s + p; }, 0) / percents.length)
        : null,
      bestPercent: percents.length ? Math.max.apply(null, percents) : null
    };
  }


  /* ---------- Focus & Productivity (v1.20, pillar 3) ----------
     Habits, smart in-app reminders, planner, distraction journal,
     7/14/30-day challenges, accountability partners, analytics,
     gentle burnout signals, daily question + today's challenge.
     Pure functions; rows live in focus_* tables (owner RLS,
     circle-shared challenges, buddy-gated accountability).
     Honest rules: reminders are generated in-app from real rows —
     email preferences are saved for a future sender and the UI
     says plainly that nothing is emailed yet. Analytics show
     several signals, never one worth score. Burnout signals are
     gentle, non-diagnostic nudges toward rest and support. */

  var HABIT_CATEGORIES = ["study", "health", "mind", "social", "other"];
  var PLAN_BLOCK_TYPES = ["study", "class", "personal"];
  var DISTRACTION_TRIGGERS = ["phone", "social_media", "video",
    "games", "noise", "people", "tiredness", "stress", "other"];
  var CHALLENGE_DURATIONS = [7, 14, 30];
  var REMINDER_CATEGORIES = ["assignments", "exams", "sessions",
    "deadlines", "habits", "challenges", "planner", "daily"];

  function dayNumber(day) {
    var t = Date.parse(isoDay(day) + "T12:00:00Z");
    return Math.floor(t / 86400000);
  }
  function daysBetween(fromDay, toDay) {
    return dayNumber(toDay) - dayNumber(fromDay);
  }
  /* Monday-start week containing `day`. */
  function weekStart(day) {
    var d = new Date(isoDay(day) + "T12:00:00");
    var shift = (d.getDay() + 6) % 7;
    return addDays(isoDay(day), -shift);
  }
  function weekDays(day) {
    var start = weekStart(day), out = [];
    for (var i = 0; i < 7; i++) out.push(addDays(start, i));
    return out;
  }
  function inWeek(day, refDay) {
    var start = weekStart(refDay);
    return day >= start && day <= addDays(start, 6);
  }

  /* ---- habits ---- */
  function validateHabit(input) {
    input = input || {};
    var errors = {};
    if (!cleanText(input.name, 120))
      errors.name = "Name the habit — small and specific wins.";
    var target = Number(input.target_days_per_week);
    if (!(target >= 1 && target <= 7) || Math.floor(target) !== target)
      errors.target_days_per_week = "Pick 1 to 7 days a week.";
    if (input.category &&
        HABIT_CATEGORIES.indexOf(input.category) === -1)
      errors.category = "Unknown category.";
    if (input.cue && cleanText(input.cue, 160).length !==
        String(input.cue).trim().length)
      errors.cue = "Keep the cue under 160 characters.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Per-habit stats: this week's count vs target, check-in streak
     (consecutive days ending today or yesterday), last-7 pattern.
     A missed day never erases the habit — the week is the unit. */
  function habitStats(habits, checkins, today) {
    var day = isoDay(today);
    var byHabit = {};
    (checkins || []).forEach(function (c) {
      if (!c || !c.habit_id || !c.day) return;
      (byHabit[c.habit_id] = byHabit[c.habit_id] || {})
        [String(c.day).slice(0, 10)] = true;
    });
    return (habits || []).filter(function (h) {
      return h && h.active !== false;
    }).map(function (h) {
      var days = byHabit[h.id] || {};
      var week = weekDays(day);
      var weekCount = week.filter(function (d) { return days[d]; }).length;
      var target = Math.max(1, Math.min(7,
        Number(h.target_days_per_week) || 1));
      var streak = studyStreak(Object.keys(days), day);
      var last7 = [];
      for (var i = 6; i >= 0; i--) {
        var d = addDays(day, -i);
        last7.push({ day: d, done: !!days[d] });
      }
      return {
        habit: h, weekCount: weekCount, target: target,
        weekPct: Math.min(100, Math.round(100 * weekCount / target)),
        metTarget: weekCount >= target,
        checkedToday: !!days[day],
        streak: streak.current, longestStreak: streak.longest,
        totalCheckins: Object.keys(days).length,
        week: week.map(function (d) {
          return { day: d, done: !!days[d], isToday: d === day,
                   isFuture: d > day };
        }),
        last7: last7
      };
    });
  }

  /* ---- smart reminders (in-app, generated from real rows) ---- */
  function normalizeReminderPrefs(prefs) {
    prefs = prefs || {};
    function lead(v, dflt, max) {
      var n = Math.floor(Number(v));
      return isFinite(n) && n >= 0 ? Math.min(n, max) : dflt;
    }
    var out = {
      assignments: prefs.assignments !== false,
      exams: prefs.exams !== false,
      sessions: prefs.sessions !== false,
      deadlines: prefs.deadlines !== false,
      habits: prefs.habits !== false,
      challenges: prefs.challenges !== false,
      planner: prefs.planner !== false,
      daily: prefs.daily !== false,
      assignment_lead_days: lead(prefs.assignment_lead_days, 3, 30),
      exam_lead_days: lead(prefs.exam_lead_days, 7, 60),
      deadline_lead_days: lead(prefs.deadline_lead_days, 14, 90),
      session_lead_days: lead(prefs.session_lead_days, 2, 14),
      /* Email-ready: saved now, sent by nobody yet. The UI and
         docs/FOCUS.md say so; email_enabled only records intent
         for the future sender (opt-in, unsubscribe, minors via
         guardian). */
      email_enabled: !!prefs.email_enabled,
      email_digest: ["daily", "weekly", "off"].indexOf(
        prefs.email_digest) !== -1 ? prefs.email_digest : "daily",
      quiet_hours_start: cleanText(prefs.quiet_hours_start, 5) || "22:00",
      quiet_hours_end: cleanText(prefs.quiet_hours_end, 5) || "07:00"
    };
    return out;
  }
  /* data: {assignments, exams, studySessions, sessionRequests,
     apps, planBlocks, habits, habitCheckins, challenges,
     challengeCheckins, dailyAnswered, profile, states}
     states: [{reminder_key, state, snooze_until}] dismiss/snooze.
     Every reminder names its real source row; nothing is invented
     and nothing is sent anywhere — this list IS the delivery. */
  function buildReminders(data, prefs, today) {
    data = data || {};
    var p = normalizeReminderPrefs(prefs);
    var day = isoDay(today);
    var out = [];
    function push(r) {
      r.urgency = r.days < 0 || r.days === 0 ? "high"
        : r.days <= 2 ? "medium" : "low";
      out.push(r);
    }
    if (p.assignments) {
      (data.assignments || []).forEach(function (a) {
        if (assignmentDone(a) || !a.due_at) return;
        var dueDay = String(a.due_at).slice(0, 10);
        var d = daysBetween(day, dueDay);
        if (d < -14 || d > p.assignment_lead_days) return;
        push({ key: "assignment:" + a.id + ":" + dueDay,
          kind: "assignments", icon: "clipboard-list",
          title: (a.subject ? a.subject + ": " : "") + a.title,
          detail: d < 0 ? "Overdue by " + (-d) + " day(s)"
            : d === 0 ? "Due today" : "Due in " + d + " day(s)",
          days: d, route: "academic" });
      });
    }
    if (p.exams) {
      (data.exams || []).forEach(function (e) {
        if (!e.exam_date) return;
        var d = daysBetween(day, String(e.exam_date).slice(0, 10));
        if (d < 0 || d > p.exam_lead_days) return;
        push({ key: "exam:" + (e.id || e.subject) + ":" + e.exam_date,
          kind: "exams", icon: "alarm-clock",
          title: e.subject + " exam",
          detail: d === 0 ? "Today — you have done the work"
            : "In " + d + " day(s) — revision plan ready",
          days: d, route: "exams" });
      });
    }
    if (p.sessions) {
      (data.studySessions || []).forEach(function (s) {
        if (["proposed", "accepted"].indexOf(s.status) === -1) return;
        var when = String(s.starts_at || "").slice(0, 10);
        if (!when) return;
        var d = daysBetween(day, when);
        if (d < 0 || d > p.session_lead_days) return;
        push({ key: "study-session:" + s.id + ":" + when,
          kind: "sessions", icon: "users",
          title: "Study session: " + (s.topic || "with your buddy"),
          detail: (s.status === "proposed" ? "Proposal waiting · " : "") +
            (d === 0 ? "Today" : "In " + d + " day(s)"),
          days: d, route: "buddies" });
      });
      (data.sessionRequests || []).forEach(function (s) {
        if (["requested", "accepted"].indexOf(s.status) === -1) return;
        var when = String(s.proposed_time || "").slice(0, 10);
        if (!when) return;
        var d = daysBetween(day, when);
        if (d < 0 || d > p.session_lead_days) return;
        push({ key: "session:" + s.id + ":" + when,
          kind: "sessions", icon: "users",
          title: (s.subject || "Tutoring") + " session",
          detail: (s.status === "requested" ? "Request pending · " : "") +
            (d === 0 ? "Today" : "In " + d + " day(s)"),
          days: d, route: "tutors" });
      });
      (data.groupSessions || []).forEach(function (g) {
        if (norm(g.status) !== "published") return;
        var when = String(g.starts_at || "").slice(0, 10);
        if (!when) return;
        var d = daysBetween(day, when);
        if (d < 0 || d > p.session_lead_days) return;
        push({ key: "group-session:" + g.id + ":" + when,
          kind: "sessions", icon: "users",
          title: "Group session: " + (g.topic || g.subject || "tutoring"),
          detail: (g.seats_taken || 0) + "/" + (g.capacity || 0) +
            " seats · " + (d === 0 ? "Today" : "In " + d + " day(s)"),
          days: d, route: "tutors" });
      });
      (data.sessionRequests || []).forEach(function (s) {
        if (norm(s.status) !== "completed") return;
        if ((data.ratedSessionIds || []).indexOf(s.id) !== -1) return;
        if (data.profile && s.student_id !== data.profile.id) return;
        push({ key: "rate-session:" + s.id, kind: "sessions",
          icon: "star",
          title: "Rate your " + (s.subject || "tutoring") + " session",
          detail: "Ratings only come from completed sessions",
          days: 0, route: "tutors" });
      });
    }
    if (p.deadlines) {
      (data.savedScholarships || []).forEach(function (s) {
        if (!showsApply(data.profile)) return;
        if (!s.deadline || ["submitted", "awarded", "not_awarded"]
            .indexOf(norm(s.status)) !== -1) return;
        var sd = daysBetween(day, String(s.deadline).slice(0, 10));
        if (sd < -7 || sd > p.deadline_lead_days) return;
        push({ key: "scholarship:" + (s.id || s.scholarship_id) + ":" +
            s.deadline,
          kind: "deadlines", icon: "trophy",
          title: (s.scholarship_name || "Scholarship") + " deadline",
          detail: sd < 0 ? "Deadline passed " + (-sd) + " day(s) ago"
            : sd === 0 ? "Due today" : "Due in " + sd + " day(s)",
          days: sd, route: "admissions",
          params: { tab: "scholarships" } });
      });
      (data.recommenders || []).forEach(function (r) {
        if (!showsApply(data.profile)) return;
        if (!r.deadline || ["received", "thanked"]
            .indexOf(norm(r.status)) !== -1) return;
        var rd = daysBetween(day, String(r.deadline).slice(0, 10));
        if (rd < -7 || rd > p.deadline_lead_days) return;
        push({ key: "recommender:" + (r.id || r.name) + ":" + r.deadline,
          kind: "deadlines", icon: "pen-line",
          title: "Recommendation from " + (r.name || "recommender"),
          detail: rd < 0 ? "Deadline passed " + (-rd) + " day(s) ago"
            : rd === 0 ? "Due today" : "Due in " + rd + " day(s)",
          days: rd, route: "admissions",
          params: { tab: "recommenders" } });
      });
      (data.internships || []).forEach(function (r) {
        if (!r.deadline || ["offer", "rejected", "withdrawn"]
            .indexOf(norm(r.status)) !== -1) return;
        var idays = daysBetween(day, String(r.deadline).slice(0, 10));
        if (idays < -7 || idays > p.deadline_lead_days) return;
        push({ key: "internship:" + (r.id || r.company) + ":" +
            r.deadline,
          kind: "deadlines", icon: "briefcase",
          title: (r.company || "Internship") + " — " +
            (r.role_title || "application") + " deadline",
          detail: idays < 0
            ? "Deadline passed " + (-idays) + " day(s) ago — check the official page"
            : idays === 0 ? "Due today" : "Due in " + idays + " day(s)",
          days: idays, route: "career",
          params: { tab: "internships" } });
      });
      (data.certifications || []).forEach(function (c) {
        if (!c.target_date || ["earned", "expired"]
            .indexOf(norm(c.status)) !== -1) return;
        var cdays = daysBetween(day,
          String(c.target_date).slice(0, 10));
        if (cdays < -7 || cdays > p.deadline_lead_days) return;
        push({ key: "certification:" + (c.id || c.name) + ":" +
            c.target_date,
          kind: "deadlines", icon: "trophy",
          title: (c.name || "Certification") + " target date",
          detail: cdays < 0 ? "Target passed " + (-cdays) + " day(s) ago"
            : cdays === 0 ? "Target is today"
            : "Target in " + cdays + " day(s)",
          days: cdays, route: "career",
          params: { tab: "dashboard" } });
      });
      (data.apps || []).forEach(function (a) {
        if (!showsApply(data.profile)) return;
        if (!a.deadline || a.status === "submitted" ||
            a.status === "decision") return;
        var d = daysBetween(day, String(a.deadline).slice(0, 10));
        if (d < -7 || d > p.deadline_lead_days) return;
        push({ key: "deadline:" + (a.id || a.college_name) + ":" +
            a.deadline,
          kind: "deadlines", icon: "flag",
          title: a.college_name + " application",
          detail: d < 0 ? "Deadline passed " + (-d) + " day(s) ago"
            : d === 0 ? "Due today" : "Due in " + d + " day(s)",
          days: d, route: "apply" });
      });
    }
    if (p.planner) {
      (data.planBlocks || []).forEach(function (b) {
        if (b.done) return;
        var d = daysBetween(day, String(b.day || "").slice(0, 10));
        if (d < 0 || d > 1) return;
        push({ key: "plan:" + b.id + ":" + b.day,
          kind: "planner", icon: "calendar",
          title: b.title,
          detail: (d === 0 ? "Today" : "Tomorrow") +
            (b.start_time ? " · " + String(b.start_time).slice(0, 5) : "") +
            " · " + (b.block_type || "study"),
          days: d, route: "focus", params: { tab: "planner" } });
      });
    }
    if (p.habits) {
      habitStats(data.habits, data.habitCheckins, day)
        .forEach(function (s) {
          if (s.checkedToday || s.metTarget) return;
          push({ key: "habit:" + s.habit.id + ":" + day,
            kind: "habits", icon: "refresh",
            title: "Habit: " + s.habit.name,
            detail: s.weekCount + " of " + s.target +
              " day(s) this week — today still counts",
            days: 0, route: "focus", params: { tab: "habits" } });
        });
    }
    if (p.challenges) {
      var checked = {};
      (data.challengeCheckins || []).forEach(function (c) {
        if (String(c.day).slice(0, 10) === day)
          checked[c.challenge_id] = true;
      });
      (data.challenges || []).forEach(function (c) {
        var st = challengeState(c, [], day);
        if (st.status !== "active" || checked[c.id]) return;
        push({ key: "challenge:" + c.id + ":" + day,
          kind: "challenges", icon: "trophy",
          title: "Challenge check-in: " + c.title,
          detail: "Day " + st.dayOf + " of " + c.duration_days,
          days: 0, route: "focus", params: { tab: "challenges" } });
      });
    }
    if (p.daily && !data.dailyAnswered) {
      push({ key: "daily-question:" + day, kind: "daily",
        icon: "help-circle", title: "Today's daily question",
        detail: "One question, one minute — keep the streak alive",
        days: 0, route: "focus", params: { tab: "overview" } });
    }
    var states = {};
    (data.states || []).forEach(function (s) {
      states[s.reminder_key] = s;
    });
    return out.filter(function (r) {
      var s = states[r.key];
      if (!s) return true;
      if (s.state === "dismissed") return false;
      if (s.state === "snoozed" && s.snooze_until &&
          String(s.snooze_until).slice(0, 10) > day) return false;
      return true;
    }).sort(function (a, b) {
      return a.days - b.days || a.title.localeCompare(b.title);
    }).slice(0, 50);
  }

  /* ---- planner ---- */
  function validatePlanBlock(input) {
    input = input || {};
    var errors = {};
    if (!cleanText(input.title, 160))
      errors.title = "Give the block a title.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(input.day || "")))
      errors.day = "Pick a date.";
    if (PLAN_BLOCK_TYPES.indexOf(input.block_type || "study") === -1)
      errors.block_type = "Type must be study, class or personal.";
    var start = String(input.start_time || ""), end =
      String(input.end_time || "");
    if (start && !/^\d{2}:\d{2}/.test(start))
      errors.start_time = "Use a start time like 16:00.";
    if (end && !/^\d{2}:\d{2}/.test(end))
      errors.end_time = "Use an end time like 17:00.";
    if (start && end && end <= start)
      errors.end_time = "End time must be after the start time.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function planBlocksOn(blocks, day) {
    var d = isoDay(day);
    return (blocks || []).filter(function (b) {
      return String(b.day).slice(0, 10) === d;
    }).sort(function (a, b) {
      return String(a.start_time || "99").localeCompare(
        String(b.start_time || "99"));
    });
  }
  /* Week view: 7 day columns (Mon–Sun) with their blocks, plus
     planned study minutes. Simple editing, no drag required. */
  function planWeek(blocks, refDay) {
    return weekDays(refDay).map(function (d) {
      var list = planBlocksOn(blocks, d);
      var minutes = list.reduce(function (sum, b) {
        if (!b.start_time || !b.end_time) return sum;
        var s = String(b.start_time).split(":"),
            e = String(b.end_time).split(":");
        var diff = (Number(e[0]) * 60 + Number(e[1])) -
                   (Number(s[0]) * 60 + Number(s[1]));
        return sum + Math.max(0, diff);
      }, 0);
      return { day: d, blocks: list, plannedMinutes: minutes,
               done: list.filter(function (b) { return b.done; }).length };
    });
  }
  function planOverlaps(blocks, candidate) {
    if (!candidate || !candidate.start_time || !candidate.end_time)
      return [];
    return planBlocksOn(blocks, candidate.day).filter(function (b) {
      return b.id !== candidate.id && b.start_time && b.end_time &&
        String(candidate.start_time) < String(b.end_time) &&
        String(b.start_time) < String(candidate.end_time);
    });
  }

  /* ---- distraction journal ---- */
  function validateDistraction(input) {
    input = input || {};
    var errors = {};
    if (!cleanText(input.what, 160))
      errors.what = "What pulled you away? One honest line.";
    var mins = Number(input.minutes_lost);
    if (!(mins >= 1 && mins <= 720))
      errors.minutes_lost = "Minutes lost: 1 to 720.";
    if (input.trigger &&
        DISTRACTION_TRIGGERS.indexOf(input.trigger) === -1)
      errors.trigger = "Unknown trigger.";
    if (input.day && !/^\d{4}-\d{2}-\d{2}$/.test(String(input.day)))
      errors.day = "Pick a date.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function distractionHourBucket(hour) {
    var h = Number(hour);
    if (!isFinite(h)) return "unknown";
    if (h >= 5 && h < 12) return "morning";
    if (h >= 12 && h < 17) return "afternoon";
    if (h >= 17 && h < 22) return "evening";
    return "late night";
  }
  /* Patterns, not blame: totals, top triggers, time-of-day, and
     one plain observation the student can act on. */
  function distractionPatterns(logs, today) {
    var day = isoDay(today);
    var list = (logs || []).slice();
    var byTrigger = {}, byBucket = {}, totalMinutes = 0;
    var weekMinutes = 0, weekCount = 0;
    list.forEach(function (l) {
      var mins = Math.max(0, Number(l.minutes_lost) || 0);
      totalMinutes += mins;
      var t = l.trigger || "other";
      byTrigger[t] = byTrigger[t] || { trigger: t, count: 0, minutes: 0 };
      byTrigger[t].count++; byTrigger[t].minutes += mins;
      var bucket = distractionHourBucket(
        l.hour != null ? l.hour
          : l.occurred_at ? new Date(l.occurred_at).getHours() : null);
      byBucket[bucket] = byBucket[bucket] ||
        { bucket: bucket, count: 0, minutes: 0 };
      byBucket[bucket].count++; byBucket[bucket].minutes += mins;
      if (inWeek(String(l.day || "").slice(0, 10), day)) {
        weekMinutes += mins; weekCount++;
      }
    });
    var triggers = Object.keys(byTrigger).map(function (k) {
      return byTrigger[k];
    }).sort(function (a, b) { return b.minutes - a.minutes; });
    var buckets = Object.keys(byBucket).map(function (k) {
      return byBucket[k];
    }).sort(function (a, b) { return b.minutes - a.minutes; });
    var observation = null;
    if (triggers.length && list.length >= 3) {
      observation = "Most lost time comes from " +
        triggers[0].trigger.replace(/_/g, " ") + " (" +
        triggers[0].minutes + " min across " + triggers[0].count +
        " log(s))" + (buckets.length
          ? ", mostly in the " + buckets[0].bucket : "") +
        ". One small guardrail there beats willpower everywhere.";
    }
    return {
      count: list.length, totalMinutes: totalMinutes,
      avgMinutes: list.length
        ? Math.round(totalMinutes / list.length) : 0,
      weekCount: weekCount, weekMinutes: weekMinutes,
      triggers: triggers, buckets: buckets,
      observation: observation
    };
  }

  /* ---- study challenges: 7 / 14 / 30 days ---- */
  function validateChallenge(input) {
    input = input || {};
    var errors = {};
    if (!cleanText(input.title, 120))
      errors.title = "Name the challenge.";
    if (CHALLENGE_DURATIONS.indexOf(
        Number(input.duration_days)) === -1)
      errors.duration_days = "Challenges run 7, 14 or 30 days.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(input.starts_on || "")))
      errors.starts_on = "Pick a start date.";
    if (input.kind && ["personal", "circle"].indexOf(input.kind) === -1)
      errors.kind = "Personal or circle challenge.";
    if (input.kind === "circle" && !input.circle_id)
      errors.circle_id = "Pick the circle for a circle challenge.";
    var target = Number(input.daily_minutes || 0);
    if (!(target >= 0 && target <= 600))
      errors.daily_minutes = "Daily target: 0 to 600 minutes.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* State for one challenge from the viewer's own check-ins.
     Circle aggregates (participants, total check-ins) come from
     the challenge_aggregate RPC — counts only, no ranking. */
  function challengeState(challenge, checkins, today) {
    var day = isoDay(today);
    var start = String(challenge.starts_on || day).slice(0, 10);
    var duration = Number(challenge.duration_days) || 7;
    var end = addDays(start, duration - 1);
    var mine = (checkins || []).filter(function (c) {
      return c.challenge_id === challenge.id;
    });
    var days = {};
    var minutes = 0;
    mine.forEach(function (c) {
      days[String(c.day).slice(0, 10)] = true;
      minutes += Number(c.minutes) || 0;
    });
    var checkedDays = Object.keys(days).filter(function (d) {
      return d >= start && d <= end;
    }).length;
    var status = day < start ? "upcoming"
      : day > end ? "complete" : "active";
    var elapsed = status === "upcoming" ? 0
      : Math.min(duration, daysBetween(start, day) + 1);
    return {
      status: status, startsOn: start, endsOn: end,
      dayOf: elapsed, durationDays: duration,
      checkedDays: checkedDays, minutes: minutes,
      checkedToday: !!days[day],
      pct: Math.min(100, Math.round(100 * checkedDays / duration)),
      streak: studyStreak(Object.keys(days), day).current
    };
  }

  /* ---- accountability partner (buddy-gated) ---- */
  var ACCOUNTABILITY_PROMPTS = [
    "What is one win from this week, however small?",
    "What is your single most important focus next week?",
    "Where did you get stuck, and what would unstick you?",
    "What did you learn about how you study best?",
    "What is one thing you will say no to next week to protect focus?",
    "How is your energy — sleep, breaks, movement — honestly?",
    "What is the next small step on your hardest subject?",
    "What help could your partner actually give this week?"
  ];
  function accountabilityPrompt(today) {
    var idx = Math.abs(dayNumber(today)) %
      ACCOUNTABILITY_PROMPTS.length;
    return ACCOUNTABILITY_PROMPTS[idx];
  }
  /* Eligibility mirrors the DB: an accepted buddy request, no
     block, minors gates (canChat). Accountability adds its own
     mutual accept on top — buddy accept alone shares nothing. */
  function accountabilityEligible(me, other, request, blockedIds) {
    var gate = canChat(me, other, request, blockedIds);
    return { ok: gate.ok, reason: gate.reason };
  }
  function validateSharedGoal(input) {
    input = input || {};
    var errors = {};
    if (!cleanText(input.title, 160))
      errors.title = "Name the shared goal.";
    if (input.title && !moderateMessage(input.title).ok)
      errors.title = "Keep goals study-focused and kind — " +
        "no contact details.";
    if (input.status &&
        ["active", "done", "paused"].indexOf(input.status) === -1)
      errors.status = "Unknown status.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function validatePartnerCheckin(input) {
    input = input || {};
    var errors = {};
    ["wins", "focus_next", "support_ask"].forEach(function (f) {
      var v = cleanText(input[f], 600);
      if (v && !moderateMessage(v).ok)
        errors[f] = "Keep it study-focused and kind — " +
          "no contact details.";
    });
    if (!cleanText(input.wins, 600) &&
        !cleanText(input.focus_next, 600))
      errors.wins = "Share a win or next week's focus.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* ---- daily question + today's challenge ---- */
  /* Curated bank, rotating by day. personas: who the question is
     for — a high schooler never gets a college-only question and
     vice versa. Subjects let My Day prefer the student's own. */
  var DAILY_QUESTIONS = [
    { id: "dq-math-1", subject: "Mathematics", personas: ["high_school", "college"],
      prompt: "What is 15% of 200?", choices: ["20", "25", "30", "35"],
      answerIndex: 2, explanation: "10% of 200 is 20 and 5% is 10, so 15% is 30." },
    { id: "dq-math-2", subject: "Mathematics", personas: ["high_school"],
      prompt: "If x + 7 = 15, what is x?", choices: ["6", "7", "8", "9"],
      answerIndex: 2, explanation: "Subtract 7 from both sides: x = 8." },
    { id: "dq-math-3", subject: "Calculus", personas: ["college"],
      prompt: "What is the derivative of x^3?", choices: ["x^2", "3x^2", "3x", "x^4 / 4"],
      answerIndex: 1, explanation: "Power rule: bring the 3 down and reduce the power by one." },
    { id: "dq-bio-1", subject: "Biology", personas: ["high_school", "college"],
      prompt: "Which organelle produces most of a cell's ATP?",
      choices: ["Nucleus", "Ribosome", "Mitochondrion", "Golgi body"],
      answerIndex: 2, explanation: "Mitochondria run cellular respiration, making ATP." },
    { id: "dq-bio-2", subject: "Biology", personas: ["high_school"],
      prompt: "What gas do plants release during photosynthesis?",
      choices: ["Carbon dioxide", "Oxygen", "Nitrogen", "Hydrogen"],
      answerIndex: 1, explanation: "Plants take in carbon dioxide and release oxygen." },
    { id: "dq-bio-3", subject: "Biology", personas: ["college"],
      prompt: "In DNA, adenine pairs with which base?",
      choices: ["Cytosine", "Guanine", "Thymine", "Uracil"],
      answerIndex: 2, explanation: "A pairs with T; C pairs with G. Uracil is in RNA." },
    { id: "dq-chem-1", subject: "Chemistry", personas: ["high_school", "college"],
      prompt: "What is the chemical symbol for gold?",
      choices: ["Gd", "Au", "Ag", "Go"],
      answerIndex: 1, explanation: "Au comes from aurum, the Latin word for gold." },
    { id: "dq-chem-2", subject: "Chemistry", personas: ["college"],
      prompt: "A solution with pH 3 is how many times more acidic than pH 5?",
      choices: ["2 times", "10 times", "100 times", "1000 times"],
      answerIndex: 2, explanation: "Each pH step is 10x, so two steps is 100x." },
    { id: "dq-phys-1", subject: "Physics", personas: ["high_school", "college"],
      prompt: "What is the SI unit of force?",
      choices: ["Joule", "Watt", "Newton", "Pascal"],
      answerIndex: 2, explanation: "Force is measured in newtons (kg·m/s^2)." },
    { id: "dq-phys-2", subject: "Physics", personas: ["college"],
      prompt: "An object in free fall near Earth accelerates at about:",
      choices: ["1.6 m/s^2", "4.9 m/s^2", "9.8 m/s^2", "19.6 m/s^2"],
      answerIndex: 2, explanation: "g is about 9.8 m/s^2 near Earth's surface." },
    { id: "dq-eng-1", subject: "English", personas: ["high_school", "college"],
      prompt: "Which sentence is grammatically correct?",
      choices: ["Their going to win.", "They're going to win.",
                "There going to win.", "Theyre going to win."],
      answerIndex: 1, explanation: "They're is the contraction of they are." },
    { id: "dq-eng-2", subject: "English", personas: ["high_school"],
      prompt: "A comparison using 'like' or 'as' is called a:",
      choices: ["Metaphor", "Simile", "Hyperbole", "Alliteration"],
      answerIndex: 1, explanation: "Similes compare with like/as; metaphors compare directly." },
    { id: "dq-hist-1", subject: "History", personas: ["high_school", "college"],
      prompt: "In which year did humans first land on the Moon?",
      choices: ["1959", "1965", "1969", "1975"],
      answerIndex: 2, explanation: "Apollo 11 landed in July 1969." },
    { id: "dq-hist-2", subject: "History", personas: ["high_school"],
      prompt: "The US Declaration of Independence was adopted in:",
      choices: ["1776", "1783", "1789", "1801"],
      answerIndex: 0, explanation: "Adopted July 4, 1776." },
    { id: "dq-cs-1", subject: "Computer Science", personas: ["high_school", "college"],
      prompt: "In most languages, the first index of a list/array is:",
      choices: ["1", "0", "-1", "It varies randomly"],
      answerIndex: 1, explanation: "Zero-based indexing is the common convention." },
    { id: "dq-cs-2", subject: "Computer Science", personas: ["college"],
      prompt: "Binary search on a sorted list of n items takes about:",
      choices: ["n steps", "n/2 steps", "log2(n) steps", "n^2 steps"],
      answerIndex: 2, explanation: "Each step halves the search space: O(log n)." },
    { id: "dq-econ-1", subject: "Economics", personas: ["college"],
      prompt: "When demand rises and supply stays the same, price usually:",
      choices: ["Falls", "Rises", "Stays fixed", "Becomes zero"],
      answerIndex: 1, explanation: "More buyers chasing the same supply bids price up." },
    { id: "dq-econ-2", subject: "Economics", personas: ["high_school", "college"],
      prompt: "A budget is best described as:",
      choices: ["A loan", "A plan for income and spending",
                "A bank account", "A tax form"],
      answerIndex: 1, explanation: "A budget plans where money comes from and goes." },
    { id: "dq-stat-1", subject: "Statistics", personas: ["college"],
      prompt: "The median of 3, 7, 9, 15, 21 is:",
      choices: ["7", "9", "11", "15"],
      answerIndex: 1, explanation: "The middle value of the sorted list is 9." },
    { id: "dq-stat-2", subject: "Statistics", personas: ["high_school", "college"],
      prompt: "A fair coin flipped twice: probability of two heads?",
      choices: ["1/2", "1/3", "1/4", "1/8"],
      answerIndex: 2, explanation: "1/2 × 1/2 = 1/4." },
    { id: "dq-geo-1", subject: "Geography", personas: ["high_school", "college"],
      prompt: "Which is the largest ocean on Earth?",
      choices: ["Atlantic", "Indian", "Arctic", "Pacific"],
      answerIndex: 3, explanation: "The Pacific covers about a third of Earth's surface." },
    { id: "dq-psych-1", subject: "Psychology", personas: ["college"],
      prompt: "Spaced repetition mainly helps because it:",
      choices: ["Makes text bigger", "Fights the forgetting curve",
                "Removes the need to sleep", "Works only for languages"],
      answerIndex: 1, explanation: "Reviewing just before forgetting strengthens memory." },
    { id: "dq-study-1", subject: "Study skills", personas: ["high_school", "college"],
      prompt: "Which is the strongest way to check you know a topic?",
      choices: ["Re-reading notes", "Highlighting",
                "Explaining it from memory", "Copying it neatly"],
      answerIndex: 2, explanation: "Retrieval practice beats re-reading for lasting memory." },
    { id: "dq-study-2", subject: "Study skills", personas: ["high_school", "college"],
      prompt: "A Pomodoro focus block is traditionally:",
      choices: ["10 minutes", "25 minutes", "60 minutes", "90 minutes"],
      answerIndex: 1, explanation: "25 minutes of focus, then a 5-minute break." }
  ];
  function dailyQuestion(profile, today) {
    var persona = personaOf(profile);
    var pool = DAILY_QUESTIONS.filter(function (q) {
      if (persona === "high_school")
        return q.personas.indexOf("high_school") !== -1;
      return q.personas.indexOf("college") !== -1;
    });
    var subjects = ((profile && profile.subjects) || []).map(norm);
    var mine = pool.filter(function (q) {
      return subjects.indexOf(norm(q.subject)) !== -1;
    });
    /* Prefer the student's own subjects two days in three, so the
       rotation still visits new ground. Deterministic per day. */
    var n = Math.abs(dayNumber(today));
    var useMine = mine.length && n % 3 !== 2;
    var list = useMine ? mine : pool;
    return list[n % list.length];
  }
  function dailyAnswerStreak(answers, today) {
    var days = (answers || []).map(function (a) {
      return String(a.day || "").slice(0, 10);
    }).filter(Boolean);
    var s = studyStreak(days, today);
    var correct = (answers || []).filter(function (a) {
      return a.correct;
    }).length;
    return { current: s.current, longest: s.longest,
             totalDays: s.totalDays, correct: correct,
             answeredToday: s.checkedInToday };
  }
  var TODAYS_CHALLENGES = [
    { id: "tc-1", title: "Teach-back in five minutes",
      detail: "Explain one hard idea out loud as if teaching a friend. Where you stumble is what to review.",
      minutes: 5, route: "study" },
    { id: "tc-2", title: "One Pomodoro, phone in another room",
      detail: "25 minutes, one subject, phone physically elsewhere. Log the session when you finish.",
      minutes: 25, route: "focus" },
    { id: "tc-3", title: "Ten flashcards, honest grades",
      detail: "Review ten cards and grade yourself honestly — again is useful data, not failure.",
      minutes: 10, route: "study" },
    { id: "tc-4", title: "Plan tomorrow before you sleep",
      detail: "Add tomorrow's three most important blocks to your planner tonight.",
      minutes: 5, route: "focus" },
    { id: "tc-5", title: "Ask one good question",
      detail: "Post a question on the help board or ask your buddy — specific beats stuck.",
      minutes: 5, route: "help" },
    { id: "tc-6", title: "Clear one overdue thing",
      detail: "Pick the smallest overdue item and finish or reschedule it honestly.",
      minutes: 15, route: "academic" },
    { id: "tc-7", title: "Walk-and-recall",
      detail: "Take a 10-minute walk and recall today's key points from memory as you go.",
      minutes: 10, route: "focus" },
    { id: "tc-8", title: "Two-minute habit anchor",
      detail: "Do the smallest version of one habit — two minutes counts and keeps the chain alive.",
      minutes: 2, route: "focus" }
  ];
  function todaysChallenge(profile, today) {
    var n = Math.abs(dayNumber(today));
    return TODAYS_CHALLENGES[n % TODAYS_CHALLENGES.length];
  }

  /* ---- analytics + weekly summary (no worth score) ---- */
  /* data: {focusSessions, checkins, dailyGoals, habits,
     habitCheckins, distractions, studySessions, challengeCheckins,
     dailyAnswers} — all optional, all real rows. */
  function focusAnalytics(data, today) {
    data = data || {};
    var day = isoDay(today);
    var series = [];
    for (var i = 6; i >= 0; i--) {
      var d = addDays(day, -i);
      var sessions = (data.focusSessions || []).filter(function (s) {
        return String(s.day || s.started_at || "").slice(0, 10) === d;
      });
      var goals = (data.dailyGoals || []).filter(function (g) {
        return String(g.day).slice(0, 10) === d;
      });
      var dist = (data.distractions || []).filter(function (l) {
        return String(l.day).slice(0, 10) === d;
      });
      series.push({
        day: d,
        label: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
          [new Date(d + "T12:00:00").getDay()],
        focusMinutes: sessions.reduce(function (sum, s) {
          return sum + (Number(s.minutes) || 0); }, 0),
        sessions: sessions.length,
        goalsDone: goals.filter(function (g) { return g.done; }).length,
        goalsTotal: goals.length,
        habitCheckins: (data.habitCheckins || []).filter(function (c) {
          return String(c.day).slice(0, 10) === d;
        }).length,
        distractionMinutes: dist.reduce(function (sum, l) {
          return sum + (Number(l.minutes_lost) || 0); }, 0)
      });
    }
    var weekGoals = series.reduce(function (a, d) {
      return { done: a.done + d.goalsDone, total: a.total + d.goalsTotal };
    }, { done: 0, total: 0 });
    var habitRows = habitStats(data.habits, data.habitCheckins, day);
    var habitScore = habitRows.reduce(function (a, s) {
      return { done: a.done + Math.min(s.weekCount, s.target),
               target: a.target + s.target,
               met: a.met + (s.metTarget ? 1 : 0) };
    }, { done: 0, target: 0, met: 0 });
    var completedSessions = (data.studySessions || []).filter(
      function (s) { return s.status === "completed"; });
    return {
      series: series,
      focusMinutes7d: series.reduce(function (a, d) {
        return a + d.focusMinutes; }, 0),
      focusSessions7d: series.reduce(function (a, d) {
        return a + d.sessions; }, 0),
      checkinMinutes7d: (data.checkins || []).filter(function (c) {
        return inWeek(String(c.day).slice(0, 10), day);
      }).reduce(function (a, c) { return a + (Number(c.minutes) || 0); }, 0),
      goalCompletionPct: weekGoals.total
        ? Math.round(100 * weekGoals.done / weekGoals.total) : null,
      goalsDone7d: weekGoals.done, goalsTotal7d: weekGoals.total,
      habitConsistencyPct: habitScore.target
        ? Math.round(100 * habitScore.done / habitScore.target) : null,
      habitsMet: habitScore.met, habitsTotal: habitRows.length,
      buddySessionsCompleted: completedSessions.length,
      buddyMinutes: completedSessions.reduce(function (a, s) {
        return a + (Number(s.minutes) || 0); }, 0),
      distractions: distractionPatterns(data.distractions, day),
      note: "Several honest signals — never one score for your worth."
    };
  }
  function weeklyProgress(data, today) {
    data = data || {};
    var day = isoDay(today);
    var a = focusAnalytics(data, day);
    var lastWeekStart = addDays(weekStart(day), -7);
    var lastWeekMinutes = (data.focusSessions || []).filter(
      function (s) {
        var d = String(s.day || s.started_at || "").slice(0, 10);
        return d >= lastWeekStart && d < weekStart(day);
      }).reduce(function (sum, s) {
        return sum + (Number(s.minutes) || 0); }, 0);
    var answers = dailyAnswerStreak(data.dailyAnswers, day);
    return {
      focusMinutes: a.focusMinutes7d,
      focusDelta: a.focusMinutes7d - lastWeekMinutes,
      sessions: a.focusSessions7d,
      goalsDone: a.goalsDone7d, goalsTotal: a.goalsTotal7d,
      goalCompletionPct: a.goalCompletionPct,
      habitsMet: a.habitsMet, habitsTotal: a.habitsTotal,
      habitConsistencyPct: a.habitConsistencyPct,
      challengeCheckins: (data.challengeCheckins || []).filter(
        function (c) {
          return inWeek(String(c.day).slice(0, 10), day);
        }).length,
      dailyStreak: answers.current,
      distractionMinutes: a.distractions.weekMinutes,
      headline: a.focusMinutes7d > 0
        ? a.focusMinutes7d + " focus minutes this week" +
          (a.goalsTotal7d
            ? " · " + a.goalsDone7d + "/" + a.goalsTotal7d +
              " daily goals done" : "")
        : "A fresh week — one small focus session starts it."
    };
  }

  /* ---- gentle burnout signals (never a diagnosis) ---- */
  /* Looks only at patterns the student logged: very long focus
     without breaks, repeated late nights, no rest day. Output is
     a nudge toward rest and support, with the disclaimer attached
     so no surface can present it as a medical finding. */
  function burnoutSignals(data, today) {
    data = data || {};
    var day = isoDay(today);
    var sessions = (data.focusSessions || []).filter(function (s) {
      var d = String(s.day || s.started_at || "").slice(0, 10);
      return d > addDays(day, -7) && d <= day;
    });
    var signals = [];
    var longNoBreak = sessions.filter(function (s) {
      return (Number(s.minutes) || 0) >= 120 &&
        (Number(s.break_minutes) || 0) < 10;
    });
    if (longNoBreak.length)
      signals.push({ id: "long_no_break",
        title: "Very long focus without a real break",
        detail: longNoBreak.length + " session(s) of 2+ hours with " +
          "under 10 minutes of break this week. Breaks are part of " +
          "learning — memory consolidates during rest.",
        suggestion: "Try 50 minutes on, 10 minutes away from the screen." });
    var dayMinutes = {};
    sessions.forEach(function (s) {
      var d = String(s.day || s.started_at || "").slice(0, 10);
      dayMinutes[d] = (dayMinutes[d] || 0) + (Number(s.minutes) || 0);
    });
    var heavyDays = Object.keys(dayMinutes).filter(function (d) {
      return dayMinutes[d] >= 360;
    });
    if (heavyDays.length >= 2)
      signals.push({ id: "heavy_days",
        title: "Several very heavy study days",
        detail: heavyDays.length + " day(s) with 6+ logged focus " +
          "hours this week. That pace is hard to sustain.",
        suggestion: "Protect one lighter evening this week — guilt-free." });
    var lateNights = sessions.filter(function (s) {
      var h = s.end_hour != null ? Number(s.end_hour)
        : s.ended_at ? new Date(s.ended_at).getHours()
        : s.started_at ? new Date(s.started_at).getHours() : null;
      return h !== null && (h >= 23 || h < 4);
    });
    if (lateNights.length >= 3)
      signals.push({ id: "late_nights",
        title: "Late-night pattern",
        detail: lateNights.length + " focus session(s) ending after " +
          "11 PM this week. Sleep is when the day's learning sticks.",
        suggestion: "Move one session earlier and keep a wind-down time." });
    var activeDays = {};
    sessions.forEach(function (s) {
      activeDays[String(s.day || s.started_at || "").slice(0, 10)] = true;
    });
    (data.checkins || []).forEach(function (c) {
      var d = String(c.day).slice(0, 10);
      if (d > addDays(day, -7) && d <= day) activeDays[d] = true;
    });
    if (Object.keys(activeDays).length >= 7)
      signals.push({ id: "no_rest_day",
        title: "No rest day this week",
        detail: "You logged study every one of the last 7 days. " +
          "Consistency is admirable — recovery is what makes it last.",
        suggestion: "Schedule a real rest block in your planner." });
    var missedBreaks = sessions.filter(function (s) {
      return (Number(s.minutes) || 0) >= 50 &&
        !(Number(s.break_minutes) > 0);
    });
    if (missedBreaks.length >= 4 && !longNoBreak.length)
      signals.push({ id: "missed_breaks",
        title: "Breaks keep getting skipped",
        detail: missedBreaks.length + " longer session(s) with no " +
          "break logged this week.",
        suggestion: "Use the Pomodoro timer — the break is built in." });
    return {
      signals: signals,
      level: signals.length >= 2 ? "rest_suggested"
        : signals.length === 1 ? "gentle_nudge" : "balanced",
      disclaimer: "These are gentle pattern nudges from your own " +
        "logs — not a diagnosis and not medical advice. If you " +
        "feel unwell or overwhelmed, talk to a counselor, a " +
        "trusted person, or your campus support service.",
      supportRoute: "help"
    };
  }


  /* ---------- People & Community extras (v1.21) ----------
     Class activity feed, campus events, peer mentorship,
     studying-now presence and subject Q&A. Pure helpers mirror
     migration 21 so UI and DB agree: minors gates, blocks,
     report auto-hide, capacity, coarse presence. Belonging and
     safety are never paywalled. */

  var EVENT_TYPES = [
    { id: "study_session", label: "Study session", icon: "book-open" },
    { id: "workshop", label: "Workshop", icon: "lightbulb" },
    { id: "club", label: "Club", icon: "users" },
    { id: "career", label: "Career", icon: "briefcase" },
    { id: "social", label: "Social", icon: "heart" }
  ];
  var EVENT_VISIBILITIES = ["college", "circle", "community"];
  var FEED_FILTERS = [
    { id: "all", label: "All" },
    { id: "posts", label: "Posts & wins" },
    { id: "questions", label: "Questions" },
    { id: "resources", label: "Resources" },
    { id: "help", label: "Help board" },
    { id: "events", label: "Events" },
    { id: "listings", label: "New listings" }
  ];
  var PRESENCE_MODES = [
    { id: "quiet_focus", label: "Quiet focus" },
    { id: "quiet_then_discuss", label: "Quiet, then discuss" },
    { id: "problem_solving", label: "Problem-solving together" },
    { id: "teach_back", label: "Teach-back" }
  ];
  var MENTOR_TOPICS = ["First semester", "Choosing courses",
    "Study skills", "Majors & careers", "Internships",
    "Transferring", "Grad school", "Belonging & clubs"];
  var FEED_PAGE_SIZE = 20;

  function communityTextOk(text) {
    return !containsContactInfo(text) &&
      !moderateMessage(text || "").flagged;
  }

  /* Unified class activity feed: a read model over rows the
     caller already fetched under RLS (member circle posts, open
     help, relevant listings, visible events, recent Q&A).
     Blocked authors never appear; auto-hidden (3+ reports) rows
     never appear; relevance = my circles, my college, my
     subjects. Bounded pagination: page is 0-based, size capped. */
  function buildActivityFeed(data, me, options) {
    data = data || {}; me = me || {}; options = options || {};
    var blocked = {};
    (options.blockedIds || []).forEach(function (id) {
      blocked[id] = true; });
    var myCircles = {};
    (options.myCircleIds || []).forEach(function (id) {
      myCircles[id] = true; });
    var mySubjects = (me.subjects || []).map(norm);
    var myCollege = norm(me.school || me.college);
    var items = [];
    function push(item) {
      if (item.authorId && blocked[item.authorId]) return;
      if ((item.reportCount || 0) >= 3) return;
      items.push(item);
    }
    (data.posts || []).forEach(function (p) {
      if (!p.is_sample && !myCircles[p.circle_id] &&
          p.author_id !== me.id) return;
      push({ id: "post-" + p.id, source: "post", kind: p.kind || "post",
        filter: p.kind === "question" ? "questions"
          : p.kind === "resource" ? "resources" : "posts",
        title: p.title || "", body: p.body || "",
        authorId: p.author_id, authorName: p.display_name || "",
        isSample: !!p.is_sample, circleId: p.circle_id,
        reportCount: p.report_count || 0,
        at: p.created_at, route: "circle?id=" + p.circle_id });
    });
    (data.help || []).forEach(function (h) {
      if (h.status && h.status !== "open") return;
      var relevant = h.is_sample || h.profile_id === me.id ||
        (myCollege && norm(h.college) === myCollege) ||
        mySubjects.indexOf(norm(h.subject)) !== -1;
      if (!relevant) return;
      push({ id: "help-" + h.id, source: "help", kind: h.kind,
        filter: "help", title: h.title || "", body: h.body || "",
        subject: h.subject || "", authorId: h.profile_id,
        authorName: h.display_name || "", isSample: !!h.is_sample,
        reportCount: h.report_count || 0,
        at: h.created_at, route: "help" });
    });
    (data.listings || []).forEach(function (l) {
      if (l.active === false) return;
      var relevant = l.is_sample || l.seller_id === me.id ||
        (myCollege && norm(l.college) === myCollege) ||
        mySubjects.indexOf(norm(l.subject)) !== -1;
      if (!relevant) return;
      push({ id: "listing-" + l.id, source: "listing",
        kind: l.listing_type || "listing", filter: "listings",
        title: l.title || "", body: l.description || "",
        subject: l.subject || "", authorId: l.seller_id,
        authorName: l.display_name || "", isSample: !!l.is_sample,
        priceCents: l.price_cents,
        reportCount: l.report_count || 0,
        at: l.created_at, route: "marketplace" });
    });
    (data.events || []).forEach(function (e) {
      if (e.status && e.status !== "published") return;
      push({ id: "event-" + e.id, source: "event",
        kind: e.event_type || "study_session", filter: "events",
        title: e.title || "", body: e.description || "",
        subject: e.subject || "", authorId: e.creator_id,
        authorName: e.display_name || "", isSample: !!e.is_sample,
        startsAt: e.starts_at, reportCount: e.report_count || 0,
        at: e.created_at, route: "community?tab=events" });
    });
    (data.questions || []).forEach(function (q) {
      var relevant = q.is_sample || q.author_id === me.id ||
        (myCollege && norm(q.college) === myCollege) ||
        mySubjects.indexOf(norm(q.subject)) !== -1;
      if (!relevant) return;
      push({ id: "qa-" + q.id, source: "qa", kind: q.status || "open",
        filter: "questions", title: q.title || "",
        body: q.body || "", subject: q.subject || "",
        authorId: q.author_id, authorName: q.display_name || "",
        isSample: !!q.is_sample, reportCount: q.report_count || 0,
        at: q.created_at, route: "community?tab=qa" });
    });
    var filter = norm(options.filter || "all");
    if (filter && filter !== "all")
      items = items.filter(function (i) { return i.filter === filter; });
    items.sort(function (a, b) {
      return String(b.at || "").localeCompare(String(a.at || ""));
    });
    var size = Math.max(1, Math.min(FEED_PAGE_SIZE,
      Number(options.pageSize) || FEED_PAGE_SIZE));
    var page = Math.max(0, Number(options.page) || 0);
    var total = items.length;
    return { items: items.slice(page * size, page * size + size),
      total: total, page: page, pageSize: size,
      hasMore: (page + 1) * size < total };
  }

  function validateEvent(input, me, now) {
    input = input || {}; var errors = {};
    var title = String(input.title || "").trim();
    if (title.length < 3) errors.title = "Give the event a title.";
    else if (title.length > 160) errors.title = "Title is too long (160 max).";
    if (EVENT_TYPES.every(function (t) {
          return t.id !== norm(input.event_type); }))
      errors.event_type = "Choose study session, workshop, club, career or social.";
    if (EVENT_VISIBILITIES.indexOf(norm(input.visibility)) === -1)
      errors.visibility = "Choose who can see it: your college, a circle, or the community.";
    if (norm(input.visibility) === "college" &&
        !String(input.college || "").trim())
      errors.college = "Name the college for a college event.";
    if (norm(input.visibility) === "circle" && !input.circle_id)
      errors.circle_id = "Pick the circle for a circle event.";
    var starts = Date.parse(input.starts_at || "");
    if (!starts) errors.starts_at = "Pick a date and time.";
    else if (starts < (now ? Date.parse(now) : Date.now()) - 3600000)
      errors.starts_at = "Events start in the future.";
    if (input.ends_at && Date.parse(input.ends_at) <= starts)
      errors.ends_at = "End time must be after the start.";
    var cap = Number(input.capacity);
    if (!(cap >= 2 && cap <= 500))
      errors.capacity = "Capacity is 2 to 500 people.";
    if (norm(input.location_kind) === "online") {
      if (!/^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(
            String(input.online_url || "")))
        errors.online_url = "Online events need an https meeting link.";
    } else if (!String(input.location_label || "").trim()) {
      errors.location_label =
        "Name a public place, like \"Library, main floor\".";
    }
    /* Minors: guardian consent to create, coarse public location
       only — no room numbers or street addresses, ever. */
    if (me && me.is_minor && !me.guardian_consent)
      errors.guardian =
        "Guardian consent on record is needed before creating an event.";
    if (me && me.is_minor &&
        (/(room|rm\.?|apt|suite|ste\.?)\s*[0-9]/i.test(
           String(input.location_label || "")) ||
         /[0-9]{2,}\s+[A-Za-z]+\s+(st|street|ave|avenue|rd|road|blvd|dr|drive)\b/i
           .test(String(input.location_label || ""))))
      errors.location_label =
        "Keep it coarse and public, like \"School library\" — no room numbers or addresses.";
    if (!communityTextOk(title) ||
        !communityTextOk(input.description) ||
        !communityTextOk(input.location_label))
      errors.description =
        "Remove contact details — events stay inside ClassCircle.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  function eventState(event, rsvps, me, now) {
    event = event || {};
    var mine = (rsvps || []).filter(function (r) {
      return r.event_id === event.id && me && r.profile_id === me.id;
    })[0];
    var going = event.rsvp_count != null ? event.rsvp_count
      : (rsvps || []).filter(function (r) {
          return r.event_id === event.id && r.status === "going";
        }).length;
    var starts = Date.parse(event.starts_at || "");
    var nowMs = now ? Date.parse(now) : Date.now();
    return { going: going, capacity: event.capacity || 0,
      spotsLeft: Math.max(0, (event.capacity || 0) - going),
      full: going >= (event.capacity || 0),
      past: !!starts && starts < nowMs,
      cancelled: event.status === "cancelled",
      myStatus: mine ? mine.status : null,
      isCreator: !!(me && event.creator_id === me.id) };
  }

  function filterEvents(events, options, now) {
    options = options || {};
    var q = norm(options.query);
    var nowMs = now ? Date.parse(now) : Date.now();
    return (events || []).filter(function (e) {
      if (e.status === "cancelled" && !options.includeCancelled)
        return false;
      if (!options.includePast &&
          Date.parse(e.starts_at || "") < nowMs - 3600000)
        return false;
      if (options.type && norm(e.event_type) !== norm(options.type))
        return false;
      if (options.college &&
          norm(e.college) !== norm(options.college)) return false;
      if (options.circleId && e.circle_id !== options.circleId)
        return false;
      if (q && norm([e.title, e.description, e.subject, e.college,
          e.location_label].join(" ")).indexOf(q) === -1) return false;
      return true;
    }).sort(function (a, b) {
      return String(a.starts_at).localeCompare(String(b.starts_at));
    });
  }

  function validateMentorOffer(input, me) {
    input = input || {}; var errors = {};
    if (!String(input.college || "").trim())
      errors.college = "Name your college — juniors match by college first.";
    if (String(input.headline || "").length > 160)
      errors.headline = "Headline is too long (160 max).";
    var cap = Number(input.capacity == null ? 3 : input.capacity);
    if (!(cap >= 1 && cap <= 10))
      errors.capacity = "Mentor 1 to 10 students at a time.";
    if (me && me.is_minor)
      errors.mentor = "Peer mentors are adult students.";
    else if (me && !me.verified_student && norm(me.role) !== "alumni")
      errors.mentor =
        "Mentors must be verified students (or alumni) — verification keeps juniors safe.";
    if (!communityTextOk(input.headline))
      errors.headline = "Remove contact details — mentoring stays inside ClassCircle.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* Structured matching: same college first, then same major,
     shared subjects and goal topics. Reasons are shown, never a
     hidden score for a person. */
  function mentorMatch(me, offer, goalTopics) {
    me = me || {}; offer = offer || {};
    var reasons = [], score = 0;
    if (norm(me.school || me.college) &&
        norm(me.school || me.college) === norm(offer.college)) {
      score += 40; reasons.push("Same college");
    }
    if (norm(me.major) && norm(me.major) === norm(offer.major)) {
      score += 25; reasons.push("Same major");
    }
    var mine = (me.subjects || []).map(norm);
    var shared = (offer.subjects || []).filter(function (s) {
      return mine.indexOf(norm(s)) !== -1; });
    if (shared.length) {
      score += Math.min(20, shared.length * 10);
      reasons.push("Shares " + shared.join(", "));
    }
    var goals = (goalTopics || []).map(norm);
    var topicHits = (offer.topics || []).filter(function (t) {
      return goals.indexOf(norm(t)) !== -1; });
    if (topicHits.length) {
      score += Math.min(15, topicHits.length * 8);
      reasons.push("Helps with " + topicHits.join(", "));
    }
    return { score: score, reasons: reasons };
  }

  function rankMentors(me, offers, options) {
    options = options || {};
    var blocked = {};
    (options.blockedIds || []).forEach(function (id) {
      blocked[id] = true; });
    return (offers || []).filter(function (o) {
      return o.active !== false && o.profile_id !== (me && me.id) &&
        !blocked[o.profile_id];
    }).map(function (o) {
      var m = mentorMatch(me, o, options.goalTopics);
      return { offer: o, score: m.score, reasons: m.reasons };
    }).sort(function (a, b) { return b.score - a.score; });
  }

  function validateMentorshipRequest(input, me, mentorOffer) {
    input = input || {}; var errors = {};
    var goal = String(input.goal || "").trim();
    if (goal.length < 3)
      errors.goal = "Say what you want help with — one honest sentence.";
    else if (goal.length > 500) errors.goal = "Goal is too long (500 max).";
    if (!mentorOffer || mentorOffer.active === false)
      errors.mentor = "That mentor is not taking students right now.";
    if (me && me.is_minor && !me.guardian_consent)
      errors.guardian =
        "Guardian consent on record is needed before requesting a mentor.";
    if (!communityTextOk(goal))
      errors.goal = "Remove contact details — mentoring stays inside ClassCircle.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  function validatePresence(input, me, now) {
    input = input || {}; var errors = {};
    if (!String(input.subject || "").trim())
      errors.subject = "What are you studying?";
    if (PRESENCE_MODES.every(function (m) {
          return m.id !== norm(input.mode); }))
      errors.mode = "Choose how you like to study.";
    var until = Date.parse(input.visible_until || "");
    var nowMs = now ? Date.parse(now) : Date.now();
    if (input.opt_in && (!until || until <= nowMs))
      errors.visible_until = "Pick how long you are studying.";
    else if (until && until > nowMs + 4 * 3600000 + 60000)
      errors.visible_until =
        "Presence is time-boxed to 4 hours — renew if you keep going.";
    if (me && me.is_minor && !me.guardian_consent)
      errors.guardian =
        "Guardian consent on record is needed before sharing studying-now presence.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* Coarse label only: subject + mode + a rough time bucket.
     Never an exact start, never a location. A minor's presence
     is labelled as verified-only so the UI can say so honestly. */
  function presenceStudyLabel(row, now) {
    if (!row || !row.opt_in) return null;
    var until = Date.parse(row.visible_until || "");
    var nowMs = now ? Date.parse(now) : Date.now();
    if (!until || until <= nowMs) return null;
    var mins = Math.round((until - nowMs) / 60000);
    var bucket = mins <= 30 ? "for a little while"
      : mins <= 90 ? "for about an hour" : "for a few hours";
    var mode = PRESENCE_MODES.filter(function (m) {
      return m.id === row.mode; })[0];
    return { subject: row.subject,
      courseCode: row.course_code || "",
      modeLabel: mode ? mode.label : "Studying",
      bucket: bucket,
      text: "Studying " + row.subject +
        (row.course_code ? " (" + row.course_code + ")" : "") +
        " now, " + bucket };
  }

  function filterPresence(rows, options, now) {
    options = options || {};
    var blocked = {};
    (options.blockedIds || []).forEach(function (id) {
      blocked[id] = true; });
    var q = norm(options.query);
    return (rows || []).filter(function (r) {
      if (blocked[r.profile_id]) return false;
      if (options.excludeId && r.profile_id === options.excludeId)
        return false;
      if (!presenceStudyLabel(r, now)) return false;
      if (q && norm(r.subject + " " + (r.course_code || ""))
          .indexOf(q) === -1) return false;
      return true;
    });
  }

  function validateQaQuestion(input, me) {
    input = input || {}; var errors = {};
    if (!String(input.subject || "").trim())
      errors.subject = "Pick a subject.";
    var title = String(input.title || "").trim();
    if (title.length < 5)
      errors.title = "Ask a clear question (at least 5 characters).";
    else if (title.length > 200) errors.title = "Title is too long (200 max).";
    if (String(input.body || "").length > 3000)
      errors.body = "Details are too long (3000 max).";
    if (me && me.is_minor && !me.guardian_consent)
      errors.guardian =
        "Guardian consent on record is needed before posting a question.";
    if (!communityTextOk(title) || !communityTextOk(input.body))
      errors.body = "Remove contact details — Q&A stays inside ClassCircle.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  function validateQaAnswer(input, me) {
    input = input || {}; var errors = {};
    var body = String(input.body || "").trim();
    if (!body) errors.body = "Write your answer first.";
    else if (body.length > 3000) errors.body = "Answer is too long (3000 max).";
    if (me && me.is_minor && !me.guardian_consent)
      errors.guardian =
        "Guardian consent on record is needed before answering.";
    if (!communityTextOk(body))
      errors.body = "Remove contact details — Q&A stays inside ClassCircle.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* Accepted answer first, then helpful votes, then oldest.
     Helpful votes rate the answer, never the person. */
  function sortQaAnswers(answers, acceptedAnswerId) {
    return (answers || []).slice().sort(function (a, b) {
      var aa = a.id === acceptedAnswerId ? 0 : 1;
      var bb = b.id === acceptedAnswerId ? 0 : 1;
      if (aa !== bb) return aa - bb;
      var byHelpful = (b.helpful_count || 0) - (a.helpful_count || 0);
      if (byHelpful) return byHelpful;
      return String(a.created_at).localeCompare(String(b.created_at));
    });
  }

  function searchQa(questions, options) {
    options = options || {};
    var q = norm(options.query);
    return (questions || []).filter(function (x) {
      if ((x.report_count || 0) >= 3) return false;
      if (options.subject &&
          norm(x.subject) !== norm(options.subject)) return false;
      if (options.status && norm(x.status) !== norm(options.status))
        return false;
      if (q && norm([x.title, x.body, x.subject, x.course_code]
          .join(" ")).indexOf(q) === -1) return false;
      return true;
    }).sort(function (a, b) {
      return String(b.created_at).localeCompare(String(a.created_at));
    });
  }

  /* ---------- books & resources (v1.25, pillar 9) ----------
     Textbook search (Open Library public API, no key, client-side;
     results cached in book_cache with freshness), required reading
     lists, curated open educational resources, a personal shelf,
     shared original notes, and book reviews gated on the reviewer's
     own shelf. Integrity is structural: ClassCircle never hosts or
     links unauthorized textbook copies - search returns metadata,
     marketplace links are for physical used copies / pass-it-on,
     OER links go to the provider, shared notes are the author's
     own words with an attestation the database also requires. */
  var BOOKS_INTEGRITY_NOTE =
    "ClassCircle never hosts unauthorized textbook copies. Search " +
    "shows book details only; get the book from your college " +
    "library, a used copy or pass-it-on in the marketplace, or a " +
    "free open edition where one exists.";
  var BOOK_CACHE_TTL_DAYS = 30;
  var READING_LIST_VISIBILITIES = ["private", "shared"];
  var READING_REQUIREMENTS = ["required", "recommended", "optional"];
  var READING_MARKS = ["needed", "owned", "borrowed"];
  var SHELF_STATUSES = ["want", "reading", "done"];
  var SHELF_KINDS = ["book", "oer", "notes", "other"];
  var REVIEW_BASES = ["owned", "read", "owned_and_read"];
  var REVIEW_BASIS_LABELS = {
    owned: "Owns this book (on their shelf)",
    read: "Has read this book (on their shelf)",
    owned_and_read: "Owns and has read this book (on their shelf)"
  };
  var REVIEW_HONESTY_NOTE =
    "Reviews are self-attested: the reviewer must first mark the " +
    "book owned or read on their own shelf, and the database " +
    "checks that shelf row. That is not a purchase receipt - " +
    "read reviews as one student's honest take, not a verified " +
    "sale.";
  var SHARED_NOTE_ATTESTATION =
    "These are my own original notes. They do not copy a textbook, " +
    "lecture slides, exam questions or anyone else's work.";
  var OER_LEVELS = ["high_school", "college"];
  var OER_TYPES = ["textbook", "course", "videos", "simulations"];

  /* ISBN handling: strip separators, validate check digits for
     ISBN-10 and ISBN-13, convert 10 -> 13 so one canonical key
     (book_key) identifies a book across search, shelf and reviews. */
  function normalizeIsbn(raw) {
    return String(raw || "").replace(/[^0-9Xx]/g, "").toUpperCase();
  }
  function isValidIsbn(raw) {
    var s = normalizeIsbn(raw), i, sum = 0;
    if (s.length === 10) {
      for (i = 0; i < 10; i++) {
        var c = s[i] === "X" ? 10 : Number(s[i]);
        if (isNaN(c) || (s[i] === "X" && i !== 9)) return false;
        sum += c * (10 - i);
      }
      return sum % 11 === 0;
    }
    if (s.length === 13 && /^97[89]/.test(s)) {
      for (i = 0; i < 13; i++) {
        if (!/[0-9]/.test(s[i])) return false;
        sum += Number(s[i]) * (i % 2 === 0 ? 1 : 3);
      }
      return sum % 10 === 0;
    }
    return false;
  }
  function isbn13(raw) {
    var s = normalizeIsbn(raw);
    if (!isValidIsbn(s)) return "";
    if (s.length === 13) return s;
    var core = "978" + s.slice(0, 9), sum = 0;
    for (var i = 0; i < 12; i++)
      sum += Number(core[i]) * (i % 2 === 0 ? 1 : 3);
    return core + String((10 - (sum % 10)) % 10);
  }
  function looksLikeIsbn(query) {
    var s = normalizeIsbn(query);
    return (s.length === 10 || s.length === 13) &&
      /^[0-9X]+$/.test(s) &&
      String(query || "").replace(/[0-9Xx\- ]/g, "") === "";
  }
  /* One stable key per book: ISBN-13 when known, else a title slug.
     Shelf uniqueness and the review gate both key on this. */
  function bookKey(book) {
    book = book || {};
    var isbn = isbn13(book.isbn || book.isbn13 || book.isbn10 || "");
    if (isbn) return "isbn:" + isbn;
    var slug = normalizeSearch(book.title || "").replace(/ /g, "-")
      .slice(0, 80);
    return slug ? "title:" + slug : "";
  }

  /* Open Library public API (no key). URLs are built here so tests
     pin the exact endpoints; app.js does the fetch with a timeout
     and falls back to local results when offline. */
  function openLibrarySearchUrl(query) {
    return "https://openlibrary.org/search.json?q=" +
      encodeURIComponent(String(query || "").trim()) +
      "&limit=12&fields=key,title,author_name,first_publish_year," +
      "publisher,isbn,cover_i,subject,number_of_pages_median,edition_count";
  }
  function openLibraryIsbnUrl(raw) {
    return "https://openlibrary.org/isbn/" +
      encodeURIComponent(isbn13(raw) || normalizeIsbn(raw)) + ".json";
  }
  function openLibraryCoverUrl(coverId) {
    return coverId
      ? "https://covers.openlibrary.org/b/id/" +
        encodeURIComponent(String(coverId)) + "-M.jpg"
      : "";
  }
  function cleanAuthors(list) {
    return (Array.isArray(list) ? list : [])
      .map(function (a) {
        return String((a && a.name) || a || "").trim();
      }).filter(Boolean).slice(0, 6);
  }
  /* search.json doc -> normalized book (null when unusable). */
  function parseOpenLibraryDoc(doc) {
    if (!doc || !String(doc.title || "").trim()) return null;
    var isbns = (doc.isbn || []).map(isbn13).filter(Boolean);
    return {
      title: String(doc.title).trim().slice(0, 300),
      authors: cleanAuthors(doc.author_name),
      isbn13: isbns[0] || "",
      publisher: String((doc.publisher || [])[0] || "").slice(0, 160),
      year: Number(doc.first_publish_year) || null,
      pages: Number(doc.number_of_pages_median) || null,
      subjects: (doc.subject || []).slice(0, 6)
        .map(function (s) { return String(s).slice(0, 80); }),
      coverUrl: openLibraryCoverUrl(doc.cover_i),
      source: "Open Library",
      sourceUrl: doc.key ? "https://openlibrary.org" + doc.key : ""
    };
  }
  function parseOpenLibrarySearch(json) {
    return ((json && json.docs) || []).map(parseOpenLibraryDoc)
      .filter(Boolean);
  }
  /* /isbn/{isbn}.json edition -> normalized book. Author names are
     not in the edition record (only keys), so authors stay empty
     unless the caller merges a search result; never invented. */
  function parseOpenLibraryEdition(json, rawIsbn) {
    if (!json || !String(json.title || "").trim()) return null;
    var isbn = isbn13(rawIsbn) ||
      isbn13((json.isbn_13 || [])[0]) ||
      isbn13((json.isbn_10 || [])[0]);
    var year = null;
    var m = String(json.publish_date || "").match(/(1[5-9]|20)\d\d/);
    if (m) year = Number(m[0]);
    return {
      title: String(json.title).trim().slice(0, 300),
      authors: cleanAuthors(json.authors),
      isbn13: isbn,
      publisher: String((json.publishers || [])[0] || "").slice(0, 160),
      year: year,
      pages: Number(json.number_of_pages) || null,
      subjects: (json.subjects || []).slice(0, 6)
        .map(function (s) { return String(s).slice(0, 80); }),
      coverUrl: isbn
        ? "https://covers.openlibrary.org/b/isbn/" + isbn + "-M.jpg"
        : "",
      source: "Open Library",
      sourceUrl: isbn ? "https://openlibrary.org/isbn/" + isbn : ""
    };
  }
  /* Cache freshness: a cached row younger than the TTL is served
     without a network call; older rows refresh when online and are
     still shown (labeled) when offline. */
  function bookCacheFresh(fetchedAt, now) {
    var t = Date.parse(fetchedAt || "");
    if (isNaN(t)) return false;
    var ref = now ? Date.parse(now) : Date.now();
    if (isNaN(ref)) ref = Date.now();
    return ref - t <= BOOK_CACHE_TTL_DAYS * 86400000;
  }
  function bookCacheLabel(row, now) {
    if (!row || !row.fetched_at) return "";
    return bookCacheFresh(row.fetched_at, now)
      ? "Book details from Open Library, cached " +
        String(row.fetched_at).slice(0, 10) + "."
      : "Book details from Open Library, cached " +
        String(row.fetched_at).slice(0, 10) +
        " - may be out of date; refresh when online.";
  }
  /* Library option: a WorldCat search link (availability lives
     there and at the college library, never claimed here). */
  function librarySearchUrl(book) {
    book = book || {};
    var isbn = isbn13(book.isbn13 || book.isbn || "");
    if (isbn)
      return "https://search.worldcat.org/search?q=bn%3A" + isbn;
    return "https://search.worldcat.org/search?q=" +
      encodeURIComponent(String(book.title || "").trim());
  }

  /* Marketplace listings for the same book: title-token overlap or
     ISBN mention, textbook/notes/stuff types first. Physical used
     copies and pass-it-on only - the marketplace's own rules. */
  function matchListingsForBook(book, listings) {
    book = book || {};
    var isbn = isbn13(book.isbn13 || book.isbn || "");
    var titleTokens = searchTokens(book.title || "")
      .filter(function (t) { return t.length > 2; });
    return (listings || []).map(function (l) {
      var hay = normalizeSearch([l.title, l.description, l.subject,
        l.course_code].join(" "));
      var score = 0;
      if (isbn && hay.replace(/ /g, "").indexOf(isbn) !== -1)
        score += 10;
      titleTokens.forEach(function (t) {
        if (hay.indexOf(t) !== -1) score += 1;
      });
      var type = norm(l.listing_type);
      if (["textbook", "notes", "study_guide"].indexOf(type) !== -1)
        score += 1;
      return { listing: l, score: score };
    }).filter(function (r) {
      return r.score >= Math.max(2, Math.ceil(titleTokens.length / 2));
    }).sort(function (a, b) { return b.score - a.score; })
      .map(function (r) { return r.listing; });
  }
  /* Local/offline book search over whatever rows the caller has
     (cache, shelf, reading-list items): title/author/ISBN/subject. */
  function filterBooks(books, options) {
    options = options || {};
    var q = String(options.query || "").trim();
    var isbnQ = looksLikeIsbn(q) ? isbn13(q) : "";
    return (books || []).filter(function (b) {
      if (!q) return true;
      if (isbnQ)
        return isbn13(b.isbn13 || b.isbn || b.isbn10 || "") === isbnQ;
      var hay = [b.title, (b.authors || []).join(" "), b.author,
        b.subject, (b.subjects || []).join(" "), b.publisher]
        .join(" ");
      return textMatchesQuery(q, hay);
    });
  }

  /* ---- reading lists ---- */
  function validateReadingList(input) {
    input = input || {}; var errors = {};
    var title = String(input.title || "").trim();
    if (title.length < 3) errors.title = "Give the list a title (3+ characters).";
    if (title.length > 160) errors.title = "Title is too long (160 max).";
    if (String(input.subject || "").length > 80)
      errors.subject = "Subject is too long (80 max).";
    if (String(input.course_code || "").length > 40)
      errors.course_code = "Course code is too long (40 max).";
    if (String(input.college || "").length > 160)
      errors.college = "College is too long (160 max).";
    if (String(input.description || "").length > 1000)
      errors.description = "Description is too long (1000 max).";
    if (READING_LIST_VISIBILITIES.indexOf(norm(input.visibility)) === -1)
      errors.visibility = "Choose private or shared.";
    if (containsContactInfo(title) ||
        containsContactInfo(input.description || ""))
      errors.title = "Remove contact details - lists stay inside ClassCircle.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function validateReadingListItem(input) {
    input = input || {}; var errors = {};
    var title = String(input.title || "").trim();
    if (title.length < 2) errors.title = "Book title is needed.";
    if (title.length > 300) errors.title = "Title is too long (300 max).";
    if (String(input.author || "").length > 200)
      errors.author = "Author is too long (200 max).";
    if (String(input.isbn || "").trim() &&
        !isValidIsbn(input.isbn))
      errors.isbn = "That ISBN does not check out - retype it or leave it blank.";
    if (READING_REQUIREMENTS.indexOf(norm(input.requirement)) === -1)
      errors.requirement = "Mark it required, recommended or optional.";
    if (String(input.note || "").length > 500)
      errors.note = "Note is too long (500 max).";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Owned/needed progress for one student over one list's items. */
  function readingListProgress(items, marks) {
    var byItem = {};
    (marks || []).forEach(function (m) { byItem[m.list_item_id] = m.status; });
    var total = (items || []).length, owned = 0, borrowed = 0,
      needed = 0, unmarked = 0;
    (items || []).forEach(function (it) {
      var s = byItem[it.id];
      if (s === "owned") owned++;
      else if (s === "borrowed") borrowed++;
      else if (s === "needed") needed++;
      else unmarked++;
    });
    var have = owned + borrowed;
    return { total: total, owned: owned, borrowed: borrowed,
      needed: needed, unmarked: unmarked,
      pct: total ? Math.round(have / total * 100) : 0,
      label: total
        ? have + " of " + total + " sorted (" + owned + " owned" +
          (borrowed ? ", " + borrowed + " borrowed" : "") + ")"
        : "No books on this list yet" };
  }

  /* ---- open educational resources ---- */
  function filterOer(resources, options) {
    options = options || {};
    return (resources || []).filter(function (r) {
      if (options.subject &&
          norm(r.subject) !== norm(options.subject)) return false;
      if (options.level && norm(r.level) !== norm(options.level))
        return false;
      if (options.type && norm(r.type) !== norm(options.type))
        return false;
      if (options.provider &&
          norm(r.provider) !== norm(options.provider)) return false;
      var q = String(options.query || "").trim();
      if (q && !textMatchesQuery(q, [r.title, r.provider, r.subject,
          r.note].join(" "))) return false;
      return true;
    });
  }
  /* OER options that plausibly cover the same subject as a book -
     labeled as alternatives to check, never as the same book. */
  function oerAlternativesForBook(book, resources) {
    book = book || {};
    var hay = normalizeSearch([book.title,
      (book.subjects || []).join(" ")].join(" "));
    return (resources || []).filter(function (r) {
      return hay.indexOf(normalizeSearch(r.subject)) !== -1 ||
        searchTokens(r.title).some(function (t) {
          return t.length > 3 && hay.indexOf(t) !== -1;
        });
    }).slice(0, 4);
  }

  /* ---- personal shelf ---- */
  function normalizeShelfProgress(status, pct) {
    var s = norm(status);
    var p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    if (s === "done") return 100;
    if (s === "want") return 0;
    return p;
  }
  function validateShelfItem(input) {
    input = input || {}; var errors = {};
    var title = String(input.title || "").trim();
    if (title.length < 2) errors.title = "Title is needed.";
    if (title.length > 300) errors.title = "Title is too long (300 max).";
    if (SHELF_STATUSES.indexOf(norm(input.status)) === -1)
      errors.status = "Choose want, reading or done.";
    if (SHELF_KINDS.indexOf(norm(input.kind || "book")) === -1)
      errors.kind = "Choose a kind.";
    if (String(input.isbn || "").trim() && !isValidIsbn(input.isbn))
      errors.isbn = "That ISBN does not check out - retype it or leave it blank.";
    var url = String(input.resource_url || "").trim();
    if (url && !/^https:\/\//.test(url))
      errors.resource_url = "Links must start with https://";
    if (String(input.notes || "").length > 2000)
      errors.notes = "Notes are too long (2000 max).";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function shelfStats(items) {
    var stats = { total: 0, want: 0, reading: 0, done: 0, owned: 0 };
    (items || []).forEach(function (it) {
      stats.total++;
      if (stats[norm(it.status)] != null) stats[norm(it.status)]++;
      if (it.owned) stats.owned++;
    });
    return stats;
  }
  /* Shelf rows a student may review from: owned, or reading/done.
     A wishlist (want, not owned) never qualifies. */
  function reviewableShelfItems(items) {
    return (items || []).filter(function (it) {
      return !!it.owned || norm(it.status) === "reading" ||
        norm(it.status) === "done";
    });
  }
  function reviewBasisForShelfItem(item) {
    if (!item) return "";
    var read = norm(item.status) === "reading" ||
      norm(item.status) === "done";
    if (item.owned && read) return "owned_and_read";
    if (item.owned) return "owned";
    if (read) return "read";
    return "";
  }

  /* ---- shared notes ---- */
  function validateSharedNote(input, me) {
    input = input || {}; var errors = {};
    var title = String(input.title || "").trim();
    var body = String(input.body || "").trim();
    if (title.length < 5) errors.title = "Give your notes a clear title (5+ characters).";
    if (title.length > 200) errors.title = "Title is too long (200 max).";
    if (!String(input.subject || "").trim())
      errors.subject = "Subject is needed so students can find these.";
    if (String(input.subject || "").length > 80)
      errors.subject = "Subject is too long (80 max).";
    if (body.length < 100)
      errors.body = "Notes need real substance (100+ characters of your own words).";
    if (body.length > 20000)
      errors.body = "Notes are too long (20000 max) - split them by topic.";
    if (!input.own_work_attested)
      errors.attestation =
        "Attest these are your own original notes before publishing.";
    if (containsContactInfo(title) || containsContactInfo(body))
      errors.body = "Remove contact details - notes stay inside ClassCircle.";
    if (me && me.is_minor && !me.guardian_consent)
      errors.guardian =
        "Guardian consent on record is needed before publishing notes.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function searchSharedNotes(notes, options) {
    options = options || {};
    var q = String(options.query || "").trim();
    return (notes || []).filter(function (n) {
      if ((n.report_count || 0) >= 3) return false;
      if (n.published === false) return false;
      if (options.subject &&
          norm(n.subject) !== norm(options.subject)) return false;
      if (options.course &&
          norm(n.course_code).indexOf(norm(options.course)) === -1)
        return false;
      if (q && !textMatchesQuery(q, [n.title, n.subject,
          n.course_code, n.summary, (n.tags || []).join(" ")]
          .join(" "))) return false;
      return true;
    }).sort(function (a, b) {
      var qa = (a.helpful_count || 0) * 2 + (a.save_count || 0);
      var qb = (b.helpful_count || 0) * 2 + (b.save_count || 0);
      if (qb !== qa) return qb - qa;
      return String(b.created_at).localeCompare(String(a.created_at));
    });
  }
  function noteQualityLabel(note) {
    var helpful = Number(note && note.helpful_count) || 0;
    var saves = Number(note && note.save_count) || 0;
    if (!helpful && !saves) return "New - no student signals yet";
    return helpful + " found helpful · " + saves + " saved";
  }

  /* ---- book reviews ---- */
  function validateBookReview(input, shelfItems) {
    input = input || {}; var errors = {};
    var rating = Number(input.rating);
    if (!(rating >= 1 && rating <= 5) || rating !== Math.round(rating))
      errors.rating = "Pick a rating from 1 to 5.";
    if (String(input.headline || "").trim().length < 3)
      errors.headline = "Add a short headline.";
    if (String(input.headline || "").length > 160)
      errors.headline = "Headline is too long (160 max).";
    if (String(input.body || "").trim().length < 20)
      errors.body = "Say a little more (20+ characters) - what helped, what did not.";
    if (String(input.body || "").length > 3000)
      errors.body = "Review is too long (3000 max).";
    if (containsContactInfo(input.headline || "") ||
        containsContactInfo(input.body || ""))
      errors.body = "Remove contact details - reviews stay inside ClassCircle.";
    /* The gate: the book must be on the reviewer's shelf as owned
       or read. The database enforces the same rule. */
    var key = String(input.book_key || "") ||
      bookKey({ title: input.title, isbn: input.isbn });
    var shelfRow = (shelfItems || []).filter(function (it) {
      return it.book_key === key;
    })[0];
    var basis = reviewBasisForShelfItem(shelfRow);
    if (!basis)
      errors.basis =
        "Mark this book owned or read on your shelf first - " +
        "reviews come from students who actually have the book.";
    return { ok: Object.keys(errors).length === 0, errors: errors,
      basis: basis, bookKey: key };
  }
  function reviewSummary(reviews) {
    var rows = (reviews || []).filter(function (r) {
      return (r.report_count || 0) < 3;
    });
    var dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, sum = 0;
    rows.forEach(function (r) {
      var v = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 0)));
      dist[v]++; sum += v;
    });
    return { count: rows.length,
      average: rows.length ? Math.round(sum / rows.length * 10) / 10 : null,
      distribution: dist,
      label: rows.length
        ? (Math.round(sum / rows.length * 10) / 10) + " / 5 from " +
          rows.length + " shelf-checked review" +
          (rows.length === 1 ? "" : "s")
        : "No shelf-checked reviews yet" };
  }

  /* ---------- career & future (v1.26, pillar 10) ----------
     Portfolio builder, internship program discovery + tracker,
     mock interview practice by field, LinkedIn guidance, alumni
     mentors, and a career progress dashboard. Honesty is
     structural: ClassCircle never invents job or internship
     listings (curated program types link to official pages with
     typical windows labeled; tracked opportunities are added by
     the student), never fabricates referrals (alumni may explain
     how referrals work at their employer, nothing more), and
     LinkedIn helpers are templates the student edits in their
     own words. Resume builder + roadmaps + professions already
     exist (v1.23/v1.24) and are linked, not duplicated. */
  var CAREER_HONESTY_NOTE =
    "No fake listings here: ClassCircle shows internship program " +
    "types with official links and typical windows, and tracks " +
    "only opportunities you found and added yourself. Always " +
    "verify the current cycle and deadline on the official page.";
  var REFERRAL_HONESTY_NOTE =
    "Alumni can explain how referrals work at their employer and " +
    "what a strong application looks like. Nobody here can " +
    "promise you a referral, an interview, or a job — anyone " +
    "selling that is scamming you.";
  var LINKEDIN_HONESTY_NOTE =
    "Templates to edit in your own true words — never copy a " +
    "headline or summary that claims experience you do not have. " +
    "Check LinkedIn's minimum-age rules for your country before " +
    "creating an account.";

  function isHttpsUrl(url) {
    return /^https:\/\/[^\s]+\.[^\s]+$/.test(String(url || "").trim());
  }
  function cleanTags(tags, max, each) {
    var raw = Array.isArray(tags) ? tags
      : String(tags || "").split(",");
    var seen = {}, out = [];
    raw.forEach(function (t) {
      var v = cleanText(t, each || 40);
      if (v && !seen[norm(v)]) { seen[norm(v)] = true; out.push(v); }
    });
    return out.slice(0, max || 12);
  }

  /* ---- 1. portfolio builder ---- */
  var PORTFOLIO_KINDS = [
    { id: "project", label: "Project" },
    { id: "experience", label: "Experience" },
    { id: "research", label: "Research" },
    { id: "volunteer", label: "Volunteering / service" },
    { id: "award", label: "Award / honor" },
    { id: "other", label: "Other" }
  ];
  var PORTFOLIO_VISIBILITIES = ["private", "public"];
  function portfolioKindLabel(id) {
    var k = PORTFOLIO_KINDS.filter(function (x) {
      return x.id === norm(id); })[0];
    return k ? k.label : "Project";
  }
  /* Public = visible to signed-in ClassCircle members through the
     share link (anon stays blocked everywhere; minors need
     guardian consent, enforced again in the database). */
  function validatePortfolioItem(input, me) {
    input = input || {};
    var errors = {};
    var title = cleanText(input.title, 160);
    if (title.length < 3)
      errors.title = "Give this work a clear title.";
    if (!PORTFOLIO_KINDS.some(function (k) {
          return k.id === norm(input.kind || "project"); }))
      errors.kind = "Pick what kind of work this is.";
    var visibility = norm(input.visibility || "private");
    if (PORTFOLIO_VISIBILITIES.indexOf(visibility) === -1)
      errors.visibility = "Choose private or public.";
    if (input.link_url && !isHttpsUrl(input.link_url))
      errors.link_url = "Links must start with https://";
    ["title", "role_title", "org", "summary", "outcomes"]
      .forEach(function (k) {
        if (containsContactInfo(input[k]))
          errors[k] = "Remove contact details — your portfolio " +
            "is shared by link, not by email address.";
      });
    if (visibility === "public" && me && me.is_minor &&
        !me.guardian_consent)
      errors.visibility = "Guardian consent on record is needed " +
        "before making portfolio items public.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function portfolioStats(items) {
    var rows = items || [];
    var skills = {};
    rows.forEach(function (r) {
      (r.skills || []).forEach(function (s) {
        var key = norm(s);
        if (key) skills[key] = (skills[key] || 0) + 1;
      });
    });
    return {
      total: rows.length,
      publicCount: rows.filter(function (r) {
        return r.visibility === "public"; }).length,
      withLink: rows.filter(function (r) {
        return !!r.link_url; }).length,
      withOutcomes: rows.filter(function (r) {
        return cleanText(r.outcomes, 10).length > 0; }).length,
      skills: Object.keys(skills).sort(function (a, b) {
        return skills[b] - skills[a] || a.localeCompare(b);
      }).map(function (k) {
        var label = rows.reduce(function (found, r) {
          return found || (r.skills || []).filter(function (s) {
            return norm(s) === k; })[0];
        }, null);
        return { skill: label || k, count: skills[k] };
      })
    };
  }
  /* Print/share text: the same honest content, no invented claims. */
  function portfolioPlainText(ownerName, headline, items) {
    var lines = [ownerName || "Student portfolio"];
    if (headline) lines.push(headline);
    (items || []).forEach(function (r) {
      lines.push("", portfolioKindLabel(r.kind).toUpperCase() +
        ": " + r.title);
      var meta = [r.role_title, r.org, r.dates_label]
        .filter(Boolean).join(" · ");
      if (meta) lines.push(meta);
      if (r.summary) lines.push(r.summary);
      if (r.outcomes) lines.push("Outcome: " + r.outcomes);
      if ((r.skills || []).length)
        lines.push("Skills: " + r.skills.join(", "));
      if (r.link_url) lines.push(r.link_url);
    });
    return lines.join("\n");
  }

  /* ---- 2. internship discovery + tracker ---- */
  function filterInternshipPrograms(programs, filters) {
    filters = filters || {};
    var q = norm(filters.query);
    return (programs || []).filter(function (p) {
      if (filters.field &&
          (p.fields || []).indexOf(filters.field) === -1)
        return false;
      if (filters.type && p.type !== filters.type) return false;
      if (q && norm([p.title, p.org, p.type, p.where,
            (p.fields || []).join(" ")].join(" ")).indexOf(q) === -1)
        return false;
      return true;
    });
  }
  var INTERNSHIP_STATUSES = [
    { id: "saved", label: "Saved" },
    { id: "applied", label: "Applied" },
    { id: "interview", label: "Interviewing" },
    { id: "offer", label: "Offer" },
    { id: "rejected", label: "Not selected" },
    { id: "withdrawn", label: "Withdrawn" }
  ];
  function internshipStatusLabel(id) {
    var s = INTERNSHIP_STATUSES.filter(function (x) {
      return x.id === norm(id); })[0];
    return s ? s.label : "Saved";
  }
  function validateInternship(input) {
    input = input || {};
    var errors = {};
    if (cleanText(input.company, 160).length < 2)
      errors.company = "Which company or program is this?";
    if (cleanText(input.role_title, 160).length < 2)
      errors.role_title = "What role are you tracking?";
    if (!INTERNSHIP_STATUSES.some(function (s) {
          return s.id === norm(input.status || "saved"); }))
      errors.status = "Pick a pipeline stage.";
    if (input.url && !isHttpsUrl(input.url))
      errors.url = "Links must start with https:// — paste the " +
        "official posting link you found.";
    ["deadline", "applied_on"].forEach(function (k) {
      if (input[k] && !/^\d{4}-\d{2}-\d{2}$/.test(String(input[k])))
        errors[k] = "Use a date like 2027-01-15.";
    });
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Pipeline counts + the next honest action per row. */
  function internshipPipeline(rows, today) {
    var day = isoDay(today);
    var counts = {};
    INTERNSHIP_STATUSES.forEach(function (s) { counts[s.id] = 0; });
    var next = [];
    (rows || []).forEach(function (r) {
      var st = norm(r.status || "saved");
      if (counts[st] != null) counts[st]++;
      if (["rejected", "withdrawn", "offer"].indexOf(st) !== -1)
        return;
      var d = r.deadline
        ? daysBetween(day, String(r.deadline).slice(0, 10)) : null;
      var action = st === "saved"
        ? (d != null && d < 0
            ? "Deadline passed — check the official page for the next cycle"
            : "Finish and submit your application")
        : st === "applied"
          ? "Prepare one story per skill in the posting; watch for assessment invites"
          : "Practice mock interviews and prepare your questions for them";
      next.push({ id: r.id, company: r.company,
        role_title: r.role_title, status: st, deadline: r.deadline,
        days: d, action: action,
        urgency: d != null && d <= 7 ? "high"
          : d != null && d <= 21 ? "medium" : "low" });
    });
    next.sort(function (a, b) {
      var ad = a.days == null ? 9999 : a.days;
      var bd = b.days == null ? 9999 : b.days;
      return ad - bd;
    });
    return { counts: counts, total: (rows || []).length, next: next };
  }

  /* ---- 3. mock interview practice by field ---- */
  var MOCK_FIELDS = [
    { id: "general", label: "Any field (behavioral core)" },
    { id: "technology", label: "Technology / software" },
    { id: "data", label: "Data" },
    { id: "health", label: "Health" },
    { id: "business", label: "Business & finance" },
    { id: "engineering", label: "Engineering" },
    { id: "education", label: "Education" },
    { id: "public_service", label: "Public service / nonprofit" }
  ];
  var MOCK_KINDS = [
    { id: "behavioral", label: "Behavioral" },
    { id: "technical", label: "Technical / role skills" }
  ];
  /* Original practice questions (not copied from any employer).
     Behavioral core applies everywhere; field sets add the
     technical/role layer. Tips teach structure, never scripts. */
  var MOCK_QUESTIONS = [
    { id: "tell-me", field: "general", kind: "behavioral", seconds: 120,
      question: "Tell me about yourself.",
      tip: "Present, past, future in about two minutes: what you study/do now, one proof point, why this role next." },
    { id: "why-role", field: "general", kind: "behavioral", seconds: 90,
      question: "Why this role, and why us?",
      tip: "Name something specific about the work and connect it to something you have already done." },
    { id: "hard-problem", field: "general", kind: "behavioral", seconds: 150,
      question: "Tell me about a hard problem you solved.",
      tip: "STAR: Situation, Task, Action (yours), Result with a number if you honestly have one." },
    { id: "team-conflict", field: "general", kind: "behavioral", seconds: 120,
      question: "Describe a disagreement in a team and how you handled it.",
      tip: "Show listening first, then what changed. Never blame the other person." },
    { id: "failure", field: "general", kind: "behavioral", seconds: 120,
      question: "Tell me about a time you failed or missed a deadline.",
      tip: "Own your part early, then the system you built so it does not repeat." },
    { id: "strength-weakness", field: "general", kind: "behavioral", seconds: 90,
      question: "What is a strength you bring, and one thing you are working on?",
      tip: "Prove the strength with an example; make the growth area real and already in progress." },
    { id: "questions-for-us", field: "general", kind: "behavioral", seconds: 60,
      question: "What questions do you have for us?",
      tip: "Ask about the team's current work, how success is measured, and what interns/new hires learn first." },
    { id: "tech-project", field: "technology", kind: "technical", seconds: 180,
      question: "Walk me through a project you built: choices, trade-offs, what broke.",
      tip: "Architecture in plain words, one hard bug, one thing you would redo. Link your portfolio item." },
    { id: "tech-debug", field: "technology", kind: "technical", seconds: 150,
      question: "A feature works for you but fails for some users. How do you debug it?",
      tip: "Reproduce, narrow (who/when/where), logs and data, hypothesis, smallest fix, regression test." },
    { id: "tech-data-structure", field: "technology", kind: "technical", seconds: 180,
      question: "When would you choose a hash map over a list, and what does it cost?",
      tip: "Lookup speed vs memory and ordering; name the time complexity honestly." },
    { id: "data-messy", field: "data", kind: "technical", seconds: 150,
      question: "You get a messy dataset. What are your first checks before any analysis?",
      tip: "Missing values, duplicates, types, outliers, definitions — and what question the data must answer." },
    { id: "data-explain", field: "data", kind: "technical", seconds: 120,
      question: "Explain a chart or result to a non-technical manager.",
      tip: "Headline first, then evidence, then the decision it supports. Name uncertainty plainly." },
    { id: "health-scenario", field: "health", kind: "technical", seconds: 150,
      question: "A patient is anxious and not following the care plan. What do you do?",
      tip: "Listen for the real barrier, explain in plain words, involve the care team, document. Stay in scope." },
    { id: "health-team", field: "health", kind: "behavioral", seconds: 120,
      question: "Tell me about working under pressure in a care or service setting.",
      tip: "Prioritize safety, communicate early, ask for help before it is urgent." },
    { id: "biz-case", field: "business", kind: "technical", seconds: 240,
      question: "A campus cafe's profit fell 20%. How would you find out why?",
      tip: "Structure it: revenue vs cost, price vs volume, then data you would ask for. Think aloud." },
    { id: "biz-numbers", field: "business", kind: "technical", seconds: 120,
      question: "Walk me through how you would check whether a spreadsheet result is right.",
      tip: "Sanity ranges, totals that must tie out, one hand-checked row, assumptions listed." },
    { id: "eng-design", field: "engineering", kind: "technical", seconds: 180,
      question: "Design a simple system (e.g. a bike-share dock) and name its failure modes.",
      tip: "Requirements first, then components, loads, safety factors, and what fails first." },
    { id: "eng-safety", field: "engineering", kind: "behavioral", seconds: 120,
      question: "You spot a safety or quality issue others want to ship past. What do you do?",
      tip: "Facts, impact, escalation path, documentation. Safety is never traded for speed." },
    { id: "edu-lesson", field: "education", kind: "technical", seconds: 150,
      question: "How would you teach a hard idea to a student who is stuck?",
      tip: "Diagnose the exact gap, one small example, check understanding, adjust — patience with structure." },
    { id: "edu-classroom", field: "education", kind: "behavioral", seconds: 120,
      question: "A lesson is not landing and energy is low. What do you change?",
      tip: "Shorten input, add doing, check quietly with individuals, reflect after." },
    { id: "pub-mission", field: "public_service", kind: "behavioral", seconds: 120,
      question: "Why public service / this mission, and how do you handle slow systems?",
      tip: "A true reason plus patience with process and respect for the people served." },
    { id: "pub-stakeholder", field: "public_service", kind: "technical", seconds: 150,
      question: "Two community groups want opposite things from your program. Next steps?",
      tip: "Listen to both, separate facts from positions, small pilot, transparent criteria." }
  ];
  function mockQuestions(field, kind) {
    return MOCK_QUESTIONS.filter(function (q) {
      if (kind && q.kind !== kind) return false;
      if (!field || field === "general") return q.field === "general";
      return q.field === field || q.field === "general";
    });
  }
  function validateMockPractice(input) {
    input = input || {};
    var errors = {};
    if (!MOCK_FIELDS.some(function (f) {
          return f.id === norm(input.field || "general"); }))
      errors.field = "Pick a field.";
    if (!MOCK_KINDS.some(function (k) {
          return k.id === norm(input.kind || "behavioral"); }))
      errors.kind = "Pick behavioral or technical.";
    if (cleanText(input.question, 400).length < 5)
      errors.question = "Pick a question to practice.";
    if (cleanText(input.answer, 6000).length < 20)
      errors.answer = "Write your practice answer first (a few sentences at least).";
    var conf = Number(input.confidence);
    if (input.confidence != null && input.confidence !== "" &&
        !(conf >= 1 && conf <= 5))
      errors.confidence = "Confidence is 1 to 5.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Reuses the admissions self-review structure signals, reframed
     for job interviews (STAR + result). Never a score of worth. */
  function mockSelfReview(answer, secondsUsed, targetSeconds) {
    var base = interviewSelfReview(answer, secondsUsed);
    var lower = " " + String(answer || "").toLowerCase() + " ";
    var hasResult = [" result", " outcome", " improved", " reduced",
      " increased", " shipped", " delivered", " %", " percent",
      " users", " students", " saved"].some(function (w) {
        return lower.indexOf(w) !== -1; });
    base.checks.push({ id: "result",
      label: "A result or outcome (a number if you honestly have one)",
      ok: hasResult,
      hint: "End STAR with the Result: what changed because of your work?" });
    if (targetSeconds && Number(secondsUsed) > 0) {
      base.checks = base.checks.filter(function (c) {
        return c.id !== "timing"; });
      base.checks.push({ id: "timing",
        label: "Finished inside the target time (" +
          Math.round(targetSeconds / 60 * 10) / 10 + " min)",
        ok: Number(secondsUsed) <= Number(targetSeconds) * 1.15,
        hint: "Practice again, cutting setup and keeping the result." });
    }
    base.ready = base.checks.filter(function (c) {
      return c.ok; }).length;
    base.total = base.checks.length;
    return base;
  }

  /* ---- 4. LinkedIn guidance ---- */
  var LINKEDIN_CHECKLIST = [
    { id: "photo", label: "Clear, friendly profile photo",
      hint: "Face visible, plain background. Skip if you prefer — a strong profile beats a forced photo." },
    { id: "headline", label: "Headline that says what you study/do + direction",
      hint: "Use the helper below, then edit it into your own true words." },
    { id: "about", label: "About section in first person (3–5 honest sentences)",
      hint: "What you study, what you have built/done, what you are looking for next." },
    { id: "education", label: "Education with college, degree, expected graduation",
      hint: "Add relevant coursework only if you actually took it." },
    { id: "experience", label: "Experience entries with outcomes, not just duties",
      hint: "Jobs, internships, research, volunteering, leadership — mirror your portfolio." },
    { id: "projects", label: "Projects section linked to your portfolio",
      hint: "Add your ClassCircle portfolio share link or project links (https)." },
    { id: "skills", label: "Skills you can honestly demonstrate (aim for 10+)",
      hint: "Only skills you could use in an interview task or explain with an example." },
    { id: "custom_url", label: "Custom profile URL (your name, no random numbers)",
      hint: "Settings → Edit public profile & URL. Easier to share on a resume." },
    { id: "open_to_work", label: "Open-to-work / internship preferences set (if job hunting)",
      hint: "Choose visibility carefully; recruiters-only is the safer default." },
    { id: "connections", label: "First connections: classmates, teachers, mentors you know",
      hint: "Connect with people you have actually met; add a short personal note." },
    { id: "privacy", label: "Privacy check: email, phone, and activity visibility",
      hint: "Keep contact details private until you trust the person. Never post IDs or documents." }
  ];
  function linkedinProgress(checklist) {
    checklist = checklist || {};
    var done = LINKEDIN_CHECKLIST.filter(function (item) {
      return !!checklist[item.id]; }).length;
    return { done: done, total: LINKEDIN_CHECKLIST.length,
      percent: Math.round(done / LINKEDIN_CHECKLIST.length * 100),
      next: LINKEDIN_CHECKLIST.filter(function (item) {
        return !checklist[item.id]; })[0] || null };
  }
  /* Templates the student edits — placeholders are bracketed so
     nothing ships unedited by accident. */
  function linkedinHeadlineTemplates(profile) {
    profile = profile || {};
    var major = cleanText(profile.major, 60) || "[your major]";
    var school = cleanText(profile.school, 80) || "[your college]";
    return [
      major + " student at " + school + " | Interested in [field] | Building [one real project or skill]",
      "[Year] " + major + " student | [Skill 1] · [Skill 2] · [Skill 3] | Seeking [internship/research] for [term]",
      "Aspiring [role] | " + major + " @ " + school + " | [One honest proof point, e.g. club, job, or project]"
    ];
  }
  function linkedinSummaryTemplate(profile) {
    profile = profile || {};
    var major = cleanText(profile.major, 60) || "[your major]";
    var school = cleanText(profile.school, 80) || "[your college]";
    return "I am a " + major + " student at " + school +
      " (expected [graduation year]). So far I have [one or two true " +
      "proof points: a project, job, research, or leadership role, " +
      "with what came of it]. My strengths are [two or three skills " +
      "you can demonstrate]. I am looking for [internship / research / " +
      "entry role] in [field] for [term], and I am glad to connect " +
      "with people working in [field].";
  }
  var NETWORKING_TEMPLATES = [
    { id: "alumni-intro", label: "Alumni introduction",
      body: "Hello [Name], I am a [year] [major] student at [college] — I found you through our alumni directory. I am exploring [field] and would value 15 minutes to hear how you got started and what you wish you had done in college. No worries at all if timing does not work. Thank you, [Your name]" },
    { id: "after-event", label: "After a talk or career fair",
      body: "Hello [Name], thank you for speaking at [event] today. Your point about [specific thing] stuck with me because [one honest sentence]. I am a [major] student interested in [field] and would be glad to stay connected. [Your name]" },
    { id: "referral-guidance", label: "Asking how referrals work (not asking for one)",
      body: "Hello [Name], I am applying for [role] at [company] through the official posting. Could you explain how referrals work there and what a strong application usually shows? I completely understand if you cannot refer someone you do not know well — guidance alone would help. Thank you, [Your name]" },
    { id: "thank-you", label: "Thank-you after a conversation",
      body: "Hello [Name], thank you for your time today. I took away [specific advice] and my next step is [what you will do]. I will let you know how it goes. Grateful for your help, [Your name]" }
  ];
  function validateLinkedinProgress(input) {
    input = input || {};
    var errors = {};
    if (input.profile_url &&
        !/^https:\/\/(www\.)?linkedin\.com\/[^\s]+$/
          .test(String(input.profile_url).trim()))
      errors.profile_url = "That should be your linkedin.com profile link (https).";
    if (String(input.headline_draft || "").length > 220)
      errors.headline_draft = "LinkedIn headlines cap at 220 characters.";
    if (String(input.summary_draft || "").length > 2600)
      errors.summary_draft = "Keep the summary under 2600 characters.";
    if (containsContactInfo(input.summary_draft))
      errors.summary_draft = "Remove email addresses — keep contact details private on LinkedIn too.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* ---- 5. alumni mentors ---- */
  var ALUMNI_TOPICS = ["First job search", "Internships",
    "Interview practice", "Resume & portfolio", "Grad school",
    "Switching fields", "Workplace basics", "Referral guidance"];
  function validateAlumniProfile(input, me) {
    input = input || {};
    var errors = {};
    if (cleanText(input.college, 160).length < 2)
      errors.college = "Which college did you graduate from?";
    var year = Number(input.graduation_year);
    if (input.graduation_year != null && input.graduation_year !== "" &&
        !(year >= 1950 && year <= 2100))
      errors.graduation_year = "Use a year like 2024.";
    if (cleanText(input.job_title, 160).length < 2)
      errors.job_title = "What do you do now? (Self-reported, shown as such.)";
    ["headline", "bio", "office_hours", "employer", "job_title"]
      .forEach(function (k) {
        if (containsContactInfo(input[k]))
          errors[k] = "Remove contact details — students reach you inside ClassCircle.";
      });
    if (me && me.is_minor)
      errors.alumni = "Alumni mentors are graduates — adult accounts only.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Directory matching: same college first (the alumni bond), then
     major, field, and give-back topics. Reasons shown, no hidden
     person score — same rule as peer mentorship. */
  function alumniMatch(me, alum, goalTopics) {
    me = me || {}; alum = alum || {};
    var reasons = [], score = 0;
    if (norm(me.school || me.college) &&
        norm(me.school || me.college) === norm(alum.college)) {
      score += 40; reasons.push("Same college");
    }
    if (norm(me.major) && norm(me.major) === norm(alum.major)) {
      score += 25; reasons.push("Same major");
    }
    var goals = (goalTopics || []).map(norm);
    var hits = (alum.topics || []).filter(function (t) {
      return goals.indexOf(norm(t)) !== -1; });
    if (hits.length) {
      score += Math.min(24, hits.length * 8);
      reasons.push("Helps with " + hits.join(", "));
    }
    if (alum.mentor_opt_in) {
      score += 6; reasons.push("Open to mentoring");
    }
    if (alum.referral_guidance) {
      score += 5; reasons.push("Can explain referral process");
    }
    return { score: score, reasons: reasons };
  }
  function rankAlumni(me, alumni, options) {
    options = options || {};
    var blocked = {};
    (options.blockedIds || []).forEach(function (id) {
      blocked[id] = true; });
    return (alumni || []).filter(function (a) {
      return a.directory_opt_in !== false &&
        a.profile_id !== (me && me.id) && !blocked[a.profile_id] &&
        (!options.query || norm([a.display_name, a.college,
          a.major, a.job_title, a.employer, a.field,
          (a.topics || []).join(" ")].join(" "))
          .indexOf(norm(options.query)) !== -1);
    }).map(function (a) {
      var m = alumniMatch(me, a, options.goalTopics);
      return { alum: a, score: m.score, reasons: m.reasons };
    }).sort(function (x, y) { return y.score - x.score; });
  }

  /* ---- 6. certifications tracked + career dashboard ---- */
  var CERT_TRACK_STATUSES = [
    { id: "planned", label: "Planned" },
    { id: "studying", label: "Studying" },
    { id: "earned", label: "Earned" },
    { id: "expired", label: "Expired / renew" }
  ];
  function validateCertTrack(input) {
    input = input || {};
    var errors = {};
    if (cleanText(input.name, 160).length < 2)
      errors.name = "Which certification is this?";
    if (!CERT_TRACK_STATUSES.some(function (s) {
          return s.id === norm(input.status || "planned"); }))
      errors.status = "Pick a status.";
    if (input.credential_url && !isHttpsUrl(input.credential_url))
      errors.credential_url = "Credential links must start with https://";
    ["target_date", "earned_on"].forEach(function (k) {
      if (input[k] && !/^\d{4}-\d{2}-\d{2}$/.test(String(input[k])))
        errors[k] = "Use a date like 2027-01-15.";
    });
    if (norm(input.status) === "earned" && !input.earned_on)
      errors.earned_on = "Add the date you earned it — your record, your proof.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* One honest dashboard from real rows only: roadmap checklist
     progress (v1.24), portfolio + skills, internship pipeline,
     mock practice, LinkedIn checklist, certifications. Percent
     parts are completion of the student's own tracking, never a
     worth score. */
  function careerDashboard(data, today) {
    data = data || {};
    var portfolio = portfolioStats(data.portfolio || []);
    var pipeline = internshipPipeline(data.internships || [], today);
    var linkedin = linkedinProgress(
      (data.linkedin && data.linkedin.checklist) || {});
    var certs = data.certifications || [];
    var roadmaps = (data.roadmapProgress || []).map(function (r) {
      var done = (r.done_step_ids || []).length;
      return { career_id: r.career_id, doneSteps: done };
    });
    var mock = data.mockPractice || [];
    var parts = [
      { id: "portfolio", label: "Portfolio items",
        value: portfolio.total, done: portfolio.total >= 3,
        hint: portfolio.total >= 3
          ? portfolio.publicCount + " public, " +
            portfolio.skills.length + " skills shown"
          : "Add projects/experiences until three strong items show your work" },
      { id: "pipeline", label: "Opportunities tracked",
        value: pipeline.total,
        done: pipeline.counts.applied + pipeline.counts.interview +
          pipeline.counts.offer > 0,
        hint: pipeline.total
          ? pipeline.counts.saved + " saved · " +
            pipeline.counts.applied + " applied · " +
            pipeline.counts.interview + " interviewing · " +
            pipeline.counts.offer + " offer(s)"
          : "Find real postings via the program guide, then track them here" },
      { id: "mock", label: "Mock interviews practiced",
        value: mock.length, done: mock.length >= 3,
        hint: mock.length
          ? "Last field: " + (mock[0].field || "general")
          : "Practice one behavioral answer out loud today" },
      { id: "linkedin", label: "LinkedIn checklist",
        value: linkedin.percent + "%", done: linkedin.percent >= 80,
        hint: linkedin.next
          ? "Next: " + linkedin.next.label : "Checklist complete" },
      { id: "certs", label: "Certifications tracked",
        value: certs.length,
        done: certs.some(function (c) {
          return norm(c.status) === "earned"; }),
        hint: certs.length
          ? certs.filter(function (c) {
              return norm(c.status) === "earned"; }).length +
            " earned of " + certs.length + " tracked"
          : "Track a certification from discovery if it fits your path" },
      { id: "roadmap", label: "Career roadmap steps",
        value: roadmaps.reduce(function (a, r) {
          return a + r.doneSteps; }, 0),
        done: roadmaps.some(function (r) { return r.doneSteps > 0; }),
        hint: roadmaps.length
          ? "Following " + roadmaps.length + " roadmap(s) from discovery"
          : "Pick a career roadmap in discovery and tick your first step" }
    ];
    var doneCount = parts.filter(function (p) { return p.done; }).length;
    var nextActions = pipeline.next.slice(0, 3).map(function (n) {
      return { title: n.company + " — " + n.role_title,
        detail: n.action +
          (n.deadline ? " (deadline " + n.deadline + ")" : ""),
        route: "career", params: { tab: "internships" },
        urgency: n.urgency };
    });
    parts.filter(function (p) { return !p.done; }).slice(0, 2)
      .forEach(function (p) {
        nextActions.push({ title: p.label, detail: p.hint,
          route: "career",
          params: { tab: { portfolio: "portfolio",
            pipeline: "internships", mock: "interview",
            linkedin: "linkedin", certs: "dashboard",
            roadmap: "dashboard" }[p.id] || "dashboard" },
          urgency: "low" });
      });
    return { parts: parts, doneCount: doneCount,
      totalParts: parts.length,
      percent: Math.round(doneCount / parts.length * 100),
      portfolio: portfolio, pipeline: pipeline,
      linkedin: linkedin, nextActions: nextActions.slice(0, 5) };
  }
  /* Career framing per persona: HS = exploration light, college =
     launch, tutor/mentor = guide + own growth, alumni = give back. */
  function careerFraming(profile) {
    var persona = personaOf(profile);
    if (persona === "high_school")
      return { mode: "explore",
        title: "Explore what comes after college",
        body: "Light exploration for now: collect projects you are proud of, see how internships and careers work, and practice talking about your work. Applications and deadlines belong to your college journey first." };
    if (persona === "alumni")
      return { mode: "give_back",
        title: "Give back to your circle",
        body: "List yourself in the alumni directory, hold office hours, mentor a student, and explain how hiring really works where you are. Your experience is the map juniors wish they had." };
    if (persona === "tutor" || persona === "mentor")
      return { mode: "guide",
        title: "Your career, and the students you guide",
        body: "Build your own portfolio and pipeline, and use the same tools to coach your students: mock interviews, LinkedIn checklists, and honest internship guidance." };
    return { mode: "launch",
      title: "Build proof, find real opportunities, launch",
      body: "Portfolio, internship pipeline, mock interviews, LinkedIn, alumni mentors, and certifications — one dashboard for the move from college to first job." };
  }

  /* ---------- marketplace extras (v1.27, pillar 11 complete) ----------
     Rentals, roommate discovery (adults only), curated student
     deals, accommodation listings (adults only) and Pro seller
     analytics + points-based featured listings. Safety is
     structural: minors are excluded from roommate/accommodation
     in the database (migration 27), there is no column anywhere
     that can hold an exact home address, deals are curated
     program links (never coupons, never sponsored today), and
     analytics count only real recorded events. */
  var EXTRAS_HONESTY_NOTE =
    "Rentals and rooms are arranged between students — ClassCircle " +
    "moves no money today and holds no deposit. Roommate and " +
    "accommodation boards are adults-only, show coarse areas only " +
    "(never an exact address), and contact stays inside " +
    "ClassCircle until both sides accept.";
  var SCAM_SAFETY_TIPS = [
    "Never pay a deposit or rent before you have seen the room in " +
      "person (or on a live video walk-through with a trusted person).",
    "A price far below similar rooms, pressure to pay today, or a " +
      "poster who cannot meet or show the place are classic scam signs.",
    "Pay only by a method you can dispute, never gift cards, crypto " +
      "or wire transfer to a stranger.",
    "Check the lease allows subletting, get the agreement in writing, " +
      "and confirm who legally holds the lease.",
    "Meet in a public place first, tell a friend where you are going, " +
      "and report anything that feels wrong — reports auto-hide " +
      "listings at three."
  ];
  /* Street-address-shaped text must never ride in coarse-location
     or about fields: "123 Main Street", "45 College Ave". Mirrors
     the check constraints in migration 27. */
  function containsStreetAddress(text) {
    return /\b\d{1,6}\s+[A-Za-z0-9.'-]+\s+(st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|ct|court|pl|place|way|ter|terrace|cir|circle)\b/i
      .test(String(text || ""));
  }
  function extrasAdultGate(profile) {
    /* Adults only means 18+ on record. A profile with no birth
       date cannot prove adulthood, so the gate stays shut — the
       database applies the same rule via is_minor. */
    if (!profile) return { ok: false, reason: "sign_in" };
    if (profile.is_minor) return { ok: false, reason: "minor" };
    if (personaOf(profile) === "high_school")
      return { ok: false, reason: "high_school" };
    return { ok: true, reason: "" };
  }

  /* ---- rentals ---- */
  var RENTAL_KINDS = ["textbook", "calculator", "dorm_item",
                      "lab_gear", "other"];
  var RENTAL_PERIODS = ["day", "week", "semester"];
  var RENTAL_STATUSES = ["requested", "accepted", "declined",
    "active", "returned", "completed", "cancelled"];
  function rentalPeriodLabel(period) {
    return { day: "per day", week: "per week",
             semester: "per semester" }[norm(period)] || "per week";
  }
  function validateRentalListing(input, profile) {
    input = input || {}; var errors = {};
    if (!extrasAdultGate(profile).ok && profile && profile.is_minor)
      errors.seller = "Renting out items is for adult students — " +
        "minors cannot sell or rent out in the marketplace.";
    if (RENTAL_KINDS.indexOf(norm(input.kind)) === -1)
      errors.kind = "Choose textbook, calculator, dorm item, lab gear, or other.";
    if (!String(input.college || "").trim())
      errors.college = "Name your college — rentals are for your own campus.";
    else if (String(input.college).trim().length > 160)
      errors.college = "College name is too long (160 max).";
    if (!String(input.title || "").trim() ||
        String(input.title).trim().length < 3)
      errors.title = "Give the item a short title.";
    else if (String(input.title).trim().length > 160)
      errors.title = "Title is too long (160 max).";
    if (String(input.description || "").trim().length > 2000)
      errors.description = "Description is too long (2000 max).";
    var price = Number(input.price_cents);
    if (!isFinite(price) || Math.round(price) !== price ||
        price < 0 || price > 50000)
      errors.price_cents = "Rental price must be between $0 (free) and $500 per period.";
    var deposit = Number(input.deposit_cents || 0);
    if (!isFinite(deposit) || Math.round(deposit) !== deposit ||
        deposit < 0 || deposit > 100000)
      errors.deposit_cents = "Deposit must be between $0 and $1,000. It is refundable and handled between students — ClassCircle never holds it.";
    if (RENTAL_PERIODS.indexOf(norm(input.period)) === -1)
      errors.period = "Choose per day, per week, or per semester.";
    if (input.avail_from && input.avail_to &&
        String(input.avail_from) > String(input.avail_to))
      errors.avail_to = "Availability end must be after the start.";
    if (!input.own_item_attested)
      errors.own_item_attested =
        "Confirm this is your own item and you may rent it out.";
    if (containsContactInfo(input.title) ||
        containsContactInfo(input.description))
      errors.description =
        "Remove contact details — requests stay inside ClassCircle.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Whole periods between two dates, minimum one period. Day =
     calendar days, week = ceil(days/7), semester = 1 flat. */
  function rentalQuote(listing, startDate, endDate) {
    listing = listing || {};
    var start = new Date(startDate), end = new Date(endDate);
    var days = Math.round((end - start) / 86400000);
    if (!isFinite(days) || days < 0) days = 0;
    var period = norm(listing.period) || "week";
    var units = period === "day" ? Math.max(1, days)
      : period === "semester" ? 1
      : Math.max(1, Math.ceil(days / 7));
    var price = Math.max(0, Math.round(Number(listing.price_cents) || 0));
    var deposit = Math.max(0,
      Math.round(Number(listing.deposit_cents) || 0));
    return { days: days, units: units, period: period,
      rentCents: price * units, depositCents: deposit,
      totalDueCents: price * units + deposit };
  }
  function validateRentalRequest(input, listing) {
    input = input || {}; var errors = {};
    if (!input.start_date) errors.start_date = "Pick a start date.";
    if (!input.end_date) errors.end_date = "Pick a return date.";
    if (input.start_date && input.end_date &&
        String(input.end_date) <= String(input.start_date))
      errors.end_date = "Return date must be after the start date.";
    if (listing && input.start_date && listing.avail_from &&
        String(input.start_date) < String(listing.avail_from))
      errors.start_date = "That is before this item is available.";
    if (listing && input.end_date && listing.avail_to &&
        String(input.end_date) > String(listing.avail_to))
      errors.end_date = "That is after this item's availability ends.";
    if (String(input.message || "").length > 500)
      errors.message = "Message is too long (500 max).";
    if (containsContactInfo(input.message))
      errors.message = "Remove contact details — keep it in ClassCircle.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Who may move a rental to which status. Owner accepts/declines,
     hands over (active) and confirms the return + deposit
     (completed); renter cancels or marks returned. Mirrors the
     update policies + transition trigger in migration 27. */
  var RENTAL_TRANSITIONS = {
    owner: { requested: ["accepted", "declined"],
             accepted: ["active", "declined"],
             returned: ["completed"] },
    renter: { requested: ["cancelled"], accepted: ["cancelled"],
              active: ["returned"] }
  };
  function rentalCanTransition(role, from, to) {
    var map = RENTAL_TRANSITIONS[role] || {};
    return (map[norm(from)] || []).indexOf(norm(to)) !== -1;
  }
  /* Ledger honesty: completed rentals only, deposit excluded (it
     is refundable, never income), same published fee split. */
  function rentalLedger(requests, profile) {
    var done = (requests || []).filter(function (r) {
      return norm(r.status) === "completed"; });
    var gross = done.reduce(function (s, r) {
      return s + Math.max(0, Math.round(Number(r.rent_cents) || 0));
    }, 0);
    var split = commissionSplit(gross, profile);
    return { completed: done.length, grossCents: split.gross,
      platformCents: split.platform, sellerCents: split.seller,
      note: "Ledger only — no money has moved. Deposits are " +
        "refundable and never counted as earnings." };
  }

  /* ---- roommate discovery (adults only) ---- */
  var ROOMMATE_SLEEP = ["early", "flexible", "night_owl"];
  var ROOMMATE_CLEAN = ["tidy", "moderate", "relaxed"];
  var ROOMMATE_GUESTS = ["rarely", "sometimes", "often"];
  function validateRoommateProfile(input, profile) {
    input = input || {}; var errors = {};
    var gate = extrasAdultGate(profile);
    if (profile && !gate.ok)
      errors.profile = "Roommate discovery is adults-only (18+). " +
        "Minors are excluded entirely — this is enforced in the database.";
    if (!String(input.college || "").trim())
      errors.college = "Name your college.";
    var min = Number(input.budget_min_cents || 0);
    var max = Number(input.budget_max_cents || 0);
    if (!isFinite(min) || !isFinite(max) || min < 0 ||
        max < min || max > 500000)
      errors.budget = "Budget range must be sensible (max at least min, up to $5,000/month).";
    if (input.sleep_schedule &&
        ROOMMATE_SLEEP.indexOf(norm(input.sleep_schedule)) === -1)
      errors.sleep_schedule = "Choose early, flexible, or night owl.";
    if (input.cleanliness &&
        ROOMMATE_CLEAN.indexOf(norm(input.cleanliness)) === -1)
      errors.cleanliness = "Choose tidy, moderate, or relaxed.";
    if (input.guests &&
        ROOMMATE_GUESTS.indexOf(norm(input.guests)) === -1)
      errors.guests = "Choose rarely, sometimes, or often.";
    if (String(input.about || "").length > 1000)
      errors.about = "About is too long (1000 max).";
    if (containsContactInfo(input.about) ||
        containsStreetAddress(input.about))
      errors.about = "Remove contact details and any exact address — " +
        "coarse area only, contact after mutual accept.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Compatibility from stated preferences only — college, budget
     overlap, move-in closeness, habits. Never protected traits. */
  function roommateMatch(mine, other) {
    mine = mine || {}; other = other || {};
    var score = 0, reasons = [];
    if (mine.college && norm(mine.college) === norm(other.college)) {
      score += 40; reasons.push("Same college");
    }
    var lo = Math.max(Number(mine.budget_min_cents) || 0,
                      Number(other.budget_min_cents) || 0);
    var hi = Math.min(Number(mine.budget_max_cents) || 0,
                      Number(other.budget_max_cents) || 0);
    if (hi >= lo && hi > 0) {
      score += 25; reasons.push("Budgets overlap");
    }
    if (mine.move_in && other.move_in) {
      var days = Math.abs(new Date(mine.move_in) -
                          new Date(other.move_in)) / 86400000;
      if (days <= 31) { score += 15; reasons.push("Move-in dates are close"); }
    }
    [["sleep_schedule", "Similar sleep schedule"],
     ["cleanliness", "Similar cleanliness"],
     ["guests", "Similar guest habits"]].forEach(function (pair) {
      if (mine[pair[0]] && norm(mine[pair[0]]) === norm(other[pair[0]])) {
        score += 7; reasons.push(pair[1]);
      }
    });
    if (mine.study_at_home != null && other.study_at_home != null &&
        !!mine.study_at_home === !!other.study_at_home) {
      score += 6; reasons.push("Same study-at-home habit");
    }
    return { score: Math.min(100, score), reasons: reasons };
  }
  function rankRoommates(mine, profiles) {
    return (profiles || []).map(function (p) {
      return { profile: p, match: roommateMatch(mine, p) };
    }).sort(function (a, b) { return b.match.score - a.match.score; });
  }

  /* ---- student deals board (curated, never fake coupons) ---- */
  var DEAL_CATEGORIES = ["software", "tech", "transport", "food",
                         "media", "other"];
  function dealLabel(deal) {
    deal = deal || {};
    if (deal.sponsored)
      return "Sponsored" + (deal.sponsor ? " by " + deal.sponsor : "") +
        " — verify on the provider";
    return "Curated — verify on the provider";
  }
  function filterDeals(deals, filters) {
    filters = filters || {};
    var q = norm(filters.query), cat = norm(filters.category);
    return (deals || []).filter(function (d) {
      if (cat && norm(d.category) !== cat) return false;
      if (!q) return true;
      return norm(d.provider + " " + d.title + " " + d.benefit)
        .indexOf(q) !== -1;
    });
  }
  function validateDeal(deal) {
    deal = deal || {}; var errors = {};
    if (!deal.id || !deal.provider || !deal.title)
      errors.deal = "Deal needs id, provider and title.";
    if (DEAL_CATEGORIES.indexOf(norm(deal.category)) === -1)
      errors.category = "Unknown deal category.";
    if (!/^https:\/\//.test(String(deal.url || "")))
      errors.url = "Deals link only to the provider's https page.";
    if (!deal.expiryLabel)
      errors.expiryLabel = "Every deal carries a typical-expiry label.";
    if (deal.sponsored && !deal.sponsor)
      errors.sponsor = "A sponsored deal must name its sponsor.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* ---- accommodation (adults only, coarse area only) ---- */
  var ACCOMMODATION_KINDS = ["sublet", "room", "shared_room",
                             "whole_place"];
  function validateAccommodation(input, profile) {
    input = input || {}; var errors = {};
    var gate = extrasAdultGate(profile);
    if (profile && !gate.ok)
      errors.profile = "Accommodation listings are adults-only (18+). " +
        "Minors are excluded entirely — enforced in the database.";
    if (profile && !profile.verified_student && !input.is_sample)
      errors.verified = "Only verified students may post accommodation. " +
        "Verify your student status first.";
    if (ACCOMMODATION_KINDS.indexOf(norm(input.kind)) === -1)
      errors.kind = "Choose sublet, room, shared room, or whole place.";
    if (!String(input.college || "").trim())
      errors.college = "Name the college this is near.";
    if (!String(input.area_label || "").trim())
      errors.area_label = "Give a coarse area only, like \"Near campus — north side\".";
    else if (containsStreetAddress(input.area_label) ||
             containsContactInfo(input.area_label))
      errors.area_label = "Coarse area only — never an exact address or contact details.";
    var price = Number(input.price_cents);
    if (!isFinite(price) || Math.round(price) !== price ||
        price <= 0 || price > 500000)
      errors.price_cents = "Monthly price must be between $1 and $5,000.";
    if (input.avail_from && input.avail_to &&
        String(input.avail_from) > String(input.avail_to))
      errors.avail_to = "Availability end must be after the start.";
    if (String(input.description || "").length > 2000)
      errors.description = "Description is too long (2000 max).";
    if (containsContactInfo(input.description) ||
        containsStreetAddress(input.description))
      errors.description = "Remove contact details and any exact address — " +
        "share the address only after mutual accept, off the public board.";
    if (!input.right_to_list_attested)
      errors.right_to_list_attested =
        "Confirm you have the right to list this place and your lease allows it.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function accommodationScamFlags(listing, medianCents) {
    listing = listing || {}; var flags = [];
    var price = Number(listing.price_cents) || 0;
    if (medianCents && price > 0 && price < medianCents * 0.5)
      flags.push("Priced far below similar listings — verify in person before paying anything.");
    if (/wire|gift card|crypto|pay today|deposit now/i
        .test(String(listing.description || "")))
      flags.push("Mentions urgent or hard-to-dispute payment — a classic scam sign.");
    return flags;
  }

  /* ---- seller analytics (Pro) + featured (points, no payment) ---- */
  var FEATURED_POINTS_COST = 50;
  var FEATURED_DAYS = 7;
  /* Views/requests/conversion from real events only. Conversion =
     completed / requests; null (not 0%) when there are no
     requests yet — honest empty states over fake precision. */
  function sellerAnalytics(listings, views, requests) {
    var byListing = {};
    (listings || []).forEach(function (l) {
      byListing[l.id] = { listingId: l.id, title: l.title || "",
        views: 0, requests: 0, completed: 0, conversionPct: null,
        viewToRequestPct: null };
    });
    (views || []).forEach(function (v) {
      var row = byListing[v.listing_id];
      if (row) row.views++;
    });
    (requests || []).forEach(function (r) {
      var row = byListing[r.listing_id];
      if (!row) return;
      row.requests++;
      if (norm(r.status) === "completed") row.completed++;
    });
    var rows = Object.keys(byListing).map(function (id) {
      var row = byListing[id];
      if (row.requests > 0)
        row.conversionPct =
          Math.round(row.completed / row.requests * 100);
      if (row.views > 0)
        row.viewToRequestPct =
          Math.round(row.requests / row.views * 100);
      return row;
    }).sort(function (a, b) { return b.views - a.views; });
    var totals = rows.reduce(function (t, r) {
      t.views += r.views; t.requests += r.requests;
      t.completed += r.completed; return t;
    }, { views: 0, requests: 0, completed: 0 });
    totals.conversionPct = totals.requests > 0
      ? Math.round(totals.completed / totals.requests * 100) : null;
    return { rows: rows, totals: totals,
      note: "Counts real recorded events only — a view is one " +
        "signed-in student opening your listing, at most once a day." };
  }
  function featuredState(featured, today) {
    if (!featured) return { active: false, label: "" };
    var ends = featured.ends_at || featured.endsAt;
    var active = norm(featured.status) === "active" &&
      (!ends || String(ends).slice(0, 10) >= String(today || ""));
    return { active: active,
      label: active ? "Featured — boosted with circle points, " +
        "not paid placement; ratings are never for sale" : "" };
  }
  /* Featured sorts first inside its college group only; it never
     buys rating, rank over safety, or a better review. */
  function sortWithFeatured(listings, featuredIds, myCollege) {
    var featured = {};
    (featuredIds || []).forEach(function (id) { featured[id] = 1; });
    return marketplaceSort(listings, myCollege).sort(function (a, b) {
      var mine = norm(myCollege);
      var aSame = mine && norm(a.college) === mine ? 0 : 1;
      var bSame = mine && norm(b.college) === mine ? 0 : 1;
      if (aSame !== bSame) return aSame - bSame;
      return (featured[b.id] ? 1 : 0) - (featured[a.id] ? 1 : 0);
    });
  }


  /* ---------- wellbeing & support (v1.28, pillar 12 complete) ----------
     Mood check-in, private journal, breathing/mindfulness, sleep
     log, campus counseling directory, exam-stress toolkit and
     pseudonym peer-support circles. Hard rules, structural:
     mood/journal/sleep rows are owner-private in RLS (migration
     28, no public read ever, no anon grant); nothing here
     diagnoses, labels a condition, or scores a student's worth;
     crisis resources are curated constants shown on every
     wellbeing tab; wellbeing is never paywalled (FEATURE_MATRIX).
     Trends describe the student's own logs in plain words only. */
  var WELLBEING_NOTE =
    "Wellbeing tools are for noticing your own patterns and " +
    "resting on purpose. ClassCircle never diagnoses, never " +
    "labels your health, and never scores your worth. Your mood, " +
    "journal and sleep logs are private to you alone. If things " +
    "feel heavy, please reach a person: campus counseling, a " +
    "trusted adult, or the crisis lines below — free, always.";
  /* Curated national resources (US). Shown prominently on the
     wellbeing page; never paywalled, never personalized away. */
  var CRISIS_RESOURCES = [
    { id: "988", name: "988 Suicide and Crisis Lifeline",
      action: "Call or text 988", tel: "988",
      detail: "Free, confidential, 24/7 support in the US. " +
        "You do not need to be in crisis to call.",
      url: "https://988lifeline.org" },
    { id: "crisis-text-line", name: "Crisis Text Line",
      action: "Text HOME to 741741", tel: "741741",
      detail: "Free, confidential text support with a live " +
        "counselor, 24/7 in the US.",
      url: "https://www.crisistextline.org" },
    { id: "samhsa", name: "SAMHSA National Helpline",
      action: "Call 1-800-662-4357", tel: "18006624357",
      detail: "Free, confidential treatment referral and " +
        "information for mental health and substance use, 24/7.",
      url: "https://www.samhsa.gov/find-help/national-helpline" },
    { id: "emergency", name: "Emergency",
      action: "Call 911", tel: "911",
      detail: "If you or someone near you may be harmed right " +
        "now, call emergency services first.",
      url: "" }
  ];
  function crisisResource(id) {
    for (var i = 0; i < CRISIS_RESOURCES.length; i++)
      if (CRISIS_RESOURCES[i].id === id) return CRISIS_RESOURCES[i];
    return null;
  }

  /* ---- 1. daily mood check-in ---- */
  var MOOD_TAGS = ["sleep", "exams", "friends", "family", "classes",
    "money", "health", "exercise", "work", "homesick", "weather",
    "good-news", "other"];
  var SCALE_LABELS = {
    mood: ["Very low", "Low", "Okay", "Good", "Great"],
    energy: ["Drained", "Low", "Okay", "Steady", "Charged"],
    stress: ["Calm", "Light", "Manageable", "High", "Overwhelming"]
  };
  function scaleLabel(kind, value) {
    var list = SCALE_LABELS[norm(kind)] || SCALE_LABELS.mood;
    var v = Math.round(Number(value));
    return (v >= 1 && v <= 5) ? list[v - 1] : "";
  }
  function cleanMoodTags(tags) {
    var seen = {}, out = [];
    (Array.isArray(tags) ? tags : []).forEach(function (t) {
      var n = norm(t).replace(/\s+/g, "-");
      if (MOOD_TAGS.indexOf(n) !== -1 && !seen[n]) {
        seen[n] = 1; out.push(n);
      }
    });
    return out.slice(0, 8);
  }
  function validateMoodCheckin(input) {
    input = input || {}; var errors = {};
    ["mood", "energy", "stress"].forEach(function (k) {
      var v = Number(input[k]);
      if (!isFinite(v) || Math.round(v) !== v || v < 1 || v > 5)
        errors[k] = "Pick 1 to 5 for " + k + " — there is no " +
          "wrong answer and no score.";
    });
    if (input.checkin_date &&
        !/^\d{4}-\d{2}-\d{2}$/.test(String(input.checkin_date)))
      errors.checkin_date = "Use a date like 2026-12-11.";
    if (String(input.note || "").length > 500)
      errors.note = "Keep the note short (500 max) — the journal " +
        "is the place for longer writing.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Gentle trends from the student's own check-ins only: plain
     averages and one kind observation. Never a diagnosis, never
     a worth score, never compared with other students. */
  function moodTrends(checkins, today) {
    var rows = (checkins || []).slice().sort(function (a, b) {
      return String(a.checkin_date) < String(b.checkin_date) ? -1 : 1;
    });
    function avg(list, k) {
      if (!list.length) return null;
      return Math.round(list.reduce(function (s, r) {
        return s + (Number(r[k]) || 0); }, 0) / list.length * 10) / 10;
    }
    var t = today ? new Date(today + "T00:00:00Z") : new Date();
    function within(r, days) {
      var d = new Date(String(r.checkin_date) + "T00:00:00Z");
      var diff = (t - d) / 86400000;
      return diff >= 0 && diff < days;
    }
    var last7 = rows.filter(function (r) { return within(r, 7); });
    var prev7 = rows.filter(function (r) {
      var d = new Date(String(r.checkin_date) + "T00:00:00Z");
      var diff = (t - d) / 86400000;
      return diff >= 7 && diff < 14;
    });
    var tagCounts = {};
    last7.forEach(function (r) {
      cleanMoodTags(r.tags).forEach(function (tag) {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      });
    });
    var topTags = Object.keys(tagCounts).sort(function (a, b) {
      return tagCounts[b] - tagCounts[a];
    }).slice(0, 3).map(function (tag) {
      return { tag: tag, count: tagCounts[tag] };
    });
    var note = "";
    if (!rows.length)
      note = "No check-ins yet. One honest tap a day is enough " +
        "to start noticing patterns.";
    else if (last7.length < 3)
      note = "A few check-ins so far. Patterns get clearer " +
        "after about a week — no pressure to be perfect.";
    else {
      var stress = avg(last7, "stress"), mood = avg(last7, "mood");
      if (stress >= 4)
        note = "Stress has felt high this week in your own " +
          "check-ins. Rest, a smaller plan for today, and " +
          "talking to someone you trust can help. Campus " +
          "counseling is listed under Support.";
      else if (mood <= 2)
        note = "Mood has felt low this week in your own " +
          "check-ins. Be gentle with yourself, keep basics " +
          "small (sleep, food, daylight), and consider " +
          "reaching out — support lines are always above.";
      else
        note = "Your check-ins look steady this week. Keep " +
          "the basics that are working: sleep, breaks, people.";
    }
    return {
      total: rows.length, last7Count: last7.length,
      moodAvg7: avg(last7, "mood"), energyAvg7: avg(last7, "energy"),
      stressAvg7: avg(last7, "stress"),
      moodAvgPrev7: avg(prev7, "mood"),
      stressAvgPrev7: avg(prev7, "stress"),
      topTags: topTags, note: note,
      series: rows.slice(-14).map(function (r) {
        return { date: r.checkin_date, mood: Number(r.mood) || 0,
                 energy: Number(r.energy) || 0,
                 stress: Number(r.stress) || 0 };
      })
    };
  }

  /* ---- 2. private journal ---- */
  var JOURNAL_PROMPT_KINDS = ["free", "gratitude", "reflection",
    "exam-stress", "letter", "wins"];
  var JOURNAL_PROMPTS = [
    { id: "gratitude-3", kind: "gratitude",
      text: "Three small things that went okay today — and one person who helped, even a little." },
    { id: "gratitude-person", kind: "gratitude",
      text: "Who made this week easier? What exactly did they do?" },
    { id: "reflection-day", kind: "reflection",
      text: "What took most of your energy today? What gave some back?" },
    { id: "reflection-learned", kind: "reflection",
      text: "What did you learn about yourself this week — in class or outside it?" },
    { id: "exam-worry", kind: "exam-stress",
      text: "Name the exam worry plainly. What part can you control in the next 24 hours?" },
    { id: "exam-plan", kind: "exam-stress",
      text: "If a friend had your exam list, what kind, realistic plan would you give them?" },
    { id: "letter-future", kind: "letter",
      text: "Write a short note to yourself on results day. Be the friend you needed today." },
    { id: "wins-small", kind: "wins",
      text: "List today's small wins, including rest you took on purpose." },
    { id: "free-dump", kind: "free",
      text: "Brain dump: everything on your mind, unedited. Nobody reads this but you." }
  ];
  function journalPrompt(id) {
    for (var i = 0; i < JOURNAL_PROMPTS.length; i++)
      if (JOURNAL_PROMPTS[i].id === id) return JOURNAL_PROMPTS[i];
    return null;
  }
  function validateJournalEntry(input) {
    input = input || {}; var errors = {};
    if (!String(input.body || "").trim())
      errors.body = "Write a line or two first — short counts.";
    else if (String(input.body).trim().length > 20000)
      errors.body = "Entry is too long (20,000 max).";
    if (String(input.title || "").length > 160)
      errors.title = "Title is too long (160 max).";
    if (input.prompt_kind &&
        JOURNAL_PROMPT_KINDS.indexOf(norm(input.prompt_kind)) === -1)
      errors.prompt_kind = "Choose a prompt kind or free writing.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function searchJournal(entries, query) {
    var q = norm(query);
    var rows = (entries || []).slice().sort(function (a, b) {
      return String(b.created_at || "") < String(a.created_at || "")
        ? -1 : 1;
    });
    if (!q) return rows;
    return rows.filter(function (e) {
      return norm(e.title).indexOf(q) !== -1 ||
             norm(e.body).indexOf(q) !== -1 ||
             norm(e.prompt_kind).indexOf(q) !== -1;
    });
  }
  /* Export is the student's own words, plain text, theirs to keep
     or delete. Includes no analysis and no score. */
  function journalExportText(entries) {
    var rows = searchJournal(entries, "").slice().reverse();
    var lines = ["ClassCircle journal export",
      "Private entries, exported by you. " + rows.length +
      " entr" + (rows.length === 1 ? "y" : "ies") + ".", ""];
    rows.forEach(function (e) {
      lines.push("---");
      lines.push(String(e.created_at || "").slice(0, 10) +
        (e.title ? " — " + e.title : ""));
      if (e.prompt_kind && e.prompt_kind !== "free")
        lines.push("Prompt kind: " + e.prompt_kind);
      lines.push("");
      lines.push(String(e.body || ""));
      lines.push("");
    });
    return lines.join("\n");
  }

  /* ---- 3. breathing + mindfulness ---- */
  var BREATHING_PATTERNS = [
    { id: "box", label: "Box breathing",
      detail: "Steady and simple — good before an exam or a hard conversation.",
      phases: [["Breathe in", 4], ["Hold", 4],
               ["Breathe out", 4], ["Hold", 4]] },
    { id: "478", label: "4-7-8 breathing",
      detail: "A longer out-breath — many students use it to wind down at night.",
      phases: [["Breathe in", 4], ["Hold", 7],
               ["Breathe out", 8]] },
    { id: "calm", label: "Calm breathing",
      detail: "Gentle in, slower out. No holds, no strain.",
      phases: [["Breathe in", 4], ["Breathe out", 6]] }
  ];
  function breathingPattern(id) {
    for (var i = 0; i < BREATHING_PATTERNS.length; i++)
      if (BREATHING_PATTERNS[i].id === id) return BREATHING_PATTERNS[i];
    return BREATHING_PATTERNS[0];
  }
  /* The UI runs the clock; this is the honest plan: phases,
     cycles and total seconds. Stop anytime — that is allowed. */
  function breathingPlan(patternId, cycles) {
    var p = breathingPattern(patternId);
    var n = Math.max(1, Math.min(20, Math.round(Number(cycles) || 4)));
    var perCycle = p.phases.reduce(function (s, ph) {
      return s + ph[1]; }, 0);
    return { id: p.id, label: p.label, cycles: n,
             phases: p.phases.map(function (ph) {
               return { label: ph[0], seconds: ph[1] };
             }),
             secondsPerCycle: perCycle,
             totalSeconds: perCycle * n };
  }
  var MINDFULNESS_EXERCISES = [
    { id: "five-senses", title: "5-4-3-2-1 senses",
      minutes: 3, kind: "grounding",
      steps: ["Name 5 things you can see.",
        "Name 4 things you can touch — notice texture and temperature.",
        "Name 3 things you can hear, near and far.",
        "Name 2 things you can smell, or like the smell of.",
        "Name 1 slow breath, all the way out. You are here."] },
    { id: "body-scan", title: "Short body scan",
      minutes: 5, kind: "relaxation",
      steps: ["Sit or lie somewhere comfortable. Let your eyes rest.",
        "Notice your feet and legs. Soften what you can; leave the rest.",
        "Move attention slowly upward: stomach, chest, shoulders, jaw.",
        "Wherever you find tension, breathe out a little longer.",
        "Finish by noticing the whole body at once. Open your eyes slowly."] },
    { id: "one-minute-reset", title: "One-minute reset",
      minutes: 1, kind: "reset",
      steps: ["Put both feet flat on the floor.",
        "Drop your shoulders. Unclench your jaw.",
        "Breathe in for 4, out for 6 — three times.",
        "Pick one next small step. Only one."] },
    { id: "kind-words", title: "Kind words to yourself",
      minutes: 3, kind: "self-compassion",
      steps: ["Think of what you would say to a friend having your exact day.",
        "Say those words to yourself, slowly, once.",
        "Place a hand on your chest if that feels okay.",
        "Remind yourself: a hard week is not a verdict on you."] },
    { id: "walk-notice", title: "Notice walk",
      minutes: 10, kind: "movement",
      steps: ["Walk somewhere safe for about ten minutes, phone away.",
        "Notice colors first, then sounds, then the air on your skin.",
        "When your mind runs to deadlines, gently return to one sense.",
        "End by naming one thing you noticed that you liked."] },
    { id: "exam-doorway", title: "Exam doorway pause",
      minutes: 2, kind: "exam",
      steps: ["Outside the room, stop. Feet flat, shoulders down.",
        "Box breathe: in 4, hold 4, out 4, hold 4 — twice.",
        "Remind yourself: one question at a time; skipping is a strategy.",
        "Walk in and start with the question that looks friendliest."] }
  ];
  function mindfulnessExercise(id) {
    for (var i = 0; i < MINDFULNESS_EXERCISES.length; i++)
      if (MINDFULNESS_EXERCISES[i].id === id)
        return MINDFULNESS_EXERCISES[i];
    return null;
  }
  /* Break reminders: a gentle nudge clock, not surveillance.
     The student sets the interval; Focus owns the study timer. */
  function breakReminderDue(lastBreakAt, everyMinutes, now) {
    var every = Math.round(Number(everyMinutes) || 0);
    if (!every || every < 10 || every > 240)
      return { due: false, inMinutes: null,
               note: "Break reminders are off." };
    var last = lastBreakAt ? new Date(lastBreakAt).getTime() : NaN;
    var t = now ? new Date(now).getTime() : Date.now();
    if (!isFinite(last))
      return { due: false, inMinutes: every,
               note: "First break reminder in about " + every +
                 " minutes of study." };
    var elapsed = Math.floor((t - last) / 60000);
    if (elapsed >= every)
      return { due: true, inMinutes: 0,
               note: "Time for a real break — stand, water, " +
                 "look far away for a minute." };
    return { due: false, inMinutes: every - elapsed,
             note: "Next break in about " + (every - elapsed) +
               " minutes." };
  }

  /* ---- 4. sleep tracker ---- */
  function timeToMinutes(t) {
    var m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
    if (!m) return null;
    var h = Number(m[1]), min = Number(m[2]);
    if (h > 23 || min > 59) return null;
    return h * 60 + min;
  }
  /* Sleep crosses midnight for most students: wake earlier than
     bed means next morning. Duration is plain arithmetic on the
     student's own log — no sleep-stage claims, no diagnosis. */
  function sleepDurationMinutes(bedTime, wakeTime) {
    var bed = timeToMinutes(bedTime), wake = timeToMinutes(wakeTime);
    if (bed === null || wake === null) return null;
    var diff = wake - bed;
    if (diff <= 0) diff += 1440;
    return diff;
  }
  function validateSleepLog(input) {
    input = input || {}; var errors = {};
    if (timeToMinutes(input.bed_time) === null)
      errors.bed_time = "Add the time you went to bed.";
    if (timeToMinutes(input.wake_time) === null)
      errors.wake_time = "Add the time you woke up.";
    var dur = sleepDurationMinutes(input.bed_time, input.wake_time);
    if (dur !== null && (dur < 60 || dur > 1080))
      errors.wake_time = "That is under an hour or over 18 " +
        "hours — check the times.";
    if (input.quality !== undefined && input.quality !== null &&
        input.quality !== "") {
      var q = Number(input.quality);
      if (!isFinite(q) || Math.round(q) !== q || q < 1 || q > 5)
        errors.quality = "Sleep quality is 1 to 5, your own feel.";
    }
    if (input.log_date &&
        !/^\d{4}-\d{2}-\d{2}$/.test(String(input.log_date)))
      errors.log_date = "Use a date like 2026-12-11.";
    if (String(input.note || "").length > 300)
      errors.note = "Keep the note short (300 max).";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function sleepStats(logs) {
    var rows = (logs || []).map(function (r) {
      return { date: r.log_date,
               minutes: sleepDurationMinutes(r.bed_time, r.wake_time),
               wake: timeToMinutes(r.wake_time),
               quality: Number(r.quality) || null };
    }).filter(function (r) { return r.minutes !== null; })
      .sort(function (a, b) {
        return String(a.date) < String(b.date) ? -1 : 1;
      });
    if (!rows.length)
      return { count: 0, avgMinutes: null, avgHours: null,
               wakeSpreadMinutes: null, series: [],
               note: "No sleep logged yet. Two times a day is " +
                 "enough — bed and wake." };
    var avg = Math.round(rows.reduce(function (s, r) {
      return s + r.minutes; }, 0) / rows.length);
    var wakes = rows.map(function (r) { return r.wake; });
    var meanWake = wakes.reduce(function (s, w) { return s + w; }, 0) /
      wakes.length;
    var spread = Math.round(Math.sqrt(wakes.reduce(function (s, w) {
      return s + (w - meanWake) * (w - meanWake);
    }, 0) / wakes.length));
    var note = avg < 360
      ? "Your logged sleep averages under 6 hours. Many " +
        "students feel that in class. A wind-down routine and " +
        "a steady wake time are gentle first steps — campus " +
        "health can help if sleep stays hard."
      : spread > 90
        ? "Your wake time moves around a lot in your log. A " +
          "steadier wake time (even on weekends) often makes " +
          "mornings kinder."
        : "Your logged sleep looks fairly steady. Keep the " +
          "routine that is working.";
    return { count: rows.length, avgMinutes: avg,
             avgHours: Math.round(avg / 6) / 10,
             wakeSpreadMinutes: spread,
             series: rows.slice(-14),
             note: note };
  }
  var WIND_DOWN_ITEMS = [
    { id: "dim", label: "Dim lights an hour before bed" },
    { id: "phone", label: "Phone on do-not-disturb, charging away from the pillow" },
    { id: "shower", label: "Warm shower or wash up" },
    { id: "tomorrow", label: "Write tomorrow's top 3 on paper, then close the notebook" },
    { id: "caffeine", label: "No caffeine after mid-afternoon" },
    { id: "cool", label: "Cool, dark, quiet room as far as you can" },
    { id: "same-wake", label: "Same wake time tomorrow, alarm set" }
  ];
  function windDownProgress(doneIds) {
    var done = {};
    (Array.isArray(doneIds) ? doneIds : []).forEach(function (id) {
      done[id] = 1;
    });
    var count = WIND_DOWN_ITEMS.filter(function (i) {
      return done[i.id]; }).length;
    return { done: count, total: WIND_DOWN_ITEMS.length,
             pct: Math.round(count / WIND_DOWN_ITEMS.length * 100) };
  }

  /* ---- 5. campus counseling directory ---- */
  var SUPPORT_KINDS = ["counseling", "crisis", "health",
    "accessibility", "basic-needs", "peer-support", "other"];
  function supportKindLabel(kind) {
    return { counseling: "Counseling center", crisis: "Crisis support",
      health: "Student health", accessibility: "Accessibility services",
      "basic-needs": "Basic needs (food, housing help)",
      "peer-support": "Peer support", other: "Support service"
    }[norm(kind)] || "Support service";
  }
  /* Student-added resources are moderated: they land as pending
     and only the owner approves (migration 28). Official https
     links only; no personal contact details. */
  function validateSupportResource(input) {
    input = input || {}; var errors = {};
    if (!String(input.college || "").trim())
      errors.college = "Name the college this resource belongs to.";
    else if (String(input.college).trim().length > 160)
      errors.college = "College name is too long (160 max).";
    if (!String(input.name || "").trim() ||
        String(input.name).trim().length < 3)
      errors.name = "Name the service, e.g. Student Counseling Center.";
    else if (String(input.name).trim().length > 160)
      errors.name = "Name is too long (160 max).";
    if (SUPPORT_KINDS.indexOf(norm(input.kind)) === -1)
      errors.kind = "Choose the kind of support service.";
    if (String(input.description || "").length > 1000)
      errors.description = "Description is too long (1000 max).";
    if (input.url && !isHttpsUrl(input.url))
      errors.url = "Use the official https link for this service.";
    if (input.phone &&
        !/^[+()\-.\s\d]{5,25}$/.test(String(input.phone).trim()))
      errors.phone = "Phone looks off — use the published number only.";
    if (String(input.location_label || "").length > 160)
      errors.location_label = "Location is too long (160 max).";
    if (String(input.hours_label || "").length > 160)
      errors.hours_label = "Hours are too long (160 max).";
    if (containsContactInfo(input.description) ||
        containsContactInfo(input.name))
      errors.description = "Remove personal contact details — " +
        "published service phone/link fields are the place for those.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function filterSupportResources(rows, opts) {
    opts = opts || {};
    var q = norm(opts.q), college = norm(opts.college);
    return (rows || []).filter(function (r) {
      if (opts.kind && norm(r.kind) !== norm(opts.kind)) return false;
      if (college && norm(r.college).indexOf(college) === -1)
        return false;
      if (q && norm(r.name + " " + r.college + " " +
          (r.description || "")).indexOf(q) === -1) return false;
      return true;
    }).sort(function (a, b) {
      return String(a.college) < String(b.college) ? -1 : 1;
    });
  }

  /* ---- 6. exam stress toolkit ---- */
  var GROUNDING_EXERCISES = [
    { id: "cold-water", title: "Cold water reset",
      steps: ["Run cold water over your wrists or splash your face.",
        "Breathe out slowly while the cold lands.",
        "Notice one sound in the room. Back to one small step."] },
    { id: "name-it", title: "Name it to tame it",
      steps: ["Say plainly: I feel stressed about this exam.",
        "Add: stress means I care; it is not a prediction.",
        "Choose the next 25-minute block, then a break."] },
    { id: "worry-window", title: "Worry window",
      steps: ["Give worries a 10-minute window later today.",
        "When a worry arrives early, note it and park it there.",
        "In the window, sort: controllable now, or let it wait."] }
  ];
  /* A kind, realistic plan template from days left. Links to
     Focus for the timer; rest is scheduled, not earned. */
  function examStressPlanTemplate(daysLeft) {
    var d = Math.max(0, Math.round(Number(daysLeft) || 0));
    if (d === 0) return [
      "Today is exam day: light review only, no new topics.",
      "Eat something, water bottle ready, arrive early.",
      "Doorway pause: box breathe twice before you walk in.",
      "One question at a time; skipping is a strategy."];
    if (d <= 2) return [
      "List topics: confident / shaky / unknown. Study shaky first.",
      "25-minute focus blocks with real 5-minute breaks (Focus timer).",
      "One timed practice set, then review mistakes kindly.",
      "Stop by a set time tonight; sleep is part of the plan."];
    if (d <= 7) return [
      "One topic block a day, weakest first, with breaks planned.",
      "Alternate: learn, practice questions, explain aloud.",
      "Keep sleep and meals steady — basics carry memory.",
      "Day before: light review, pack bag, early night."];
    return [
      "Spread topics across the days you have; leave buffer days.",
      "Short daily blocks beat one panic marathon.",
      "Weekly check-in: what is shaky now? Adjust, do not restart.",
      "Protect one rest slot a week — recovery is training too."];
  }
  function validateExamStressPlan(input) {
    input = input || {}; var errors = {};
    if (!String(input.title || "").trim())
      errors.title = "Name the exam or the plan, e.g. Biology final.";
    else if (String(input.title).trim().length > 160)
      errors.title = "Title is too long (160 max).";
    if (input.exam_date &&
        !/^\d{4}-\d{2}-\d{2}$/.test(String(input.exam_date)))
      errors.exam_date = "Use a date like 2026-12-20.";
    var steps = normalizePlanSteps(input.steps);
    if (!steps.length)
      errors.steps = "Add at least one small step.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function normalizePlanSteps(steps) {
    return (Array.isArray(steps) ? steps : []).map(function (s) {
      if (typeof s === "string")
        return { text: s.trim().slice(0, 300), done: false };
      return { text: String((s && s.text) || "").trim().slice(0, 300),
               done: !!(s && s.done) };
    }).filter(function (s) { return s.text; }).slice(0, 30);
  }
  function examPlanProgress(plan) {
    var steps = normalizePlanSteps(plan && plan.steps);
    var done = steps.filter(function (s) { return s.done; }).length;
    return { done: done, total: steps.length,
             pct: steps.length
               ? Math.round(done / steps.length * 100) : 0 };
  }
  /* Study-break planner: blocks with breaks built in, linked to
     the Focus timer. Rest is part of the schedule. */
  function studyBreakPlan(focusMinutes, breakMinutes, blocks) {
    var f = Math.max(10, Math.min(90,
      Math.round(Number(focusMinutes) || 25)));
    var b = Math.max(3, Math.min(30,
      Math.round(Number(breakMinutes) || 5)));
    var n = Math.max(1, Math.min(12,
      Math.round(Number(blocks) || 4)));
    var items = [];
    for (var i = 1; i <= n; i++) {
      items.push({ kind: "focus", minutes: f,
                   label: "Focus block " + i });
      if (i < n) items.push({ kind: "break", minutes: b,
        label: "Break — stand, water, look far away" });
    }
    return { focusMinutes: f, breakMinutes: b, blocks: n,
             items: items,
             totalMinutes: f * n + b * (n - 1),
             focusTotal: f * n };
  }

  /* ---- 7. peer support circles (pseudonym, moderated) ---- */
  var PEER_CIRCLE_RULES = [
    "Kind first: support, do not diagnose or give medical advice.",
    "Share your experience, not instructions for someone else's health.",
    "No contact details, no meeting strangers, no private messages from here.",
    "What is shared here stays here — do not screenshot or repeat it.",
    "If someone may be harmed, point them to 988 / Crisis Text Line and report the post so moderators see it.",
    "Minors: guardian-consent and verified-student gates apply, exactly like chat."
  ];
  function validateWellbeingCircle(input) {
    input = input || {}; var errors = {};
    if (!String(input.name || "").trim() ||
        String(input.name).trim().length < 3)
      errors.name = "Name the circle, e.g. Exam-season support.";
    else if (String(input.name).trim().length > 120)
      errors.name = "Name is too long (120 max).";
    if (String(input.description || "").length > 600)
      errors.description = "Description is too long (600 max).";
    if (String(input.college || "").length > 160)
      errors.college = "College name is too long (160 max).";
    if (containsContactInfo(input.name) ||
        containsContactInfo(input.description))
      errors.description = "Remove contact details — support " +
        "stays inside the circle.";
    if (!input.rules_accepted)
      errors.rules_accepted = "Accept the peer-support rules: " +
        "kind, no diagnosis, no contact details.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Pseudonym: peers see the chosen name only. The author id is
     never granted to clients (migration 28); moderators act via
     report auto-hide and owner delete. */
  function cleanPseudonym(name) {
    var n = String(name || "").trim().replace(/\s+/g, " ")
      .slice(0, 40);
    return n || "Quiet student";
  }
  function validateWellbeingPost(input) {
    input = input || {}; var errors = {};
    if (!String(input.body || "").trim())
      errors.body = "Write something first — short and kind counts.";
    else if (String(input.body).trim().length > 2000)
      errors.body = "Post is too long (2000 max).";
    if (String(input.pseudonym || "").length > 40)
      errors.pseudonym = "Pseudonym is too long (40 max).";
    if (containsContactInfo(input.body) ||
        containsContactInfo(input.pseudonym))
      errors.body = "Remove contact details — keep support " +
        "inside the circle, under your pseudonym.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function wellbeingPostDisplay(post) {
    post = post || {};
    return { name: cleanPseudonym(post.pseudonym),
             sample: !!post.is_sample };
  }

  /* ---------- intelligence layer + college discovery (v1.29) ----------
     Journey profile with explicit per-type consent, a rule-based
     recommendation engine that always shows its reasons (no black
     box), a weekly progress coach, eligibility bands with honest
     uncertainty, verified-enrolled college reviews and moderated
     campus-life info. Hard rules: consent gates every personal
     signal, no data sale, no profiling for ads, minors get the
     same protections, reviews rate the college experience
     (teaching/campus/support) — never a named person. */
  var INTELLIGENCE_NOTE =
    "Recommendations are simple rules over your own ClassCircle " +
    "data, and every one shows its reason. Nothing is sold, " +
    "nothing profiles you for ads, and you choose per data type " +
    "what recommendations and Circle AI may use. Turn a toggle " +
    "off and that signal stops being used. You can correct or " +
    "delete your journey profile and export your data anytime.";
  var CONSENT_TYPES = [
    { id: "recommendations", label: "Personalized recommendations",
      detail: "Show rule-based suggestions on My Day, each with its reason." },
    { id: "ai_context", label: "Circle AI context",
      detail: "Let Circle AI use a minimized journey summary when you ask it something." },
    { id: "academic", label: "Academic signals",
      detail: "Weak topics, assignments, exams and grades may shape suggestions." },
    { id: "focus", label: "Focus signals",
      detail: "Habits, plan blocks and focus sessions may shape suggestions." },
    { id: "community", label: "Community signals",
      detail: "Circles, buddies and help-board activity may shape suggestions." },
    { id: "career", label: "Career signals",
      detail: "Assessment results, roadmaps and internship tracking may shape suggestions." },
    { id: "college", label: "College signals",
      detail: "Saved colleges, applications and eligibility inputs may shape suggestions." }
  ];
  function normalizeConsent(input) {
    input = input || {};
    var out = {};
    CONSENT_TYPES.forEach(function (t) {
      var v = input[t.id];
      if (v == null) v = input["consent_" + t.id];
      out[t.id] = v === true;
    });
    return out;
  }
  function consentAllows(consent, type) {
    var c = normalizeConsent(consent);
    if (type === "recommendations" || type === "ai_context")
      return !!c[type];
    return !!c.recommendations && !!c[type];
  }
  var LEARNING_PREFERENCES = ["short-sessions", "deep-blocks",
    "flashcards", "practice-questions", "videos", "reading",
    "study-group", "tutor-help", "examples-first", "morning",
    "evening"];
  function cleanList(v, maxItems, maxLen) {
    var seen = {}, out = [];
    var list = Array.isArray(v) ? v
      : String(v || "").split(/[,\n]/);
    list.forEach(function (x) {
      var s = String(x || "").trim().slice(0, maxLen || 80);
      var k = norm(s);
      if (s && !seen[k]) { seen[k] = 1; out.push(s); }
    });
    return out.slice(0, maxItems || 12);
  }
  function validateJourneyProfile(input) {
    input = input || {}; var errors = {};
    var gpa = input.gpa === "" || input.gpa == null ? null
      : Number(input.gpa);
    if (gpa != null && (!isFinite(gpa) || gpa < 0 || gpa > 4))
      errors.gpa = "GPA is on a 0 to 4.0 scale — or leave it blank.";
    var sat = input.sat === "" || input.sat == null ? null
      : Number(input.sat);
    if (sat != null && (!isFinite(sat) || sat < 400 || sat > 1600))
      errors.sat = "SAT total is 400 to 1600 — or leave it blank.";
    var act = input.act === "" || input.act == null ? null
      : Number(input.act);
    if (act != null && (!isFinite(act) || act < 1 || act > 36))
      errors.act = "ACT composite is 1 to 36 — or leave it blank.";
    var budget = input.annual_budget === "" ||
      input.annual_budget == null ? null : Number(input.annual_budget);
    if (budget != null && (!isFinite(budget) || budget < 0 ||
        budget > 200000))
      errors.annual_budget = "Annual budget in dollars, or blank.";
    ["goals", "struggles", "interests", "target_colleges",
     "target_careers"].forEach(function (k) {
      if (cleanList(input[k], 99).length > 12)
        errors[k] = "Keep it to 12 or fewer — the top ones matter most.";
    });
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function normalizeJourneyProfile(input) {
    input = input || {};
    function num(v) {
      return v === "" || v == null || !isFinite(Number(v))
        ? null : Number(v);
    }
    var prefs = cleanList(input.learning_preferences, 11, 40)
      .map(function (p) { return norm(p).replace(/\s+/g, "-"); })
      .filter(function (p) {
        return LEARNING_PREFERENCES.indexOf(p) !== -1; });
    return {
      goals: cleanList(input.goals, 12, 120),
      struggles: cleanList(input.struggles, 12, 120),
      interests: cleanList(input.interests, 12, 80),
      learning_preferences: prefs,
      target_colleges: cleanList(input.target_colleges, 12, 120),
      target_careers: cleanList(input.target_careers, 12, 80),
      gpa: num(input.gpa), sat: num(input.sat), act: num(input.act),
      annual_budget: num(input.annual_budget),
      preferred_regions: cleanList(input.preferred_regions, 8, 40),
      preferred_size: ["small", "medium", "large"]
        .indexOf(norm(input.preferred_size)) !== -1
        ? norm(input.preferred_size) : null,
      preferred_type: cleanList([input.preferred_type], 1, 60)[0] || null
    };
  }
  function journeyCompleteness(journey) {
    var j = normalizeJourneyProfile(journey || {});
    var fields = ["goals", "struggles", "interests",
      "learning_preferences", "target_colleges", "target_careers"];
    var filled = fields.filter(function (k) {
      return j[k].length > 0; }).length;
    if (j.gpa != null || j.sat != null || j.act != null) filled++;
    return { filled: filled, total: fields.length + 1,
      pct: Math.round(100 * filled / (fields.length + 1)) };
  }
  /* Minimized summary safe to hand to Circle AI — only when the
     ai_context toggle is on. No contact details, ever. */
  function journeyAiContext(journey, consent) {
    if (!normalizeConsent(consent).ai_context) return null;
    var j = normalizeJourneyProfile(journey || {});
    return { goals: j.goals, struggles: j.struggles,
      interests: j.interests,
      learning_preferences: j.learning_preferences,
      target_colleges: j.target_colleges,
      target_careers: j.target_careers };
  }

  /* Rule-based recommendations. input: {profile, journey,
     consent, weakTopics, assignments, exams, apps, habits,
     habitCheckins, assessment, savedColleges, colleges,
     feedback, today}. Every item carries key/kind/title/detail/
     reason/route/priority; dismissed keys are filtered out. */
  function buildRecommendations(input) {
    input = input || {};
    var consent = normalizeConsent(input.consent ||
      (input.journey && input.journey.consent) || {});
    if (!consent.recommendations)
      return { items: [], consentOff: true,
        note: "Recommendations are off. Turn them on in your " +
          "journey profile and each suggestion will show its reason." };
    var journey = normalizeJourneyProfile(input.journey || {});
    var today = input.today || isoDay(new Date());
    var dismissed = {};
    (input.feedback || []).forEach(function (f) {
      if (f && f.action === "dismissed") dismissed[f.rec_key] = 1;
    });
    var items = [];
    function add(item) {
      if (!dismissed[item.key]) items.push(item);
    }
    if (consent.academic) {
      (input.weakTopics || []).slice(0, 2).forEach(function (w) {
        add({ key: "weak:" + norm(w.subject) + ":" + norm(w.topic),
          kind: "academic", priority: 90,
          title: "Practice " + w.topic +
            (w.subject ? " (" + w.subject + ")" : ""),
          detail: "Ten focused minutes: explain it simply, then " +
            "five practice questions.",
          reason: "Because " + String(w.reason ||
            "this topic is marked as still learning")
            .replace(/^./, function (c) { return c.toLowerCase(); }) + ".",
          route: "study" });
      });
      var groups = groupAssignments(input.assignments || [], today);
      groups.overdue.slice(0, 1).forEach(function (a) {
        add({ key: "overdue:" + (a.id || a.title), kind: "academic",
          priority: 95,
          title: "Finish " + a.title,
          detail: "It is overdue. Start with the smallest next step.",
          reason: "Because this " + (a.subject || "assignment") +
            " was due " + String(a.due_at || "").slice(0, 10) + ".",
          route: "academic" });
      });
      (input.exams || []).forEach(function (e) {
        var d = daysUntil(e.exam_date, today);
        if (d >= 0 && d <= 7)
          add({ key: "exam:" + norm(e.subject) + ":" + e.exam_date,
            kind: "academic", priority: 92 - d,
            title: "Revise for your " + e.subject + " exam",
            detail: d === 0 ? "Exam today — light review, then rest."
              : "Exam in " + d + " day(s). Weakest topics first.",
            reason: "Because your " + e.subject + " exam is on " +
              e.exam_date + ".",
            route: "exams" });
      });
    }
    if (consent.focus) {
      habitStats(input.habits || [], input.habitCheckins || [], today)
        .filter(function (h) { return !h.metTarget; })
        .slice(0, 2).forEach(function (h) {
          add({ key: "habit:" + (h.habit.id || h.habit.name),
            kind: "focus", priority: 60,
            title: "Keep your " + (h.habit.name || "habit") +
              " streak alive",
            detail: h.weekCount + " of " + h.target +
              " days this week. One small check-in today counts.",
            reason: "Because you set a " + h.target +
              "-day weekly target and are at " + h.weekCount + ".",
            route: "focus" });
        });
    }
    if (consent.college) {
      (input.apps || []).forEach(function (a) {
        if (!a.deadline) return;
        var d = daysUntil(a.deadline, today);
        if (d >= 0 && d <= 21)
          add({ key: "app:" + (a.id || a.college_name),
            kind: "college", priority: 88 - Math.min(d, 20),
            title: a.college_name + " application",
            detail: d === 0 ? "Due today." : "Due in " + d +
              " day(s). Check the open components first.",
            reason: "Because this deadline is on your application list.",
            route: "apply" });
      });
      var saved = input.savedColleges || [];
      if (showsApply(input.profile) && saved.length &&
          saved.length < 5)
        add({ key: "college:balance-list", kind: "college",
          priority: 55,
          title: "Balance your college list",
          detail: "Aim for a mix of reach, target and likely " +
            "colleges you would happily attend.",
          reason: "Because you have saved " + saved.length +
            " college(s) so far.",
          route: "colleges" });
      if (showsApply(input.profile) &&
          journey.target_colleges.length && !saved.length)
        add({ key: "college:save-targets", kind: "college",
          priority: 54,
          title: "Save your target colleges",
          detail: journey.target_colleges.slice(0, 3).join(", ") +
            " — compare cost, fit and eligibility side by side.",
          reason: "Because these are the target colleges in your " +
            "journey profile.",
          route: "colleges" });
    }
    if (consent.career) {
      if (journey.target_careers.length)
        add({ key: "career:" + norm(journey.target_careers[0]),
          kind: "career", priority: 50,
          title: "One step toward " + journey.target_careers[0],
          detail: "Open the roadmap and tick off the next small step.",
          reason: "Because " + journey.target_careers[0] +
            " is a target career in your journey profile.",
          route: "discover" });
      else if (!input.assessment)
        add({ key: "career:assessment", kind: "career", priority: 48,
          title: "Try the interest assessment",
          detail: "Ten minutes of honest answers maps interests " +
            "to majors and careers. Guidance, not destiny.",
          reason: "Because you have not taken the assessment yet.",
          route: "discover" });
    }
    if (consent.community && journey.struggles.length)
      add({ key: "community:help:" + norm(journey.struggles[0]),
        kind: "community", priority: 45,
        title: "Ask your circle about " + journey.struggles[0],
        detail: "Post on the help board or find a study buddy " +
          "working on the same thing.",
        reason: "Because you listed this as a current struggle.",
        route: "help" });
    if (journeyCompleteness(journey).pct < 50)
      add({ key: "journey:complete-profile", kind: "journey",
        priority: 40,
        title: "Complete your journey profile",
        detail: "Goals, struggles and interests make every " +
          "suggestion sharper — and you control the toggles.",
        reason: "Because your journey profile is " +
          journeyCompleteness(journey).pct + "% complete.",
        route: "journey" });
    items.sort(function (a, b) { return b.priority - a.priority; });
    return { items: items.slice(0, 8), consentOff: false,
      note: "Simple rules over your own data — every suggestion " +
        "shows why. Dismiss anything that does not fit." };
  }

  /* Weekly progress coach: one calm summary across academic,
     focus, community and career, plus the next 3 actions (the
     top recommendations). Counts real rows only. */
  function progressCoach(input) {
    input = input || {};
    var today = input.today || isoDay(new Date());
    var weekAgo = addDays(today, -7);
    function inWeek(dateStr) {
      var d = String(dateStr || "").slice(0, 10);
      return d >= weekAgo && d <= today;
    }
    var done = (input.assignments || []).filter(function (a) {
      return assignmentDone(a) &&
        inWeek(a.completed_at || a.updated_at || a.due_at);
    }).length;
    var groups = groupAssignments(input.assignments || [], today);
    var habits = habitStats(input.habits || [],
      input.habitCheckins || [], today);
    var habitsMet = habits.filter(function (h) {
      return h.metTarget; }).length;
    var focusMinutes = (input.focusSessions || []).filter(function (s) {
      return inWeek(s.day || s.created_at);
    }).reduce(function (sum, s) {
      return sum + (Number(s.minutes) || 0); }, 0);
    var community = Number(input.communityActions) || 0;
    var careerSteps = Number(input.careerSteps) || 0;
    var domains = [
      { id: "academic", label: "Academic",
        summary: done + " assignment(s) finished this week" +
          (groups.overdue.length
            ? ", " + groups.overdue.length + " overdue to clear."
            : ", nothing overdue.") },
      { id: "focus", label: "Focus",
        summary: habits.length
          ? habitsMet + " of " + habits.length +
            " habits on target; " + focusMinutes +
            " focus minutes logged."
          : "No habits yet — one small daily habit beats five big ones." },
      { id: "community", label: "Community",
        summary: community
          ? community + " community action(s) this week — " +
            "people are part of the plan."
          : "Quiet week with your circle. One help-board post " +
            "or study room counts." },
      { id: "career", label: "Career",
        summary: careerSteps
          ? careerSteps + " career step(s) moved this week."
          : "No career steps logged this week — the roadmap " +
            "has a small next one waiting." }
    ];
    var recs = buildRecommendations(input);
    var nextActions = recs.items.slice(0, 3).map(function (r) {
      return { title: r.title, reason: r.reason, route: r.route,
        key: r.key };
    });
    var headline = recs.consentOff
      ? "Turn on recommendations to get your weekly coach summary."
      : nextActions.length
        ? "This week: " + domains[0].summary + " Next up: " +
          nextActions[0].title + "."
        : "A steady week. Keep the basics: sleep, small wins, people.";
    return { headline: headline, domains: domains,
      nextActions: nextActions, consentOff: recs.consentOff,
      note: "A plain summary of your own rows — never a score " +
        "of your worth." };
  }

  /* Eligibility: GPA/scores vs the college's admitted bands.
     Bands are approximate, so the answer is reach / target /
     likely with the uncertainty stated, never a promise. */
  function eligibilityAssessment(input, college) {
    input = input || {}; college = college || {};
    var j = normalizeJourneyProfile(input);
    var gpa = j.gpa != null ? j.gpa
      : (Number(input.gpa) > 0 ? Number(input.gpa) : null);
    var sat = j.sat != null ? j.sat
      : (Number(input.sat) >= 400 ? Number(input.sat) : null);
    var act = j.act != null ? j.act
      : (Number(input.act) >= 1 ? Number(input.act) : null);
    var accept = acceptanceMidpoint(college);
    var reasons = [], signals = [];
    var satNums = bandNumbers(college.satBand || college.sat_band);
    if (sat != null && satNums.length >= 2) {
      var lo = Math.min.apply(null, satNums);
      var hi = Math.max.apply(null, satNums);
      signals.push(sat >= hi ? 1 : sat >= lo ? 0 : -1);
      reasons.push("Your SAT " + sat + " vs typical admitted " +
        lo + "–" + hi + " at " + (college.name || "this college") + ".");
    }
    var actNums = bandNumbers(college.actBand || college.act_band);
    if (act != null && actNums.length >= 2) {
      var alo = Math.min.apply(null, actNums);
      var ahi = Math.max.apply(null, actNums);
      signals.push(act >= ahi ? 1 : act >= alo ? 0 : -1);
      reasons.push("Your ACT " + act + " vs typical admitted " +
        alo + "–" + ahi + ".");
    }
    if (gpa != null) {
      /* Rough GPA expectation from selectivity: very selective
         colleges admit mostly 3.7+; open colleges welcome 2.5+. */
      var expected = accept < 15 ? 3.8 : accept < 35 ? 3.6
        : accept < 60 ? 3.3 : accept < 85 ? 3.0 : 2.6;
      signals.push(gpa >= expected + 0.15 ? 1
        : gpa >= expected - 0.25 ? 0 : -1);
      reasons.push("Your GPA " + gpa + " vs roughly " + expected +
        " typical for colleges admitting about " + Math.round(accept) +
        "% of applicants.");
    }
    if (!signals.length)
      return { band: "unknown", label: "Not enough data yet",
        reasons: ["Add your GPA, SAT or ACT in your journey " +
          "profile to see reach / target / likely."],
        uncertainty: "Without your numbers any label would be a guess.",
        inputsUsed: [] };
    var avg = signals.reduce(function (a, b) { return a + b; }, 0) /
      signals.length;
    var band = avg <= -0.34 ? "reach" : avg >= 0.34 ? "likely"
      : "target";
    if (accept < 20 && band === "likely") band = "target";
    if (accept < 8 && band !== "reach") band = "reach";
    return { band: band,
      label: { reach: "Reach", target: "Target",
        likely: "Likely" }[band],
      reasons: reasons,
      uncertainty: "Bands are approximate and admissions weighs " +
        "essays, activities, context and fit too. Treat this as " +
        "planning guidance, never a promise — verify on the " +
        "college site.",
      inputsUsed: [gpa != null ? "gpa" : null,
        sat != null ? "sat" : null, act != null ? "act" : null]
        .filter(Boolean) };
  }
  /* College recommendations from the journey profile: fit score
     (majors/budget/region/size/type) + eligibility balance, with
     reasons. No college can buy a place here. */
  function collegeRecommendations(journey, colleges, opts) {
    opts = opts || {};
    var j = normalizeJourneyProfile(journey || {});
    var profile = {
      majors: j.interests, budget: j.annual_budget,
      regions: j.preferred_regions, size: j.preferred_size,
      type: j.preferred_type, gpa: j.gpa, sat: j.sat, act: j.act
    };
    var saved = {};
    (opts.savedIds || []).forEach(function (id) { saved[id] = 1; });
    var targets = j.target_colleges.map(norm);
    return (colleges || []).filter(function (c) {
      return !opts.excludeSaved || !saved[c.id];
    }).map(function (c) {
      var fit = collegeFit(profile, c);
      var elig = eligibilityAssessment(j, c);
      var score = fit.score;
      if (targets.indexOf(norm(c.name)) !== -1 ||
          (c.aliases || []).some(function (a) {
            return targets.indexOf(norm(a)) !== -1; })) {
        score += 20;
        fit.reasons.unshift("One of your target colleges");
      }
      if (elig.band === "target") score += 6;
      if (elig.band === "likely") score += 4;
      return { college: c, score: Math.min(100, score),
        category: fit.category, eligibility: elig,
        reasons: fit.reasons.slice(0, 4) };
    }).sort(function (a, b) { return b.score - a.score; })
      .slice(0, Math.max(1, Math.min(12, Number(opts.limit) || 6)));
  }
  /* Link-outs per college: moderated approved links first, then
     honest search link-outs (labeled as searches, never dressed
     up as official pages we have not verified). */
  function collegeLinksFor(college, approvedLinks) {
    college = college || {};
    var name = college.name || "college";
    var links = (approvedLinks || []).filter(function (l) {
      return l && l.status === "approved" &&
        norm(l.college_slug) === norm(college.id) &&
        /^https:\/\//.test(String(l.url || ""));
    }).map(function (l) {
      return { kind: l.kind, label: l.label || {
          official: "Official college site",
          tour: "Official virtual tour",
          admissions: "Official admissions page" }[l.kind] ||
          "College link",
        url: l.url, verified: true,
        note: "Community-submitted, owner-moderated link — " +
          "opens the college site in a new tab." };
    });
    var q = encodeURIComponent(name);
    links.push({ kind: "scorecard",
      label: "College Scorecard (official US data)",
      url: "https://collegescorecard.ed.gov/search/?search=" + q,
      verified: false,
      note: "Link-out to the US Department of Education " +
        "Scorecard search for this college." });
    if (!links.some(function (l) { return l.kind === "tour"; }))
      links.push({ kind: "tour-search",
        label: "Find the official virtual tour",
        url: "https://duckduckgo.com/?q=" +
          encodeURIComponent(name + " official virtual tour"),
        verified: false,
        note: "Link-out to a web search — pick the college's " +
          "own domain in the results." });
    if (!links.some(function (l) { return l.kind === "official"; }))
      links.push({ kind: "official-search",
        label: "Find the official college site",
        url: "https://duckduckgo.com/?q=" +
          encodeURIComponent(name + " official site admissions"),
        verified: false,
        note: "Link-out to a web search — pick the college's " +
          "own domain in the results." });
    return links;
  }
  function validateCollegeLink(input) {
    input = input || {}; var errors = {};
    if (["official", "tour", "admissions"]
        .indexOf(norm(input.kind)) === -1)
      errors.kind = "Pick official site, virtual tour or admissions.";
    if (!/^https:\/\/[^\s]+\.[^\s]+/.test(String(input.url || "")))
      errors.url = "Links must be full https:// addresses.";
    if (!String(input.college_slug || "").trim())
      errors.college_slug = "Which college is this link for?";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Verified-enrolled reviews: only a verified student whose
     profile school is this college may review it, rating the
     experience (teaching/campus/support) — never a person. */
  function canReviewCollege(profile, college) {
    if (!profile) return { ok: false,
      reason: "Sign in to review your college." };
    if (!profile.verified_student) return { ok: false,
      reason: "Reviews come only from verified enrolled " +
        "students, so readers can trust them." };
    var school = norm(profile.school);
    var names = [college && college.name]
      .concat((college && college.aliases) || []).map(norm);
    if (!school || names.indexOf(school) === -1)
      return { ok: false,
        reason: "You can review only the college on your " +
          "verified profile (" + (profile.school || "not set") + ")." };
    return { ok: true, reason: "" };
  }
  function validateCollegeReview(input) {
    input = input || {}; var errors = {};
    ["teaching", "campus", "support"].forEach(function (k) {
      var v = Number(input[k]);
      if (!isFinite(v) || Math.round(v) !== v || v < 1 || v > 5)
        errors[k] = "Rate " + k + " from 1 to 5.";
    });
    var body = String(input.body || "").trim();
    if (body.length < 20 || body.length > 2000)
      errors.body = "Tell future students what it is really " +
        "like (20 to 2000 characters).";
    if (containsContactInfo(body) ||
        containsContactInfo(input.title))
      errors.body = "No contact details in reviews, please.";
    if (!String(input.college_slug || "").trim())
      errors.college_slug = "Which college are you reviewing?";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  function collegeReviewSummary(reviews) {
    var approved = (reviews || []).filter(function (r) {
      return r && r.status === "approved" &&
        (Number(r.report_count) || 0) < 3;
    });
    function avg(k) {
      if (!approved.length) return null;
      return Math.round(approved.reduce(function (s, r) {
        return s + (Number(r[k]) || 0); }, 0) /
        approved.length * 10) / 10;
    }
    return { count: approved.length, teaching: avg("teaching"),
      campus: avg("campus"), support: avg("support"),
      note: approved.length
        ? "From verified enrolled students, moderated before " +
          "publishing. Ratings describe the experience, never a person."
        : "No verified student reviews yet — be the first " +
          "enrolled student to share what it is really like." };
  }
  var CAMPUS_INFO_KINDS = ["accommodation", "campus-life",
    "dining", "transport", "support", "other"];
  function validateCampusInfo(input) {
    input = input || {}; var errors = {};
    if (CAMPUS_INFO_KINDS.indexOf(norm(input.kind)) === -1)
      errors.kind = "Pick a kind: accommodation, campus life, " +
        "dining, transport, support or other.";
    var title = String(input.title || "").trim();
    if (title.length < 3 || title.length > 160)
      errors.title = "A short, clear title (3 to 160 characters).";
    var body = String(input.body || "").trim();
    if (body.length < 20 || body.length > 2000)
      errors.body = "Share the useful detail (20 to 2000 characters).";
    if (containsContactInfo(body) || containsContactInfo(title))
      errors.body = "No contact details or exact home addresses.";
    if (!String(input.college_slug || "").trim())
      errors.college_slug = "Which college is this about?";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }
  /* Context-aware Ask suggestions — only from journey fields the
     student consented to share with recommendations/AI. */
  function askSuggestions(journey, consent, profile) {
    var c = normalizeConsent(consent || {});
    var j = normalizeJourneyProfile(journey || {});
    var out = [];
    if (c.recommendations || c.ai_context) {
      if (j.struggles.length)
        out.push("Help me with " + j.struggles[0]);
      if (j.target_colleges.length && showsApply(profile))
        out.push("Is " + j.target_colleges[0] +
          " a reach, target or likely for me?");
      if (j.target_careers.length)
        out.push("Roadmap to become a " + j.target_careers[0]);
      if (j.interests.length)
        out.push("Colleges strong in " + j.interests[0]);
      if (j.goals.length)
        out.push("Plan my week toward: " + j.goals[0]);
    }
    ["What should I focus on this week?",
     "Find me a study buddy",
     "Quiz me on my weakest topic"].forEach(function (s) {
      if (out.length < 5 && out.indexOf(s) === -1) out.push(s);
    });
    return out.slice(0, 5);
  }
  /* Export my data: own rows summary as JSON. Sensitive keys are
     stripped even if a caller passes them in. */
  function buildDataExport(profile, collections, exportedAt) {
    var banned = /password|token|secret|email|phone|dob|address/i;
    function clean(row) {
      if (!row || typeof row !== "object") return row;
      if (Array.isArray(row)) return row.map(clean);
      var out = {};
      Object.keys(row).forEach(function (k) {
        if (!banned.test(k)) out[k] = clean(row[k]);
      });
      return out;
    }
    var data = {}, counts = {};
    Object.keys(collections || {}).forEach(function (k) {
      var v = collections[k];
      data[k] = clean(v);
      counts[k] = Array.isArray(v) ? v.length : (v ? 1 : 0);
    });
    return { exported_at: exportedAt || new Date().toISOString(),
      profile: clean(profile ? {
        display_name: profile.display_name, role: profile.role,
        level: profile.level, school: profile.school,
        major: profile.major, subjects: profile.subjects } : null),
      counts: counts, data: data,
      note: "Your own ClassCircle rows. ClassCircle never sells " +
        "student data and never profiles you for ads." };
  }

  /* ---------- v1.31: personal command center ----------
     Logged-in home is personal only (owner critique: a signed-in
     student must never re-read the landing feature catalog).
     These pure helpers power it: journey stage + term-date
     progression proposals (propose, never silently change),
     one prioritized list with reasons, a progress timeline from
     real rows, and the books & materials marketplace front
     (senior -> junior, ISBN/course, used-vs-new guidance,
     wanted-match alerts, seller chat gate). */

  var COLLEGE_YEAR_LABELS = ["", "Freshman", "Sophomore", "Junior",
    "Senior", "5th year", "Graduate"];
  function journeyStage(profile, prog) {
    prog = prog || {};
    var persona = personaOf(profile);
    if (prog.stage === "graduated")
      return { stage: "graduated", label: "Graduate — alumni",
        short: "Alumni", grade: null, year: null, semester: null };
    if (prog.stage === "high_school" ||
        (!prog.stage && persona === "high_school")) {
      var g = Number(prog.grade_level) || null;
      return { stage: "high_school", grade: g, year: null,
        semester: null,
        label: g ? "Grade " + g + " · High school"
                 : "High school — set your grade",
        short: g ? "Grade " + g : "High school" };
    }
    var y = Number(prog.college_year) || null;
    var sem = Number(prog.semester_in_year) || null;
    var yearLabel = y ? (COLLEGE_YEAR_LABELS[y] || ("Year " + y))
                      : null;
    return { stage: "college", grade: null, year: y, semester: sem,
      label: yearLabel
        ? yearLabel + (sem ? " · Semester " + sem : "") + " · College"
        : "College — set your year",
      short: yearLabel || "College" };
  }
  /* Suggested next term end (US-typical, editable by the student):
     Jan-May -> May 31, Jun-Aug -> Dec 15, Sep-Dec -> Dec 15 if
     before Dec 16 else next May 31. Always strictly after today. */
  function suggestedTermEnd(today) {
    var day = isoDay(today);
    var y = Number(day.slice(0, 4)), m = Number(day.slice(5, 7));
    var candidates = [y + "-05-31", y + "-12-15", (y + 1) + "-05-31",
                      (y + 1) + "-12-15"];
    for (var i = 0; i < candidates.length; i++)
      if (candidates[i] > day && daysUntil(candidates[i], day) >= 30)
        return candidates[i];
    return candidates[candidates.length - 1];
  }
  function progressionKey(prog, next) {
    return [prog.stage || "", prog.grade_level || "",
      prog.college_year || "", prog.semester_in_year || "",
      prog.term_end || "", "to", next.stage || "",
      next.grade_level || "", next.college_year || "",
      next.semester_in_year || ""].join("-");
  }
  /* The proposal engine. Returns null when nothing is due, a
     {kind:"setup"} proposal when we do not know the student's
     grade/year + term end yet, or a transition proposal when the
     term ends within 14 days or has ended. NEVER mutates profile
     or progression — the UI asks, the student confirms/dismisses.
     Dismissal snoozes the same proposal for 30 days. */
  function progressionProposal(profile, prog, today) {
    var day = isoDay(today);
    prog = prog || null;
    function dismissed(key) {
      if (!prog || prog.dismissed_proposal_key !== key) return false;
      var at = String(prog.dismissed_at || "").slice(0, 10);
      return !!at && daysUntil(day, at) < 30 && daysUntil(day, at) >= 0;
    }
    if (!prog || !prog.term_end ||
        (prog.stage === "high_school" && !prog.grade_level) ||
        (prog.stage === "college" && !prog.college_year)) {
      if (dismissed("setup")) return null;
      return { kind: "setup", key: "setup", ready: true,
        title: "Tell ClassCircle where you are",
        detail: "Your grade or college year and when this term " +
          "ends. Then home, progress and next-year circles stay " +
          "right automatically — we always ask before changing " +
          "anything.",
        confirmLabel: "Set my stage",
        carrySubjects: (profile && profile.subjects) || [],
        suggestedCircles: [], passItOnPrompt: null };
    }
    if (prog.stage === "graduated") return null;
    var daysLeft = daysUntil(String(prog.term_end).slice(0, 10), day);
    if (daysLeft > 14) return null;
    var next = null, kind = "";
    if (prog.stage === "high_school") {
      var g = Number(prog.grade_level);
      if (g < 12) {
        next = { stage: "high_school", grade_level: g + 1,
                 college_year: null, semester_in_year: null };
        kind = "hs_grade_up";
      } else {
        next = { stage: "college", grade_level: null,
                 college_year: 1, semester_in_year: 1 };
        kind = "hs_to_college";
      }
    } else if (Number(prog.semester_in_year) === 1) {
      next = { stage: "college", grade_level: null,
               college_year: Number(prog.college_year),
               semester_in_year: 2 };
      kind = "college_semester_up";
    } else if (Number(prog.college_year) < 4) {
      next = { stage: "college", grade_level: null,
               college_year: Number(prog.college_year) + 1,
               semester_in_year: 1 };
      kind = "college_year_up";
    } else {
      next = { stage: "graduated", grade_level: null,
               college_year: null, semester_in_year: null };
      kind = "college_graduation";
    }
    var key = progressionKey(prog, next);
    if (dismissed(key)) return null;
    var from = journeyStage(profile, prog);
    var to = journeyStage(profile, next);
    var school = (profile && profile.school) || "your school";
    var circles = [];
    if (kind === "hs_grade_up")
      circles = ["Grade " + next.grade_level + " at " + school];
    else if (kind === "hs_to_college")
      circles = ["Freshmen at " +
        (prog.admitted_college || "your college")];
    else if (kind === "college_year_up")
      circles = [(COLLEGE_YEAR_LABELS[next.college_year] || "") +
        "s at " + school];
    else if (kind === "college_graduation")
      circles = ["Alumni mentors — give back"];
    return {
      kind: kind, key: key, ready: daysLeft < 0,
      daysLeft: daysLeft,
      title: daysLeft < 0
        ? "New term — move to " + to.short + "?"
        : "Term ends in " + daysLeft + " day(s) — " +
          to.short + " next?",
      detail: "You are " + from.label + ". Confirm and ClassCircle " +
        "updates your stage, carries your subjects forward, " +
        "suggests your new-year circle and prompts pass-it-on " +
        "for books and materials the year below needs. Nothing " +
        "changes until you tap confirm.",
      fromLabel: from.label, toLabel: to.label, next: next,
      confirmLabel: "Yes, I'm " + to.short,
      needsAdmittedCollege: kind === "hs_to_college" &&
        !prog.admitted_college,
      admittedCollege: prog.admitted_college || null,
      carrySubjects: (profile && profile.subjects) || [],
      suggestedCircles: circles,
      passItOnPrompt: kind === "college_semester_up" ? null :
        "Pass it on: list last year's textbooks, notes and " +
        "instruments for the students coming up behind you."
    };
  }
  /* Apply a CONFIRMED proposal (pure). Returns the new progression
     row fields + the profile patch (level/school only when the
     journey truly crosses HS -> college). */
  function applyProgression(profile, prog, proposal, opts) {
    opts = opts || {};
    if (!proposal || !proposal.next) return null;
    var day = isoDay(opts.today);
    var next = proposal.next;
    var admitted = String(opts.admittedCollege ||
      (prog && prog.admitted_college) || "").trim();
    var progression = {
      stage: next.stage,
      grade_level: next.grade_level,
      college_year: next.college_year,
      semester_in_year: next.semester_in_year,
      term_label: opts.termLabel || null,
      term_start: day,
      term_end: opts.termEnd || suggestedTermEnd(day),
      admitted_college: admitted || null,
      admitted: !!admitted,
      dismissed_proposal_key: null, dismissed_at: null,
      last_confirmed_at: day
    };
    var profilePatch = {};
    if (proposal.kind === "hs_to_college") {
      profilePatch.level = "college";
      if (admitted) profilePatch.school = admitted;
    }
    if (proposal.kind === "college_graduation")
      profilePatch.role = "alumni";
    return { progression: progression, profilePatch: profilePatch,
      carrySubjects: (profile && profile.subjects) || [] };
  }
  function validateProgressionInput(input, today) {
    input = input || {};
    var errors = {};
    if (["high_school", "college"].indexOf(input.stage) === -1)
      errors.stage = "Choose high school or college.";
    if (input.stage === "high_school") {
      var g = Number(input.grade_level);
      if (!(g >= 9 && g <= 12) || Math.floor(g) !== g)
        errors.grade_level = "Grade must be 9, 10, 11 or 12.";
    }
    if (input.stage === "college") {
      var y = Number(input.college_year);
      if (!(y >= 1 && y <= 6) || Math.floor(y) !== y)
        errors.college_year = "College year must be 1–6.";
      var s = Number(input.semester_in_year);
      if (s !== 1 && s !== 2)
        errors.semester_in_year = "Semester must be 1 or 2.";
    }
    if (!input.term_end ||
        isNaN(Date.parse(String(input.term_end) + "T00:00:00Z")))
      errors.term_end = "When does this term end?";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* ---- prioritization engine: ONE ranked list, reasons shown --
     Score = deadline urgency + impact (priority/kind) + struggle
     (weak topic / low confidence in that subject). Every item
     carries its reasons so the order is never a mystery, a focus
     length to launch, and a help route when struggling. */
  function prioritizedDay(profile, data, today) {
    data = data || {};
    var day = isoDay(today);
    var weak = {};
    (data.weakTopics || []).forEach(function (w) {
      var subj = norm(w.subject || w.topic);
      if (subj) weak[subj] = w;
    });
    (data.topics || []).forEach(function (t) {
      if (t.confidence === "not_started" && t.subject)
        weak[norm(t.subject)] = weak[norm(t.subject)] ||
          { subject: t.subject, topic: t.topic };
    });
    function struggleFor(subject) {
      var s = norm(subject);
      if (!s) return null;
      if (weak[s]) return weak[s];
      var keys = Object.keys(weak);
      for (var i = 0; i < keys.length; i++)
        if (s.indexOf(keys[i]) !== -1 || keys[i].indexOf(s) !== -1)
          return weak[keys[i]];
      return null;
    }
    var items = [];
    (data.assignments || []).forEach(function (a) {
      if (assignmentDone(a)) return;
      var dueDay = String(a.due_at || "").slice(0, 10);
      var d = dueDay ? daysUntil(dueDay, day) : 99;
      if (d > 14) return;
      var score, reasons = [];
      if (d < 0) { score = 100 + Math.min(-d, 10) * 2;
        reasons.push("Overdue by " + (-d) + " day(s)"); }
      else if (d === 0) { score = 90; reasons.push("Due today"); }
      else if (d === 1) { score = 75; reasons.push("Due tomorrow"); }
      else if (d <= 3) { score = 60;
        reasons.push("Due in " + d + " days"); }
      else if (d <= 7) { score = 40;
        reasons.push("Due this week"); }
      else { score = 25; reasons.push("Due in " + d + " days"); }
      if (a.priority === "high") { score += 15;
        reasons.push("You marked it high priority"); }
      if (a.priority === "low") score -= 10;
      if (a.kind === "project") { score += 10;
        reasons.push("Project — bigger grade impact"); }
      if (a.status === "in_progress") { score += 5;
        reasons.push("Already started — finish it"); }
      var struggle = struggleFor(a.subject);
      if (struggle) { score += 20;
        reasons.push("A subject you're finding hard — start " +
          "early, help is one tap away"); }
      items.push({ id: "assignment-" + (a.id || a.title),
        kind: "assignment", title: a.title, subject: a.subject,
        score: score, reasons: reasons, days: d,
        dueLabel: d < 0 ? "Overdue" : d === 0 ? "Today"
          : d === 1 ? "Tomorrow" : "In " + d + " days",
        route: "academic", focusMinutes: d <= 0 ? 50 : 25,
        helpRoute: struggle ? "tutors" : null });
    });
    (data.exams || []).forEach(function (e) {
      var d = daysUntil(String(e.exam_date || "").slice(0, 10), day);
      if (isNaN(d) || d < 0 || d > 21) return;
      var score = d <= 1 ? 95 : d <= 3 ? 85 : d <= 7 ? 70
        : d <= 14 ? 50 : 35;
      var reasons = [d === 0 ? "Exam today"
        : "Exam in " + d + " day(s)"];
      var conf = Number(e.confidence) || 3;
      if (conf <= 2) { score += 20;
        reasons.push("Low confidence — revision matters more"); }
      var struggle = struggleFor(e.subject);
      if (struggle && conf > 2) { score += 10;
        reasons.push("Weak topics in this subject"); }
      items.push({ id: "exam-" + (e.id || e.subject), kind: "exam",
        title: e.subject + " exam revision", subject: e.subject,
        score: score, reasons: reasons, days: d,
        dueLabel: d === 0 ? "Today" : "In " + d + " days",
        route: "exams", focusMinutes: 50,
        helpRoute: conf <= 2 ? "tutors" : null });
    });
    if (showsApply(profile)) (data.apps || []).forEach(function (a) {
      if (!a.deadline) return;
      var d = daysUntil(String(a.deadline).slice(0, 10), day);
      if (isNaN(d) || d < 0 || d > 30) return;
      var score = d === 0 ? 92 : d <= 3 ? 82 : d <= 7 ? 66
        : d <= 14 ? 48 : 32;
      items.push({ id: "app-" + (a.id || a.college_name),
        kind: "deadline", title: a.college_name + " application",
        subject: null, score: score,
        reasons: [d === 0 ? "Deadline today"
          : "Deadline in " + d + " day(s)",
          "Applications cannot slip — one shot a year"],
        days: d, dueLabel: d === 0 ? "Today" : "In " + d + " days",
        route: "apply", focusMinutes: 50, helpRoute: null });
    });
    (data.sessions || []).forEach(function (s) {
      if (s.status !== "requested" && s.status !== "accepted")
        return;
      var incoming = profile && s.tutor_id === profile.id &&
        s.status === "requested";
      items.push({ id: "session-" + (s.id || s.subject),
        kind: "session",
        title: (s.subject || "Study") + " session" +
          (incoming ? " request" : ""),
        subject: s.subject, score: incoming ? 65 : 55,
        reasons: [incoming
          ? "Someone is waiting on your answer"
          : "Accepted — show up for each other"],
        days: 99, dueLabel: incoming ? "Answer soon" : "Planned",
        route: "dashboard", focusMinutes: 25, helpRoute: null });
    });
    /* A struggling subject with nothing due still earns a slot —
       small, early, with help attached. */
    var covered = {};
    items.forEach(function (i) {
      if (i.subject) covered[norm(i.subject)] = true;
    });
    Object.keys(weak).slice(0, 3).forEach(function (k) {
      if (covered[k]) return;
      var w = weak[k];
      items.push({ id: "weak-" + k, kind: "weak_topic",
        title: "Revisit " + (w.topic || w.subject),
        subject: w.subject || w.topic, score: 45,
        reasons: ["Flagged as a weak spot — 25 calm minutes " +
          "now beats panic later"],
        days: 99, dueLabel: "No deadline", route: "study",
        focusMinutes: 25, helpRoute: "tutors" });
    });
    items.sort(function (a, b) {
      return b.score - a.score || a.days - b.days ||
        String(a.title).localeCompare(String(b.title));
    });
    return items.slice(0, 8);
  }

  /* ---- progress timeline: real rows only, no invented trend -- */
  function progressTimeline(profile, data, today) {
    data = data || {};
    var day = isoDay(today);
    var trend = gradeTrend(data.grades || []);
    var byMonth = {};
    trend.forEach(function (t) {
      var m = t.date.slice(0, 7);
      (byMonth[m] = byMonth[m] || []).push(t.percent);
    });
    var gpaTrend = Object.keys(byMonth).sort().map(function (m) {
      var list = byMonth[m];
      return { month: m,
        avgPercent: Math.round(10 * list.reduce(function (s, x) {
          return s + x; }, 0) / list.length) / 10,
        grades: list.length };
    });
    var g = gpa(data.grades || []);
    var topics = topicProgress(data.topics || []);
    var work = assignmentStats(data.assignments || [], day);
    function minutesSince(days) {
      var from = addDays(day, -(days - 1));
      return (data.focusSessions || []).reduce(function (s, f) {
        var d = String(f.day || f.started_at || "").slice(0, 10);
        return d >= from && d <= day
          ? s + (Number(f.minutes) || 0) : s;
      }, 0);
    }
    var study7 = minutesSince(7), studyPrev7 =
      (data.focusSessions || []).reduce(function (s, f) {
        var d = String(f.day || f.started_at || "").slice(0, 10);
        return d >= addDays(day, -13) && d < addDays(day, -6)
          ? s + (Number(f.minutes) || 0) : s;
      }, 0);
    var sem = semesterProgress(data.semesterPlan || {});
    var stage = journeyStage(profile, data.progression);
    var milestones = [];
    if (work.done >= 1) milestones.push({ label: "First work " +
      "handed in", done: true });
    if (work.done >= 10) milestones.push({ label: "10 assignments " +
      "completed", done: true });
    if (topics.total && topics.overallPct >= 50)
      milestones.push({ label: "Half the syllabus confident",
        done: true });
    if (data.streak && data.streak.current >= 7)
      milestones.push({ label: "7-day study streak", done: true });
    if (g && g.gpa >= 3.0) milestones.push({ label: "GPA at or " +
      "above 3.0", done: true });
    if (stage.stage === "high_school" && stage.grade === 12)
      milestones.push({ label: "Senior year — applications season",
        done: true });
    if (stage.stage === "college" && stage.year === 4)
      milestones.push({ label: "Senior year — launch season",
        done: true });
    var weekly = {
      studyMinutes: study7,
      studyDelta: study7 - studyPrev7,
      assignmentsDone: work.done,
      completionPct: work.completionPct,
      headline: study7 === 0 && !work.done
        ? "A quiet week so far — one small session restarts it."
        : "This week: " + study7 + " study minute(s)" +
          (studyPrev7 ? " (" + (study7 >= studyPrev7 ? "+" : "") +
            (study7 - studyPrev7) + " vs last week)" : "") +
          ", " + work.done + " assignment(s) completed overall."
    };
    return {
      stage: stage,
      gpa: g ? g.gpa : null, gpaCredits: g ? g.credits : null,
      gpaTrend: gpaTrend,
      syllabusPct: topics.overallPct,
      syllabusSubjects: topics.subjects.map(function (s) {
        return { subject: s.subject, pct: s.pct, total: s.total };
      }),
      completionPct: work.completionPct,
      assignmentsDone: work.done, assignmentsTotal: work.total,
      overdue: work.overdue,
      studyMinutes7: study7, studyMinutes28: minutesSince(28),
      semesterPct: sem.percent,
      streak: data.streak || null,
      goalsDone: data.goalsDone || 0, goalsTotal: data.goalsTotal || 0,
      milestones: milestones, weekly: weekly
    };
  }

  /* ---- books & materials marketplace front (v1.31) ----
     Senior -> junior: textbooks by course/ISBN, notes, lab kits,
     calculators, drafting/art/music instruments. Same-college
     pickup first; seller chat only after a mutual request accept
     (healthy-chat rules); used-vs-new guidance from the seller's
     own new price — never invented market data. */
  var MATERIAL_KINDS = [
    { id: "textbook", label: "Textbooks",
      types: ["used_book"] },
    { id: "notes", label: "Notes & guides",
      types: ["notes", "study_guide"] },
    { id: "lab_kit", label: "Lab kits", types: ["materials"] },
    { id: "calculator", label: "Calculators", types: ["materials"] },
    { id: "drafting", label: "Drafting", types: ["materials"] },
    { id: "art", label: "Art supplies", types: ["materials"] },
    { id: "music", label: "Music instruments",
      types: ["materials"] },
    { id: "other", label: "Other materials",
      types: ["materials", "free_giveaway"] }
  ];
  function normalizeIsbn(raw) {
    return String(raw || "").replace(/[^0-9xX]/g, "").toUpperCase();
  }
  function validIsbn(raw) {
    var s = normalizeIsbn(raw);
    if (s.length === 10) {
      var sum = 0;
      for (var i = 0; i < 10; i++) {
        var c = s[i] === "X" ? 10 : Number(s[i]);
        if (isNaN(c)) return false;
        sum += c * (10 - i);
      }
      return sum % 11 === 0;
    }
    if (s.length === 13 && /^\d{13}$/.test(s)) {
      var total = 0;
      for (var j = 0; j < 13; j++)
        total += Number(s[j]) * (j % 2 ? 3 : 1);
      return total % 10 === 0;
    }
    return false;
  }
  function materialKindOf(listing) {
    if (!listing) return null;
    if (listing.material_kind) return listing.material_kind;
    if (listing.listing_type === "used_book") return "textbook";
    if (listing.listing_type === "notes" ||
        listing.listing_type === "study_guide") return "notes";
    if (listing.listing_type === "materials" ||
        listing.listing_type === "free_giveaway") return "other";
    return null;
  }
  function isMaterialListing(listing) {
    return !!materialKindOf(listing);
  }
  function materialsSearch(listings, filters) {
    filters = filters || {};
    var isbn = normalizeIsbn(filters.isbn || filters.query);
    var out = (listings || []).filter(function (l) {
      if (!isMaterialListing(l)) return false;
      if (filters.kind && materialKindOf(l) !== filters.kind)
        return false;
      if (filters.course && norm(l.course_code) !==
          norm(filters.course) &&
          !textMatchesQuery(filters.course, l.course_code || ""))
        return false;
      if (filters.maxPriceCents != null &&
          Number(l.price_cents) > filters.maxPriceCents)
        return false;
      if (filters.sameCollegeOnly && filters.myCollege &&
          norm(l.college) !== norm(filters.myCollege)) return false;
      if (isbn.length >= 10 && validIsbn(isbn))
        return normalizeIsbn(l.isbn) === isbn;
      if (filters.query && !textMatchesQuery(filters.query,
          [l.title, l.subject, l.course_code, l.description,
           l.college, l.isbn, materialKindOf(l)].join(" ")))
        return false;
      return true;
    });
    return marketplaceSort(out, filters.myCollege);
  }
  var CONDITION_BANDS = { new: [80, 95], like_new: [50, 70],
    good: [35, 55], fair: [20, 40] };
  function usedPriceGuidance(listing) {
    listing = listing || {};
    var price = Number(listing.price_cents) || 0;
    var band = CONDITION_BANDS[listing.condition] || null;
    if (price === 0)
      return { label: "Free — pass it on", pctOfNew: 0,
        fair: true, band: band,
        detail: "A senior passing it down. Say thanks, use it " +
          "well, pass it on again." };
    var newPrice = Number(listing.new_price_cents) || 0;
    if (!newPrice)
      return { label: "No new price listed", pctOfNew: null,
        fair: null, band: band,
        detail: "Ask the seller what it cost new, and check the " +
          "edition matches your course before you meet." };
    var pct = Math.round(100 * price / newPrice);
    var verdict = band
      ? (pct < band[0] ? "Below the usual used range — a bargain " +
          "if the edition is right"
        : pct <= band[1] ? "Inside the usual used range for " +
          "this condition"
        : "Above the usual used range — negotiate or compare new")
      : (pct <= 50 ? "Half the new price or less"
                   : "More than half the new price — compare new");
    return { label: pct + "% of the new price", pctOfNew: pct,
      fair: band ? pct <= band[1] : pct <= 60, band: band,
      detail: verdict + ". Guidance only — condition and " +
        "edition decide the real value." };
  }
  /* Wanted-match alerts (in-app): my wanted posts vs live
     listings. ISBN exact beats course+college beats subject+kind.
     Own and sample listings never alert. */
  function wantedMatches(wantedList, listings, me) {
    var alerts = [];
    (wantedList || []).forEach(function (w) {
      if (w.status && w.status !== "open") return;
      (listings || []).forEach(function (l) {
        if (!isMaterialListing(l) || l.is_sample) return;
        if (me && l.seller_id === me.id) return;
        if (w.buyer_id && l.seller_id === w.buyer_id) return;
        var reasons = [];
        if (w.isbn && l.isbn &&
            normalizeIsbn(w.isbn) === normalizeIsbn(l.isbn))
          reasons.push("Same ISBN you asked for");
        if (w.course_code && l.course_code &&
            norm(w.course_code) === norm(l.course_code))
          reasons.push("Same course: " + l.course_code);
        if (w.material_kind && materialKindOf(l) === w.material_kind)
          reasons.push("The kind of material you wanted");
        if (w.subject && l.subject &&
            norm(w.subject) === norm(l.subject))
          reasons.push("Same subject: " + l.subject);
        var sameCollege = w.college && l.college &&
          norm(w.college) === norm(l.college);
        if (sameCollege) reasons.push("At your college — pickup");
        var strong = reasons.some(function (r) {
          return r.indexOf("ISBN") !== -1 ||
                 r.indexOf("Same course") !== -1;
        });
        if (!strong && reasons.length < 2) return;
        if (w.budget_cents != null &&
            Number(l.price_cents) > Number(w.budget_cents)) return;
        alerts.push({ wantedId: w.id, listingId: l.id,
          title: l.title, price_cents: l.price_cents,
          college: l.college, reasons: reasons,
          score: reasons.length + (strong ? 3 : 0) +
            (sameCollege ? 1 : 0) });
      });
    });
    return alerts.sort(function (a, b) { return b.score - a.score; })
      .slice(0, 10);
  }
  /* Seller chat gate: mutual request first (accepted/completed),
     participants only, minors need guardian consent + verified
     counterpart, blocks honored — the healthy-chat rules, reused.
     The DB enforces the same (migration 30). */
  function sellerChatGate(me, other, request, blockedIds) {
    if (!me || !request) return { ok: false, reason: "no_request" };
    if (request.status !== "accepted" &&
        request.status !== "completed")
      return { ok: false, reason: "request_not_accepted",
        detail: "Chat opens after the seller accepts your " +
          "request — never open stranger messaging." };
    var pair = [String(request.buyer_id), String(request.seller_id)];
    if (pair.indexOf(String(me.id)) === -1)
      return { ok: false, reason: "not_participants" };
    if (other && pair.indexOf(String(other.id)) === -1)
      return { ok: false, reason: "not_participants" };
    if (other && (blockedIds || []).map(String)
        .indexOf(String(other.id)) !== -1)
      return { ok: false, reason: "blocked" };
    if (me.is_minor && !me.guardian_consent)
      return { ok: false, reason: "guardian_consent_needed" };
    if (other && other.is_minor && !other.guardian_consent)
      return { ok: false, reason: "guardian_consent_needed" };
    if (me.is_minor && other && !other.verified_student)
      return { ok: false, reason: "counterpart_not_verified" };
    if (other && other.is_minor && !me.verified_student)
      return { ok: false, reason: "counterpart_not_verified" };
    return { ok: true, reason: null };
  }
  function validateMaterialFields(input) {
    input = input || {};
    var errors = {};
    var kind = input.materialKind != null ? input.materialKind
      : input.material_kind;
    if (kind && !MATERIAL_KINDS.some(function (k) {
      return k.id === kind;
    })) errors.materialKind = "Pick a material kind.";
    var isbn = input.isbn;
    if (isbn && !validIsbn(isbn))
      errors.isbn = "That ISBN does not check out — copy it " +
        "from the back cover (10 or 13 digits).";
    if (input.condition && !CONDITION_BANDS[input.condition])
      errors.condition = "Pick a condition.";
    var np = input.newPriceCents != null ? input.newPriceCents
      : input.new_price_cents;
    if (np != null && np !== "" &&
        (!isFinite(Number(np)) || Number(np) < 0 ||
         Number(np) > 200000))
      errors.newPriceCents = "New price must be $0–$2,000.";
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* ---- v1.33: Office-Hours Prep ----
     First-generation and shy students often skip office hours
     because nobody taught them the script. This builds a calm,
     concrete prep sheet from a purpose + where they are stuck:
     an opener, questions worth asking, what to bring, etiquette,
     and a follow-up thank-you. Pure and local: nothing is sent
     anywhere, no teacher is contacted, no data leaves the device
     unless the student chooses to use the words themselves. */
  var OFFICE_HOURS_PURPOSES = [
    { id: "stuck", label: "I am stuck on a topic or problem" },
    { id: "grade", label: "I want to understand my grade or feedback" },
    { id: "plan", label: "I want advice on courses or my path" },
    { id: "research", label: "I am interested in research or projects" },
    { id: "letter", label: "I may ask for a recommendation one day" },
    { id: "introduce", label: "I just want to introduce myself" }
  ];
  function officeHoursPrep(input) {
    input = input || {};
    var purpose = OFFICE_HOURS_PURPOSES.some(function (x) {
      return x.id === input.purpose; }) ? input.purpose : "stuck";
    var course = String(input.course || "").trim().slice(0, 80);
    var teacher = String(input.teacher || "").trim().slice(0, 80);
    var stuck = String(input.stuck || "").trim().slice(0, 300);
    var tried = String(input.tried || "").trim().slice(0, 300);
    var who = teacher || "your teacher";
    var where = course ? " in " + course : "";
    var byPurpose = {
      stuck: {
        opener: "Hi, I am in your class" + where + ". I tried " +
          (tried || "the problem on my own") + " and I got stuck" +
          (stuck ? " on " + stuck : "") +
          ". Could you help me see where my thinking went wrong?",
        questions: [
          "Where exactly did my approach go wrong?",
          "What should I practice so this kind of problem gets easier?",
          "Is there an example like this I can redo on my own after?"],
        bring: ["Your attempt, even if it is wrong — it shows your thinking",
                "The exact problem or page where you got stuck",
                "One specific question, written down"] },
      grade: {
        opener: "Hi, I am in your class" + where +
          ". I want to understand the feedback on my work" +
          (stuck ? " about " + stuck : "") +
          " so I can do better next time. Could we look at it together?",
        questions: [
          "Which part lost the most marks, and why?",
          "What would a strong answer have done differently?",
          "What is the one thing I should fix first next time?"],
        bring: ["The graded work with the feedback on it",
                "The rubric or marking guide, if you have it",
                "A notebook — write down the advice before you leave"] },
      plan: {
        opener: "Hi, I am in your class" + where +
          ". I am thinking about my next steps" +
          (stuck ? " — " + stuck : "") +
          " and I would value your advice on what to take or do next.",
        questions: [
          "Which courses build best on this one?",
          "What do students who do well in this subject do next?",
          "Is there a skill I should build before next term?"],
        bring: ["Your current courses and grades, roughly",
                "What you are choosing between, written down",
                "Any deadline you are deciding by"] },
      research: {
        opener: "Hi, I am in your class" + where +
          ". Your work on " + (stuck || "this subject") +
          " interested me, and I wondered how a student can get " +
          "involved in research or projects in this area.",
        questions: [
          "How do students usually start helping in your lab or projects?",
          "What should I learn or read first to be ready?",
          "Is there a small first task a beginner could try?"],
        bring: ["One or two things you read about their work, and what you liked",
                "Your courses so far and any skills you have",
                "Your availability — hours per week, honestly"] },
      letter: {
        opener: "Hi, I am in your class" + where +
          ". I am hoping to apply for " + (stuck || "future opportunities") +
          " one day, and I wanted to ask what I can do in your class " +
          "to earn a strong recommendation.",
        questions: [
          "What do you look for before writing a strong letter?",
          "How can I show my work to you beyond exams?",
          "When the time comes, how much notice do you need?"],
        bring: ["Your goals, in two or three sentences",
                "Work you are proud of from the class",
                "No forms yet — this visit is about earning it first"] },
      introduce: {
        opener: "Hi, I am in your class" + where +
          ". I wanted to introduce myself" +
          (stuck ? " — I am especially interested in " + stuck : "") +
          " and say I am enjoying the class so far.",
        questions: [
          "What is the best way to get help if I get stuck later?",
          "Is there anything you wish students did earlier in this course?",
          "Are there talks, clubs or readings you recommend?"],
        bring: ["Just yourself — a short visit is fine",
                "One genuine question about the subject",
                "Your name and class section, said clearly"] }
    };
    var core = byPurpose[purpose];
    return {
      purpose: purpose, course: course, teacher: teacher,
      opener: core.opener, questions: core.questions.slice(),
      bring: core.bring.slice(),
      etiquette: [
        "Go during the posted office hours, or email " + who +
          " politely to ask for a time — never just appear at a random hour.",
        "Arrive with your question ready; ten focused minutes beat " +
          "thirty vague ones, and other students may be waiting.",
        "It is fine to say you do not understand yet — that is " +
          "exactly what office hours are for.",
        "Never ask for marks or answers directly; ask how to " +
          "improve, and let the work speak."],
      followUp: "Thank you for your time today" +
        (teacher ? ", " + teacher : "") +
        ". Your advice on " + (stuck || "my question") +
        " helped — I will " +
        (purpose === "stuck" ? "redo the problem and practice the step I missed."
         : purpose === "grade" ? "apply it to my next piece of work."
         : "follow up on what you suggested.") +
        " I appreciate you making time for students.",
      checklist: [
        "I know the office-hours time and place (or I emailed to ask)",
        "My one main question is written down",
        "I am bringing my attempt or the work itself",
        "I will write down the advice before I leave",
        "I will send a short thank-you the same day"]
    };
  }
  function validateOfficeHoursInput(input) {
    input = input || {};
    var errors = {};
    if (!String(input.course || "").trim() &&
        !String(input.teacher || "").trim())
      errors.course = "Add the course or the teacher's name so your " +
        "opener sounds like you.";
    return errors;
  }

  /* v1.34 Grade Rescue Plan: honest math plus a calm week-by-week
     plan for a student who is behind. Pure deterministic logic —
     no model, no backend, and never a promised grade: the sheet
     shows what average the remaining work needs, whether that is
     secured, reachable, or out of reach, and the next steps either
     way. Saved sheets stay on the device (app.js, bounded 20). */
  var GRADE_RESCUE_MAX_TOPICS = 5;
  var GRADE_RESCUE_MAX_DAYS = 84; /* 12 weeks — beyond that it is a
                                     semester plan, not a rescue */
  function gradeRescueTopics(raw) {
    var seen = {}, out = [];
    (Array.isArray(raw) ? raw : []).forEach(function (t) {
      var name = String((t && typeof t === "object" ? t.topic : t) || "")
        .trim().slice(0, 80);
      var key = norm(name);
      if (!name || seen[key]) return;
      seen[key] = 1;
      out.push(name);
    });
    return out.slice(0, GRADE_RESCUE_MAX_TOPICS);
  }
  function gradeRescueDays(input) {
    var days = Number(input.daysLeft);
    if (!(days > 0) && Number(input.weeksLeft) > 0)
      days = Number(input.weeksLeft) * 7;
    if (!(days > 0)) return null;
    return Math.max(1, Math.min(GRADE_RESCUE_MAX_DAYS,
                                Math.round(days)));
  }
  function validateGradeRescueInput(input) {
    input = input || {};
    var errors = {};
    if (!String(input.course || "").trim())
      errors.course = "Add the course name so the sheet is yours.";
    var earned = Number(input.earned), possible = Number(input.possible);
    var remaining = Number(input.remainingPoints);
    var target = Number(input.targetPercent);
    if (!(possible > 0) || !(earned >= 0) || earned > possible * 1.1)
      errors.standing = "Add the points you have earned and the " +
        "points possible so far (check the points you entered).";
    if (!(remaining >= 0) || input.remainingPoints === "" ||
        input.remainingPoints == null)
      errors.remaining = "Add the points still to come — 0 if " +
        "nothing is left to grade.";
    if (!(target > 0 && target <= 100))
      errors.target = "Pick a target percent between 1 and 100.";
    if (gradeRescueDays(input) === null)
      errors.time = "Add how many days are left until the course ends.";
    return errors;
  }
  function gradeRescuePlan(input) {
    input = input || {};
    var errors = validateGradeRescueInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
               reason: errors.course || errors.standing ||
                 errors.remaining || errors.target || errors.time };
    var course = String(input.course).trim().slice(0, 80);
    var earned = Number(input.earned), possible = Number(input.possible);
    var remaining = Number(input.remainingPoints);
    var target = Number(input.targetPercent);
    var daysLeft = gradeRescueDays(input);
    var weeksLeft = Math.ceil(daysLeft / 7);
    var topics = gradeRescueTopics(input.weakTopics);
    var forecast = gradeForecast(earned, possible, remaining, target);
    if (!forecast.ok)
      return { ok: false, errors: {}, reason: forecast.reason };
    var state = forecast.state; /* secured | reachable |
                                   out_of_reach | missed */
    var total = possible + remaining;
    function pctOf(points) {
      return Math.round(1000 * points / total) / 10;
    }
    var bestReachable = remaining > 0 ? pctOf(earned + remaining)
                                      : forecast.finalPercent;
    var strongFinish = remaining > 0
      ? pctOf(earned + 0.85 * remaining) : forecast.finalPercent;
    var currentPercent = forecast.currentPercent != null
      ? forecast.currentPercent
      : Math.round(1000 * earned / possible) / 10;

    var headline, mathLines = [], reframe = [];
    mathLines.push("So far: " + earned + " of " + possible +
      " points (" + currentPercent + "%).");
    if (state === "secured" && remaining > 0) {
      headline = "Your " + target + "% target in " + course +
        " is already secured by the points you have.";
      mathLines.push("Even with no more points, you finish at " +
        pctOf(earned) + "%. The remaining " + remaining +
        " points can only add to that — up to " + bestReachable + "%.");
      reframe = [
        "Keep showing up and hand everything in; secured is not " +
          "the same as finished.",
        "Use the freed pressure to protect your other courses.",
        "If you want a higher target, run this sheet again with " +
          "the new number and see what it asks of you."];
    } else if (state === "secured") {
      headline = course + " is done at " + forecast.finalPercent +
        "% — at or above your " + target + "% target.";
      mathLines.push("No points remain to be graded.");
      reframe = ["Nothing to rescue here. Take the win, and put " +
        "the time into the courses still in play."];
    } else if (state === "reachable") {
      headline = target + "% in " + course + " is still reachable — " +
        "it asks for about " + forecast.neededPercent +
        "% on the work that remains.";
      mathLines.push("You need about " +
        Math.ceil(target / 100 * total - earned) + " of the " +
        remaining + " remaining points.");
      mathLines.push("A strong finish (85% on what remains) lands " +
        "near " + strongFinish + "%; a perfect finish lands at " +
        bestReachable + "%.");
      if (forecast.neededPercent >= 90)
        mathLines.push("That is a high average to hold. It is " +
          "possible on paper, so treat every remaining item as " +
          "counting — and talk to your instructor early, not late.");
      reframe = [
        "One course, one average to aim at, " + daysLeft +
          " days to work in. Small steady sessions beat one " +
          "desperate night.",
        "Protect the easy points first: hand everything in, on " +
          "time, even when it is not perfect."];
    } else if (state === "out_of_reach") {
      headline = target + "% in " + course + " is out of reach " +
        "this term — the remaining points cannot carry it, " +
        "even at 100%.";
      mathLines.push("It would take about " +
        forecast.neededPercent + "% on the remaining work, " +
        "which is more than full marks.");
      mathLines.push("The best finish still open is " +
        bestReachable + "%; a strong finish (85% on what " +
        "remains) lands near " + strongFinish + "%.");
      reframe = [
        "Aim at the best finish still open (" + bestReachable +
          "%) — every point you still earn counts for your " +
          "record and for what you actually learn.",
        "Protect your other courses: do not let one hard term " +
          "in " + course + " pull down classes you can still win.",
        "Talk to your instructor or advisor soon — ask what " +
          "options exist (incomplete, retake, withdrawal " +
          "deadlines) before those doors close. Office-Hours " +
          "Prep can help you plan that talk."];
    } else { /* missed: nothing remains and target not met */
      headline = course + " ended at " + forecast.finalPercent +
        "%, below your " + target + "% target, and no points " +
        "remain to change it.";
      mathLines.push("No points remain to be graded.");
      reframe = [
        "One course result is not your whole record. Protect " +
          "your other courses first.",
        "Talk to your advisor about retake or grade-replacement " +
          "options and their deadlines, while choices are open.",
        "Write down what went wrong while it is fresh — that " +
          "note is the start of the next attempt, not a verdict."];
    }

    /* Week-by-week plan: weakest topic first, interleaved so no
       week is one topic only, the weakest revisited briefly every
       week, and the final stretch kept light (review, not new
       material). No topics named: work from marked work instead —
       never invent topics for the student. */
    var weeks = [];
    if (state !== "missed" && remaining > 0) {
      for (var w = 0; w < weeksLeft; w++) {
        var last = w === weeksLeft - 1;
        var focus, sessions;
        if (topics.length) {
          focus = topics[w % topics.length];
          var second = topics[(w + 1) % topics.length];
          sessions = [
            "Learn " + focus + " properly: one worked example, " +
              "then problems on your own until the steps feel plain.",
            (second === focus
              ? "Mixed practice on " + focus +
                " — old questions, timed, then check every mistake."
              : "Interleave " + second + " so it stays warm " +
                "while " + focus + " gets the main effort."),
            (w === 0
              ? "Short revisit of " + topics[0] +
                " at the end of the week — say it back in your " +
                "own words."
              : "Short revisit of " + topics[0] +
                " (your weakest) — a few questions, not a marathon.")
          ];
        } else {
          focus = w === 0 ? "Find where the marks went"
                          : "Practice what lost marks";
          sessions = [
            "Go through your marked work and list the topics " +
              "that lost the most points — weakest first.",
            "Practice questions on the weakest topic, timed, " +
              "then check every mistake the same day.",
            "Redo one old question from scratch without notes."];
        }
        if (last) {
          focus = "Light finish — review only";
          sessions = [
            "No new topics in the final days. Redo questions " +
              "you already know how to start.",
            "One calm pass over your mistake list, then stop.",
            "Sleep properly the night before anything graded — " +
              "a rested mind keeps points a tired one drops."];
        }
        weeks.push({ week: w + 1,
          label: weeksLeft === 1 ? "This week" : "Week " + (w + 1),
          focus: focus, sessions: sessions, light: last });
      }
    }

    var checklist;
    if (state === "out_of_reach" || state === "missed") {
      checklist = [
        "Book the instructor or advisor talk this week — options " +
          "have deadlines",
        "List what is still graded in " + course +
          " and hand every item in",
        "Check your other courses: which one needs protection " +
          "most this week?",
        topics.length
          ? "One short session on " + topics[0] +
            " — understanding still counts, even now"
          : "One short review of your marked work — understanding " +
            "still counts, even now",
        "Tell one person you trust how this term is going"];
    } else if (state === "secured") {
      checklist = [
        "Confirm what is still graded in " + course +
          " and hand it all in",
        "Give the saved hours to the course that needs them most",
        "Thank the people who helped you get here"];
    } else {
      checklist = [
        "Write the needed average (" + forecast.neededPercent +
          "%) where you plan your week",
        topics.length
          ? "First session on " + topics[0] +
            " — your weakest topic goes first"
          : "List your weakest topics from marked work, weakest first",
        "Put three study sessions in your calendar before the " +
          "week fills up",
        "Hand in everything due this week, even if imperfect",
        "Ask one question — in a study room, to a tutor, or at " +
          "office hours — before you get stuck alone"];
    }

    var linksByState = {
      reachable: [
        { label: "Study rooms for this course", route: "rooms" },
        { label: "Practice questions", route: "questions" },
        { label: "Find a tutor", route: "tutors" },
        { label: "Office-Hours Prep", route: "office-hours" },
        { label: "Focus timer and planner", route: "focus" }],
      out_of_reach: [
        { label: "Office-Hours Prep — plan the talk",
          route: "office-hours" },
        { label: "Focus timer and planner", route: "focus" },
        { label: "Study rooms for this course", route: "rooms" },
        { label: "Find a tutor", route: "tutors" }],
      missed: [
        { label: "Office-Hours Prep — plan the talk",
          route: "office-hours" },
        { label: "Focus timer and planner", route: "focus" }],
      secured: [
        { label: "Focus timer and planner", route: "focus" },
        { label: "Practice questions", route: "questions" },
        { label: "Study rooms for this course", route: "rooms" }]
    };

    return {
      ok: true, course: course, state: state,
      targetPercent: target, currentPercent: currentPercent,
      neededPercent: forecast.neededPercent,
      finalPercent: forecast.finalPercent != null
        ? forecast.finalPercent : null,
      bestReachablePercent: bestReachable,
      strongFinishPercent: strongFinish,
      earned: earned, possible: possible, remainingPoints: remaining,
      daysLeft: daysLeft, weeksLeft: weeksLeft, topics: topics,
      headline: headline, mathLines: mathLines, reframe: reframe,
      weeks: weeks, checklist: checklist,
      links: linksByState[state].slice(),
      note: "This sheet shows the math and a steady plan. No " +
        "plan decides a grade — your work, and your instructor's " +
        "marking, do. Numbers use the points you entered; check " +
        "them against your syllabus."
    };
  }

  /* v1.35 Summer Bridge: deposit-to-move-in anti-melt companion.
     Pure deterministic logic — no model, no backend, no invented
     facts about the named college, and no new contact surface:
     belonging steps point only at the existing buddies/circles
     surfaces. The sheet orders the steps students quietly miss
     (aid verification, holds, housing, orientation, health
     records, billing, placement, move-in) into Now / Next /
     Before move-in / First week, each with why it matters and
     what done looks like. Saved plans stay on the device
     (app.js, bounded 20). */
  var SUMMER_BRIDGE_AID_STATUSES = ["not_started", "pending",
                                    "verified", "unsure"];
  var SUMMER_BRIDGE_MAX_WEEKS = 52;
  function summerBridgeAidStatus(raw) {
    var v = norm(raw).replace(/[\s-]+/g, "_");
    if (!v) return "unsure";
    return SUMMER_BRIDGE_AID_STATUSES.indexOf(v) !== -1 ? v : null;
  }
  /* Weeks left from weeksLeft, or from startDate against `today`
     (Date or ISO string; defaults to now, like daysUntil).
     Returns {weeksLeft, daysLeft, startDate} or null. */
  function summerBridgeTiming(input, today) {
    var start = String(input.startDate || "").trim();
    if (start) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return null;
      var days = daysUntil(start, today);
      if (!isFinite(days)) return null;
      return { weeksLeft: Math.ceil(days / 7), daysLeft: days,
               startDate: start };
    }
    var weeks = Number(input.weeksLeft);
    if (input.weeksLeft !== "" && input.weeksLeft != null &&
        isFinite(weeks))
      return { weeksLeft: Math.round(weeks),
               daysLeft: Math.round(weeks) * 7, startDate: null };
    return null;
  }
  function validateSummerBridgeInput(input, today) {
    input = input || {};
    var errors = {};
    if (!String(input.college || "").trim())
      errors.college = "Add the college you deposited at so the " +
        "checklist is yours.";
    var timing = summerBridgeTiming(input, today);
    if (!timing)
      errors.start = "Add your start date, or how many weeks " +
        "are left until classes start.";
    else if (timing.daysLeft < 0)
      errors.start = "That start date has passed — check the " +
        "date, or enter 0 weeks if you start now.";
    else if (timing.weeksLeft > SUMMER_BRIDGE_MAX_WEEKS)
      errors.start = "That start is over a year away. Summer " +
        "Bridge covers the deposit-to-move-in stretch — come " +
        "back when you are inside a year.";
    if (summerBridgeAidStatus(input.aidStatus) === null)
      errors.aid = "Pick where your financial aid stands: not " +
        "started, pending, verified, or not sure.";
    return errors;
  }
  function summerBridgePlan(input, today) {
    input = input || {};
    var errors = validateSummerBridgeInput(input, today);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
               reason: errors.college || errors.start || errors.aid };
    var college = String(input.college).trim().slice(0, 80);
    var timing = summerBridgeTiming(input, today);
    var weeksLeft = Math.max(0, timing.weeksLeft);
    var aidStatus = summerBridgeAidStatus(input.aidStatus);
    var firstGen = !!input.firstGen;
    var international = !!input.international;
    var livingAtHome = !!input.livingAtHome;

    var urgency, nudge;
    if (weeksLeft === 0) {
      urgency = "move_in";
      nudge = "You start now. Check holds and billing today, " +
        "then use the First week list — one day at a time.";
    } else if (weeksLeft <= 3) {
      urgency = "close";
      nudge = "Close now — holds, aid, and billing first. " +
        "Anything with a college deadline beats anything else.";
    } else if (weeksLeft <= 7) {
      urgency = "steady";
      nudge = "A steady pace wins: about two items a week " +
        "clears this list before move-in week.";
    } else {
      urgency = "early";
      nudge = "You have time — one item a week is plenty. " +
        "Early is calm: aid and housing deadlines reward it.";
    }
    var headline = weeksLeft === 0
      ? "Starting at " + college + " now — here is your first week."
      : "Deposited at " + college + " — about " + weeksLeft +
        (weeksLeft === 1 ? " week" : " weeks") +
        " to move-in. Here is the calm way through.";

    function item(id, title, why, doneWhen) {
      return { id: id, title: title, why: why, doneWhen: doneWhen };
    }
    var aidItem = {
      not_started: item("aid-verification",
        "Open your aid portal and check for verification",
        "Many students are picked for verification and never " +
          "see the request; unpaid aid is the top melt cause.",
        "You can sign in to the aid portal and no form is " +
          "waiting on you."),
      unsure: item("aid-verification",
        "Open your aid portal and check for verification",
        "Not sure is normal — the portal knows. A missed " +
          "verification form can hold up all of your aid.",
        "You can sign in to the aid portal and no form is " +
          "waiting on you."),
      pending: item("aid-verification",
        "Chase your pending aid verification",
        "Aid stays an estimate until verification clears, " +
          "and the first bill will not wait for it.",
        "The portal shows verification complete, or you know " +
          "the one document still missing and its deadline."),
      verified: item("aid-verification",
        "Save your final aid letter",
        "Verified aid can still change if your enrollment or " +
          "housing changes; the letter is your proof.",
        "The final letter is saved somewhere you can find it, " +
          "and you know what would change it.")
    }[aidStatus];

    var nowItems = [
      item("portal-email",
        "Sign in to the student portal and college email",
        "Deadlines, holds, and bills hide there — not in " +
          "your personal inbox.",
        "You can sign in without help and have checked the " +
          "college email once."),
      aidItem,
      item("holds",
        "Check for holds on your account",
        "A hold can block class registration, housing, or " +
          "your bill — and most holds are small fixes.",
        "The portal shows no holds, or you know who owns " +
          "each hold and what clears it.")
    ];
    if (international)
      nowItems.push(item("visa-documents",
        "Confirm your visa and arrival documents",
        "International arrival has fixed steps and dates; " +
          "late paper can mean a late start.",
        "Your documents are in order and you know where and " +
          "when to report on arrival."));
    if (firstGen)
      nowItems.push(item("support-office",
        "Find the first-generation / student support office",
        "You do not have to decode college alone — this " +
          "office exists for exactly your questions.",
        "You know the office name and have one question " +
          "ready to ask them."));

    var nextItems = [
      livingAtHome
        ? item("commute-plan",
            "Plan your commute and meal decision",
            "Living at home saves money and still needs a " +
              "plan: travel time, parking or transit, food.",
            "You know how you travel there, what it costs, " +
              "and whether a meal plan makes sense.")
        : item("housing",
            "Finish housing and meal plan choices",
            "Housing fills in deposit order at many colleges; " +
              "late choices mean fewer options.",
            "Housing application and deposit are in, and your " +
              "meal plan choice is recorded."),
      item("orientation",
        "Sign up for orientation",
        "Orientation is where advising, ID cards, and first " +
          "friends usually happen.",
        "Your orientation date is booked and on your calendar."),
      item("placement-advising",
        "Do placement steps and meet advising",
        "Placement decides your first math, writing, or " +
          "language class — guessing costs a semester.",
        "Placement is done or booked, and you know how " +
          "first classes get picked."),
      item("health-records",
        "Send health and immunization records",
        "Missing records can block registration or move-in " +
          "at the last minute.",
        "The health portal shows your records received, and " +
          "you have decided on student health insurance."),
      item("final-transcript",
        "Send your final transcript",
        "Colleges confirm your deposit with final grades; " +
          "a missing transcript can freeze everything.",
        "Your school confirms the final transcript was sent.")
    ];

    var beforeItems = [
      item("billing",
        "Read the first bill and pick a payment path",
        "The first bill surprises more families than any " +
          "other step — read it before the due date.",
        "You know the amount, the due date, and whether a " +
          "payment plan is set up."),
      livingAtHome
        ? item("commute-trial",
            "Do one trial run to campus",
            "First-day travel stress is avoidable: time the " +
              "real trip once, at the real hour.",
            "You have travelled the route once and know your " +
              "leave-home time.")
        : item("move-in-slot",
            "Book your move-in slot and pack light",
            "Move-in day runs on slots and small rooms; " +
              "packing light is a gift to future you.",
            "Your slot is booked and you know what the room " +
              "already provides."),
      item("id-card",
        "Sort your student ID card",
        "The ID opens doors, dining, and the library from " +
          "day one.",
        "Your photo is uploaded or you know where to get " +
          "the card in person."),
      item("pre-arrival-circle",
        "Say hello in a circle you already belong to",
        "One familiar name before arrival makes the first " +
          "week smaller. Existing buddies and circles only — " +
          "this page adds no new way to contact anyone.",
        "You have looked at your existing buddies or circles " +
          "here, or decided to wait until you arrive.")
    ];
    if (international)
      beforeItems.push(item("arrival-plan",
        "Plan arrival day end to end",
        "Jet lag plus paperwork is a hard first day; a " +
          "written plan keeps it simple.",
        "Travel, first-night sleep, and the reporting " +
          "office visit are written down in order."));

    var firstWeekItems = [
      item("find-classes",
        "Walk to every classroom once",
        "Finding rooms calmly beats sprinting on day one.",
        "You can reach each class without your phone."),
      item("advisor-hello",
        "Introduce yourself to your advisor",
        "Advisors help students they know; a short hello " +
          "now pays off all year.",
        "You have visited or booked a first advising chat."),
      item("one-circle",
        "Join one circle or buddy match here",
        "Belonging is built in small rooms: one study " +
          "circle beats ten follows.",
        "You are in one existing circle or buddy match, " +
          "with the same safety rules as always."),
      item("recheck-money",
        "Recheck holds and billing once more",
        "New holds and charges can appear after classes " +
          "start; catching them early is cheap.",
        "Portal shows no new holds and the bill matches " +
          "what you expected."),
      item("sleep-routine",
        "Set a sleep and study routine",
        "The first weeks set the pattern the term follows.",
        "You have a wake time, a study place, and one " +
          "weekly check-in with yourself.")
    ];

    var phases = [
      { id: "now", label: "Now", when: "This week",
        items: nowItems },
      { id: "next", label: "Next",
        when: weeksLeft > 7 ? "The coming weeks"
              : "As soon as Now is clear",
        items: nextItems },
      { id: "before-move-in",
        label: livingAtHome ? "Before classes start"
                            : "Before move-in",
        when: weeksLeft === 0 ? "Today, if not done"
              : "The last two weeks",
        items: beforeItems },
      { id: "first-week", label: "First week",
        when: "Once classes start", items: firstWeekItems }
    ];
    var focusPhaseId = weeksLeft === 0 ? "first-week"
      : weeksLeft <= 2 ? "before-move-in" : "now";
    var focus = phases.filter(function (p) {
      return p.id === focusPhaseId; })[0];
    var checklist = focus.items.slice(0, 4).map(function (i) {
      return i.title; });

    return {
      ok: true, college: college,
      weeksLeft: weeksLeft, daysLeft: timing.daysLeft,
      startDate: timing.startDate,
      aidStatus: aidStatus, firstGen: firstGen,
      international: international, livingAtHome: livingAtHome,
      urgency: urgency, headline: headline, nudge: nudge,
      phases: phases, focusPhaseId: focusPhaseId,
      checklist: checklist,
      links: [
        { label: "Your existing buddies", route: "buddies" },
        { label: "Your existing circles", route: "circles" },
        { label: "Scholarships & admissions extras",
          route: "admissions" },
        { label: "Application center", route: "apply" },
        { label: "Wellbeing & support", route: "wellbeing" }],
      note: "This checklist is a calm order for common steps. " +
        "There is no guarantee in it: " + college + " sets " +
        "the real deadlines, amounts, and requirements, and " +
        "its portal and letters are the source of truth. " +
        "Nothing here is sent anywhere, and this page adds " +
        "no new way to contact anyone."
    };
  }

  /* v1.36 Major Fit Validator: should I switch majors, honestly.
     Pure deterministic logic — no model, no backend, no invented
     facts. Salary figures are only ever what the student typed,
     labelled as entered by the student with a source to verify,
     and never enough on their own to drive the verdict. The
     verdict band is a thinking aid, never a promise; the college
     degree audit and advisor are the source of truth for what
     actually counts. Talking to students in the alternative
     major goes through the existing circles/buddies surfaces —
     this page adds no new contact surface. Saved plans stay on
     the device (app.js, bounded 20). */
  var MAJOR_FIT_VERDICTS = ["stay_and_deepen", "test_before_switching",
                            "switch_looks_worth_it", "not_enough_signal"];
  var MAJOR_FIT_TASTE = ["yes", "no", "unsure"];
  function majorFitNum(raw) {
    if (raw === "" || raw == null) return null;
    var n = Number(raw);
    return isFinite(n) ? n : NaN;
  }
  function majorFitTaste(raw) {
    var v = norm(raw);
    if (!v) return null;
    return MAJOR_FIT_TASTE.indexOf(v) !== -1 ? v : undefined;
  }
  function validateMajorFitInput(input) {
    input = input || {};
    var errors = {};
    var current = String(input.currentMajor || "").trim();
    var alternative = String(input.alternativeMajor || "").trim();
    if (!current)
      errors.currentMajor = "Add your current major so the " +
        "sheet is about your real choice.";
    else if (alternative &&
             norm(current) === norm(alternative))
      errors.alternativeMajor = "That is the same major on " +
        "both sides — add a different alternative, or leave " +
        "it blank to check the fit of staying.";
    var completed = majorFitNum(input.creditsCompleted);
    if (completed === null || isNaN(completed))
      errors.creditsCompleted = "Add the credits you have " +
        "completed so far (0 is fine if you are starting).";
    else if (completed < 0)
      errors.creditsCompleted = "Credits completed cannot " +
        "be negative.";
    else if (completed > 200)
      errors.creditsCompleted = "That is more credits than " +
        "a degree holds — check the number against your " +
        "degree audit.";
    var counting = majorFitNum(input.creditsCounting);
    if (isNaN(counting))
      errors.creditsCounting = "Credits that would count " +
        "must be a number, or left blank if you do not know yet.";
    else if (counting !== null && counting < 0)
      errors.creditsCounting = "Credits that would count " +
        "cannot be negative.";
    else if (counting !== null && completed !== null &&
             !isNaN(completed) && counting > completed)
      errors.creditsCounting = "More credits cannot count " +
        "toward the alternative than you have completed — " +
        "check both numbers against your degree audit.";
    var pace = majorFitNum(input.creditsPerSemester);
    if (pace === null || isNaN(pace))
      errors.creditsPerSemester = "Add how many credits you " +
        "usually take per semester.";
    else if (pace <= 0)
      errors.creditsPerSemester = "Credits per semester must " +
        "be at least 1 — at a pace of 0 no switch ever finishes.";
    else if (pace > 30)
      errors.creditsPerSemester = "That pace is above a full " +
        "load at almost every college — check the number.";
    var left = majorFitNum(input.semestersLeft);
    if (isNaN(left))
      errors.semestersLeft = "Semesters left must be a " +
        "number, or left blank if you have no target yet.";
    else if (left !== null && (left < 0 || left > 16))
      errors.semestersLeft = "Semesters left should be " +
        "between 0 and 16 — check the number.";
    ["interestCurrent", "energyCurrent",
     "interestAlternative", "energyAlternative"].forEach(function (k) {
      var v = majorFitNum(input[k]);
      if (isNaN(v) || (v !== null && (v < 1 || v > 5)))
        errors[k] = "Rate this from 1 to 5, or leave it blank.";
    });
    ["likedCoreCourses", "wouldTakeMore",
     "curiousAlternative"].forEach(function (k) {
      if (majorFitTaste(input[k]) === undefined)
        errors[k] = "Pick yes, no, or not sure.";
    });
    ["salaryCurrent", "salaryAlternative"].forEach(function (k) {
      var v = majorFitNum(input[k]);
      if (isNaN(v) || (v !== null && v < 0))
        errors[k] = "Enter a salary figure you found, or " +
          "leave it blank — this page never invents one.";
    });
    return errors;
  }
  function majorFitPlan(input) {
    input = input || {};
    var errors = validateMajorFitInput(input);
    if (Object.keys(errors).length) {
      var first = ["currentMajor", "alternativeMajor",
        "creditsCompleted", "creditsCounting",
        "creditsPerSemester", "semestersLeft", "interestCurrent",
        "energyCurrent", "interestAlternative",
        "energyAlternative", "likedCoreCourses", "wouldTakeMore",
        "curiousAlternative", "salaryCurrent",
        "salaryAlternative"].filter(function (k) {
          return errors[k]; })[0];
      return { ok: false, errors: errors, reason: errors[first] };
    }
    var current = String(input.currentMajor).trim().slice(0, 80);
    var alternative =
      String(input.alternativeMajor || "").trim().slice(0, 80) || null;
    var completed = majorFitNum(input.creditsCompleted);
    var counting = majorFitNum(input.creditsCounting);
    var pace = majorFitNum(input.creditsPerSemester);
    var semestersLeft = majorFitNum(input.semestersLeft);
    var interestCurrent = majorFitNum(input.interestCurrent);
    var energyCurrent = majorFitNum(input.energyCurrent);
    var interestAlternative = majorFitNum(input.interestAlternative);
    var energyAlternative = majorFitNum(input.energyAlternative);
    var likedCore = majorFitTaste(input.likedCoreCourses);
    var wouldTakeMore = majorFitTaste(input.wouldTakeMore);
    var curiousAlternative = majorFitTaste(input.curiousAlternative);
    var salaryCurrent = majorFitNum(input.salaryCurrent);
    var salaryAlternative = majorFitNum(input.salaryAlternative);
    var reason = String(input.reason || "").trim().slice(0, 240) || null;

    /* Switch-cost math: only from entered numbers. Unknown
       counting credits stay unknown — a range, never a guess. */
    var creditsLost = counting === null ? null : completed - counting;
    function extraAt(p) {
      return creditsLost === null ? null
        : creditsLost === 0 ? 0 : Math.ceil(creditsLost / p);
    }
    var extraSemesters = extraAt(pace);
    var extraRange = creditsLost === null ? null : {
      low: extraAt(Math.min(30, pace * 1.25)),
      high: extraAt(Math.max(1, pace * 0.75))
    };
    var switchCost = {
      creditsCompleted: completed,
      creditsCounting: counting,
      creditsLost: creditsLost,
      creditsPerSemester: pace,
      extraSemesters: extraSemesters,
      extraRange: extraRange,
      semestersLeft: semestersLeft,
      extendsBeyondTarget: (extraSemesters !== null &&
        semestersLeft !== null) ? extraSemesters > semestersLeft
        : null,
      summary: creditsLost === null
        ? "You have completed " + completed + " credits. How " +
          "many would count toward " +
          (alternative || "another major") + " is unknown yet, " +
          "so the cost of switching could be anywhere from 0 " +
          "to " + completed + " credits — the degree audit " +
          "settles it."
        : creditsLost === 0
          ? "All " + completed + " completed credits would " +
            "count — on the numbers you entered, switching " +
            "costs no credits and no extra semesters."
          : "Switching would leave " + creditsLost + " of your " +
            completed + " credits not counting. At " + pace +
            " credits a semester that is about " +
            extraSemesters + " extra semester" +
            (extraSemesters === 1 ? "" : "s") + " to replace " +
            "them (roughly " + extraRange.low + "–" +
            extraRange.high + " if your pace runs faster or " +
            "slower). Sequencing and prerequisites can add " +
            "more — the degree audit is the source of truth."
    };

    /* Fit signals, stated plainly with the numbers behind them. */
    var signals = [];
    var interestGap = (interestCurrent !== null &&
      interestAlternative !== null)
      ? interestAlternative - interestCurrent : null;
    var energyGap = (energyCurrent !== null &&
      energyAlternative !== null)
      ? energyAlternative - energyCurrent : null;
    if (interestGap !== null)
      signals.push({ id: "interest-gap",
        label: "Interest gap",
        detail: "You rated interest " + interestCurrent +
          "/5 in " + current + " and " + interestAlternative +
          "/5 in " + (alternative || "the alternative") +
          " — a gap of " + (interestGap > 0 ? "+" : "") +
          interestGap + "." });
    if (energyGap !== null)
      signals.push({ id: "energy-gap", label: "Energy gap",
        detail: "Energy: " + energyCurrent + "/5 now, " +
          energyAlternative + "/5 for the alternative — a " +
          "gap of " + (energyGap > 0 ? "+" : "") + energyGap + "." });
    if (likedCore)
      signals.push({ id: "course-taste", label: "Course taste",
        detail: likedCore === "yes"
          ? "You liked the core courses of " + current +
            " — the daily work itself fits, not just the idea."
          : likedCore === "no"
            ? "You did not like the core courses of " + current +
              " — the daily work is the thing you would live " +
              "with, so this weighs more than the title."
            : "You are not sure about the core courses of " +
              current + " yet — that is a testable question." });
    if (wouldTakeMore)
      signals.push({ id: "would-take-more",
        label: "Would take more",
        detail: wouldTakeMore === "yes"
          ? "You would take more " + current + " courses even " +
            "if they were not required."
          : wouldTakeMore === "no"
            ? "You would not take more " + current + " courses " +
              "by choice."
            : "You are not sure you would take more " + current +
              " courses by choice." });
    if (curiousAlternative)
      signals.push({ id: "curious-alternative",
        label: "Curiosity about the alternative",
        detail: curiousAlternative === "yes"
          ? "The " + (alternative || "alternative") +
            " courses themselves pull you, not only the exit."
          : curiousAlternative === "no"
            ? "The alternative courses do not pull you yet — " +
              "leaving is clearer than arriving."
            : "You have not tasted the alternative courses " +
              "enough to know." });

    var salary = (salaryCurrent === null &&
                  salaryAlternative === null) ? null : {
      current: salaryCurrent, alternative: salaryAlternative,
      difference: (salaryCurrent !== null &&
                   salaryAlternative !== null)
        ? salaryAlternative - salaryCurrent : null,
      label: "Salary figures entered by you — not checked " +
        "here. Verify the source, the year, and whether it " +
        "is a starting or mid-career figure before it weighs " +
        "on the decision; salary alone never drives this " +
        "verdict."
    };

    /* Verdict band: a thinking aid, never a promise. Salary is
       deliberately not an input to the band. */
    var tasteNegative = likedCore === "no" || wouldTakeMore === "no";
    var tastePositive = likedCore === "yes" && wouldTakeMore !== "no";
    var verdictId, verdictWhy;
    if (!alternative || interestGap === null) {
      verdictId = "not_enough_signal";
      verdictWhy = !alternative
        ? "No alternative major named yet, so there is " +
          "nothing to weigh " + current + " against. Name " +
          "one candidate — even a rough one — and rate your " +
          "interest in both."
        : "Interest ratings for both majors are missing, so " +
          "the fit side of the sheet is blank. Rate both " +
          "honestly (1–5) and run it again.";
    } else if (interestGap <= 0 && (tastePositive ||
               interestCurrent >= 4)) {
      verdictId = "stay_and_deepen";
      verdictWhy = "Your interest in " + current + " is at " +
        "least as strong as in " + alternative +
        (tastePositive ? " and the core courses themselves " +
          "fit" : "") + ". Deepening — a minor, a certificate, " +
        "research, or the " + alternative + " flavour inside " +
        current + " — likely beats paying the switch cost.";
    } else if (interestGap >= 2 && interestAlternative >= 4 &&
               tasteNegative && extraSemesters !== null &&
               extraSemesters <= 2) {
      verdictId = "switch_looks_worth_it";
      verdictWhy = "Interest pulls strongly toward " +
        alternative + " (+" + interestGap + "), the daily " +
        "work of " + current + " does not fit, and the credit " +
        "cost is bounded at about " + extraSemesters +
        " extra semester" + (extraSemesters === 1 ? "" : "s") +
        " on your numbers. Worth taking to an advisor as a " +
        "real plan — after the degree-audit check below.";
    } else {
      verdictId = "test_before_switching";
      verdictWhy = interestGap <= 0
        ? "Interest does not pull toward " + alternative +
          ", but something is making you look. Test the " +
          "alternative cheaply before paying any switch cost."
        : "Interest pulls toward " + alternative + " (+" +
          interestGap + "), but " +
          (extraSemesters === null
            ? "the credit cost is still unknown"
            : extraSemesters > 2
              ? "the credit cost is real (about " +
                extraSemesters + " extra semesters)"
              : "the course-taste signal is not settled yet") +
          ". A cheap test first turns a guess into evidence.";
    }
    var verdictLabels = {
      stay_and_deepen: "Stay and deepen",
      test_before_switching: "Test before switching",
      switch_looks_worth_it: "Switch looks worth it",
      not_enough_signal: "Not enough signal yet"
    };
    var verdict = { id: verdictId, label: verdictLabels[verdictId],
      why: verdictWhy,
      note: "A thinking aid from your own numbers — not a " +
        "decision and not a promise about either major." };

    var altName = alternative || "the alternative major";
    var checklist = [
      { id: "degree-audit", title: "Run the degree audit both ways",
        why: "Only the audit says which credits actually " +
          "count toward " + altName + " and what sequencing " +
          "adds. Bring both printouts to advising." },
      { id: "one-course", title: "Take one real " + altName +
          " course",
        why: "One core course (not the easiest elective) " +
          "tests the daily work before you pay the full " +
          "switch cost." },
      { id: "advisor-talk", title: "Talk to an advisor in both majors",
        why: "Advisors know the hidden gates: GPA cutoffs, " +
          "application windows, prerequisite chains, and aid " +
          "or graduation-timeline effects." },
      { id: "talk-to-students",
        title: "Talk to students already in " + altName,
        why: "Through the existing circles and buddies " +
          "surfaces here, or your college's own major " +
          "society — this page adds no new way to contact " +
          "anyone. Ask what the worst week looks like." },
      { id: "minor-path", title: "Price the minor / certificate path",
        why: "Keeping " + current + " and adding " + altName +
          " as a minor or certificate sometimes buys most of " +
          "the benefit at none of the credit cost." },
      { id: "timeline-money",
        title: "Check aid and graduation timeline effects",
        why: "Extra semesters can change aid, housing, visa " +
          "status, and loan totals. Confirm with the aid " +
          "office before deciding, not after." }
    ];
    var advisorQuestions = [
      "Which of my completed credits count toward " + altName +
        ", exactly — can we run the degree audit together?",
      "What prerequisite chains could add semesters beyond " +
        "the credit count?",
      "Is there a GPA cutoff, application window, or cap for " +
        "switching into " + altName + "?",
      "How would switching change my aid, graduation date, " +
        "and total cost?",
      "If I stay in " + current + ", what minor, certificate, " +
        "or course path gets me closest to " + altName + "?",
      "Which one " + altName + " course should I take next " +
        "term to test the fit honestly?"
    ];

    return {
      ok: true, currentMajor: current, alternativeMajor: alternative,
      reason: reason,
      headline: alternative
        ? current + " vs " + alternative + " — the credit " +
          "math and the fit signals, side by side."
        : "Checking the fit of " + current + " — name an " +
          "alternative to weigh it against.",
      switchCost: switchCost, signals: signals,
      interestGap: interestGap, energyGap: energyGap,
      verdict: verdict, salary: salary,
      checklist: checklist, advisorQuestions: advisorQuestions,
      links: [
        { label: "Majors", route: "majors" },
        { label: "Professions", route: "professions" },
        { label: "Career & future", route: "career" },
        { label: "Office-Hours Prep", route: "office-hours" },
        { label: "Academic Hub", route: "academic" }],
      note: "This sheet is a thinking aid built only from " +
        "numbers you entered. There is no guarantee in it: " +
        "your college degree audit and your advisor are the " +
        "source of truth for what counts, what it costs, and " +
        "what either major leads to. Salary figures, if any, " +
        "were entered by you and must be verified against " +
        "their source. Nothing here is sent anywhere, and " +
        "this page adds no new way to contact anyone."
    };
  }

  /* v1.37 Group-Project Team Planner: roles, milestones, and a
     fair team contract for a team the student already has.
     Pure deterministic logic — no model, no backend, no
     matching, no invented teammates or parts. Finding people
     stays on the existing buddies/circles/rooms surfaces; this
     page adds no new contact surface and no peer ratings.
     Saved plans stay on the device (app.js, bounded 20). */
  var GROUP_PROJECT_STRENGTHS = ["organizing", "research",
    "writing", "building", "presenting", "detail"];
  var GROUP_PROJECT_WORK_STYLES = ["steady", "front-loaded",
    "deadline-driven", "async-first"];
  var GROUP_PROJECT_MAX_PARTS = 6;
  function groupProjectDate(raw) {
    var s = String(raw || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var d = new Date(s + "T00:00:00Z");
    return isNaN(d.getTime()) ||
      d.toISOString().slice(0, 10) !== s ? null : d;
  }
  function groupProjectIso(d) { return d.toISOString().slice(0, 10); }
  function groupProjectAddDays(d, n) {
    return new Date(d.getTime() + n * 86400000);
  }
  function groupProjectParts(raw) {
    var lines = Array.isArray(raw) ? raw
      : String(raw || "").split(/\r?\n/);
    return lines.map(function (p) {
      return String(p || "").trim().slice(0, 80);
    }).filter(function (p) { return p; });
  }
  function validateGroupProjectInput(input) {
    input = input || {};
    var errors = {};
    if (!String(input.projectName || "").trim())
      errors.projectName = "Add the course or project name so " +
        "the plan is about your real project.";
    var team = input.teamSize === "" || input.teamSize == null
      ? null : Number(input.teamSize);
    if (team === null || !isFinite(team) ||
        Math.floor(team) !== team || team < 2 || team > 6)
      errors.teamSize = "Team size must be a whole number " +
        "from 2 to 6 — this planner sizes roles to the team " +
        "you actually have.";
    var today = input.today ? groupProjectDate(input.today) : null;
    if (input.today && !today)
      errors.today = "Today must be a real date (YYYY-MM-DD).";
    var due = input.dueDate ? groupProjectDate(input.dueDate) : null;
    if (input.dueDate && !due)
      errors.dueDate = "Due date must be a real date " +
        "(YYYY-MM-DD), or leave it blank and enter days left.";
    var days = input.daysLeft === "" || input.daysLeft == null
      ? null : Number(input.daysLeft);
    if (days !== null && (!isFinite(days) ||
        Math.floor(days) !== days || days < 0 || days > 365))
      errors.daysLeft = "Days left must be a whole number " +
        "from 0 to 365.";
    if (!due && days === null && !errors.dueDate &&
        !errors.daysLeft)
      errors.daysLeft = "Add the due date, or how many days " +
        "are left — milestones are planned backwards from it.";
    if (due && today && due.getTime() < today.getTime())
      errors.dueDate = "That due date has already passed — " +
        "check the date against your syllabus.";
    var strengths = input.strengths || [];
    if (!Array.isArray(strengths) || strengths.some(function (s) {
          return GROUP_PROJECT_STRENGTHS.indexOf(norm(s)) === -1;
        }))
      errors.strengths = "Pick strengths from the list, or " +
        "leave them blank and decide roles at kickoff.";
    if (input.workStyle &&
        GROUP_PROJECT_WORK_STYLES.indexOf(norm(input.workStyle)) === -1)
      errors.workStyle = "Pick a work style from the list, or " +
        "leave it blank.";
    var parts = groupProjectParts(input.parts);
    if (parts.length > GROUP_PROJECT_MAX_PARTS)
      errors.parts = "Keep it to at most " +
        GROUP_PROJECT_MAX_PARTS + " parts — merge the small " +
        "ones so every part has a clear owner.";
    return errors;
  }
  function groupProjectPlan(input) {
    input = input || {};
    var errors = validateGroupProjectInput(input);
    if (Object.keys(errors).length) {
      var first = ["projectName", "teamSize", "dueDate",
        "daysLeft", "today", "strengths", "workStyle",
        "parts"].filter(function (k) { return errors[k]; })[0];
      return { ok: false, errors: errors, reason: errors[first] };
    }
    var projectName =
      String(input.projectName).trim().slice(0, 80);
    var teamSize = Number(input.teamSize);
    var today = input.today ? groupProjectDate(input.today)
      : groupProjectDate(groupProjectIso(new Date()));
    var due = input.dueDate ? groupProjectDate(input.dueDate)
      : groupProjectAddDays(today, Number(input.daysLeft));
    var daysLeft = Math.round(
      (due.getTime() - today.getTime()) / 86400000);
    var strengths = (input.strengths || []).map(norm)
      .filter(function (s, i, a) { return a.indexOf(s) === i; });
    var workStyle = norm(input.workStyle) || null;
    var parts = groupProjectParts(input.parts);

    /* Four core functions, combined or split to fit the real
       team exactly — one slot per person, no invented names. */
    var FUNCTIONS = {
      coordinator: { title: "Coordinator",
        owns: "The plan itself: milestones, meeting times, " +
          "the shared doc, and asking the instructor early " +
          "when something is unclear.",
        firstTask: "Book the kickoff and put every milestone " +
          "date in the shared doc.",
        checkIn: "Are we on the milestone dates, and who is " +
          "blocked?" },
      researcher: { title: "Researcher",
        owns: "Sources and evidence: finding, checking, and " +
          "citing what the project stands on.",
        firstTask: "List the sources each part needs and flag " +
          "anything you cannot find.",
        checkIn: "Which claims still need a source?" },
      writer: { title: "Writer",
        owns: "The words: outline, draft text, and one voice " +
          "across sections written by different people.",
        firstTask: "Draft the outline headings before anyone " +
          "writes full sections.",
        checkIn: "Which section is thinnest right now?" },
      builder: { title: "Builder",
        owns: "The made thing: slides, code, model, data, or " +
          "figures — whatever the project hands in.",
        firstTask: "Set up the shared file or template everyone " +
          "will build in.",
        checkIn: "Does the built piece match the outline?" },
      writerBuilder: { title: "Writer / Builder",
        owns: "Making the thing: draft text and the slides, " +
          "code, model, or figures that carry it.",
        firstTask: "Set up the shared doc and draft the " +
          "outline headings.",
        checkIn: "What is made, and what is still only planned?" },
      reviewer: { title: "Reviewer",
        owns: "Fresh eyes: checking against the rubric, " +
          "catching gaps, and proofing before submission.",
        firstTask: "Turn the rubric or brief into a checklist " +
          "the team reviews against.",
        checkIn: "What would lose marks if we submitted today?" },
      presenter: { title: "Presenter",
        owns: "The telling: presentation or demo flow, timing, " +
          "and rehearsing who says what.",
        firstTask: "Sketch the presentation flow from the " +
          "outline, even before the draft exists.",
        checkIn: "Can we say the main point in one minute?" },
      reviewerPresenter: { title: "Reviewer / Presenter",
        owns: "Fresh eyes and the telling: rubric check, " +
          "proofing, presentation flow, and timing.",
        firstTask: "Turn the rubric into a review checklist " +
          "and sketch the presentation flow.",
        checkIn: "What would lose marks, and can we say the " +
          "main point in one minute?" }
    };
    var SPLITS = {
      2: [["coordinator", "writerBuilder"],
          ["researcher", "reviewerPresenter"]],
      3: [["coordinator", "reviewer"],
          ["researcher"],
          ["writerBuilder", "presenter"]],
      4: [["coordinator"], ["researcher"], ["writerBuilder"],
          ["reviewerPresenter"]],
      5: [["coordinator"], ["researcher"], ["writer"],
          ["builder"], ["reviewerPresenter"]],
      6: [["coordinator"], ["researcher"], ["writer"],
          ["builder"], ["reviewer"], ["presenter"]]
    };
    var roles = SPLITS[teamSize].map(function (fns, i) {
      return {
        slot: i + 1,
        functions: fns.slice(),
        title: fns.map(function (f) {
          return FUNCTIONS[f].title; }).join(" + "),
        owns: fns.map(function (f) {
          return FUNCTIONS[f].owns; }).join(" "),
        firstTask: FUNCTIONS[fns[0]].firstTask,
        checkIn: FUNCTIONS[fns[0]].checkIn
      };
    });
    var roleNote = teamSize <= 3
      ? "With " + teamSize + " people, roles combine — the " +
        "split above covers all four jobs without inventing " +
        "teammates. Review each other's work, never only " +
        "your own."
      : teamSize >= 5
        ? "With " + teamSize + " people, writing/building" +
          (teamSize === 6 ? " and reviewing/presenting" : "") +
          " split into separate owners so nobody is a " +
          "passenger and nobody carries two big jobs."
        : "Four people, four jobs: one clear owner each. " +
          "Everyone still reviews someone else's part.";

    /* Strengths point at a starting role, not a life sentence. */
    var STRENGTH_ROLE = { organizing: "coordinator",
      research: "researcher", writing: "writer",
      building: "builder", presenting: "presenter",
      detail: "reviewer" };
    var STRENGTH_LABEL = { organizing: "Organizing",
      research: "Research", writing: "Writing",
      building: "Building", presenting: "Presenting",
      detail: "Detail and checking" };
    function roleForFunction(fn) {
      for (var i = 0; i < roles.length; i++) {
        var fns = roles[i].functions;
        if (fns.indexOf(fn) !== -1 ||
            (fn === "writer" && fns.indexOf("writerBuilder") !== -1) ||
            (fn === "builder" &&
             fns.indexOf("writerBuilder") !== -1) ||
            (fn === "reviewer" &&
             fns.indexOf("reviewerPresenter") !== -1) ||
            (fn === "presenter" &&
             fns.indexOf("reviewerPresenter") !== -1))
          return roles[i];
      }
      return roles[0];
    }
    var strengthGuidance = strengths.map(function (s) {
      var role = roleForFunction(STRENGTH_ROLE[s]);
      return { strength: s, label: STRENGTH_LABEL[s],
        suggestedRole: role.title, slot: role.slot,
        detail: "Your " + STRENGTH_LABEL[s].toLowerCase() +
          " strength points at " + role.title + " (person " +
          role.slot + " in the split). Offer it at kickoff — " +
          "a strength is a starting offer, not doing that " +
          "whole job alone; agree a backup who can step in." };
    });
    if (!strengthGuidance.length)
      strengthGuidance = [{ strength: null, label: "No strengths picked",
        suggestedRole: null, slot: null,
        detail: "No strengths picked yet — at kickoff, each " +
          "person names one job they would enjoy and one " +
          "they want to learn, then match roles to that. " +
          "Everyone leaves owning a visible piece." }];

    /* Entered parts get a starting owner and a different
       reviewer — a suggestion to confirm, not an assignment
       of real people. */
    var partAssignments = parts.map(function (part, i) {
      var owner = roles[i % roles.length];
      var reviewer = roles[(i + 1) % roles.length];
      return { part: part, suggestedOwner: owner.title,
        ownerSlot: owner.slot, reviewer: reviewer.title,
        reviewerSlot: reviewer.slot,
        doneWhen: "Done when the reviewer has read it " +
          "against the rubric and the owner has answered " +
          "their comments — not when the owner feels finished." };
    });

    /* Milestones backwards from the due date. */
    var tight = daysLeft <= 3;
    function offsetAt(frac) {
      return Math.min(daysLeft, Math.max(0,
        Math.round(frac * daysLeft)));
    }
    var milestoneDefs = [
      { id: "kickoff", title: "Kickoff — roles and contract",
        offset: 0,
        do: "Agree the role split, assign every part an owner " +
          "and a reviewer, and read the team contract out " +
          "loud. Fifteen honest minutes here saves the last " +
          "night." },
      { id: "outline", title: "Outline and sources agreed",
        offset: offsetAt(0.25),
        do: "Outline headings and the source list exist in the " +
          "shared doc. Anything nobody can find gets asked " +
          "about now, while the instructor can still help." },
      { id: "draft", title: "Full draft exists",
        offset: offsetAt(0.6),
        do: "Every part has a rough version in the shared " +
          "doc. Rough and present beats polished and missing: " +
          "the review step needs something to review." },
      { id: "review", title: "Review against the rubric",
        offset: offsetAt(0.8),
        do: "Reviewers check each part against the rubric or " +
          "brief, owners answer comments, and the team cuts " +
          "or fixes the weakest section first." },
      { id: "final", title: "Final-ready, with buffer",
        offset: daysLeft >= 7 ? daysLeft - 1 : daysLeft,
        do: daysLeft >= 7
          ? "Finished a day early on purpose: proof, format, " +
            "rehearse if presenting, and keep the due day " +
            "for surprises only."
          : "Finished and checked. With this little time " +
            "there is no buffer day — protect this date." },
      { id: "due", title: "Due — submit",
        offset: daysLeft,
        do: "Submit from the one shared final version, then " +
          "confirm the submission receipt together so nobody " +
          "wonders whether it went in." }
    ];
    var milestones = milestoneDefs.map(function (m) {
      return { id: m.id, title: m.title,
        offsetDays: m.offset,
        daysBeforeDue: daysLeft - m.offset,
        date: groupProjectIso(groupProjectAddDays(today, m.offset)),
        do: m.do };
    });

    var cadence = daysLeft > 14
      ? "Twice a week, 20 minutes: one to unblock, one to " +
        "review progress against the milestones."
      : daysLeft >= 7
        ? "Every two days, 15 minutes, plus the milestone " +
          "dates above as fixed check-ins."
        : "A short check-in every day until submission — " +
          "with " + daysLeft + " day" +
          (daysLeft === 1 ? "" : "s") + " left, silence is " +
          "the biggest risk.";
    var responseWindow = daysLeft >= 7 ? "24 hours" : "the same day";
    var contract = [
      { id: "response-time", title: "Response time",
        detail: "Everyone replies in the team chat within " +
          responseWindow + ", even if the reply is only " +
          "\"seen, working on it Friday\". A short reply " +
          "beats a perfect late one." },
      { id: "meeting-cadence", title: "Meeting cadence",
        detail: cadence + " The coordinator books them; " +
          "missing one means sending your update in writing " +
          "before it starts." },
      { id: "one-shared-version", title: "One shared version",
        detail: "One shared doc or folder is the project. " +
          "Work that lives only on someone's laptop does not " +
          "exist for the team — paste rough work in early." },
      { id: "decision-rule", title: "How decisions get made",
        detail: "Small calls: the part owner decides and " +
          "notes it. Big calls (scope, structure, cutting a " +
          "section): the whole team, coordinator breaks a " +
          "tie. Nobody rewrites another person's part " +
          "without telling them first." },
      { id: "silent-member", title: "If someone goes silent",
        detail: "Talk first, privately and kindly — ask if " +
          "they are okay and what is blocking them; life " +
          "happens. Then document the facts: agreed tasks " +
          "and dates, in writing, without blame. If it " +
          "continues, redistribute the work to protect the " +
          "deadline and tell the instructor early with the " +
          "facts and what the team already tried. Never " +
          "public ratings, call-outs, or shaming — private " +
          "and constructive, in that order." },
      { id: "credit", title: "Credit and fairness",
        detail: "Everyone's name and contribution are stated " +
          "honestly, including help received. If the brief " +
          "asks for individual contributions, write them " +
          "from the milestone record, not from memory or " +
          "frustration." }
    ];

    var checkInScript = [
      "Opening: \"Quick round — each person: done, doing, " +
        "blocked. Two minutes each, no apologising for " +
        "rough work.\"",
      "Status: \"Against our milestones, are we where the " +
        "plan says? Which part is thinnest right now?\"",
      "Blockers: \"What do you need from someone else here " +
        "to finish your part? Name it now, not the night " +
        "before.\"",
      "Quiet teammate, privately: \"Hey, I noticed we have " +
        "not heard from you on your part — are you okay? " +
        "What would make it doable: a smaller piece, more " +
        "time, or pairing up? We need a plan by tomorrow " +
        "so the team can adjust.\"",
      "Closing: \"Confirming out loud: who owns what, by " +
        "when, and who reviews it. I will paste that in " +
        "the shared doc now.\""
    ];

    var workStyleNote = !workStyle ? null
      : workStyle === "steady"
        ? "Steady style: the milestone dates are your pace — " +
          "small visible progress at every check-in."
        : workStyle === "front-loaded"
          ? "Front-loaded style: aim to beat the draft " +
            "milestone, then spend the saved time on review " +
            "quality, not on adding scope."
          : workStyle === "deadline-driven"
            ? "Deadline-driven style, honestly: the draft and " +
              "review milestones are guardrails, not " +
              "suggestions — a group project cannot be " +
              "all-nightered by one person for everyone."
            : "Async-first style: written updates in the " +
              "shared doc replace most meetings, but keep " +
              "the kickoff and review as real conversations " +
              "and hold the response-time rule strictly.";

    var warnings = [];
    if (daysLeft === 0)
      warnings.push("Due today: submit the best complete " +
        "version you have, confirm the receipt together, " +
        "and if something is genuinely missing, tell the " +
        "instructor now rather than after the deadline.");
    else if (tight)
      warnings.push("Tight timeline: " + daysLeft + " day" +
        (daysLeft === 1 ? "" : "s") + " left, so milestones " +
        "share days. Cut scope before cutting review — a " +
        "smaller finished project beats a bigger unfinished " +
        "one.");
    if (!parts.length)
      warnings.push("No project parts listed yet — the " +
        "kickoff's first job is splitting the brief into " +
        "at most six parts, each with an owner and reviewer.");

    return {
      ok: true, projectName: projectName, teamSize: teamSize,
      today: groupProjectIso(today),
      dueDate: groupProjectIso(due), daysLeft: daysLeft,
      strengths: strengths, workStyle: workStyle,
      workStyleNote: workStyleNote, parts: parts,
      headline: projectName + " — " + teamSize + " people, " +
        daysLeft + " day" + (daysLeft === 1 ? "" : "s") +
        " left. Roles, milestones, and a fair contract.",
      roles: roles, roleNote: roleNote,
      strengthGuidance: strengthGuidance,
      partAssignments: partAssignments,
      milestones: milestones, contract: contract,
      checkInScript: checkInScript, warnings: warnings,
      links: [
        { label: "Study buddies", route: "buddies" },
        { label: "Circles", route: "circles" },
        { label: "Study rooms", route: "rooms" }],
      note: "This plans your team — it does not match you " +
        "with strangers and adds no new way to contact " +
        "anyone. Finding people stays on the existing " +
        "buddies, circles, and rooms surfaces, with their " +
        "safety gates unchanged. Role and part suggestions " +
        "are starting points to confirm with your team, " +
        "never ratings of anyone. Nothing here is sent " +
        "anywhere; saved plans stay on this device."
    };
  }

  /* v1.38 Money Companion: a calm semester money planner from
     the student's own numbers only. Pure deterministic logic —
     no model, no backend, no product recommendations, no
     affiliate anything, no invented campus resources. The
     basic-needs section is generic guidance plus questions to
     ask, because ClassCircle has no verified campus directory
     and claims none. Saved plans stay on the device (app.js,
     bounded 20). */
  var MONEY_CUSHION_GOAL = 500;
  var MONEY_MAX_AMOUNT = 100000;
  var MONEY_FIELDS = ["jobMonthly", "familyMonthly",
    "aidRefundPerTerm", "rentMonthly", "phoneMonthly",
    "transportMonthly", "subscriptionsMonthly",
    "groceriesMonthly", "eatingOutMonthly", "funMonthly",
    "otherVariableMonthly", "currentSavings",
    "mealPlanCostPerTerm", "groceriesPerWeek",
    "loanBalance", "loanMonthlyPayment"];
  function moneyNum(raw) {
    if (raw === "" || raw == null) return null;
    var n = Number(raw);
    return isFinite(n) ? n : NaN;
  }
  function moneyRound(n) { return Math.round(n * 100) / 100; }
  function validateMoneyCompanionInput(input) {
    input = input || {};
    var errors = {};
    var months = moneyNum(input.monthsLeft);
    if (months === null || isNaN(months) ||
        Math.floor(months) !== months || months < 1 ||
        months > 12)
      errors.monthsLeft = "How many months are left in the " +
        "term? A whole number from 1 to 12 — the plan spreads " +
        "your numbers over that time.";
    var weeks = moneyNum(input.weeksLeft);
    if (weeks !== null && (isNaN(weeks) ||
        Math.floor(weeks) !== weeks || weeks < 1 || weeks > 52))
      errors.weeksLeft = "Weeks left must be a whole number " +
        "from 1 to 52, or leave it blank and we estimate it " +
        "from the months.";
    MONEY_FIELDS.forEach(function (f) {
      var v = moneyNum(input[f]);
      if (v !== null && (isNaN(v) || v < 0 ||
          v > MONEY_MAX_AMOUNT))
        errors[f] = "Use a number from 0 to " +
          MONEY_MAX_AMOUNT + " — your own figure, no commas " +
          "needed. Leave it blank if it does not apply.";
    });
    var mealCost = moneyNum(input.mealPlanCostPerTerm);
    var grocWeek = moneyNum(input.groceriesPerWeek);
    if ((mealCost === null) !== (grocWeek === null) &&
        !errors.mealPlanCostPerTerm && !errors.groceriesPerWeek)
      errors.mealPlanCostPerTerm = "For the meal-plan " +
        "comparison, add both numbers — the meal plan cost " +
        "for the term and your groceries per week — or leave " +
        "both blank.";
    var loanBal = moneyNum(input.loanBalance);
    var loanPay = moneyNum(input.loanMonthlyPayment);
    var apr = moneyNum(input.loanAprPercent);
    if (apr !== null && (isNaN(apr) || apr < 0 || apr > 40))
      errors.loanAprPercent = "Interest rate must be a " +
        "percent from 0 to 40, or leave it blank for 0.";
    if ((loanBal !== null || loanPay !== null || apr !== null) &&
        !errors.loanBalance && !errors.loanMonthlyPayment) {
      if (!loanBal || loanBal <= 0)
        errors.loanBalance = "Add the loan balance you still " +
          "owe, or clear the loan fields to skip the estimate.";
      else if (!loanPay || loanPay <= 0)
        errors.loanMonthlyPayment = "Add the monthly payment " +
          "you make (or plan to make), or clear the loan " +
          "fields to skip the estimate.";
    }
    return errors;
  }
  function moneyCompanionPlan(input) {
    input = input || {};
    var errors = validateMoneyCompanionInput(input);
    if (Object.keys(errors).length) {
      var order = ["monthsLeft", "weeksLeft"].concat(MONEY_FIELDS)
        .concat(["loanAprPercent"]);
      var first = order.filter(function (k) {
        return errors[k];
      })[0];
      return { ok: false, errors: errors, reason: errors[first],
        note: moneyCompanionNote() };
    }
    function val(f) {
      var v = moneyNum(input[f]);
      return v === null ? 0 : v;
    }
    var monthsLeft = Number(input.monthsLeft);
    var weeksLeft = moneyNum(input.weeksLeft) === null
      ? Math.max(1, Math.round(monthsLeft * 52 / 12))
      : Number(input.weeksLeft);
    var aidMonthly = val("aidRefundPerTerm") / monthsLeft;
    var incomeMonthly = val("jobMonthly") +
      val("familyMonthly") + aidMonthly;
    var fixed = [
      { id: "rent", label: "Rent / housing",
        amount: val("rentMonthly") },
      { id: "phone", label: "Phone",
        amount: val("phoneMonthly") },
      { id: "transport", label: "Transport",
        amount: val("transportMonthly") },
      { id: "subscriptions", label: "Subscriptions",
        amount: val("subscriptionsMonthly") }];
    var variable = [
      { id: "groceries", label: "Groceries",
        amount: val("groceriesMonthly") },
      { id: "eating-out", label: "Eating out",
        amount: val("eatingOutMonthly") },
      { id: "fun", label: "Fun / going out",
        amount: val("funMonthly") },
      { id: "other", label: "Other flexible spending",
        amount: val("otherVariableMonthly") }];
    function sum(rows) {
      return rows.reduce(function (a, r) {
        return a + r.amount;
      }, 0);
    }
    var fixedMonthly = sum(fixed);
    var variableMonthly = sum(variable);
    var spendingMonthly = fixedMonthly + variableMonthly;
    var monthlySurplus = incomeMonthly - spendingMonthly;
    var weekly = function (monthly) {
      return moneyRound(monthly * 12 / 52);
    };
    /* Safe-to-spend: what is left for flexible spending each
       week after fixed costs, from the student's own income.
       Never negative — a shortfall is named in warnings. */
    var weeklySafeToSpend = weekly(
      Math.max(0, incomeMonthly - fixedMonthly));
    var currentSavings = val("currentSavings");
    var endOfTerm = currentSavings +
      monthlySurplus * monthsLeft;
    var runwayMonths = monthlySurplus < 0
      ? moneyRound(currentSavings / Math.abs(monthlySurplus))
      : null;

    var cushion = {
      goal: MONEY_CUSHION_GOAL,
      current: moneyRound(currentSavings),
      percent: Math.min(100, Math.round(
        currentSavings / MONEY_CUSHION_GOAL * 100)),
      remaining: moneyRound(Math.max(0,
        MONEY_CUSHION_GOAL - currentSavings)),
      monthsToGoal: currentSavings >= MONEY_CUSHION_GOAL ? 0
        : monthlySurplus > 0 ? Math.ceil(
            (MONEY_CUSHION_GOAL - currentSavings) /
            monthlySurplus)
        : null,
      detail: currentSavings >= MONEY_CUSHION_GOAL
        ? "You already hold the $" + MONEY_CUSHION_GOAL +
          " starter cushion. That is real protection — keep " +
          "it boring and untouched if you can."
        : "A $" + MONEY_CUSHION_GOAL + " starter cushion is " +
          "the first goal, not a judgment: it turns most " +
          "small emergencies into inconveniences. Whatever " +
          "you have now is the start, and small regular " +
          "amounts count."
    };

    var warnings = [];
    var levers = [];
    if (incomeMonthly <= 0)
      warnings.push("No money in is entered yet, so this " +
        "plan only shows spending. Add a job, family support, " +
        "or an aid refund when you know it — and see the " +
        "basic-needs help below either way.");
    if (fixedMonthly > incomeMonthly && incomeMonthly > 0)
      warnings.push("Fixed costs alone are more than the " +
        "money coming in. That gap cannot be closed by " +
        "skipping small things — it needs a fixed-cost " +
        "change (housing, plan, transport) or more income, " +
        "and the financial aid office is a fair place to " +
        "ask what options exist.");
    if (monthlySurplus < 0) {
      var deficit = Math.abs(monthlySurplus);
      warnings.push("Spending is about $" +
        moneyRound(deficit) + " a month more than the money " +
        "coming in. At this pace savings run out in about " +
        runwayMonths + " month(s) — knowing the number " +
        "early is what makes it fixable.");
      if (variableMonthly > 0) {
        var cutPct = Math.min(100, Math.round(
          deficit / variableMonthly * 100));
        levers.push("Cut flexible spending by $" +
          moneyRound(deficit) + " a month (about " + cutPct +
          "% of it) and the month balances.");
        var biggest = variable.slice().sort(function (a, b) {
          return b.amount - a.amount;
        })[0];
        if (biggest.amount > 0)
          levers.push("Your biggest flexible category is " +
            biggest.label.toLowerCase() + " at $" +
            moneyRound(biggest.amount) + " a month — start " +
            "there; small cuts in the biggest line beat " +
            "painful cuts everywhere.");
      }
      levers.push("Or add about $" + moneyRound(deficit) +
        " a month of income — a few extra shifts, or ask " +
        "the aid office about work-study or emergency " +
        "grants. Either side of the line works; you do not " +
        "have to do both.");
    } else if (monthlySurplus > 0 && incomeMonthly > 0) {
      levers.push("You have about $" +
        moneyRound(monthlySurplus) + " a month of room. " +
        "Sending some of it to the cushion first is the " +
        "calm default; the rest is genuinely yours to enjoy.");
    }

    var mealPlan = null;
    if (moneyNum(input.mealPlanCostPerTerm) !== null) {
      var mealCost = val("mealPlanCostPerTerm");
      var grocTerm = val("groceriesPerWeek") * weeksLeft;
      var diff = moneyRound(Math.abs(mealCost - grocTerm));
      mealPlan = {
        mealPlanCostPerTerm: moneyRound(mealCost),
        groceriesPerWeek: moneyRound(val("groceriesPerWeek")),
        groceriesPerTerm: moneyRound(grocTerm),
        weeksLeft: weeksLeft,
        cheaper: mealCost < grocTerm ? "meal-plan"
          : grocTerm < mealCost ? "groceries" : "tie",
        differencePerTerm: diff,
        detail: mealCost === grocTerm
          ? "On your numbers the two cost the same over " +
            weeksLeft + " weeks — choose on time and " +
            "convenience, not money."
          : "On your numbers, " +
            (mealCost < grocTerm ? "the meal plan"
              : "groceries") + " cost about $" + diff +
            " less over " + weeksLeft + " weeks. Money is " +
            "only one side: cooking time, kitchen access, " +
            "and food you actually eat count too."
      };
    }

    var loan = null;
    if (moneyNum(input.loanBalance) !== null) {
      var balance = val("loanBalance");
      var payment = val("loanMonthlyPayment");
      var aprPct = moneyNum(input.loanAprPercent) === null
        ? 0 : Number(input.loanAprPercent);
      var monthlyRate = aprPct / 100 / 12;
      var firstInterest = balance * monthlyRate;
      if (payment <= firstInterest) {
        loan = { balance: moneyRound(balance),
          monthlyPayment: moneyRound(payment),
          aprPercent: aprPct, neverPaysOff: true,
          months: null, totalInterest: null, totalPaid: null,
          minimumToCoverInterest: moneyRound(firstInterest),
          detail: "At $" + moneyRound(payment) + " a month " +
            "the payment does not cover the roughly $" +
            moneyRound(firstInterest) + " of interest added " +
            "each month, so the balance never falls. Any " +
            "payment above $" + moneyRound(firstInterest) +
            " starts shrinking it — and your loan servicer " +
            "or aid office can explain your real options. " +
            "This is an estimate from your numbers, not " +
            "financial advice." };
      } else {
        var bal = balance, months = 0, interest = 0;
        while (bal > 0 && months < 1200) {
          var i = bal * monthlyRate;
          interest += i;
          bal = bal + i - Math.min(payment, bal + i);
          months++;
        }
        loan = { balance: moneyRound(balance),
          monthlyPayment: moneyRound(payment),
          aprPercent: aprPct, neverPaysOff: false,
          months: months,
          years: moneyRound(months / 12),
          totalInterest: moneyRound(interest),
          totalPaid: moneyRound(balance + interest),
          minimumToCoverInterest: moneyRound(firstInterest),
          detail: "Paying $" + moneyRound(payment) +
            " a month clears $" + moneyRound(balance) +
            " in about " + months + " month(s), with roughly $" +
            moneyRound(interest) + " of interest along the " +
            "way. Standard amortization math on your " +
            "numbers — an estimate, not financial advice; " +
            "your servicer's figures are the source of truth." };
      }
    }

    return {
      ok: true,
      monthsLeft: monthsLeft, weeksLeft: weeksLeft,
      income: { jobMonthly: moneyRound(val("jobMonthly")),
        familyMonthly: moneyRound(val("familyMonthly")),
        aidRefundPerTerm: moneyRound(val("aidRefundPerTerm")),
        aidMonthly: moneyRound(aidMonthly),
        totalMonthly: moneyRound(incomeMonthly) },
      fixed: fixed, variable: variable,
      fixedMonthly: moneyRound(fixedMonthly),
      variableMonthly: moneyRound(variableMonthly),
      spendingMonthly: moneyRound(spendingMonthly),
      monthlySurplus: moneyRound(monthlySurplus),
      weeklySafeToSpend: weeklySafeToSpend,
      weeklyPlannedFlexible: weekly(variableMonthly),
      weeklyLeftover: weekly(monthlySurplus),
      currentSavings: moneyRound(currentSavings),
      endOfTermProjection: moneyRound(endOfTerm),
      runwayMonths: runwayMonths,
      cushion: cushion, mealPlan: mealPlan, loan: loan,
      warnings: warnings, levers: levers,
      basicNeeds: [
        { id: "food-pantry", title: "Campus food pantry",
          detail: "Many campuses run a free food pantry for " +
            "students — no proof of need, no shame, it " +
            "exists to be used. Check your student-life or " +
            "dean-of-students page, and ask: where is it, " +
            "when is it open, and do I need my student ID?" },
        { id: "emergency-grant", title: "Emergency grants",
          detail: "Many schools keep small emergency grants " +
            "for a sudden bill that would otherwise end a " +
            "term. Ask the dean of students or aid office: " +
            "is there an emergency fund, who can apply, and " +
            "how fast does it decide?" },
        { id: "aid-office", title: "Financial aid office",
          detail: "If income dropped or costs jumped since " +
            "your aid was set, the aid office can sometimes " +
            "re-review your package. Ask: can my aid be " +
            "reconsidered, are there work-study openings, " +
            "and what deadlines apply?" },
        { id: "ask-early", title: "Ask early, in writing",
          detail: "Offices can do more before a deadline " +
            "than after. One short email — what changed, " +
            "what you need, by when — is enough to start, " +
            "and you can keep the reply for reference." }],
      headline: "About $" + weeklySafeToSpend +
        " a week is safe for flexible spending after fixed " +
        "costs; the month " +
        (monthlySurplus >= 0 ? "leaves about $" +
          moneyRound(monthlySurplus) + " of room."
          : "runs about $" + moneyRound(Math.abs(monthlySurplus)) +
            " short."),
      note: moneyCompanionNote()
    };
  }
  function moneyCompanionNote() {
    return "Every number here is yours — typed by you, " +
      "computed on this device, and sent nowhere. " +
      "Projections and the loan estimate are arithmetic on " +
      "those numbers, not financial advice, and nothing " +
      "here recommends a product, account, or card. The " +
      "basic-needs section is general guidance and " +
      "questions to ask; ClassCircle keeps no directory " +
      "of campus resources and invents none. Saved plans " +
      "stay on this device.";
  }

  /* v1.39 Housing & Lease Safety Planner: true cost and
     red-flag checklist from the student's own numbers only.
     Pure deterministic logic — no model, no backend, no
     listings, no roommate matching, no contact surface, and
     no legal advice: warnings are generic guidance plus
     questions to ask, never a statement of what any law
     requires. Saved plans stay on the device (app.js,
     bounded 20). */
  var HOUSING_MAX_AMOUNT = 100000;
  var HOUSING_AMOUNT_FIELDS = ["rentMonthly", "deposit",
    "oneTimeFees", "utilitiesMonthly"];
  var HOUSING_CHECKLIST = [
    { id: "leaseInWriting", label: "Lease in writing",
      flag: "No written lease yet. A verbal promise is hard " +
        "to prove later — rent, dates, and who pays for what " +
        "should be written down before money moves.",
      next: "Ask for the full lease in writing and read it " +
        "before signing or paying; keep your own copy.",
      ask: "Ask: can I have the complete lease in writing, " +
        "with rent, dates, fees, and who pays utilities, " +
        "before I pay anything?" },
    { id: "depositReceipt", label: "Deposit receipt",
      flag: "No deposit receipt planned. Without a receipt, " +
        "proving what you paid — and getting it back — gets " +
        "much harder.",
      next: "Pay in a way that leaves a record and get a " +
        "dated receipt showing the amount and what it covers.",
      ask: "Ask: will I get a dated receipt for the deposit, " +
        "and when and how is it returned, with what possible " +
        "deductions?" },
    { id: "conditionPhotos", label: "Move-in condition photos",
      flag: "No move-in photos planned. Existing damage can " +
        "be charged to you later if there is no dated record " +
        "of how the place looked when you arrived.",
      next: "On move-in day, photograph or video every room, " +
        "wall, floor, and appliance, and note anything " +
        "already damaged in writing.",
      ask: "Ask: is there a move-in condition form we both " +
        "sign, and can I attach my dated photos to it?" },
    { id: "guarantorClear", label: "Guarantor requirement clear",
      flag: "Guarantor requirement is not clear yet. Some " +
        "leases need a guarantor or co-signer, and finding " +
        "out late can delay or lose the place.",
      next: "Confirm whether a guarantor is required, what " +
        "they must show, and by when — before you rely on " +
        "this place.",
      ask: "Ask: do I need a guarantor or co-signer, what " +
        "exactly must they provide, and what is the deadline?" },
    { id: "earlyTermination", label: "Early-termination clause",
      flag: "Early-termination terms are not checked. Plans " +
        "change — leaving early without knowing the cost can " +
        "mean paying rent for months you do not live there.",
      next: "Find the early-termination wording in the lease " +
        "and note the notice period and any fee.",
      ask: "Ask: if I must leave early, how much notice is " +
        "required and what would it cost in total?" },
    { id: "subletRule", label: "Sublet rule known",
      flag: "Sublet rule is not known. Subletting without " +
        "permission, where permission is required, can put " +
        "the lease itself at risk.",
      next: "Check whether subletting or a lease transfer is " +
        "allowed, and what approval it needs, before " +
        "counting on it for a summer or term away.",
      ask: "Ask: may I sublet or transfer the lease, and " +
        "whose written approval do I need first?" },
    { id: "repairContact", label: "Repair contact known",
      flag: "No repair contact yet. When heat, water, or a " +
        "lock fails, you need to know exactly who to contact " +
        "and how fast they respond.",
      next: "Save the repair contact and the emergency path " +
        "in your phone before move-in, and ask what counts " +
        "as an emergency.",
      ask: "Ask: who do I contact for repairs and for " +
        "emergencies, and how quickly do you usually respond?" },
    { id: "rentersInsurance", label: "Renters insurance considered",
      flag: "Renters insurance is not considered yet. A " +
        "landlord's cover usually protects the building, not " +
        "your belongings or your liability.",
      next: "Check whether the lease requires renters " +
        "insurance and what it would cost you; decide with " +
        "real numbers, not a guess.",
      ask: "Ask: does this lease require renters insurance, " +
        "and if so, what minimum cover must I show?" }
  ];
  function housingNum(raw) {
    if (raw === "" || raw == null) return null;
    var n = Number(raw);
    return isFinite(n) ? n : NaN;
  }
  function housingRound(n) { return Math.round(n * 100) / 100; }
  function validateHousingSafetyInput(input) {
    input = input || {};
    var errors = {};
    HOUSING_AMOUNT_FIELDS.forEach(function (f) {
      var v = housingNum(input[f]);
      if (v !== null && (isNaN(v) || v < 0 ||
          v > HOUSING_MAX_AMOUNT))
        errors[f] = "Use a number from 0 to " +
          HOUSING_MAX_AMOUNT + " — your own figure, no " +
          "commas needed. Leave it blank if it does not apply.";
    });
    var rent = housingNum(input.rentMonthly);
    if (!errors.rentMonthly && (rent === null || rent <= 0))
      errors.rentMonthly = "Add the total monthly rent for " +
        "the whole place — the plan splits it between the " +
        "people sharing.";
    var months = housingNum(input.leaseMonths);
    if (months === null || isNaN(months) ||
        Math.floor(months) !== months || months < 1 ||
        months > 36)
      errors.leaseMonths = "How many months is the lease? " +
        "A whole number from 1 to 36.";
    var people = housingNum(input.peopleSharing);
    if (people !== null && (isNaN(people) ||
        Math.floor(people) !== people || people < 1 ||
        people > 10))
      errors.peopleSharing = "People sharing (including " +
        "you) must be a whole number from 1 to 10, or leave " +
        "it blank for just you.";
    var days = housingNum(input.daysUntilMoveIn);
    if (days !== null && (isNaN(days) ||
        Math.floor(days) !== days || days < 0 || days > 730))
      errors.daysUntilMoveIn = "Days until move-in must be " +
        "a whole number from 0 to 730, or leave it blank.";
    HOUSING_CHECKLIST.forEach(function (item) {
      var v = input[item.id];
      if (v !== undefined && v !== null &&
          typeof v !== "boolean")
        errors[item.id] = "Checklist answers are yes or no.";
    });
    return errors;
  }
  function housingSafetyPlan(input) {
    input = input || {};
    var errors = validateHousingSafetyInput(input);
    if (Object.keys(errors).length) {
      var order = HOUSING_AMOUNT_FIELDS.concat(
        ["leaseMonths", "peopleSharing", "daysUntilMoveIn"])
        .concat(HOUSING_CHECKLIST.map(function (i) {
          return i.id; }));
      var first = order.filter(function (k) {
        return errors[k];
      })[0];
      return { ok: false, errors: errors,
        reason: errors[first], note: housingSafetyNote() };
    }
    function val(f) {
      var v = housingNum(input[f]);
      return v === null ? 0 : v;
    }
    var rent = val("rentMonthly");
    var deposit = val("deposit");
    var fees = val("oneTimeFees");
    var utilities = val("utilitiesMonthly");
    var leaseMonths = Number(input.leaseMonths);
    var people = housingNum(input.peopleSharing) === null
      ? 1 : Number(input.peopleSharing);
    var days = housingNum(input.daysUntilMoveIn);

    var monthlyTotal = rent + utilities;
    var monthlyPerPerson = monthlyTotal / people;
    /* Move-in cash assumes first month's rent, deposit, and
       one-time fees are due before keys change hands; the
       assumption is stated wherever the number appears. */
    var moveInCash = rent + deposit + fees;
    var totalLeaseCost = monthlyTotal * leaseMonths + fees;
    var depositMonths = rent > 0 ? deposit / rent : 0;

    var checked = HOUSING_CHECKLIST.filter(function (item) {
      return input[item.id] === true;
    });
    var unchecked = HOUSING_CHECKLIST.filter(function (item) {
      return input[item.id] !== true;
    });
    var redFlags = unchecked.map(function (item) {
      return { id: item.id, title: item.label,
        detail: item.flag, nextStep: item.next,
        ask: item.ask };
    });
    if (depositMonths > 1.5)
      redFlags.push({ id: "deposit-size",
        title: "Deposit is large next to rent",
        detail: "The deposit you entered is about " +
          housingRound(depositMonths) + " months of rent. " +
          "That may be normal where you are, or it may not — " +
          "either way, know exactly what it covers before " +
          "paying.",
        nextStep: "Get the deposit amount, what it covers, " +
          "and the return conditions in writing.",
        ask: "Ask: why is the deposit this size, what does " +
          "it cover, and when and how is it returned?" });
    if (utilities <= 0)
      redFlags.push({ id: "utilities-missing",
        title: "No utilities estimate entered",
        detail: "Utilities are entered as $0, so the true " +
          "monthly cost here is rent only. Heat, power, " +
          "water, and internet can change the real number " +
          "a lot.",
        nextStep: "Ask what utilities are included and what " +
          "a typical month costs, then re-run this sheet " +
          "with that estimate.",
        ask: "Ask: which utilities are included in rent, " +
          "and what does a typical month cost for the rest?" });
    if (people > 1)
      redFlags.push({ id: "shared-lease",
        title: "Sharing: know who owes what",
        detail: "With " + people + " people sharing, the " +
          "split here assumes everyone pays their share on " +
          "time. What happens if one person leaves or pays " +
          "late depends on the lease wording.",
        nextStep: "Check whether the lease makes each person " +
          "responsible only for their share or for the whole " +
          "rent, and agree the split in writing together.",
        ask: "Ask: if one of us leaves or misses rent, who " +
          "is responsible for the full amount?" });

    var readiness = {
      checkedCount: checked.length,
      totalCount: HOUSING_CHECKLIST.length,
      percent: Math.round(checked.length /
        HOUSING_CHECKLIST.length * 100),
      band: unchecked.length === 0 ? "basics-covered"
        : unchecked.length <= 3 ? "a-few-gaps"
        : "several-gaps",
      detail: unchecked.length === 0
        ? "Every checklist basic is covered. Still read the " +
          "lease itself before signing — this sheet cannot " +
          "read it for you."
        : unchecked.length <= 3
        ? "A few gaps remain. Each one below has a concrete " +
          "next step and a question to ask — closing them " +
          "before signing is the cheap moment."
        : "Several basics are not covered yet. Slow down " +
          "before signing or paying: work through the flags " +
          "below first, starting with a written lease and " +
          "a deposit receipt."
    };

    var timing = days === null ? null : {
      daysUntilMoveIn: days,
      detail: days <= 7
        ? "Move-in is within a week. Prioritise the written " +
          "lease, deposit receipt, repair contact, and " +
          "dated condition photos on the day itself."
        : days <= 30
        ? "Move-in is within a month. There is time to close " +
          "the gaps below in writing — use it before money " +
          "moves, not after."
        : "Move-in is more than a month away. Use the time " +
          "to compare the true monthly cost, not just the " +
          "advertised rent, and to get answers in writing."
    };

    return {
      ok: true,
      rentMonthly: housingRound(rent),
      deposit: housingRound(deposit),
      oneTimeFees: housingRound(fees),
      utilitiesMonthly: housingRound(utilities),
      leaseMonths: leaseMonths,
      peopleSharing: people,
      daysUntilMoveIn: days,
      monthlyTotal: housingRound(monthlyTotal),
      monthlyPerPerson: housingRound(monthlyPerPerson),
      rentPerPerson: housingRound(rent / people),
      utilitiesPerPerson: housingRound(utilities / people),
      moveInCashTotal: housingRound(moveInCash),
      moveInCashPerPerson: housingRound(moveInCash / people),
      moveInAssumption: "Move-in cash assumes first " +
        "month's rent, the deposit, and one-time fees are " +
        "due before keys change hands. If your lease asks " +
        "for something different, trust the lease.",
      totalLeaseCost: housingRound(totalLeaseCost),
      totalLeaseCostPerPerson: housingRound(
        totalLeaseCost / people),
      totalCashOutWithDeposit: housingRound(
        totalLeaseCost + deposit),
      depositMonthsOfRent: housingRound(depositMonths),
      readiness: readiness,
      redFlags: redFlags,
      questionsToAsk: redFlags.map(function (f) {
        return f.ask;
      }),
      timing: timing,
      moveInChecklist: [
        { id: "dated-photos", title: "Dated photos or video",
          detail: "Every room, wall, floor, window, and " +
            "appliance on move-in day, before your things " +
            "go in. Keep the originals with their dates." },
        { id: "condition-form", title: "Signed condition form",
          detail: "Note existing damage in writing and keep " +
            "a signed copy — or send your notes and photos " +
            "in writing the same day and keep the reply." },
        { id: "meter-readings", title: "Meter readings",
          detail: "Photograph electricity, gas, and water " +
            "meters so you are not billed for use before " +
            "you arrived." },
        { id: "keys", title: "Keys and access",
          detail: "Count keys, fobs, mailbox and parking " +
            "access, and note what you received in writing." },
        { id: "copies", title: "Lease and receipt copies",
          detail: "Keep your signed lease, deposit receipt, " +
            "and every payment record somewhere you can " +
            "find them months later." },
        { id: "repair-contact", title: "Repair contact saved",
          detail: "Save who to contact for repairs and " +
            "emergencies in your phone, with the response " +
            "time you were told to expect." },
        { id: "payment-record", title: "Rent payment record",
          detail: "Pay in a way that leaves a record each " +
            "month, and keep proof of every payment." }
      ],
      headline: "True monthly cost is about $" +
        housingRound(monthlyPerPerson) + " per person (" +
        "$" + housingRound(monthlyTotal) + " for the place, " +
        "rent plus your utilities estimate); move-in cash " +
        "is about $" + housingRound(moveInCash / people) +
        " per person.",
      note: housingSafetyNote()
    };
  }
  function housingSafetyNote() {
    return "Every number here is yours — typed by you, " +
      "computed on this device, and sent nowhere. Figures " +
      "are estimates from those numbers, and the checklist " +
      "is general guidance with questions to ask, not " +
      "legal advice: rules vary by place and school, so " +
      "the lease itself and local tenant help or your " +
      "school housing office are the source of truth. " +
      "ClassCircle keeps no housing listings here, matches " +
      "no roommates, and invents no campus resources. " +
      "Saved plans stay on this device.";
  }

  /* v1.40 Campus Office Navigator: who owns my problem?
     Hidden-curriculum help from a generic catalogue only.
     Pure deterministic logic — no model, no backend, no
     directory, no invented campus contacts, and nothing is
     sent: the email script is text the student copies and
     sends themselves, or not. Office names vary by school.
     Saved plans stay on the device (app.js, bounded 20);
     the student's detail line is stored only there, and
     only if they save the plan. */
  var CAMPUS_URGENCIES = ["routine", "soon", "urgent"];
  var CAMPUS_TRIED = ["none", "emailed", "visited", "no-reply"];
  var CAMPUS_DETAIL_MAX = 300;
  var CAMPUS_OFFICES = [
    { id: "bill-or-hold", label: "Bill, payment, or account hold",
      owner: "Bursar / student accounts",
      topic: "a charge or hold on my student account",
      subject: "Question about my student account bill / hold",
      canDecide: ["Explain each charge on your bill and when " +
          "it is due",
        "Say exactly what is causing a hold and what clears it",
        "Confirm whether a payment arrived and how it was " +
          "applied",
        "Explain payment-plan or due-date options your school " +
          "offers"],
      cannotDecide: ["Change your financial aid award — that " +
          "is the financial aid office",
        "Change grades, enrollment, or your transcript",
        "Waive a charge just because it is unexpected — ask " +
          "what review or appeal path exists"],
      bring: ["Student ID",
        "Screenshot or printout of the bill or hold message, " +
          "with dates",
        "Payment confirmations or receipts, with dates and " +
          "amounts",
        "Names of anyone you already spoke with, and when"],
      questions: ["Which exact charge or hold is on my " +
          "account, and what put it there?",
        "What exactly clears this hold, and how long does " +
          "clearing take after I do it?",
        "Is any part of this bill still being reviewed or " +
          "adjusted?",
        "What is my next deadline, and what happens if I " +
          "miss it?"],
      wait: "Give a routine email 2-3 business days. If a " +
        "registration or payment deadline is close, go in " +
        "person instead of waiting.",
      next: "If the charge came from aid, housing, or another " +
        "office, ask the bursar which office must fix the " +
        "source charge first — then take that name to that " +
        "office. If you are stuck between offices, the dean " +
        "of students office can usually help you find the " +
        "right door." },
    { id: "financial-aid", label: "Financial aid, grants, or aid status",
      owner: "Financial aid office",
      topic: "my financial aid",
      subject: "Question about my financial aid",
      canDecide: ["Explain your aid offer, what each part is, " +
          "and what is still missing",
        "Say which documents or steps are blocking your aid",
        "Explain how changes — credits, housing, income — " +
          "can affect aid, and what review paths exist"],
      cannotDecide: ["Remove a bursar hold directly — the " +
          "bursar clears holds once the cause is fixed",
        "Guarantee aid that has not been awarded",
        "Change your grades or enrollment status"],
      bring: ["Student ID",
        "Your aid offer or award letter, and any aid emails " +
          "with dates",
        "Screenshots of missing-document or to-do items",
        "A short note of what changed, if anything — credits, " +
          "housing, income, family situation"],
      questions: ["What is the exact status of my aid right " +
          "now, and what is blocking it?",
        "Which documents do you still need from me, and by " +
          "what date?",
        "When should I expect the next update or payment?",
        "If my situation has changed, is there a review I " +
          "can ask for, and how?"],
      wait: "Give a routine email 2-3 business days; aid " +
        "offices get very busy near term starts, so a short " +
        "follow-up after that is reasonable.",
      next: "Ask for the name of the aid counselor assigned " +
        "to you, if your school assigns one. If answers " +
        "conflict or nothing moves, ask how to reach a " +
        "supervisor in the aid office, and keep every email." },
    { id: "records-transcript",
      label: "Records, transcript, enrollment, or graduation check",
      owner: "Registrar",
      topic: "my student record",
      subject: "Question about my student record / transcript",
      canDecide: ["Explain what is on your official record " +
          "and how to request a transcript",
        "Confirm enrollment status and enrollment " +
          "verification",
        "Explain add/drop, withdrawal, and graduation-check " +
          "steps and deadlines"],
      cannotDecide: ["Change a grade a professor submitted — " +
          "that starts with the professor",
        "Decide your degree plan — that is academic advising",
        "Clear a money hold — that is the bursar"],
      bring: ["Student ID",
        "Screenshot of the record, transcript, or error " +
          "message, with dates",
        "Course names and term, if a course is the problem",
        "Any confirmation emails about the request"],
      questions: ["What exactly does my record show right " +
          "now, and what is wrong or missing?",
        "What form or step fixes this, and what is the " +
          "deadline?",
        "How long does the fix take once I submit it?",
        "Who confirms to me, in writing, that it is done?"],
      wait: "Give a routine email 2-3 business days. Near " +
        "add/drop or graduation deadlines, go in person.",
      next: "If a grade or course fact is wrong, the " +
        "professor or department usually must correct it " +
        "before the registrar can. Ask the registrar whose " +
        "correction they need, in writing." },
    { id: "advising-degree",
      label: "Degree plan, courses, major, or requirements",
      owner: "Academic advising",
      topic: "my degree plan and course choices",
      subject: "Advising question about my degree plan",
      canDecide: ["Map which requirements you have met and " +
          "which remain",
        "Help choose courses and sequence them by term",
        "Explain major-change, minor, and substitution " +
          "steps at your school"],
      cannotDecide: ["Override a full class or a professor's " +
          "grade on their own",
        "Change your aid or your bill",
        "Promise that a course will count — get " +
          "substitutions confirmed in writing"],
      bring: ["Student ID",
        "Your degree audit or progress report, if you can " +
          "open it",
        "The courses you are considering, with terms",
        "Any deadline you are working against — " +
          "registration, graduation, aid"],
      questions: ["Which requirements do I still need, in " +
          "plain words?",
        "If I take these courses this term, am I on track " +
          "to finish when I hope to?",
        "Does anything need written approval before I " +
          "register?",
        "Who is my assigned advisor, and how do I book " +
          "time with them?"],
      wait: "Give a routine email 2-3 business days; before " +
        "registration opens, book early — advising fills up.",
      next: "If your advisor cannot decide it, ask which " +
        "department or dean's office owns that decision and " +
        "what they need from you in writing." },
    { id: "housing", label: "Campus housing, room, or meal plan",
      owner: "Housing office",
      topic: "my campus housing",
      subject: "Question about my campus housing",
      canDecide: ["Explain room assignment, room-change, and " +
          "housing-contract steps",
        "Say what a housing or meal-plan charge covers",
        "Explain move-in, move-out, and break-housing " +
          "options your school offers"],
      cannotDecide: ["Fix an off-campus lease — that is " +
          "between you and the landlord (see the Housing " +
          "& Lease Safety page here)",
        "Change your aid award or remove a bursar hold",
        "Guarantee a specific room or roommate"],
      bring: ["Student ID",
        "Your housing contract or assignment email, with " +
          "dates",
        "Screenshots of the charge, message, or problem",
        "Names and dates from anyone you already spoke with"],
      questions: ["What exactly is my housing status right " +
          "now?",
        "What are my options, and what does each one cost " +
          "or commit me to?",
        "What is the deadline for each option?",
        "Can you confirm the decision and next step in " +
          "writing?"],
      wait: "Give a routine email 2-3 business days. A " +
        "safety or lock problem in your room is not routine " +
        "— contact housing or campus safety the same day " +
        "through your school's own channels.",
      next: "If the issue is a charge, the bursar may need " +
        "housing to correct it first — ask housing to say so " +
        "in writing. If you feel unsafe where you live, the " +
        "dean of students office is the next door." },
    { id: "health-wellbeing",
      label: "Health, counseling, or wellbeing support",
      owner: "Student health / counseling center",
      topic: "getting health or counseling support",
      subject: "Question about student health / counseling " +
        "support",
      canDecide: ["Explain how to book care and what it " +
          "costs or covers",
        "Help you find the right kind of support — medical, " +
          "counseling, or both",
        "Explain excuse-note or documentation steps your " +
          "school uses"],
      cannotDecide: ["Be replaced by this page — ClassCircle " +
          "gives general guidance only and never diagnoses",
        "Share your health details with professors without " +
          "the process your school requires",
        "Decide grades or deadlines — professors and the " +
          "dean of students office own those"],
      bring: ["Student ID",
        "Insurance card or coverage details, if you have " +
          "them",
        "A short note of what you need help with and since " +
          "when — only what you choose to share",
        "Any deadline the health issue is affecting"],
      questions: ["How do I book an appointment, and how " +
          "soon is the first opening?",
        "What will it cost me, and what does my coverage " +
          "include?",
        "If I need documentation for a professor, what is " +
          "the process?",
        "What should I do if this gets worse before my " +
          "appointment?"],
      wait: "For routine booking, expect a reply within a " +
        "few business days. If you feel worse or unsafe, do " +
        "not wait on email — use the crisis resources on " +
        "the Wellbeing page here, or your local emergency " +
        "number if someone is in immediate danger.",
      next: "If you cannot get care in time, ask the center " +
        "what other options they recommend, and tell the " +
        "dean of students office if classes or deadlines " +
        "are affected. Crisis resources live on the " +
        "Wellbeing page (#/wellbeing) — this page does not " +
        "duplicate that directory." },
    { id: "it-account",
      label: "Login, email, Wi-Fi, or account access",
      owner: "IT help desk",
      topic: "my student account access",
      subject: "Help with my student account access",
      canDecide: ["Restore login, email, and account access",
        "Explain password, multi-factor, and device steps",
        "Say whether an outage is known and when it may be " +
          "fixed"],
      cannotDecide: ["Change grades, aid, or holds — account " +
          "access is their lane",
        "Ask for your password — a real help desk never " +
          "needs it; never share it",
        "Extend a professor's deadline — ask the professor, " +
          "with the IT ticket number as proof"],
      bring: ["Student ID and your school username",
        "Screenshot of the exact error message, with the " +
          "date and time",
        "Which device and network you were on",
        "Any ticket or reference number you already have"],
      questions: ["Is this a known outage, or only my " +
          "account?",
        "What exact steps restore my access, and how long " +
          "does it take?",
        "Can I have a ticket or reference number for this?",
        "If a deadline is affected, can you confirm the " +
          "problem in writing for my professor?"],
      wait: "Account problems usually move fast — if a " +
        "deadline is today, call or go in person rather " +
        "than waiting on email.",
      next: "Keep the ticket number and ask for the next " +
        "level of support if the first fix fails. If a " +
        "class deadline is hit, email the professor the " +
        "ticket number the same day." },
    { id: "professor-class",
      label: "A class, grade, or professor problem",
      owner: "Your professor, then department chair",
      topic: "a question about my class",
      subject: "Question about class — [course name/number]",
      canDecide: ["Explain a grade, feedback, or class rule " +
          "and what can still be done",
        "Decide extensions or make-up options within their " +
          "course policy",
        "Correct a grading or recording mistake"],
      cannotDecide: ["Change aid, holds, or your official " +
          "record directly",
        "Break their own stated policy for one student " +
          "without a reason — ask what the policy allows",
        "Be skipped without trying first — chairs usually " +
          "ask whether you spoke with the professor"],
      bring: ["Student ID and the course name/number",
        "The syllabus section or assignment involved",
        "Your graded work or screenshot, with dates",
        "A short, calm note of what happened and what you " +
          "are asking for"],
      questions: ["Can you help me understand how this grade " +
          "or decision was reached?",
        "Is there anything I can still do — revise, make " +
          "up, or plan differently?",
        "What should I focus on for the rest of the term?",
        "If we cannot resolve this, what is the next step " +
          "in the department?"],
      wait: "Give a professor 2-3 business days to reply; " +
        "office hours are often faster than email — the " +
        "Office-Hours Prep page here helps you prepare.",
      next: "If the professor does not reply or you cannot " +
        "resolve it together, the department chair is the " +
        "next door — bring dates and copies of what you " +
        "already tried. The dean of students office can " +
        "advise if you feel stuck or treated unfairly." },
    { id: "safety-reporting",
      label: "Safety, harassment, or reporting a concern",
      owner: "Dean of students office",
      topic: "a safety concern I need guidance on",
      subject: "Request for guidance about a safety concern",
      canDecide: ["Listen, explain reporting options, and " +
          "connect you to the right campus process",
        "Help with class, housing, or deadline impacts " +
          "while a concern is handled",
        "Say what confidentiality they can and cannot offer " +
          "before you share details"],
      cannotDecide: ["Replace emergency help — if someone is " +
          "in immediate danger, call your local emergency " +
          "number first",
        "Guarantee a particular outcome of any process",
        "Be replaced by this page — ClassCircle invents no " +
          "resources and reports nothing for you"],
      bring: ["Student ID",
        "Dates, times, and places, written down while they " +
          "are fresh",
        "Screenshots or messages, kept unedited",
        "Names of anyone who saw what happened, if you know " +
          "them"],
      questions: ["What are my options for reporting or " +
          "getting support, and what does each one start?",
        "What can you keep confidential, and what must you " +
          "share?",
        "How can classes, housing, or deadlines be " +
          "protected while this is handled?",
        "Who is my one contact person, and how do I reach " +
          "them?"],
      wait: "Do not wait on email if anyone is in immediate " +
        "danger — call your local emergency number. For " +
        "non-emergency concerns, expect a reply within a " +
        "few business days, and follow up sooner if you " +
        "feel unsafe.",
      next: "Crisis resources are on the Wellbeing page " +
        "(#/wellbeing) — this page does not duplicate that " +
        "directory. If the first office does not respond, " +
        "ask the dean of students office who else owns " +
        "your concern, and keep records of every step." },
    { id: "jobs-internships",
      label: "Jobs, internships, or career help",
      owner: "Career center",
      topic: "jobs and internships",
      subject: "Career help — jobs / internships",
      canDecide: ["Review resumes and help you prepare for " +
          "interviews",
        "Explain campus job and internship postings and " +
          "deadlines",
        "Connect you to career fairs and employer events " +
          "your school runs"],
      cannotDecide: ["Guarantee a job or internship",
        "Decide work-authorization or visa questions — ask " +
          "which office owns those at your school",
        "Change your aid, grades, or degree plan"],
      bring: ["Student ID",
        "Your resume draft, even a rough one",
        "The kinds of roles and terms you are aiming for",
        "Any posting or deadline you are working against"],
      questions: ["What should I fix first in my resume for " +
          "the roles I want?",
        "Where does my school post campus jobs and " +
          "internships, and when do they open?",
        "Can I practice an interview or get feedback before " +
          "a real one?",
        "If work authorization applies to me, which office " +
          "must I check with first?"],
      wait: "Give a routine email 2-3 business days; near a " +
        "posting deadline, go in person or book the first " +
        "open slot.",
      next: "Ask who advises students in your major, and " +
        "keep a simple list of where you applied and when — " +
        "the career center can help you follow up well." }
  ];
  function campusOfficeById(id) {
    for (var i = 0; i < CAMPUS_OFFICES.length; i++)
      if (CAMPUS_OFFICES[i].id === id) return CAMPUS_OFFICES[i];
    return null;
  }
  function validateCampusOfficeInput(input) {
    input = input || {};
    var errors = {};
    if (!campusOfficeById(input.category))
      errors.category = "Pick the problem closest to yours " +
        "— that decides which office owns it.";
    if (input.urgency !== undefined && input.urgency !== null &&
        input.urgency !== "" &&
        CAMPUS_URGENCIES.indexOf(input.urgency) === -1)
      errors.urgency = "Urgency is routine, soon, or urgent.";
    if (input.alreadyTried !== undefined &&
        input.alreadyTried !== null && input.alreadyTried !== "" &&
        CAMPUS_TRIED.indexOf(input.alreadyTried) === -1)
      errors.alreadyTried = "Already-tried is none, emailed, " +
        "visited, or no-reply.";
    if (input.detail !== undefined && input.detail !== null) {
      if (typeof input.detail !== "string")
        errors.detail = "The detail line is one short " +
          "sentence in your own words.";
      else if (input.detail.trim().length > CAMPUS_DETAIL_MAX)
        errors.detail = "Keep the detail line under " +
          CAMPUS_DETAIL_MAX + " characters — dates and " +
          "amounts help more than a long story.";
    }
    return errors;
  }
  function campusOfficeNote() {
    return "Office names vary by school — yours may use a " +
      "different name for the same job. This is general " +
      "guidance, not a directory: ClassCircle invents no " +
      "campus contacts, sends nothing for you, and the " +
      "email script is yours to copy, edit, and send " +
      "yourself, or not. Your detail line is used only in " +
      "your own script and is stored only on this device, " +
      "and only if you save the plan. Saved plans stay on " +
      "this device.";
  }
  function campusOfficePlan(input) {
    input = input || {};
    var errors = validateCampusOfficeInput(input);
    if (Object.keys(errors).length) {
      var order = ["category", "urgency", "alreadyTried",
        "detail"];
      var first = order.filter(function (k) {
        return errors[k];
      })[0];
      return { ok: false, errors: errors,
        reason: errors[first], note: campusOfficeNote() };
    }
    var office = campusOfficeById(input.category);
    var urgency = input.urgency || "routine";
    var tried = input.alreadyTried || "none";
    var detail = typeof input.detail === "string"
      ? input.detail.trim() : "";

    var advice = [];
    if (office.id === "safety-reporting")
      advice.push("If someone is in immediate danger, call " +
        "your local emergency number first — do not start " +
        "with email. Crisis resources are on the Wellbeing " +
        "page (#/wellbeing).");
    if (urgency === "urgent")
      advice.push("Urgent: go in person or call today if " +
        "you can — do not rely on email alone. Take your " +
        "student ID and screenshots, and ask for the next " +
        "step and deadline in writing before you leave.");
    else if (urgency === "soon")
      advice.push("Soon: contact the office within the " +
        "next few business days, and name your deadline " +
        "in the first message so they can judge timing.");
    else
      advice.push("Routine: a polite email is a fine first " +
        "step. Keep it short, name what you need, and " +
        "allow a few business days for a reply.");
    if (tried === "no-reply")
      advice.push("No reply yet: use the follow-up script " +
        "below — polite, short, with the date you first " +
        "wrote. If there is still no reply after the wait " +
        "below, escalate to the next office and say when " +
        "you first asked.");
    else if (tried === "emailed")
      advice.push("You already emailed: keep that sent " +
        "email. If the wait below passes with no reply, " +
        "follow up once, politely, rather than starting " +
        "over with a new office.");
    else if (tried === "visited")
      advice.push("You already visited: send a short email " +
        "summarizing what was said and promised, so there " +
        "is a written record with dates and names.");
    else
      advice.push("Start with the owner office below — " +
        "asking the wrong office first is the delay this " +
        "page exists to prevent.");

    var followUp = tried === "no-reply";
    var detailLine = detail ||
      "[One or two sentences about your situation — " +
      "dates and amounts help.]";
    var emailSubject = (followUp ? "Follow-up: " : "") +
      office.subject + " — [Your full name], [Student ID]";
    var emailScript = [
      "Subject: " + emailSubject,
      "",
      "Dear " + office.owner + " team,",
      "",
      "My name is [Your full name] and my student ID is " +
        "[Student ID]. I am writing about " + office.topic +
        ".",
      detailLine,
      followUp
        ? "I first wrote on [date you first wrote] and have " +
          "not heard back yet, so I am following up " +
          "politely. Could you please confirm my message " +
          "reached the right office?"
        : "Could you please help me understand the next " +
          "step?",
      "My main questions are:",
      "1. " + office.questions[0],
      "2. " + office.questions[1],
      "Thank you for your time. Please let me know the " +
        "next step and any deadline I should watch.",
      "",
      "[Your full name]",
      "[Student ID] · [Date]"
    ].join("\n");

    var wait = urgency === "urgent"
      ? "Do not wait on email for an urgent problem — go " +
        "in person or call today, and use email afterwards " +
        "to create a written record."
      : followUp
      ? "You have already waited once. Send the follow-up " +
        "now; if there is no reply within 2 more business " +
        "days, escalate to the next step below."
      : office.wait;

    var safetyNote = office.id === "safety-reporting"
      ? "If someone is in immediate danger, call your " +
        "local emergency number. For crisis resources, " +
        "use the Wellbeing page (#/wellbeing), where they " +
        "already live — this page invents no resources " +
        "and duplicates no directory."
      : office.id === "health-wellbeing"
      ? "General guidance only — this page never " +
        "diagnoses. For crisis resources, use the " +
        "Wellbeing page (#/wellbeing), where they already " +
        "live."
      : null;

    return {
      ok: true,
      category: office.id,
      label: office.label,
      urgency: urgency,
      alreadyTried: tried,
      detail: detail,
      owner: office.owner,
      headline: "Start with: " + office.owner + " — for " +
        office.label.toLowerCase() + ".",
      canDecide: office.canDecide.slice(),
      cannotDecide: office.cannotDecide.slice(),
      bring: office.bring.slice(),
      questions: office.questions.slice(),
      advice: advice,
      emailSubject: emailSubject,
      emailScript: emailScript,
      isFollowUp: followUp,
      escalation: {
        wait: wait,
        next: office.next,
        keepRecords: "Keep every email, screenshot, date, " +
          "name, and reference number in one place — " +
          "escalation goes faster when you can show what " +
          "you already tried and when."
      },
      recordChecklist: [
        { id: "date", title: "Date and time",
          detail: "When you emailed, called, or visited — " +
            "write it down the same day." },
        { id: "who", title: "Who you spoke with",
          detail: "Name and office of the person, so you " +
            "can ask for them again." },
        { id: "promised", title: "What was promised",
          detail: "The exact next step and deadline you " +
            "were told, in their words where you can." },
        { id: "reference", title: "Reference number",
          detail: "Ticket, case, or confirmation number — " +
            "ask for one if none is offered." },
        { id: "copies", title: "Copies kept",
          detail: "Sent emails, screenshots, and receipts " +
            "saved somewhere you can find them weeks later." }
      ],
      safetyNote: safetyNote,
      wellbeingPointer: office.id === "safety-reporting" ||
        office.id === "health-wellbeing",
      note: campusOfficeNote()
    };
  }

  /* v1.41 Course Drop Decision Planner: before you drop or
     withdraw. Pure deterministic logic over the student's
     own typed facts — no model, no backend, nothing sent,
     no enrollment changed. School rules (aid minimums,
     transcript marks, refund windows, eligibility) vary,
     so they appear only as questions to verify; a blank
     minimum stays unknown, never an invented threshold.
     Saved plans stay on the device (app.js, bounded 20). */
  var COURSE_DROP_REASONS = ["grade-risk", "overload",
    "wrong-fit", "schedule-conflict", "health-life", "other"];
  var COURSE_DROP_OUTLOOKS = ["passing", "borderline",
    "failing", "unknown"];
  var COURSE_DROP_REQUIRED = ["yes", "no", "unknown"];
  var COURSE_DROP_RETAKE = ["next-term", "later",
    "not-needed", "unknown"];
  var COURSE_DROP_CHECKS = ["talked-instructor",
    "talked-advisor", "checked-aid", "checked-prereqs"];
  var COURSE_DROP_VERDICTS = ["check-first", "deadline-first",
    "drop-may-protect", "stay-and-rescue",
    "talk-before-deciding"];
  function courseDropNum(v) {
    if (v === undefined || v === null || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : NaN;
  }
  function validateCourseDropInput(input) {
    input = input || {};
    var errors = {};
    if (input.courseName !== undefined &&
        input.courseName !== null) {
      if (typeof input.courseName !== "string")
        errors.courseName = "The course name is short " +
          "text, like the name on your schedule.";
      else if (input.courseName.trim().length > 80)
        errors.courseName = "Keep the course name under " +
          "80 characters.";
    }
    var course = courseDropNum(input.courseCredits);
    if (course === null || isNaN(course) ||
        course <= 0 || course > 12)
      errors.courseCredits = "Course credits are a number " +
        "above 0 and at most 12 — use the credits on " +
        "your schedule.";
    var total = courseDropNum(input.totalCredits);
    if (total === null || isNaN(total) ||
        total <= 0 || total > 30)
      errors.totalCredits = "Total credits this term are " +
        "a number above 0 and at most 30.";
    else if (!errors.courseCredits && total < course)
      errors.totalCredits = "Total credits cannot be " +
        "less than this course's credits — check both " +
        "numbers on your schedule.";
    var min = courseDropNum(input.minCredits);
    if (min !== null && (isNaN(min) || min < 0 || min > 30))
      errors.minCredits = "Minimum credits to keep is a " +
        "number from 0 to 30, or leave it blank if you " +
        "do not know it yet.";
    var days = courseDropNum(input.daysUntilDeadline);
    if (days !== null && (isNaN(days) ||
        Math.floor(days) !== days || days < -60 || days > 365))
      errors.daysUntilDeadline = "Days until the deadline " +
        "is a whole number, or leave it blank if you do " +
        "not know the deadline yet.";
    if (COURSE_DROP_REASONS.indexOf(input.reason) === -1)
      errors.reason = "Pick the reason closest to yours " +
        "— it changes which checks matter most.";
    if (input.gradeOutlook !== undefined &&
        input.gradeOutlook !== null && input.gradeOutlook !== "" &&
        COURSE_DROP_OUTLOOKS.indexOf(input.gradeOutlook) === -1)
      errors.gradeOutlook = "Grade outlook is passing, " +
        "borderline, failing, or unknown.";
    if (input.requiredForDegree !== undefined &&
        input.requiredForDegree !== null &&
        input.requiredForDegree !== "" &&
        COURSE_DROP_REQUIRED.indexOf(
          input.requiredForDegree) === -1)
      errors.requiredForDegree = "Required for your degree " +
        "is yes, no, or unknown.";
    if (input.retake !== undefined && input.retake !== null &&
        input.retake !== "" &&
        COURSE_DROP_RETAKE.indexOf(input.retake) === -1)
      errors.retake = "Retake timing is next term, later, " +
        "not needed, or unknown.";
    if (input.checks !== undefined && input.checks !== null) {
      if (!Array.isArray(input.checks) ||
          input.checks.some(function (c) {
            return COURSE_DROP_CHECKS.indexOf(c) === -1;
          }))
        errors.checks = "Checks are only the four listed " +
          "steps you may already have done.";
    }
    return errors;
  }
  function courseDropNote() {
    return "This sheet is a thinking aid, not a decision " +
      "and not advice from your school: drop and " +
      "withdrawal rules, deadlines, transcript marks, " +
      "refund windows, and aid minimums vary by school " +
      "and program, so verify each flag with the office " +
      "that owns it before you act. Every number here is " +
      "yours — typed by you, computed on this device, " +
      "and sent nowhere; ClassCircle changes no " +
      "enrollment and sends nothing for you. Saved plans " +
      "stay on this device.";
  }
  function courseDropPlan(input) {
    input = input || {};
    var errors = validateCourseDropInput(input);
    if (Object.keys(errors).length) {
      var order = ["courseName", "courseCredits",
        "totalCredits", "minCredits", "daysUntilDeadline",
        "reason", "gradeOutlook", "requiredForDegree",
        "retake", "checks"];
      var first = order.filter(function (k) {
        return errors[k];
      })[0];
      return { ok: false, errors: errors,
        reason: errors[first], note: courseDropNote() };
    }
    var name = typeof input.courseName === "string"
      ? input.courseName.trim() : "";
    var course = courseDropNum(input.courseCredits);
    var total = courseDropNum(input.totalCredits);
    var min = courseDropNum(input.minCredits);
    var days = courseDropNum(input.daysUntilDeadline);
    var reason = input.reason;
    var outlook = input.gradeOutlook || "unknown";
    var required = input.requiredForDegree || "unknown";
    var retake = input.retake || "unknown";
    var checks = (input.checks || []).slice();
    function did(id) { return checks.indexOf(id) !== -1; }

    var after = Math.round((total - course) * 10) / 10;
    var loadDropPct = Math.round(course / total * 100);
    var belowMin = min === null ? null : after < min;
    var deadlineState = days === null ? "unknown"
      : days < 0 ? "passed"
      : days <= 2 ? "urgent"
      : days <= 14 ? "soon" : "open";

    var flags = [];
    if (min === null)
      flags.push({ id: "minimum-unknown",
        title: "Minimum credits unknown",
        detail: "You did not enter a minimum you must " +
          "keep, so this sheet cannot tell whether " +
          after + " credits is enough. Ask your advisor " +
          "and aid office what minimum applies to you " +
          "before deciding — do not guess it." });
    else if (belowMin)
      flags.push({ id: "below-minimum",
        title: "Below the minimum you entered",
        detail: "Dropping leaves " + after + " credits, " +
          "below the " + min + "-credit minimum you " +
          "entered. Confirm with your advisor and aid " +
          "office what that changes before you drop." });
    else
      flags.push({ id: "minimum-ok",
        title: "At or above the minimum you entered",
        detail: "Dropping leaves " + after + " credits, " +
          "at or above the " + min + "-credit minimum " +
          "you entered. Still confirm it with your " +
          "advisor — other minimums may apply to you." });
    if (!did("checked-aid"))
      flags.push({ id: "aid-unchecked",
        title: "Aid impact not checked yet",
        detail: "Dropping can affect aid, scholarships, " +
          "or progress rules at some schools. Ask the " +
          "financial aid office what changes for you, " +
          "in writing, before the deadline." });
    if (!did("checked-prereqs"))
      flags.push({ id: "prereqs-unchecked",
        title: "Prerequisite chain not checked yet",
        detail: "If later courses need this one first, " +
          "dropping can move a whole sequence. Check " +
          "your degree plan or ask your advisor which " +
          "courses this one unlocks." });
    if (required === "yes")
      flags.push({ id: "required-course",
        title: "Required for your degree",
        detail: "A required course usually has to be " +
          "taken sometime. The real question is when: " +
          "ask when it is offered next and what a later " +
          "term does to your graduation plan." });
    else if (required === "unknown")
      flags.push({ id: "required-unknown",
        title: "Degree requirement unknown",
        detail: "You are not sure whether this course " +
          "is required. Check your degree audit or ask " +
          "your advisor — an elective and a required " +
          "course are very different drops." });
    if (!did("talked-instructor"))
      flags.push({ id: "instructor-not-asked",
        title: "Instructor not asked yet",
        detail: "Instructors often know your real " +
          "standing and options you cannot see. A short " +
          "office-hours visit before deciding is cheap " +
          "and often changes the picture." });
    if (!did("talked-advisor"))
      flags.push({ id: "advisor-not-asked",
        title: "Advisor not asked yet",
        detail: "Your advisor owns the degree-plan side " +
          "of this choice. Bring this sheet's questions " +
          "before you change enrollment, not after." });
    flags.push({ id: "transcript-refund",
      title: "Transcript mark and refund window",
      detail: "What mark appears (if any) and whether " +
        "any tuition comes back depend on your school " +
        "and the date. Ask the registrar and bursar " +
        "which deadline you are in — do not assume." });
    flags.push({ id: "status-eligibility",
      title: "Status and eligibility check",
      detail: "If housing, a visa, athletics, a job, " +
        "or insurance depends on your enrollment level, " +
        "ask the office that owns it before dropping. " +
        "This sheet cannot know those rules for you." });
    if (deadlineState === "passed")
      flags.push({ id: "deadline-passed",
        title: "Deadline may already have passed",
        detail: "You entered a deadline in the past. " +
          "Confirm the real date today — some schools " +
          "have a later withdrawal date or an appeal " +
          "path, and only the registrar can say." });
    else if (deadlineState === "unknown")
      flags.push({ id: "deadline-unknown",
        title: "Deadline unknown",
        detail: "You did not enter the drop/withdrawal " +
          "deadline. Find it on the academic calendar " +
          "or ask the registrar first — every other " +
          "step depends on how much time you have." });

    var verdict, verdictWhy;
    if (deadlineState === "passed" ||
        deadlineState === "urgent") {
      verdict = "deadline-first";
      verdictWhy = deadlineState === "passed"
        ? "The deadline you entered has passed, so the " +
          "first job is confirming the real date and " +
          "what options remain — today, in person if " +
          "you can."
        : "Your deadline is within two days. Confirm " +
          "the exact date and time, talk to your " +
          "advisor today, and decide with the flags " +
          "below answered — not after the window closes.";
    } else if (min === null || !did("checked-aid") ||
        !did("checked-prereqs") || belowMin) {
      verdict = "check-first";
      verdictWhy = "Some checks that can change the " +
        "answer are still open. Dropping before those " +
        "answers is how a calm decision becomes an " +
        "expensive surprise — work the flags below " +
        "first, starting with aid and prerequisites.";
    } else if ((reason === "overload" ||
        reason === "health-life" ||
        outlook === "failing") &&
        did("talked-instructor") && did("talked-advisor")) {
      verdict = "drop-may-protect";
      verdictWhy = "You have done the key checks, and " +
        "the load or grade risk is real. Dropping may " +
        "protect your other courses and your health — " +
        "confirm the deadline and retake term with " +
        "your advisor, then decide without shame.";
    } else if (outlook === "passing" ||
        outlook === "borderline") {
      verdict = "stay-and-rescue";
      verdictWhy = "Your grade outlook is still alive. " +
        "Before dropping, try the rescue steps below " +
        "for a week or two if the deadline allows — " +
        "office hours, a study plan, and one honest " +
        "check of what the remaining work needs.";
    } else {
      verdict = "talk-before-deciding";
      verdictWhy = "The facts typed here do not settle " +
        "it either way. Talk to your instructor and " +
        "advisor with the questions below, then decide " +
        "before the deadline — either answer can be " +
        "the right one with real information.";
    }

    var alternatives = [
      "Office hours first: ask where you really stand " +
        "and what the remaining work can still change " +
        "(#/office-hours has the script).",
      "Grade Rescue: run the honest math on what the " +
        "remaining points need before you give up on " +
        "the course (#/grade-rescue).",
      "Tutor or study room: a few focused sessions on " +
        "the weakest topics can move a borderline " +
        "course (#/tutors, #/rooms).",
      "Ask about other options your school may offer — " +
        "for example an incomplete, a section change, " +
        "or a later withdrawal date. Only your school " +
        "can say whether any apply to you.",
      "Lighten elsewhere: if overload is the problem, " +
        "check whether a different course or commitment " +
        "is the safer one to set down."
    ];
    var questions = [
      "What is my exact drop/withdrawal deadline, and " +
        "what mark appears on my transcript if I drop " +
        "now?",
      "If I drop to " + after + " credits, what changes " +
        "for my financial aid, scholarships, and " +
        "progress rules?",
      "Is this course required for my degree, which " +
        "later courses need it first, and when is it " +
        "offered next?",
      "What would you do in my place, and what am I " +
        "not seeing about this choice?",
      "If I stay, what is the most realistic path to a " +
        "passing grade from here?"
    ];
    var courseLabel = name || "this course";
    var emailSubject = "Advice before I decide about " +
      courseLabel + " — [Your full name], [Student ID]";
    var emailScript = [
      "Subject: " + emailSubject,
      "",
      "Dear [Advisor name],",
      "",
      "My name is [Your full name] and my student ID " +
        "is [Student ID]. I am deciding whether to " +
        "drop " + courseLabel + " (" + course +
        " credits; I am taking " + total +
        " credits this term, so dropping would leave " +
        "me at " + after + ").",
      "Before I change anything, could I ask:",
      "1. " + questions[0],
      "2. " + questions[1],
      "3. " + questions[2],
      "I want to decide before the deadline and " +
        "understand the effects first. Thank you for " +
        "your guidance.",
      "",
      "[Your full name]",
      "[Student ID] · [Date]"
    ].join("\n");

    var nextSteps = [];
    if (deadlineState === "passed" ||
        deadlineState === "urgent")
      nextSteps.push("Today: confirm the real deadline " +
        "with the registrar and talk to your advisor — " +
        "in person or by phone, not email alone.");
    else if (deadlineState === "unknown")
      nextSteps.push("First: find the exact " +
        "drop/withdrawal deadline on the academic " +
        "calendar or from the registrar, and write " +
        "it down.");
    else
      nextSteps.push("Write the deadline (" + days +
        " day(s) away, as you entered it) somewhere " +
        "you will see it, and decide at least a day " +
        "before it.");
    if (!did("talked-instructor"))
      nextSteps.push("Visit office hours and ask where " +
        "you stand and what can still change.");
    if (!did("checked-aid"))
      nextSteps.push("Ask the financial aid office, in " +
        "writing, what dropping to " + after +
        " credits changes for you.");
    if (!did("checked-prereqs"))
      nextSteps.push("Check which later courses need " +
        "this one first, and when it is offered next.");
    if (!did("talked-advisor"))
      nextSteps.push("Send or bring the advisor script " +
        "below — ClassCircle sends nothing; you copy, " +
        "edit, and send it yourself, or not.");
    nextSteps.push("Decide, then confirm the change " +
      "went through in your student portal and keep " +
      "the confirmation with its date.");
    if (retake === "next-term" || retake === "later")
      nextSteps.push("Put the retake term on your plan " +
        "now, while the reason is fresh, so the course " +
        "does not quietly block graduation later.");

    var wellbeingPointer = reason === "health-life";
    return {
      ok: true,
      courseName: name,
      courseCredits: course,
      totalCredits: total,
      minCredits: min,
      daysUntilDeadline: days,
      reason: reason,
      gradeOutlook: outlook,
      requiredForDegree: required,
      retake: retake,
      checks: checks,
      creditsAfter: after,
      loadDropPct: loadDropPct,
      belowMinimum: belowMin,
      deadlineState: deadlineState,
      verdict: verdict,
      verdictWhy: verdictWhy,
      headline: "Dropping " + courseLabel + " leaves " +
        after + " of " + total + " credits (" +
        loadDropPct + "% lighter load). Verdict: " +
        verdict.replace(/-/g, " ") +
        " — a thinking aid, not a decision.",
      flags: flags,
      alternatives: alternatives,
      questions: questions,
      emailSubject: emailSubject,
      emailScript: emailScript,
      nextSteps: nextSteps,
      wellbeingPointer: wellbeingPointer,
      safetyNote: wellbeingPointer
        ? "Health and life come first, and dropping a " +
          "course to protect them is a real option, " +
          "not a failure. This page gives general " +
          "guidance only and never diagnoses; support " +
          "and crisis resources live on the Wellbeing " +
          "page (#/wellbeing)."
        : null,
      note: courseDropNote()
    };
  }

  /* v1.42 Roommate Agreement Planner: costs, chores,
     quiet hours, and guests agreed before resentment
     builds. Pure deterministic logic over the student's
     own typed facts — no model, no backend, nothing
     sent, no roommate matching. A thinking aid, not a
     legal lease: school housing rules vary, so they
     appear only as questions to verify. Saved plans
     stay on the device (app.js, bounded 20). */
  var ROOMMATE_SPLIT_METHODS = ["equal", "custom"];
  var ROOMMATE_CHORES = ["kitchen", "bathroom", "floors",
    "trash-recycling", "dishes", "common-areas",
    "shared-supplies"];
  var ROOMMATE_CHORE_LABELS = {
    "kitchen": "Kitchen counters and stove",
    "bathroom": "Bathroom",
    "floors": "Floors",
    "trash-recycling": "Trash and recycling",
    "dishes": "Dishes and sink",
    "common-areas": "Common areas tidy",
    "shared-supplies": "Shared supplies restock"
  };
  var ROOMMATE_QUIET_HOURS = ["set-hours",
    "weeknights-only", "exam-weeks", "none", "undecided"];
  var ROOMMATE_GUEST_POLICIES = ["ask-first",
    "advance-notice", "limited-nights", "unlimited",
    "undecided"];
  var ROOMMATE_CONCERNS = ["noise", "cleanliness",
    "guests", "shared-food", "bathroom-time",
    "temperature", "privacy", "bills-late"];
  var ROOMMATE_CONCERN_LABELS = {
    "noise": "noise",
    "cleanliness": "cleanliness",
    "guests": "guests",
    "shared-food": "shared food and fridge space",
    "bathroom-time": "bathroom time",
    "temperature": "temperature",
    "privacy": "privacy and personal space",
    "bills-late": "bills paid late"
  };
  var ROOMMATE_READINESS = ["ready-to-discuss",
    "fill-the-gaps", "talk-first"];
  function roommateNum(v) {
    if (v === undefined || v === null || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : NaN;
  }
  function validateRoommateAgreementInput(input) {
    input = input || {};
    var errors = {};
    var people = roommateNum(input.people);
    if (people === null || isNaN(people) ||
        Math.floor(people) !== people ||
        people < 2 || people > 8)
      errors.people = "People sharing (including you) " +
        "is a whole number from 2 to 8.";
    var rent = roommateNum(input.totalRentMonthly);
    if (rent === null || isNaN(rent) ||
        rent <= 0 || rent > 30000)
      errors.totalRentMonthly = "Total monthly rent is " +
        "a number above 0 — use the full amount for " +
        "the whole home, before splitting.";
    var other = roommateNum(input.otherSharedMonthly);
    if (other !== null && (isNaN(other) ||
        other < 0 || other > 10000))
      errors.otherSharedMonthly = "Other shared monthly " +
        "costs (utilities, internet, supplies) are a " +
        "number from 0 up, or leave it blank for none.";
    if (ROOMMATE_SPLIT_METHODS.indexOf(
        input.splitMethod) === -1)
      errors.splitMethod = "Pick how costs split: equal " +
        "shares, or custom percents you agree together.";
    if (input.splitMethod === "custom") {
      var pcts = input.customPercents;
      if (!Array.isArray(pcts) || errors.people ||
          pcts.length !== people)
        errors.customPercents = "Custom percents need " +
          "one percent per person — " +
          (errors.people ? "the same count as people " +
            "sharing." : people + " percents for " +
            people + " people.");
      else if (pcts.some(function (p) {
          var n = roommateNum(p);
          return n === null || isNaN(n) || n < 0 || n > 100;
        }))
        errors.customPercents = "Each custom percent is " +
          "a number from 0 to 100.";
      else {
        var sum = pcts.reduce(function (a, p) {
          return a + Number(p);
        }, 0);
        if (Math.abs(sum - 100) > 0.01)
          errors.customPercents = "Custom percents add " +
            "to " + Math.round(sum * 100) / 100 +
            " — adjust them together so they add to " +
            "exactly 100.";
      }
    }
    if (input.chores !== undefined && input.chores !== null) {
      if (!Array.isArray(input.chores) ||
          input.chores.some(function (c) {
            return ROOMMATE_CHORES.indexOf(c) === -1;
          }))
        errors.chores = "Chores are only the listed " +
          "shared jobs.";
    }
    if (ROOMMATE_QUIET_HOURS.indexOf(
        input.quietHours) === -1)
      errors.quietHours = "Pick a quiet-hours choice — " +
        "\"undecided\" is honest and changes the plan.";
    if (ROOMMATE_GUEST_POLICIES.indexOf(
        input.guestPolicy) === -1)
      errors.guestPolicy = "Pick a guest policy — " +
        "\"undecided\" is honest and changes the plan.";
    if (input.concerns !== undefined &&
        input.concerns !== null) {
      if (!Array.isArray(input.concerns) ||
          input.concerns.some(function (c) {
            return ROOMMATE_CONCERNS.indexOf(c) === -1;
          }))
        errors.concerns = "Shared-space concerns are " +
          "only the listed topics.";
    }
    if (input.conflictAlready !== undefined &&
        input.conflictAlready !== null &&
        typeof input.conflictAlready !== "boolean")
      errors.conflictAlready = "Say yes or no: has a " +
        "roommate conflict already happened?";
    return errors;
  }
  function roommateAgreementNote() {
    return "This sheet is a thinking aid, not a legal " +
      "lease and not legal advice: school housing " +
      "rules, guest limits, quiet-hours rules, and " +
      "occupancy limits vary by school and landlord, " +
      "so verify each question below with the housing " +
      "office or landlord who owns it. Every number " +
      "here is yours — typed by you, computed on this " +
      "device, and sent nowhere; ClassCircle sends " +
      "nothing, moves no money, and finds no " +
      "roommates. Saved plans stay on this device.";
  }
  function roommateAgreementPlan(input) {
    input = input || {};
    var errors = validateRoommateAgreementInput(input);
    if (Object.keys(errors).length) {
      var order = ["people", "totalRentMonthly",
        "otherSharedMonthly", "splitMethod",
        "customPercents", "chores", "quietHours",
        "guestPolicy", "concerns", "conflictAlready"];
      var first = order.filter(function (k) {
        return errors[k];
      })[0];
      return { ok: false, errors: errors,
        reason: errors[first],
        note: roommateAgreementNote() };
    }
    var people = roommateNum(input.people);
    var rent = roommateNum(input.totalRentMonthly);
    var other = roommateNum(input.otherSharedMonthly) || 0;
    var method = input.splitMethod;
    var chores = (input.chores || []).slice();
    var quiet = input.quietHours;
    var guests = input.guestPolicy;
    var concerns = (input.concerns || []).slice();
    var conflict = input.conflictAlready === true;

    /* Exact split: integer cents, largest-remainder
       allocation, shares always sum to the total. */
    var totalCents = Math.round((rent + other) * 100);
    var percents = method === "custom"
      ? input.customPercents.map(Number)
      : Array.from({ length: people }, function () {
          return 100 / people;
        });
    var raw = percents.map(function (p) {
      return totalCents * p / 100;
    });
    var cents = raw.map(function (r) {
      return Math.floor(r);
    });
    var leftover = totalCents - cents.reduce(
      function (a, c) { return a + c; }, 0);
    var byFraction = raw.map(function (r, i) {
      return { i: i, frac: r - Math.floor(r) };
    }).sort(function (a, b) {
      return b.frac - a.frac || a.i - b.i;
    });
    var remainderCarriers = [];
    for (var k = 0; k < leftover; k++) {
      var idx = byFraction[k % people].i;
      cents[idx] += 1;
      remainderCarriers.push("Person " + (idx + 1));
    }
    var shares = cents.map(function (c, i) {
      return { person: "Person " + (i + 1),
        percent: Math.round(percents[i] * 100) / 100,
        cents: c, amount: c / 100,
        amountLabel: formatMoney(c) };
    });
    var roundingRemainder = {
      cents: leftover,
      carriedBy: remainderCarriers,
      note: leftover === 0
        ? "The split divides exactly — no rounding " +
          "remainder."
        : "Rounding remainder: " + leftover +
          " cent(s) cannot divide evenly, so the " +
          "extra cent(s) go to " +
          remainderCarriers.join(", ") +
          " (1 cent each). Shares still " +
          "sum to the exact total."
    };

    var maxPct = Math.max.apply(null, percents);
    var minPct = Math.min.apply(null, percents);
    var equalPct = 100 / people;
    var unequal = maxPct - equalPct >= 20 ||
      (minPct > 0 && maxPct >= 2 * minPct &&
       maxPct - minPct >= 15);
    var zeroShare = minPct === 0;

    var flags = [];
    if (conflict)
      flags.push({ id: "conflict-already",
        title: "Talk first — a conflict already happened",
        detail: "Repair before rules: use the script " +
          "below to name what happened calmly, hear " +
          "the other side fully, and agree one small " +
          "change before signing anything together." });
    if (unequal)
      flags.push({ id: "unequal-burden",
        title: "One person carries much more",
        detail: "The largest share is " +
          (Math.round(maxPct * 100) / 100) +
          "% against an equal share of about " +
          (Math.round(equalPct * 10) / 10) +
          "%. That can be fair (bigger room, private " +
          "bathroom) — but say the reason out loud " +
          "together so it never feels like a surprise " +
          "tax." });
    if (zeroShare)
      flags.push({ id: "zero-share",
        title: "Someone pays nothing",
        detail: "A 0% share is a gift, not a split. " +
          "Agree together how long it lasts and what " +
          "happens when it ends, before resentment " +
          "does the talking." });
    if (quiet === "none")
      flags.push({ id: "no-quiet-hours",
        title: "No quiet hours",
        detail: "Sleep is where roommate goodwill goes " +
          "to die. Even a loose agreement — headphones " +
          "after an agreed time on weeknights — " +
          "prevents the most common fight." });
    else if (quiet === "undecided")
      flags.push({ id: "quiet-undecided",
        title: "Quiet hours undecided",
        detail: "Decide this together before move-in " +
          "or the first early exam: whose sleep " +
          "schedule is earliest, and what counts as " +
          "quiet after that?" });
    if (guests === "unlimited")
      flags.push({ id: "guests-unlimited",
        title: "Guests unlimited",
        detail: "Unlimited guests quietly becomes a " +
          "extra roommate who pays nothing. Agree a " +
          "nights-per-week limit and a heads-up rule " +
          "while everyone is still friendly." });
    else if (guests === "undecided")
      flags.push({ id: "guests-undecided",
        title: "Guest policy undecided",
        detail: "Guests are the second most common " +
          "fight. Decide together: heads-up first, " +
          "overnight limits, and whose space guests " +
          "use." });
    if (!chores.length)
      flags.push({ id: "no-chores-chosen",
        title: "No chores chosen",
        detail: "Unowned chores do not disappear — " +
          "they land on the tidiest person until they " +
          "explode. Pick the shared jobs above and " +
          "rotate them." });
    if (concerns.length >= 4)
      flags.push({ id: "many-concerns",
        title: "Many shared-space concerns",
        detail: "You marked " + concerns.length +
          " concern areas. That is honest, not " +
          "hopeless — rank them together, settle the " +
          "top two first, and review the rest in a " +
          "month." });
    flags.push({ id: "verify-housing-rules",
      title: "Verify your housing rules",
      detail: "Guest limits, quiet-hours rules, " +
        "occupancy, and who is responsible on the " +
        "lease vary by school and landlord. The " +
        "questions below are for your housing office " +
        "or landlord — this sheet cannot know those " +
        "rules for you." });

    var choreRotation = chores.map(function (c, i) {
      var orderNames = [];
      for (var j = 0; j < people; j++)
        orderNames.push("Person " +
          ((i + j) % people + 1));
      return { chore: c,
        label: ROOMMATE_CHORE_LABELS[c],
        startsWith: orderNames[0],
        rotation: orderNames.join(" → ") +
          ", then repeat weekly" };
    });

    var shareLine = shares.map(function (s) {
      return s.person + " pays " + s.amountLabel +
        " (" + s.percent + "%)";
    }).join("; ");
    var clauses = [
      "Costs: shared monthly costs total " +
        formatMoney(totalCents) + " (rent " +
        formatMoney(Math.round(rent * 100)) +
        (other > 0 ? " plus " +
          formatMoney(Math.round(other * 100)) +
          " other shared costs" : "") + "). " +
        shareLine + ". Everyone pays by [day of " +
        "month] using [payment method you agree]; " +
        "if someone will be late, they say so before " +
        "the due day, not after.",
      chores.length
        ? "Chores rotate weekly: " +
          choreRotation.map(function (r) {
            return r.label + " starts with " +
              r.startsWith;
          }).join("; ") +
          ". Swap weeks by agreement, not by " +
          "silently skipping."
        : "Chores: we have not picked shared jobs " +
          "yet — we will choose owners and a weekly " +
          "rotation together before [date].",
      { "set-hours": "Quiet hours: shared spaces " +
          "stay quiet from [start time] to [end " +
          "time]; headphones and closed doors after " +
          "that.",
        "weeknights-only": "Quiet hours: weeknights " +
          "stay quiet from [start time]; weekends " +
          "are flexible by heads-up.",
        "exam-weeks": "Quiet hours: during exam " +
          "weeks, shared spaces stay quiet from " +
          "[start time]; other weeks we keep noise " +
          "reasonable after [time].",
        "none": "Quiet hours: we have not agreed " +
          "quiet hours yet — we will revisit this " +
          "before the first exam week, honestly.",
        "undecided": "Quiet hours: undecided — we " +
          "will decide together by [date], starting " +
          "from the earliest sleeper's schedule."
      }[quiet],
      { "ask-first": "Guests: ask everyone first " +
          "before a guest stays over; no answer " +
          "means not yet, not yes.",
        "advance-notice": "Guests: give at least " +
          "[notice period] heads-up before guests, " +
          "and overnight guests need everyone's OK.",
        "limited-nights": "Guests: overnight guests " +
          "at most [nights] night(s) a week per " +
          "person, with a heads-up first.",
        "unlimited": "Guests: currently unlimited — " +
          "we will review this in [review period] " +
          "and set a limit if it stops feeling fair.",
        "undecided": "Guests: undecided — we will " +
          "decide heads-up and overnight limits " +
          "together by [date]."
      }[guests]
    ];
    if (concerns.length)
      clauses.push("Shared spaces: we talked about " +
        concerns.map(function (c) {
          return ROOMMATE_CONCERN_LABELS[c];
        }).join(", ") +
        ". Our starting agreement: [write what you " +
        "decide together for each].");
    clauses.push("When something feels unfair, we " +
      "raise it within a day or two, kindly and " +
      "directly, before it becomes a story about " +
      "each other. We review this agreement " +
      "together on [review date].");

    var questions = [
      "What guest and overnight limits does our " +
        "housing or lease actually set?",
      "Are there quiet-hours rules we must follow, " +
        "and who enforces them?",
      "Who is responsible on the lease if one " +
        "person pays late or leaves early?",
      "What is the occupancy limit, and can anyone " +
        "else move in or sublet?",
      "If we cannot solve a conflict ourselves, " +
        "what mediation or housing-office help " +
        "exists, and how do we ask for it?"
    ];

    var readiness = (conflict || unequal || zeroShare ||
        quiet === "none" || guests === "unlimited")
      ? "talk-first"
      : (quiet === "undecided" ||
         guests === "undecided" || !chores.length)
        ? "fill-the-gaps" : "ready-to-discuss";
    var readinessWhy = {
      "talk-first": "Something here needs a real " +
        "conversation before any agreement: work " +
        "the talk-first flags below, in order, " +
        "while everyone is calm.",
      "fill-the-gaps": "The shape is fair, but some " +
        "decisions are still open. Fill the gaps " +
        "below together — undecided items become " +
        "fights later.",
      "ready-to-discuss": "Costs, chores, quiet " +
        "hours, and guests all have a starting " +
        "answer. Bring this sheet, adjust it " +
        "together, and agree a review date."
    }[readiness];

    var scriptLines = conflict
      ? ["Hey [names], can we talk for 20 minutes " +
         "this week? Something already felt off " +
         "between us, and I would rather fix it " +
         "early than let it grow.",
         "I want to hear your side fully first. " +
         "Then can we agree small, clear rules for " +
         "costs, chores, quiet hours, and guests, " +
         "so neither of us has to guess?"]
      : ["Hey [names], before we settle in, can we " +
         "spend 20 minutes agreeing the boring " +
         "stuff — costs, chores, quiet hours, and " +
         "guests — so it never becomes a fight?",
         "I drafted a starting sheet. Nothing is " +
         "final; change anything that feels " +
         "unfair."];
    scriptLines.push(
      "Costs: " + shareLine + ", due by [day of " +
      "month]. " + roundingRemainder.note);
    if (chores.length)
      scriptLines.push("Chores rotate weekly: " +
        choreRotation.map(function (r) {
          return r.label + " (" + r.startsWith +
            " first)";
        }).join(", ") + ".");
    scriptLines.push(
      "Quiet hours and guests: " + clauses[2] + " " +
      clauses[3]);
    scriptLines.push(
      "If something feels unfair later, can we " +
      "raise it within a day or two, kindly? And " +
      "review the whole agreement on [review " +
      "date]. What would you change?");

    var nextSteps = [];
    if (conflict)
      nextSteps.push("First, repair: have the calm " +
        "conversation in the script before " +
        "agreeing any rules — hear the other side " +
        "fully.");
    if (quiet === "undecided" || quiet === "none")
      nextSteps.push("Decide quiet hours together, " +
        "starting from the earliest sleeper's " +
        "schedule.");
    if (guests === "undecided" || guests === "unlimited")
      nextSteps.push("Agree a guest heads-up rule " +
        "and an overnight limit while everyone is " +
        "friendly.");
    if (!chores.length)
      nextSteps.push("Pick the shared chores and " +
        "give each a weekly rotation owner.");
    if (unequal || zeroShare)
      nextSteps.push("Say the reason for the unequal " +
        "split out loud together, and agree when " +
        "you will revisit it.");
    nextSteps.push("Share this sheet yourselves — " +
      "ClassCircle sends nothing — and fill the " +
      "bracketed placeholders together.");
    nextSteps.push("Verify the housing-rule " +
      "questions below with your housing office " +
      "or landlord before treating any clause as " +
      "settled.");
    nextSteps.push("Agree the due day and payment " +
      "method between yourselves, and set a " +
      "review date one month out.");

    return {
      ok: true,
      people: people,
      totalRentMonthly: rent,
      otherSharedMonthly: other,
      totalMonthly: totalCents / 100,
      totalLabel: formatMoney(totalCents),
      splitMethod: method,
      shares: shares,
      roundingRemainder: roundingRemainder,
      unequalBurden: unequal,
      zeroShare: zeroShare,
      chores: chores,
      choreRotation: choreRotation,
      quietHours: quiet,
      guestPolicy: guests,
      concerns: concerns,
      conflictAlready: conflict,
      readiness: readiness,
      readinessWhy: readinessWhy,
      headline: people + " people, " +
        formatMoney(totalCents) + " shared monthly" +
        " — " + readiness.replace(/-/g, " ") +
        ". A thinking aid, not a legal lease.",
      flags: flags,
      clauses: clauses,
      questions: questions,
      conversationScript: scriptLines.join("\n\n"),
      nextSteps: nextSteps,
      note: roommateAgreementNote()
    };
  }

  /* v1.43 Textbook Cost Saver (roadmap #5): cheapest
     legitimate copy without the access-code trap. Pure
     deterministic logic over prices the student saw —
     no invented store prices, no store links, never
     unauthorized copies, nothing bought or sent.
     Unknown stays unknown and forces verify-first.
     Saved plans stay on the device (app.js, bounded 20). */
  var TEXTBOOK_REQUIREMENTS = ["required", "recommended",
    "optional", "unknown"];
  var TEXTBOOK_ACCESS = ["required-for-grades",
    "not-needed", "unknown"];
  var TEXTBOOK_LIBRARY = ["reserve-available",
    "not-available", "unknown"];
  var TEXTBOOK_OLDER = ["allowed", "not-allowed",
    "unknown"];
  var TEXTBOOK_CHECKS = ["isbn-checked",
    "edition-checked", "library-checked",
    "professor-asked", "return-window-checked",
    "code-checked"];
  var TEXTBOOK_CHECK_LABELS = {
    "isbn-checked": "ISBN matches the syllabus",
    "edition-checked": "Edition matches (or older is OK)",
    "library-checked": "Library reserve checked",
    "professor-asked": "Professor asked",
    "return-window-checked": "Return window checked",
    "code-checked": "Access code inclusion checked"
  };
  var TEXTBOOK_VERDICTS = ["free-first",
    "cheapest-clear", "verify-first", "wait-and-see"];
  var TEXTBOOK_PRICE_FIELDS = [
    ["newPrice", "new", "New copy"],
    ["usedPrice", "used", "Used copy"],
    ["rentalPrice", "rental", "Rental"],
    ["ebookPrice", "ebook", "Ebook"],
    ["olderEditionPrice", "older-edition",
     "Older edition"]
  ];
  function textbookNum(v) {
    if (v === undefined || v === null || v === "")
      return null;
    var n = Number(v);
    return isFinite(n) ? n : NaN;
  }
  function validateTextbookSaverInput(input) {
    input = input || {};
    var errors = {};
    if (input.courseName !== undefined &&
        input.courseName !== null &&
        (typeof input.courseName !== "string" ||
         input.courseName.length > 80))
      errors.courseName = "Course name is optional, " +
        "up to 80 characters.";
    if (TEXTBOOK_REQUIREMENTS.indexOf(
        input.requirement) === -1)
      errors.requirement = "Pick how required the " +
        "book is — \"unknown\" is honest and changes " +
        "the plan.";
    if (TEXTBOOK_ACCESS.indexOf(input.accessCode) === -1)
      errors.accessCode = "Pick whether graded work " +
        "needs an access code — \"unknown\" is honest " +
        "and changes the plan.";
    if (TEXTBOOK_LIBRARY.indexOf(input.library) === -1)
      errors.library = "Pick the library reserve " +
        "state — \"unknown\" is honest and changes " +
        "the plan.";
    if (TEXTBOOK_OLDER.indexOf(input.olderEdition) === -1)
      errors.olderEdition = "Pick whether an older " +
        "edition is allowed — \"unknown\" is honest " +
        "and changes the plan.";
    var weeks = textbookNum(input.weeksLeft);
    if (weeks !== null && (isNaN(weeks) ||
        Math.floor(weeks) !== weeks ||
        weeks < 1 || weeks > 52))
      errors.weeksLeft = "Weeks left is a whole " +
        "number from 1 to 52, or blank if unknown.";
    TEXTBOOK_PRICE_FIELDS.forEach(function (f) {
      var p = textbookNum(input[f[0]]);
      if (p !== null && (isNaN(p) || p < 0 || p > 5000))
        errors[f[0]] = f[2] + " price is a number " +
          "from 0 up, as you saw it — or blank if " +
          "you have not seen one.";
    });
    if (input.checks !== undefined &&
        input.checks !== null) {
      if (!Array.isArray(input.checks) ||
          input.checks.some(function (c) {
            return TEXTBOOK_CHECKS.indexOf(c) === -1;
          }))
        errors.checks = "Checks are only the listed " +
          "verification steps.";
    }
    return errors;
  }
  function textbookSaverNote() {
    return "This sheet is a thinking aid, not a " +
      "purchase: every price here is one you typed " +
      "from what you saw — ClassCircle invents no " +
      "store prices, links to no store, and never " +
      "links unauthorized textbook copies. Verify " +
      "the ISBN, edition, access-code inclusion, " +
      "and return window yourself before paying; " +
      "nothing is bought, ordered, or sent. Saved " +
      "plans stay on this device.";
  }
  function textbookSaverPlan(input) {
    input = input || {};
    var errors = validateTextbookSaverInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]] };
    var course = String(input.courseName || "").trim();
    var weeks = textbookNum(input.weeksLeft);
    var checks = (input.checks || []).filter(
      function (c, i, a) { return a.indexOf(c) === i; });
    var options = [];
    TEXTBOOK_PRICE_FIELDS.forEach(function (f) {
      var p = textbookNum(input[f[0]]);
      if (p === null) return;
      var cents = Math.round(p * 100);
      options.push({ id: f[1], label: f[2],
        cents: cents, amount: cents / 100,
        amountLabel: formatMoney(cents) });
    });
    var reserve = input.library === "reserve-available";
    if (reserve)
      options.push({ id: "library-reserve",
        label: "Library reserve (borrow)",
        cents: 0, amount: 0,
        amountLabel: formatMoney(0) });
    options.sort(function (a, b) {
      return a.cents - b.cents ||
        a.id.localeCompare(b.id);
    });
    var newOpt = options.filter(function (o) {
      return o.id === "new"; })[0] || null;
    options.forEach(function (o) {
      o.savingsVsNewCents = newOpt
        ? newOpt.cents - o.cents : null;
      o.savingsVsNewLabel = newOpt
        ? formatMoney(newOpt.cents - o.cents) : null;
      o.perWeekCents = weeks
        ? Math.round(o.cents / weeks) : null;
      o.perWeekLabel = weeks
        ? formatMoney(Math.round(o.cents / weeks))
        : null;
    });
    var cheapest = options.length ? options[0] : null;
    var unknowns = [];
    if (input.requirement === "unknown")
      unknowns.push("whether the book is required");
    if (input.accessCode === "unknown")
      unknowns.push("whether graded work needs an " +
        "access code");
    if (input.library === "unknown")
      unknowns.push("whether the library holds a " +
        "reserve copy");
    if (input.olderEdition === "unknown" &&
        options.some(function (o) {
          return o.id === "older-edition"; }))
      unknowns.push("whether an older edition is " +
        "allowed");
    var verdict, verdictWhy;
    if (input.requirement === "optional") {
      verdict = "wait-and-see";
      verdictWhy = "The book is optional, so waiting " +
        "costs nothing: use the library, open " +
        "editions, or class notes first, and buy " +
        "only if a graded need actually appears.";
    } else if (!options.length) {
      verdict = "verify-first";
      verdictWhy = "No prices entered yet, so there " +
        "is nothing honest to rank — check the " +
        "library reserve and open editions first, " +
        "then type the prices you actually see.";
    } else if (unknowns.length) {
      verdict = "verify-first";
      verdictWhy = "Still unknown: " +
        unknowns.join("; ") + ". Each one can " +
        "change the cheapest legitimate option, " +
        "so verify before paying.";
    } else if (cheapest.id === "library-reserve") {
      verdict = "free-first";
      verdictWhy = "A library reserve copy is " +
        "available: borrow first at $0, and buy " +
        "only if the loan limits get in the way " +
        "of graded work.";
    } else {
      verdict = "cheapest-clear";
      verdictWhy = "With what you verified, the " +
        cheapest.label.toLowerCase() + " at " +
        cheapest.amountLabel + " is the cheapest " +
        "legitimate option you entered" +
        (newOpt && cheapest.id !== "new"
          ? " — " + cheapest.savingsVsNewLabel +
            " less than the new price you saw"
          : "") + ".";
    }
    var flags = [];
    if (input.accessCode === "required-for-grades" &&
        cheapest &&
        ["used", "rental", "older-edition",
         "library-reserve"].indexOf(cheapest.id) !== -1)
      flags.push({ id: "access-code-trap",
        title: "Access-code trap",
        detail: "Graded work needs an access code, " +
          "and the cheapest option above may not " +
          "include one. A cheap copy plus a separate " +
          "code can cost more than the bundle — " +
          "verify code inclusion and the separate " +
          "code price before paying." });
    if (input.accessCode === "required-for-grades")
      flags.push({ id: "code-single-use",
        title: "Check the code, not just the book",
        detail: "Ask whether the code is included, " +
          "unused, and for the right course section " +
          "— a code already redeemed by someone " +
          "else may not work for you." });
    if (input.library === "unknown" &&
        checks.indexOf("library-checked") === -1)
      flags.push({ id: "library-unchecked",
        title: "Library not checked yet",
        detail: "A reserve copy or open edition can " +
          "make the price $0. Check the library " +
          "catalog and Books & Resources open " +
          "editions before buying." });
    if (input.olderEdition === "not-allowed" &&
        options.some(function (o) {
          return o.id === "older-edition"; }))
      flags.push({ id: "older-not-allowed",
        title: "Older edition is not allowed",
        detail: "You marked the older edition as " +
          "not allowed, so do not pick it even if " +
          "it is cheapest — page and problem " +
          "numbers can differ." });
    if (weeks !== null && weeks <= 3 && cheapest &&
        cheapest.cents > 0)
      flags.push({ id: "short-time-left",
        title: "Only " + weeks + " week(s) left",
        detail: "Buying now spreads the cost over " +
          "very few weeks (" +
          cheapest.perWeekLabel + " a week for " +
          "the cheapest option). Borrow, rent, or " +
          "check the return window first." });
    if (input.requirement === "recommended")
      flags.push({ id: "recommended-not-required",
        title: "Recommended, not required",
        detail: "Recommended books are often " +
          "reference only. Ask what graded work " +
          "actually uses it before paying full " +
          "price." });
    if (!flags.length)
      flags.push({ id: "no-flags",
        title: "No cost traps flagged",
        detail: "From what you entered, nothing " +
          "blocks the cheapest option — still " +
          "verify ISBN, edition, and return window " +
          "at checkout." });
    var questions = [
      "Is the ISBN and edition exactly the one on " +
        "the syllabus?",
      "Does graded homework need an access code, " +
        "and is an unused code included in this " +
        "price?",
      "Does the library hold a reserve copy, and " +
        "what are its loan limits?",
      "Is an older edition allowed, and do page " +
        "or problem numbers differ?",
      "What is the return window if the course " +
        "changes or drops?"
    ];
    var scriptLines = [
      "Subject: Textbook question" +
        (course ? " — " + course : ""),
      "Hello Professor [Name],",
      "I am in [section] and want to get the " +
        "course material in the most affordable " +
        "legitimate way. Could you confirm: is " +
        "the listed book required for graded work, " +
        "does homework need an access code, and " +
        "would an older edition or a library " +
        "reserve copy be acceptable?",
      "Thank you, [Your name]"
    ];
    var nextSteps = [];
    if (verdict === "wait-and-see")
      nextSteps.push("Wait: borrow, use open " +
        "editions, or class notes first; revisit " +
        "only if a graded need appears.");
    if (unknowns.length)
      nextSteps.push("Verify first: " +
        unknowns.join("; ") + " — the script " +
        "below asks the professor in one email.");
    if (reserve)
      nextSteps.push("Reserve the library copy " +
        "now and note its loan limits against " +
        "your assignment dates.");
    if (cheapest && verdict === "cheapest-clear")
      nextSteps.push("Go with the " +
        cheapest.label.toLowerCase() + " at " +
        cheapest.amountLabel + " after the " +
        "checkout checks below.");
    if (!options.length)
      nextSteps.push("Type the prices you actually " +
        "see (new, used, rental, ebook, older " +
        "edition) and run this sheet again.");
    nextSteps.push("Before paying, verify ISBN, " +
      "edition, access-code inclusion, and the " +
      "return window — in that order.");
    nextSteps.push("Keep the receipt and the " +
      "return deadline where you will see them.");
    return {
      ok: true,
      courseName: course,
      requirement: input.requirement,
      accessCode: input.accessCode,
      library: input.library,
      olderEdition: input.olderEdition,
      weeksLeft: weeks,
      checks: checks,
      options: options,
      cheapest: cheapest,
      unknowns: unknowns,
      verdict: verdict,
      verdictWhy: verdictWhy,
      headline: (course ? course + ": " : "") +
        verdict.replace(/-/g, " ") +
        (cheapest ? " — cheapest entered is " +
          cheapest.label.toLowerCase() + " at " +
          cheapest.amountLabel : "") +
        ". A thinking aid, not a purchase.",
      flags: flags,
      questions: questions,
      professorScript: scriptLines.join("\n\n"),
      nextSteps: nextSteps,
      note: textbookSaverNote()
    };
  }



  /* v1.44 Study Memory Inbox: capture quick notes,
     decide later. Two tiers — an inbox for raw notes
     and an active list for what still matters — plus
     an archive for done or superseded items, a simple
     move log, and a copyable weekly summary. Pure
     deterministic transitions over the student's own
     notes; nothing invented, nothing sent. A secret/
     PII guard refuses password, API key, private key,
     bearer token, and SSN shapes at capture and edit
     and never stores them. State stays on the device
     (app.js, bounded 50 items / 50 log entries). */
  var STUDY_MEMORY_CATEGORIES = ["class", "deadline",
    "idea", "question"];
  var STUDY_MEMORY_CATEGORY_LABELS = {
    "class": "Class", "deadline": "Deadline",
    "idea": "Idea", "question": "Question"
  };
  var STUDY_MEMORY_STATUSES = ["inbox", "active",
    "archived"];
  var STUDY_MEMORY_ACTIONS = ["capture", "promote",
    "archive", "restore", "delete", "edit",
    "clear-archived"];
  var STUDY_MEMORY_MAX_ITEMS = 50;
  var STUDY_MEMORY_MAX_LOG = 50;
  var STUDY_MEMORY_MAX_TEXT = 280;
  function studyMemorySecretRisk(text) {
    var t = String(text || "");
    function hit(kind, what) {
      return { kind: kind, reason: "That looks like " +
        what + " — ClassCircle will not store it. " +
        "Keep passwords, keys, and ID numbers in a " +
        "password manager, never in notes." };
    }
    if (/-{5}BEGIN [A-Z ]*PRIVATE KEY-{5}/.test(t))
      return hit("private-key", "a private key");
    if (/\b\d{3}-\d{2}-\d{4}\b/.test(t) ||
        /\b(ssn|social security)\b[^0-9]{0,12}\d{3}/i
          .test(t))
      return hit("ssn", "an SSN");
    if (/\bsk-[A-Za-z0-9_-]{16,}\b/.test(t) ||
        /\bghp_[A-Za-z0-9]{20,}\b/.test(t) ||
        /github_pat_[A-Za-z0-9_]{20,}/.test(t) ||
        /\bAKIA[0-9A-Z]{16}\b/.test(t) ||
        /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/.test(t) ||
        /\bAIza[0-9A-Za-z_-]{20,}\b/.test(t) ||
        /\bglpat-[A-Za-z0-9_-]{16,}\b/.test(t))
      return hit("api-key", "an API key");
    if (/\bbearer\s+[A-Za-z0-9._-]{16,}/i.test(t))
      return hit("bearer-token", "a bearer token");
    var keyAssign = t.match(new RegExp(
      "\\b(api[_ -]?key|access[_ -]?token|" +
      "auth[_ -]?token|secret[_ -]?key|" +
      "client[_ -]?secret)\\s*(is|:|=)\\s*\\S+", "i"));
    if (keyAssign)
      return hit("api-key", "an API key or token");
    var pw = t.match(new RegExp(
      "\\b(password|passwd|pwd|passcode)\\s*" +
      "(is|:|=)\\s*(\\S+)", "i"));
    if (pw) {
      var value = pw[3].toLowerCase()
        .replace(/[^a-z]/g, "");
      var plainWords = ["expiring", "expired", "due",
        "reset", "changed", "forgotten", "wrong",
        "not", "the", "required", "policy"];
      if (plainWords.indexOf(value) === -1)
        return hit("password", "a password");
    }
    return null;
  }
  function validateStudyMemoryInput(input) {
    input = input || {};
    var errors = {};
    if (STUDY_MEMORY_CATEGORIES.indexOf(
        input.category) === -1)
      errors.category = "Pick a category: class, " +
        "deadline, idea, or question.";
    var text = typeof input.text === "string"
      ? input.text.trim() : "";
    if (!text)
      errors.text = "Write the note first — even " +
        "five words beats losing it.";
    else if (text.length > STUDY_MEMORY_MAX_TEXT)
      errors.text = "Keep it to " +
        STUDY_MEMORY_MAX_TEXT + " characters or " +
        "less; capture the short version now and " +
        "expand it at review.";
    if (input.course !== undefined &&
        input.course !== null &&
        (typeof input.course !== "string" ||
         input.course.trim().length > 80))
      errors.course = "Course is optional, up to " +
        "80 characters.";
    if (!errors.text) {
      var risk = studyMemorySecretRisk(text) ||
        studyMemorySecretRisk(
          String(input.course || ""));
      if (risk) errors.text = risk.reason;
    }
    return errors;
  }
  function studyMemoryCleanItem(item) {
    if (!item || typeof item !== "object") return null;
    var id = typeof item.id === "string"
      ? item.id.trim() : "";
    var text = typeof item.text === "string"
      ? item.text.trim() : "";
    var course = typeof item.course === "string"
      ? item.course.trim() : "";
    if (!id || id.length > 80) return null;
    if (STUDY_MEMORY_CATEGORIES.indexOf(
        item.category) === -1) return null;
    if (STUDY_MEMORY_STATUSES.indexOf(
        item.status) === -1) return null;
    if (!text || text.length > STUDY_MEMORY_MAX_TEXT)
      return null;
    if (course.length > 80) return null;
    /* Re-reading stored state re-runs the guard, so a
       hand-edited local store cannot smuggle a secret
       back in. */
    if (studyMemorySecretRisk(text) ||
        studyMemorySecretRisk(course)) return null;
    return { id: id, category: item.category,
      text: text, course: course, status: item.status,
      createdAt: typeof item.createdAt === "string"
        ? item.createdAt : "",
      updatedAt: typeof item.updatedAt === "string"
        ? item.updatedAt : "" };
  }
  function studyMemoryState(raw) {
    var items = [], log = [];
    if (raw && Array.isArray(raw.items)) {
      var seen = {};
      raw.items.forEach(function (item) {
        var clean = studyMemoryCleanItem(item);
        if (clean && !seen[clean.id]) {
          seen[clean.id] = 1;
          items.push(clean);
        }
      });
      items = items.slice(0, STUDY_MEMORY_MAX_ITEMS);
    }
    if (raw && Array.isArray(raw.log)) {
      raw.log.forEach(function (entry) {
        if (!entry || typeof entry !== "object") return;
        if (STUDY_MEMORY_ACTIONS.indexOf(
            entry.action) === -1) return;
        log.push({ action: entry.action,
          category: STUDY_MEMORY_CATEGORIES.indexOf(
            entry.category) !== -1
            ? entry.category : "",
          at: typeof entry.at === "string"
            ? entry.at : "" });
      });
      log = log.slice(-STUDY_MEMORY_MAX_LOG);
    }
    return { items: items, log: log };
  }
  function studyMemoryLog(state, action, category, at) {
    state.log = state.log.concat([{ action: action,
      category: category || "", at: at || "" }])
      .slice(-STUDY_MEMORY_MAX_LOG);
  }
  function studyMemoryCapture(state, input, meta) {
    var clean = studyMemoryState(state);
    meta = meta || {};
    var errors = validateStudyMemoryInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    if (clean.items.length >= STUDY_MEMORY_MAX_ITEMS)
      return { ok: false, state: clean,
        reason: "Your inbox holds " +
          STUDY_MEMORY_MAX_ITEMS + " notes, the " +
          "on-device limit. Archive and delete done " +
          "notes at review, then capture again." };
    var at = typeof meta.at === "string" ? meta.at : "";
    var id = typeof meta.id === "string" && meta.id
      ? meta.id : "sm-" + (clean.items.length + 1) +
        (at ? "-" + at.replace(/[^0-9]/g, "") : "");
    var baseId = id, n = 2;
    while (clean.items.some(function (i) {
        return i.id === id; }))
      id = baseId + "-" + (n++);
    var item = { id: id, category: input.category,
      text: input.text.trim(),
      course: String(input.course || "").trim(),
      status: "inbox", createdAt: at, updatedAt: at };
    clean.items = clean.items.concat([item]);
    studyMemoryLog(clean, "capture", item.category, at);
    return { ok: true, state: clean, item: item };
  }
  function studyMemoryReview(state, id, action, meta) {
    var clean = studyMemoryState(state);
    meta = meta || {};
    var at = typeof meta.at === "string" ? meta.at : "";
    var moves = { promote: ["inbox", "active"],
      archive: [null, "archived"],
      restore: ["archived", "inbox"] };
    if (["promote", "archive", "restore", "delete"]
        .indexOf(action) === -1)
      return { ok: false, state: clean,
        reason: "Review moves are promote, archive, " +
          "restore, or delete." };
    var item = clean.items.filter(function (i) {
      return i.id === id; })[0] || null;
    if (!item)
      return { ok: false, state: clean,
        reason: "That note is no longer here." };
    if (action === "delete") {
      clean.items = clean.items.filter(function (i) {
        return i.id !== id; });
      studyMemoryLog(clean, "delete", item.category, at);
      return { ok: true, state: clean, item: item };
    }
    var move = moves[action];
    var fromOk = action === "archive"
      ? item.status !== "archived"
      : item.status === move[0];
    if (!fromOk)
      return { ok: false, state: clean,
        reason: "A note in " + item.status +
          " cannot be " + action + "d from here." };
    item.status = move[1];
    item.updatedAt = at;
    studyMemoryLog(clean, action, item.category, at);
    return { ok: true, state: clean, item: item };
  }
  function studyMemoryEdit(state, id, input, meta) {
    var clean = studyMemoryState(state);
    meta = meta || {};
    var at = typeof meta.at === "string" ? meta.at : "";
    var item = clean.items.filter(function (i) {
      return i.id === id; })[0] || null;
    if (!item)
      return { ok: false, state: clean,
        reason: "That note is no longer here." };
    var errors = validateStudyMemoryInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    item.category = input.category;
    item.text = input.text.trim();
    item.course = String(input.course || "").trim();
    item.updatedAt = at;
    studyMemoryLog(clean, "edit", item.category, at);
    return { ok: true, state: clean, item: item };
  }
  function studyMemoryClearArchived(state, meta) {
    var clean = studyMemoryState(state);
    meta = meta || {};
    var at = typeof meta.at === "string" ? meta.at : "";
    var removed = clean.items.filter(function (i) {
      return i.status === "archived"; }).length;
    clean.items = clean.items.filter(function (i) {
      return i.status !== "archived"; });
    if (removed)
      studyMemoryLog(clean, "clear-archived", "", at);
    return { ok: true, state: clean, removed: removed };
  }
  function studyMemoryCounts(state) {
    var clean = studyMemoryState(state);
    var counts = { inbox: 0, active: 0, archived: 0,
      total: clean.items.length, byCategory: {} };
    STUDY_MEMORY_CATEGORIES.forEach(function (c) {
      counts.byCategory[c] = 0; });
    clean.items.forEach(function (i) {
      counts[i.status]++;
      counts.byCategory[i.category]++;
    });
    return counts;
  }
  function studyMemoryNote() {
    return "Your notes stay on this device only — " +
      "nothing is sent or synced, and every note is " +
      "editable and deletable. Capture refuses text " +
      "that looks like a password, API key, or SSN, " +
      "but that guard is a safety net, not a promise: " +
      "never put passwords or ID numbers in notes.";
  }
  function studyMemoryWeeklySummary(state) {
    var clean = studyMemoryState(state);
    var counts = studyMemoryCounts(clean);
    function line(item) {
      return "- [" +
        STUDY_MEMORY_CATEGORY_LABELS[item.category] +
        "] " + item.text +
        (item.course ? " (" + item.course + ")" : "");
    }
    var active = clean.items.filter(function (i) {
      return i.status === "active"; });
    var inbox = clean.items.filter(function (i) {
      return i.status === "inbox"; });
    var verbs = { capture: "captured",
      promote: "promoted", archive: "archived",
      restore: "restored", delete: "deleted",
      edit: "edited",
      "clear-archived": "cleared the archive" };
    var lines = ["Study Memory — weekly review",
      "Inbox: " + counts.inbox + " · Active: " +
        counts.active + " · Archived: " +
        counts.archived, "", "Active now:"];
    lines = lines.concat(active.length
      ? active.map(line) : ["- Nothing active yet."]);
    lines.push("", "Still in inbox:");
    lines = lines.concat(inbox.length
      ? inbox.map(line) : ["- Inbox clear."]);
    lines.push("", "Recent moves:");
    var recent = clean.log.slice(-7);
    lines = lines.concat(recent.length
      ? recent.map(function (e) {
          return "- " + verbs[e.action] +
            (e.category ? " a " + e.category +
              " note" : "") +
            (e.at ? " (" + e.at.slice(0, 10) + ")"
              : "");
        })
      : ["- No moves logged yet."]);
    lines.push("", studyMemoryNote());
    return lines.join("\n");
  }

  /* v1.45 Registration Planner: will my classes fit,
     and what is my backup if a section fills? Planned
     courses with priority (must / want / backup),
     meeting days and times, time-conflict detection
     between must/want courses (backups excluded but
     shown), total must+want credits with a plain load
     label, and a before-you-register checklist. Pure
     deterministic logic over the student's own entries;
     no invented deadlines, seat counts, or school
     rules. The secret/PII guard reuses the study-memory
     pattern and never stores refused text. State stays
     on the device (app.js, bounded 12 courses). */
  var REGISTRATION_PRIORITIES = ["must", "want",
    "backup"];
  var REGISTRATION_PRIORITY_LABELS = {
    must: "Must-have", want: "Want", backup: "Backup"
  };
  var REGISTRATION_DAYS = ["mon", "tue", "wed", "thu",
    "fri", "sat", "sun"];
  var REGISTRATION_DAY_LABELS = {
    mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu",
    fri: "Fri", sat: "Sat", sun: "Sun"
  };
  var REGISTRATION_CHECKS = ["holds", "advisor",
    "cart", "backup-section", "window"];
  var REGISTRATION_CHECK_LABELS = {
    holds: "Holds cleared",
    advisor: "Advisor PIN / meeting done",
    cart: "Cart built",
    "backup-section":
      "Backup section noted for each must-have",
    window: "Registration window time noted"
  };
  var REGISTRATION_MAX_COURSES = 12;
  var REGISTRATION_MAX_NAME = 80;
  var REGISTRATION_MAX_NOTE = 80;
  function registrationSecretRisk(text) {
    return studyMemorySecretRisk(text);
  }
  function registrationTimeMinutes(value) {
    var m = /^([01]\d|2[0-3]):([0-5]\d)$/
      .exec(String(value || ""));
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  }
  function registrationMinutesLabel(minutes) {
    var h = Math.floor(minutes / 60), m = minutes % 60;
    return (h < 10 ? "0" : "") + h + ":" +
      (m < 10 ? "0" : "") + m;
  }
  function registrationCreditsValue(input) {
    if (typeof input === "number") return input;
    if (typeof input === "string" && input.trim() !== "")
      return Number(input);
    return NaN;
  }
  function validateRegistrationInput(input) {
    input = input || {};
    var errors = {};
    var name = typeof input.name === "string"
      ? input.name.trim() : "";
    if (!name)
      errors.name = "Add the course code or name " +
        "first — for example, BIO 101.";
    else if (name.length > REGISTRATION_MAX_NAME)
      errors.name = "Keep the course code or name to " +
        REGISTRATION_MAX_NAME + " characters or less.";
    var credits = registrationCreditsValue(input.credits);
    if (!isFinite(credits) || credits < 0 || credits > 6)
      errors.credits = "Credits must be a number " +
        "from 0 to 6 — use 0 for a no-credit lab or " +
        "seminar.";
    if (REGISTRATION_PRIORITIES.indexOf(
        input.priority) === -1)
      errors.priority = "Pick a priority: must-have, " +
        "want, or backup.";
    var days = input.days === undefined ? [] : input.days;
    if (!Array.isArray(days) || days.some(function (d) {
        return REGISTRATION_DAYS.indexOf(d) === -1; }))
      errors.days = "Meeting days must be chosen from " +
        "Mon to Sun.";
    var start = typeof input.start === "string"
      ? input.start.trim() : "";
    var end = typeof input.end === "string"
      ? input.end.trim() : "";
    if ((start && !end) || (!start && end))
      errors.time = "Add both a start and an end " +
        "time, or leave both blank.";
    else if (start && end) {
      var sMin = registrationTimeMinutes(start);
      var eMin = registrationTimeMinutes(end);
      if (sMin === null || eMin === null)
        errors.time = "Times must look like 09:30 " +
          "(24-hour HH:MM).";
      else if (eMin <= sMin)
        errors.time = "The end time must be after " +
          "the start time.";
      else if (Array.isArray(days) && !days.length &&
          !errors.days)
        errors.days = "Pick the meeting days too, so " +
          "time conflicts can be checked.";
    }
    if (input.sectionNote !== undefined &&
        input.sectionNote !== null &&
        (typeof input.sectionNote !== "string" ||
         input.sectionNote.trim().length >
           REGISTRATION_MAX_NOTE))
      errors.sectionNote = "Section note is optional, " +
        "up to " + REGISTRATION_MAX_NOTE +
        " characters.";
    if (!errors.name && !errors.sectionNote) {
      var risk = registrationSecretRisk(name) ||
        registrationSecretRisk(
          String(input.sectionNote || ""));
      if (risk) errors.name = risk.reason;
    }
    return errors;
  }
  function registrationCleanDays(days) {
    var out = [];
    REGISTRATION_DAYS.forEach(function (d) {
      if (Array.isArray(days) &&
          days.indexOf(d) !== -1) out.push(d);
    });
    return out;
  }
  function registrationCleanCourse(course) {
    if (!course || typeof course !== "object")
      return null;
    var id = typeof course.id === "string"
      ? course.id.trim() : "";
    if (!id || id.length > 80) return null;
    var input = { name: course.name,
      credits: course.credits, priority: course.priority,
      days: course.days, start: course.start || "",
      end: course.end || "",
      sectionNote: course.sectionNote || "" };
    if (Object.keys(validateRegistrationInput(input))
        .length) return null;
    return { id: id, name: course.name.trim(),
      credits: registrationCreditsValue(course.credits),
      priority: course.priority,
      days: registrationCleanDays(course.days),
      start: String(course.start || "").trim(),
      end: String(course.end || "").trim(),
      sectionNote:
        String(course.sectionNote || "").trim() };
  }
  function registrationState(raw) {
    var courses = [], checks = {};
    REGISTRATION_CHECKS.forEach(function (c) {
      checks[c] = !!(raw && raw.checks &&
        raw.checks[c] === true);
    });
    if (raw && Array.isArray(raw.courses)) {
      var seen = {};
      raw.courses.forEach(function (course) {
        var clean = registrationCleanCourse(course);
        if (clean && !seen[clean.id]) {
          seen[clean.id] = 1;
          courses.push(clean);
        }
      });
      courses = courses.slice(0,
        REGISTRATION_MAX_COURSES);
    }
    return { courses: courses, checks: checks };
  }
  function registrationCourseFromInput(id, input) {
    return { id: id, name: input.name.trim(),
      credits: registrationCreditsValue(input.credits),
      priority: input.priority,
      days: registrationCleanDays(input.days),
      start: String(input.start || "").trim(),
      end: String(input.end || "").trim(),
      sectionNote:
        String(input.sectionNote || "").trim() };
  }
  function registrationAdd(state, input, meta) {
    var clean = registrationState(state);
    meta = meta || {};
    var errors = validateRegistrationInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    if (clean.courses.length >=
        REGISTRATION_MAX_COURSES)
      return { ok: false, state: clean,
        reason: "Your plan holds " +
          REGISTRATION_MAX_COURSES + " courses, the " +
          "on-device limit. Delete a course you no " +
          "longer plan to take, then add again." };
    var id = typeof meta.id === "string" && meta.id
      ? meta.id : "reg-" + (clean.courses.length + 1);
    var baseId = id, n = 2;
    while (clean.courses.some(function (c) {
        return c.id === id; }))
      id = baseId + "-" + (n++);
    var course = registrationCourseFromInput(id, input);
    clean.courses = clean.courses.concat([course]);
    return { ok: true, state: clean, course: course };
  }
  function registrationEdit(state, id, input) {
    var clean = registrationState(state);
    var index = -1;
    clean.courses.forEach(function (c, i) {
      if (c.id === id) index = i;
    });
    if (index === -1)
      return { ok: false, state: clean,
        reason: "That course is no longer here." };
    var errors = validateRegistrationInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    clean.courses[index] =
      registrationCourseFromInput(id, input);
    return { ok: true, state: clean,
      course: clean.courses[index] };
  }
  function registrationDelete(state, id) {
    var clean = registrationState(state);
    var course = clean.courses.filter(function (c) {
      return c.id === id; })[0] || null;
    if (!course)
      return { ok: false, state: clean,
        reason: "That course is no longer here." };
    clean.courses = clean.courses.filter(function (c) {
      return c.id !== id; });
    return { ok: true, state: clean, course: course };
  }
  function registrationToggleCheck(state, check) {
    var clean = registrationState(state);
    if (REGISTRATION_CHECKS.indexOf(check) === -1)
      return { ok: false, state: clean,
        reason: "That checklist item is not part of " +
          "the before-you-register list." };
    clean.checks[check] = !clean.checks[check];
    return { ok: true, state: clean, check: check,
      done: clean.checks[check] };
  }
  /* Conflicts: must/want courses sharing a day with
     overlapping times. Touching times do not conflict;
     backups are the fallback, so they never conflict. */
  function registrationConflicts(state) {
    var clean = registrationState(state);
    var active = clean.courses.filter(function (c) {
      return c.priority !== "backup" && c.start &&
        c.end && c.days.length;
    });
    var conflicts = [];
    for (var i = 0; i < active.length; i++) {
      for (var j = i + 1; j < active.length; j++) {
        var a = active[i], b = active[j];
        var shared = a.days.filter(function (d) {
          return b.days.indexOf(d) !== -1; });
        if (!shared.length) continue;
        var overlapStart = Math.max(
          registrationTimeMinutes(a.start),
          registrationTimeMinutes(b.start));
        var overlapEnd = Math.min(
          registrationTimeMinutes(a.end),
          registrationTimeMinutes(b.end));
        if (overlapStart < overlapEnd)
          conflicts.push({ aId: a.id, bId: b.id,
            aName: a.name, bName: b.name,
            days: shared,
            overlapStart:
              registrationMinutesLabel(overlapStart),
            overlapEnd:
              registrationMinutesLabel(overlapEnd) });
      }
    }
    return conflicts;
  }
  function registrationLoad(state) {
    var clean = registrationState(state);
    var totals = { must: 0, want: 0, backup: 0 };
    clean.courses.forEach(function (c) {
      totals[c.priority] += c.credits;
    });
    function round(x) {
      return Math.round(x * 100) / 100;
    }
    var total = round(totals.must + totals.want);
    var label = total < 12 ? "light"
      : total <= 15 ? "typical" : "heavy";
    return { mustCredits: round(totals.must),
      wantCredits: round(totals.want),
      backupCredits: round(totals.backup),
      totalCredits: total, label: label,
      note: "The light / typical / heavy label is a " +
        "rough guide only — check your school's own " +
        "credit limit and full-time rules, because " +
        "ClassCircle does not know them." };
  }
  function registrationNote() {
    return "Your plan stays on this device only — " +
      "nothing is sent or synced, and every course is " +
      "editable and deletable. ClassCircle does not " +
      "know your school's deadlines, seat counts, or " +
      "credit limit, and it never invents them. " +
      "Never type an advisor PIN, password, or ID " +
      "number here — the checklist records only that " +
      "the step is done.";
  }
  function registrationSummary(state) {
    var clean = registrationState(state);
    var load = registrationLoad(clean);
    var conflicts = registrationConflicts(clean);
    function line(c) {
      var when = c.days.length
        ? c.days.map(function (d) {
            return REGISTRATION_DAY_LABELS[d];
          }).join("/") : "days not set";
      if (c.start && c.end)
        when += " " + c.start + "-" + c.end;
      return "- " + c.name + " (" + c.credits +
        " credits, " + when + ")" +
        (c.sectionNote
          ? " — " + c.sectionNote : "");
    }
    var lines = ["Registration plan"];
    REGISTRATION_PRIORITIES.forEach(function (p) {
      var group = clean.courses.filter(function (c) {
        return c.priority === p; });
      lines.push("",
        REGISTRATION_PRIORITY_LABELS[p] + ":");
      lines = lines.concat(group.length
        ? group.map(line)
        : ["- Nothing here yet."]);
    });
    lines.push("", "Credits (must-have + want): " +
      load.totalCredits + " — " + load.label +
      " load. " + load.note);
    lines.push("", "Time conflicts:");
    lines = lines.concat(conflicts.length
      ? conflicts.map(function (c) {
          return "- " + c.aName + " and " + c.bName +
            " overlap " +
            c.days.map(function (d) {
              return REGISTRATION_DAY_LABELS[d];
            }).join("/") + " " + c.overlapStart + "-" +
            c.overlapEnd + ".";
        })
      : ["- No time conflicts among must-have and " +
         "want courses with days and times entered. " +
         "Courses without days or times were not " +
         "checked."]);
    lines.push("", "Before you register:");
    REGISTRATION_CHECKS.forEach(function (check) {
      lines.push("- [" +
        (clean.checks[check] ? "x" : " ") + "] " +
        REGISTRATION_CHECK_LABELS[check]);
    });
    lines.push("", registrationNote());
    return lines.join("\n");
  }



  /* v1.46 Financial Aid Appeal Planner: ask a college
     to look again, with your own facts in order. Up to
     6 college appeals with type, optional net cost and
     requested aid, an optional student-entered
     deadline, status, a document checklist by name
     only (no uploads), and a circumstance note.
     Remaining gap, readiness, flags, ordered next
     steps, and an appeal-letter script are pure logic
     over the student's own entries; unknown stays
     unknown and no deadline, policy, amount, or
     success rate is invented. The college decides; no
     outcome is promised. The secret/PII guard reuses
     the study-memory guard and never stores refused
     text. State stays on the device (app.js). */
  var AID_APPEAL_TYPES = ["changed-circumstances",
    "competing-offer", "error-correction",
    "special-circumstance"];
  var AID_APPEAL_TYPE_LABELS = {
    "changed-circumstances": "Changed circumstances",
    "competing-offer": "Competing offer",
    "error-correction": "Error correction",
    "special-circumstance": "Special circumstance"
  };
  var AID_APPEAL_STATUSES = ["drafting",
    "gathering-documents", "submitted", "waiting",
    "decision-received"];
  var AID_APPEAL_STATUS_LABELS = {
    drafting: "Drafting",
    "gathering-documents": "Gathering documents",
    submitted: "Submitted",
    waiting: "Waiting",
    "decision-received": "Decision received"
  };
  var AID_APPEAL_DOCS = ["tax-return", "pay-stubs",
    "medical-bills", "job-loss-proof",
    "other-offer-letter", "household-change-proof"];
  var AID_APPEAL_DOC_LABELS = {
    "tax-return": "Tax return",
    "pay-stubs": "Recent pay stubs",
    "medical-bills": "Medical bills",
    "job-loss-proof": "Job-loss proof",
    "other-offer-letter":
      "Other college's offer letter",
    "household-change-proof":
      "Household change proof"
  };
  var AID_APPEAL_MAX_APPEALS = 6;
  var AID_APPEAL_MAX_COLLEGE = 80;
  var AID_APPEAL_MAX_NOTE = 280;
  function aidAppealSecretRisk(text) {
    return studyMemorySecretRisk(text);
  }
  function aidAppealAmountValue(input) {
    if (input === undefined || input === null ||
        (typeof input === "string" &&
         input.trim() === ""))
      return null;
    if (typeof input === "number") return input;
    if (typeof input === "string")
      return Number(input.replace(/[$,]/g, "").trim());
    return NaN;
  }
  function aidAppealDateValue(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/
      .exec(String(value || "").trim());
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]),
      d = Number(m[3]);
    var ms = Date.UTC(y, mo - 1, d);
    var dt = new Date(ms);
    if (dt.getUTCFullYear() !== y ||
        dt.getUTCMonth() !== mo - 1 ||
        dt.getUTCDate() !== d) return null;
    return ms;
  }
  function aidAppealCleanDocs(docs) {
    var out = {};
    AID_APPEAL_DOCS.forEach(function (doc) {
      out[doc] = Array.isArray(docs)
        ? docs.indexOf(doc) !== -1
        : !!(docs && docs[doc] === true);
    });
    return out;
  }
  function validateAidAppealInput(input) {
    input = input || {};
    var errors = {};
    var college = typeof input.college === "string"
      ? input.college.trim() : "";
    if (!college)
      errors.college = "Add the college name first.";
    else if (college.length > AID_APPEAL_MAX_COLLEGE)
      errors.college = "Keep the college name to " +
        AID_APPEAL_MAX_COLLEGE + " characters or less.";
    if (AID_APPEAL_TYPES.indexOf(input.type) === -1)
      errors.type = "Pick an appeal type: changed " +
        "circumstances, competing offer, error " +
        "correction, or special circumstance.";
    var netCost = aidAppealAmountValue(input.netCost);
    if (netCost !== null &&
        (!isFinite(netCost) || netCost < 0))
      errors.netCost = "Current net cost is optional; " +
        "if you add it, use a dollar amount of 0 or " +
        "more, or leave it blank for unknown.";
    var requested =
      aidAppealAmountValue(input.requestedAid);
    if (requested !== null &&
        (!isFinite(requested) || requested < 0))
      errors.requestedAid = "Additional aid requested " +
        "is optional; if you add it, use a dollar " +
        "amount of 0 or more, or leave it blank for " +
        "unknown.";
    var deadline = typeof input.deadline === "string"
      ? input.deadline.trim() : "";
    if (input.deadline !== undefined &&
        input.deadline !== null &&
        typeof input.deadline !== "string")
      errors.deadline = "Deadline is optional; use " +
        "the date your college gave you, or leave it " +
        "blank.";
    else if (deadline &&
        aidAppealDateValue(deadline) === null)
      errors.deadline = "Deadline must be a real date " +
        "like 2027-04-15, or left blank. ClassCircle " +
        "does not know your college's deadline.";
    if (AID_APPEAL_STATUSES.indexOf(input.status) === -1)
      errors.status = "Pick a status: drafting, " +
        "gathering documents, submitted, waiting, or " +
        "decision received.";
    if (input.docs !== undefined && input.docs !== null) {
      var docsOk = Array.isArray(input.docs)
        ? input.docs.every(function (doc) {
            return AID_APPEAL_DOCS.indexOf(doc) !== -1;
          })
        : typeof input.docs === "object" &&
          Object.keys(input.docs).every(function (doc) {
            return AID_APPEAL_DOCS.indexOf(doc) !== -1;
          });
      if (!docsOk)
        errors.docs = "Documents are checklist names " +
          "only — pick from the listed documents. " +
          "Nothing is uploaded.";
    }
    if (input.note !== undefined && input.note !== null &&
        (typeof input.note !== "string" ||
         input.note.trim().length > AID_APPEAL_MAX_NOTE))
      errors.note = "Circumstance note is optional, " +
        "up to " + AID_APPEAL_MAX_NOTE + " characters.";
    if (!errors.college && !errors.note) {
      var risk = aidAppealSecretRisk(college) ||
        aidAppealSecretRisk(String(input.note || ""));
      if (risk) errors.college = risk.reason;
    }
    return errors;
  }
  function aidAppealCleanAppeal(appeal) {
    if (!appeal || typeof appeal !== "object")
      return null;
    var id = typeof appeal.id === "string"
      ? appeal.id.trim() : "";
    if (!id || id.length > 80) return null;
    var input = { college: appeal.college,
      type: appeal.type, netCost: appeal.netCost,
      requestedAid: appeal.requestedAid,
      deadline: appeal.deadline || "",
      status: appeal.status, docs: appeal.docs,
      note: appeal.note || "" };
    if (Object.keys(validateAidAppealInput(input))
        .length) return null;
    return aidAppealFromInput(id, input);
  }
  function aidAppealState(raw) {
    var appeals = [];
    if (raw && Array.isArray(raw.appeals)) {
      var seen = {};
      raw.appeals.forEach(function (appeal) {
        var clean = aidAppealCleanAppeal(appeal);
        if (clean && !seen[clean.id]) {
          seen[clean.id] = 1;
          appeals.push(clean);
        }
      });
      appeals = appeals.slice(0, AID_APPEAL_MAX_APPEALS);
    }
    return { appeals: appeals };
  }
  function aidAppealFromInput(id, input) {
    return { id: id, college: input.college.trim(),
      type: input.type,
      netCost: aidAppealAmountValue(input.netCost),
      requestedAid:
        aidAppealAmountValue(input.requestedAid),
      deadline: String(input.deadline || "").trim(),
      status: input.status,
      docs: aidAppealCleanDocs(input.docs),
      note: String(input.note || "").trim() };
  }
  function aidAppealAdd(state, input, meta) {
    var clean = aidAppealState(state);
    meta = meta || {};
    var errors = validateAidAppealInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    if (clean.appeals.length >= AID_APPEAL_MAX_APPEALS)
      return { ok: false, state: clean,
        reason: "Your planner holds " +
          AID_APPEAL_MAX_APPEALS + " appeals, the " +
          "on-device limit. Delete an appeal you no " +
          "longer need, then add again." };
    var id = typeof meta.id === "string" && meta.id
      ? meta.id : "aid-" + (clean.appeals.length + 1);
    var baseId = id, n = 2;
    while (clean.appeals.some(function (a) {
        return a.id === id; }))
      id = baseId + "-" + (n++);
    var appeal = aidAppealFromInput(id, input);
    clean.appeals = clean.appeals.concat([appeal]);
    return { ok: true, state: clean, appeal: appeal };
  }
  function aidAppealEdit(state, id, input) {
    var clean = aidAppealState(state);
    var index = -1;
    clean.appeals.forEach(function (a, i) {
      if (a.id === id) index = i;
    });
    if (index === -1)
      return { ok: false, state: clean,
        reason: "That appeal is no longer here." };
    var errors = validateAidAppealInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    clean.appeals[index] = aidAppealFromInput(id, input);
    return { ok: true, state: clean,
      appeal: clean.appeals[index] };
  }
  function aidAppealDelete(state, id) {
    var clean = aidAppealState(state);
    var appeal = clean.appeals.filter(function (a) {
      return a.id === id; })[0] || null;
    if (!appeal)
      return { ok: false, state: clean,
        reason: "That appeal is no longer here." };
    clean.appeals = clean.appeals.filter(function (a) {
      return a.id !== id; });
    return { ok: true, state: clean, appeal: appeal };
  }
  function aidAppealToggleDoc(state, id, doc) {
    var clean = aidAppealState(state);
    if (AID_APPEAL_DOCS.indexOf(doc) === -1)
      return { ok: false, state: clean,
        reason: "That document is not part of the " +
          "checklist. Documents are names only — " +
          "nothing is uploaded." };
    var appeal = clean.appeals.filter(function (a) {
      return a.id === id; })[0] || null;
    if (!appeal)
      return { ok: false, state: clean,
        reason: "That appeal is no longer here." };
    appeal.docs[doc] = !appeal.docs[doc];
    return { ok: true, state: clean, appeal: appeal,
      doc: doc, done: appeal.docs[doc] };
  }
  function aidAppealMoneyLabel(amount) {
    if (amount === null || amount === undefined ||
        !isFinite(amount)) return "unknown";
    var rounded = Math.round(amount * 100) / 100;
    var sign = rounded < 0 ? "-" : "";
    var abs = Math.abs(rounded);
    var whole = Math.floor(abs);
    var cents = Math.round((abs - whole) * 100);
    var wholeText = String(whole).replace(
      /\B(?=(\d{3})+(?!\d))/g, ",");
    return sign + "$" + wholeText +
      (cents ? "." + (cents < 10 ? "0" : "") + cents
        : "");
  }
  /* Remaining gap: net cost minus requested aid. If
     either amount was not entered, the gap is unknown
     and stays unknown — never estimated. */
  function aidAppealGap(appeal) {
    appeal = appeal || {};
    var netCost = aidAppealAmountValue(appeal.netCost);
    var requested =
      aidAppealAmountValue(appeal.requestedAid);
    if (netCost === null || requested === null ||
        !isFinite(netCost) || !isFinite(requested))
      return { known: false, remainingGap: null,
        netCost: netCost, requestedAid: requested,
        label: "Remaining gap unknown — add both " +
          "your current net cost and the additional " +
          "aid you are requesting to see it. Unknown " +
          "stays unknown; nothing is estimated." };
    var gap = Math.round((netCost - requested) * 100) /
      100;
    return { known: true, remainingGap: gap,
      netCost: netCost, requestedAid: requested,
      label: "Remaining gap if the full request were " +
        "granted: " + aidAppealMoneyLabel(gap) +
        " per year (" + aidAppealMoneyLabel(netCost) +
        " net cost minus " +
        aidAppealMoneyLabel(requested) +
        " requested). The college decides; no outcome " +
        "is promised." };
  }
  function aidAppealReadiness(appeal) {
    var docs = aidAppealCleanDocs(
      appeal && appeal.docs);
    var ready = AID_APPEAL_DOCS.filter(function (doc) {
      return docs[doc]; });
    var missing = AID_APPEAL_DOCS.filter(function (doc) {
      return !docs[doc]; });
    var label = ready.length === 0
      ? "No documents marked ready yet"
      : ready.length === AID_APPEAL_DOCS.length
        ? "All listed documents marked ready"
        : "Some documents marked ready";
    return { readyCount: ready.length,
      total: AID_APPEAL_DOCS.length, ready: ready,
      missing: missing, label: label,
      note: "Readiness is only your checklist count. " +
        "It does not mean a college requires every " +
        "listed document — check the college's own " +
        "instructions for what it asks for." };
  }
  function aidAppealDaysToDeadline(appeal, today) {
    var deadline = appeal && appeal.deadline;
    if (!deadline) return null;
    var target = aidAppealDateValue(deadline);
    if (target === null) return null;
    var base;
    if (today instanceof Date)
      base = Date.UTC(today.getFullYear(),
        today.getMonth(), today.getDate());
    else if (typeof today === "string" && today)
      base = aidAppealDateValue(today);
    else {
      var now = new Date();
      base = Date.UTC(now.getFullYear(), now.getMonth(),
        now.getDate());
    }
    if (base === null || base === undefined)
      return null;
    return Math.round((target - base) / 86400000);
  }
  function aidAppealFlags(appeal, today) {
    appeal = appeal || {};
    var flags = [];
    var docs = aidAppealCleanDocs(appeal.docs);
    var readiness = aidAppealReadiness(appeal);
    var days = aidAppealDaysToDeadline(appeal, today);
    if (appeal.type === "competing-offer" &&
        !docs["other-offer-letter"])
      flags.push({ id: "competing-offer-missing-letter",
        label: "Competing-offer appeal, but the other " +
          "college's offer letter is not marked ready. " +
          "That letter is the fact this appeal rests " +
          "on — mark it when you have it." });
    if (days !== null && days < 0 &&
        appeal.status !== "decision-received")
      flags.push({ id: "deadline-passed",
        label: "The deadline you entered (" +
          appeal.deadline + ") has passed. " +
          "ClassCircle does not know the college's " +
          "policy — ask the college whether it can " +
          "still look at your appeal." });
    if (appeal.status === "submitted" &&
        readiness.readyCount === 0)
      flags.push({ id: "submitted-no-documents",
        label: "Marked submitted with no documents " +
          "marked ready. If you sent documents, mark " +
          "them here so your record matches what the " +
          "college has." });
    var gap = aidAppealGap(appeal);
    if (gap.known && gap.remainingGap < 0)
      flags.push({ id: "requested-exceeds-net-cost",
        label: "The additional aid requested is more " +
          "than the net cost you entered. Check both " +
          "numbers before you send anything." });
    return flags;
  }
  function aidAppealNextSteps(appeal, today) {
    appeal = appeal || {};
    var steps = [];
    var docs = aidAppealCleanDocs(appeal.docs);
    var readiness = aidAppealReadiness(appeal);
    var days = aidAppealDaysToDeadline(appeal, today);
    var college = appeal.college || "the college";
    if (appeal.status === "decision-received") {
      steps.push("Record what " + college +
        " decided in your own notes, and compare the " +
        "new net cost with the numbers you entered " +
        "here before you accept anything.");
      steps.push("If the decision still leaves a gap, " +
        "ask the college what your options are — " +
        "ClassCircle does not know its policy.");
      return steps;
    }
    if (days !== null && days < 0 &&
        appeal.status !== "submitted" &&
        appeal.status !== "waiting")
      steps.push("The deadline you entered has " +
        "passed. Ask " + college + " whether it can " +
        "still look at your appeal before spending " +
        "more time on it.");
    else if (days !== null && days >= 0 &&
        appeal.status !== "submitted" &&
        appeal.status !== "waiting")
      steps.push("Work backwards from the deadline " +
        "you entered (" + appeal.deadline + ", " +
        days + (days === 1 ? " day" : " days") +
        " away) and aim to submit before it.");
    if (appeal.type === "competing-offer" &&
        !docs["other-offer-letter"])
      steps.push("Get the other college's offer " +
        "letter ready and mark it in the checklist — " +
        "a competing-offer appeal rests on that " +
        "letter.");
    if (appeal.status === "submitted" ||
        appeal.status === "waiting") {
      if (readiness.readyCount === 0)
        steps.push("Mark which documents you " +
          "actually sent, so this record matches " +
          "what the college has.");
      steps.push("Wait for the college's reply, and " +
        "check the channel the college told you to " +
        "watch. ClassCircle cannot check it for you " +
        "and nothing here was sent by ClassCircle.");
      return steps;
    }
    if (readiness.readyCount === 0)
      steps.push("Gather the documents you already " +
        "have and mark each one ready by name. " +
        "Nothing is uploaded here.");
    else if (readiness.missing.length)
      steps.push("Decide which of the unmarked " +
        "documents actually apply to your situation " +
        "(" + readiness.missing.map(function (doc) {
          return AID_APPEAL_DOC_LABELS[doc];
        }).join(", ") + "), gather those, and mark " +
        "them ready. Not every document applies to " +
        "every appeal.");
    if (aidAppealAmountValue(appeal.netCost) === null ||
        aidAppealAmountValue(appeal.requestedAid) ===
          null)
      steps.push("Add your current net cost and the " +
        "additional aid you are requesting if you " +
        "know them, so the remaining gap is a real " +
        "number instead of unknown.");
    if (!appeal.deadline)
      steps.push("Ask " + college + " for its appeal " +
        "deadline and enter the date it gives you — " +
        "ClassCircle does not know it and will not " +
        "invent one.");
    steps.push("Read the appeal-letter script below, " +
      "fill every bracketed placeholder with your own " +
      "facts, and check the college's own " +
      "instructions for how it wants appeals sent.");
    steps.push("Submit through the college's own " +
      "channel yourself, then mark this appeal " +
      "submitted here. The college decides; no " +
      "outcome is promised.");
    return steps;
  }
  /* Copyable script from the student's own entries
     only. Anything not entered is a bracketed
     placeholder, never an invented fact. */
  function aidAppealScript(appeal) {
    appeal = appeal || {};
    var college = appeal.college || "[college name]";
    var typeLabel = AID_APPEAL_TYPE_LABELS[appeal.type];
    var netCost = aidAppealAmountValue(appeal.netCost);
    var requested =
      aidAppealAmountValue(appeal.requestedAid);
    var readiness = aidAppealReadiness(appeal);
    var lines = [
      "Dear Financial Aid Office at " + college + ",",
      "",
      "I am writing to ask you to review my financial " +
        "aid" + (typeLabel
          ? " (" + typeLabel.toLowerCase() + ")"
          : "") + ". " +
        (appeal.note
          ? appeal.note
          : "[Describe what changed or what needs " +
            "correcting, in your own words.]"),
      "",
      (netCost !== null && isFinite(netCost)
        ? "My current net cost is " +
          aidAppealMoneyLabel(netCost) + " per year. "
        : "[Add your current net cost per year if " +
          "you know it.] ") +
      (requested !== null && isFinite(requested)
        ? "I am asking whether additional aid of " +
          aidAppealMoneyLabel(requested) +
          " per year is possible."
        : "I am asking whether additional aid of " +
          "[amount] per year is possible."),
      "",
      readiness.ready.length
        ? "I can provide: " +
          readiness.ready.map(function (doc) {
            return AID_APPEAL_DOC_LABELS[doc]
              .toLowerCase();
          }).join(", ") + "."
        : "I can provide: [list the documents you " +
          "can send].",
      "",
      "Please tell me the next steps and anything " +
        "else you need from me. Thank you for looking " +
        "again.",
      "",
      "[Your full name]",
      "[Student ID, only if the college asks for it]"
    ];
    return lines.join("\n");
  }
  function aidAppealNote() {
    return "This is a thinking aid on this device " +
      "only — nothing is sent or synced, documents " +
      "are checklist names only with no uploads, and " +
      "every appeal is editable and deletable. The " +
      "college decides every appeal and no outcome " +
      "is promised. ClassCircle does not know any " +
      "college's deadline, policy, or success rate, " +
      "and it never invents them; a deadline here is " +
      "only the date you entered. Never type a " +
      "password, SSN, or ID number here. Safety and " +
      "belonging are never paywalled.";
  }
  function aidAppealSummary(state, today) {
    var clean = aidAppealState(state);
    var lines = ["Financial aid appeals"];
    if (!clean.appeals.length)
      lines.push("", "- Nothing here yet. Add a " +
        "college when you are ready to ask it to " +
        "look again.");
    clean.appeals.forEach(function (appeal) {
      var gap = aidAppealGap(appeal);
      var readiness = aidAppealReadiness(appeal);
      var days = aidAppealDaysToDeadline(appeal, today);
      lines.push("", appeal.college + " — " +
        AID_APPEAL_TYPE_LABELS[appeal.type] + " (" +
        AID_APPEAL_STATUS_LABELS[appeal.status] + ")");
      lines.push("- " + gap.label);
      lines.push("- Documents marked ready: " +
        readiness.readyCount + " of " +
        readiness.total + ".");
      lines.push(appeal.deadline
        ? "- Deadline you entered: " +
          appeal.deadline + (days === null ? ""
            : days < 0
              ? " (passed " + (-days) + " days ago)"
              : " (" + days + " days away)") + "."
        : "- No deadline entered. ClassCircle does " +
          "not know the college's deadline.");
      aidAppealFlags(appeal, today).forEach(
        function (flag) {
          lines.push("- Flag: " + flag.label);
        });
    });
    lines.push("", aidAppealNote());
    return lines.join("\n");
  }

  /* v1.47 Transfer Credit Planner: track courses you
     hope will transfer, with your own facts in order.
     Up to 20 courses with where taken, credits, grade
     earned, an optional target requirement, status, a
     document checklist by name only (no uploads), and
     a note. Credit totals by status, readiness, flags,
     ordered next steps, and a registrar/advisor script
     are pure logic over the student's own entries;
     unknown stays unknown and no transfer policy,
     deadline, minimum grade, or guarantee is invented.
     The receiving college decides; no outcome is
     promised. The secret/PII guard reuses the
     study-memory guard and never stores refused text.
     State stays on the device (app.js). */
  var TRANSFER_CREDIT_GRADES = ["A", "B", "C", "D", "F",
    "pass-fail", "in-progress", "not-yet"];
  var TRANSFER_CREDIT_GRADE_LABELS = {
    A: "A", B: "B", C: "C", D: "D", F: "F",
    "pass-fail": "Pass/fail",
    "in-progress": "In progress",
    "not-yet": "Not yet taken"
  };
  var TRANSFER_CREDIT_STATUSES = ["planned", "taken",
    "transcript-sent", "under-review",
    "accepted-as-elective",
    "accepted-for-requirement", "not-accepted"];
  var TRANSFER_CREDIT_STATUS_LABELS = {
    planned: "Planned",
    taken: "Taken",
    "transcript-sent": "Transcript sent",
    "under-review": "Under review",
    "accepted-as-elective": "Accepted as elective",
    "accepted-for-requirement":
      "Accepted for a requirement",
    "not-accepted": "Not accepted"
  };
  var TRANSFER_CREDIT_DOCS = ["official-transcript",
    "course-syllabus", "course-description",
    "catalog-page"];
  var TRANSFER_CREDIT_DOC_LABELS = {
    "official-transcript": "Official transcript",
    "course-syllabus": "Course syllabus",
    "course-description": "Course description",
    "catalog-page": "Catalog page"
  };
  var TRANSFER_CREDIT_MAX_COURSES = 20;
  var TRANSFER_CREDIT_MAX_COURSE = 80;
  var TRANSFER_CREDIT_MAX_WHERE = 80;
  var TRANSFER_CREDIT_MAX_TARGET = 80;
  var TRANSFER_CREDIT_MAX_NOTE = 280;
  var TRANSFER_CREDIT_MAX_CREDITS = 6;
  function transferCreditSecretRisk(text) {
    return studyMemorySecretRisk(text);
  }
  function transferCreditCreditsValue(input) {
    if (input === undefined || input === null ||
        (typeof input === "string" &&
         input.trim() === ""))
      return null;
    if (typeof input === "number") return input;
    if (typeof input === "string")
      return Number(input.trim());
    return NaN;
  }
  function transferCreditCleanDocs(docs) {
    var out = {};
    TRANSFER_CREDIT_DOCS.forEach(function (doc) {
      out[doc] = Array.isArray(docs)
        ? docs.indexOf(doc) !== -1
        : !!(docs && docs[doc] === true);
    });
    return out;
  }
  function transferCreditText(input, key) {
    return typeof input[key] === "string"
      ? input[key].trim() : "";
  }
  function validateTransferCreditInput(input) {
    input = input || {};
    var errors = {};
    var course = transferCreditText(input, "course");
    if (!course)
      errors.course = "Add the course name or code " +
        "first.";
    else if (course.length >
        TRANSFER_CREDIT_MAX_COURSE)
      errors.course = "Keep the course name or code " +
        "to " + TRANSFER_CREDIT_MAX_COURSE +
        " characters or less.";
    var whereTaken =
      transferCreditText(input, "whereTaken");
    if (input.whereTaken !== undefined &&
        input.whereTaken !== null &&
        typeof input.whereTaken !== "string")
      errors.whereTaken = "Where taken is up to " +
        TRANSFER_CREDIT_MAX_WHERE + " characters.";
    else if (!whereTaken)
      errors.whereTaken = "Add where you took (or " +
        "plan to take) this course.";
    else if (whereTaken.length >
        TRANSFER_CREDIT_MAX_WHERE)
      errors.whereTaken = "Keep where taken to " +
        TRANSFER_CREDIT_MAX_WHERE +
        " characters or less.";
    var credits =
      transferCreditCreditsValue(input.credits);
    if (credits === null || !isFinite(credits) ||
        credits < 0 ||
        credits > TRANSFER_CREDIT_MAX_CREDITS)
      errors.credits = "Credits must be a number " +
        "from 0 to " + TRANSFER_CREDIT_MAX_CREDITS +
        " — the credits the course carries where you " +
        "took it.";
    if (TRANSFER_CREDIT_GRADES.indexOf(input.grade) ===
        -1)
      errors.grade = "Pick the grade earned: A, B, " +
        "C, D, F, pass/fail, in progress, or not yet " +
        "taken.";
    var target =
      transferCreditText(input, "targetRequirement");
    if (input.targetRequirement !== undefined &&
        input.targetRequirement !== null &&
        (typeof input.targetRequirement !== "string" ||
         target.length > TRANSFER_CREDIT_MAX_TARGET))
      errors.targetRequirement = "Target requirement " +
        "is optional, up to " +
        TRANSFER_CREDIT_MAX_TARGET + " characters.";
    if (TRANSFER_CREDIT_STATUSES.indexOf(input.status)
        === -1)
      errors.status = "Pick a status: planned, " +
        "taken, transcript sent, under review, " +
        "accepted as elective, accepted for a " +
        "requirement, or not accepted.";
    if (input.docs !== undefined && input.docs !== null) {
      var docsOk = Array.isArray(input.docs)
        ? input.docs.every(function (doc) {
            return TRANSFER_CREDIT_DOCS
              .indexOf(doc) !== -1;
          })
        : typeof input.docs === "object" &&
          Object.keys(input.docs).every(function (doc) {
            return TRANSFER_CREDIT_DOCS
              .indexOf(doc) !== -1;
          });
      if (!docsOk)
        errors.docs = "Documents are checklist names " +
          "only — pick from the listed documents. " +
          "Nothing is uploaded.";
    }
    if (input.note !== undefined && input.note !== null &&
        (typeof input.note !== "string" ||
         input.note.trim().length >
           TRANSFER_CREDIT_MAX_NOTE))
      errors.note = "Note is optional, up to " +
        TRANSFER_CREDIT_MAX_NOTE + " characters.";
    if (!errors.course && !errors.whereTaken &&
        !errors.targetRequirement && !errors.note) {
      var risk = transferCreditSecretRisk(course) ||
        transferCreditSecretRisk(whereTaken) ||
        transferCreditSecretRisk(target) ||
        transferCreditSecretRisk(
          String(input.note || ""));
      if (risk) errors.course = risk.reason;
    }
    return errors;
  }
  function transferCreditCleanCourse(entry) {
    if (!entry || typeof entry !== "object")
      return null;
    var id = typeof entry.id === "string"
      ? entry.id.trim() : "";
    if (!id || id.length > 80) return null;
    var input = { course: entry.course,
      whereTaken: entry.whereTaken,
      credits: entry.credits, grade: entry.grade,
      targetRequirement: entry.targetRequirement || "",
      status: entry.status, docs: entry.docs,
      note: entry.note || "" };
    if (Object.keys(validateTransferCreditInput(input))
        .length) return null;
    return transferCreditFromInput(id, input);
  }
  function transferCreditState(raw) {
    var courses = [];
    if (raw && Array.isArray(raw.courses)) {
      var seen = {};
      raw.courses.forEach(function (entry) {
        var clean = transferCreditCleanCourse(entry);
        if (clean && !seen[clean.id]) {
          seen[clean.id] = 1;
          courses.push(clean);
        }
      });
      courses = courses.slice(
        0, TRANSFER_CREDIT_MAX_COURSES);
    }
    return { courses: courses };
  }
  function transferCreditFromInput(id, input) {
    return { id: id,
      course: input.course.trim(),
      whereTaken: String(input.whereTaken || "").trim(),
      credits: Math.round(
        transferCreditCreditsValue(input.credits) *
          100) / 100,
      grade: input.grade,
      targetRequirement:
        String(input.targetRequirement || "").trim(),
      status: input.status,
      docs: transferCreditCleanDocs(input.docs),
      note: String(input.note || "").trim() };
  }
  function transferCreditAdd(state, input, meta) {
    var clean = transferCreditState(state);
    meta = meta || {};
    var errors = validateTransferCreditInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    if (clean.courses.length >=
        TRANSFER_CREDIT_MAX_COURSES)
      return { ok: false, state: clean,
        reason: "Your planner holds " +
          TRANSFER_CREDIT_MAX_COURSES + " courses, " +
          "the on-device limit. Delete a course you " +
          "no longer need, then add again." };
    var id = typeof meta.id === "string" && meta.id
      ? meta.id : "tc-" + (clean.courses.length + 1);
    var baseId = id, n = 2;
    while (clean.courses.some(function (c) {
        return c.id === id; }))
      id = baseId + "-" + (n++);
    var entry = transferCreditFromInput(id, input);
    clean.courses = clean.courses.concat([entry]);
    return { ok: true, state: clean, course: entry };
  }
  function transferCreditEdit(state, id, input) {
    var clean = transferCreditState(state);
    var index = -1;
    clean.courses.forEach(function (c, i) {
      if (c.id === id) index = i;
    });
    if (index === -1)
      return { ok: false, state: clean,
        reason: "That course is no longer here." };
    var errors = validateTransferCreditInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    clean.courses[index] =
      transferCreditFromInput(id, input);
    return { ok: true, state: clean,
      course: clean.courses[index] };
  }
  function transferCreditDelete(state, id) {
    var clean = transferCreditState(state);
    var entry = clean.courses.filter(function (c) {
      return c.id === id; })[0] || null;
    if (!entry)
      return { ok: false, state: clean,
        reason: "That course is no longer here." };
    clean.courses = clean.courses.filter(function (c) {
      return c.id !== id; });
    return { ok: true, state: clean, course: entry };
  }
  function transferCreditToggleDoc(state, id, doc) {
    var clean = transferCreditState(state);
    if (TRANSFER_CREDIT_DOCS.indexOf(doc) === -1)
      return { ok: false, state: clean,
        reason: "That document is not part of the " +
          "checklist. Documents are names only — " +
          "nothing is uploaded." };
    var entry = clean.courses.filter(function (c) {
      return c.id === id; })[0] || null;
    if (!entry)
      return { ok: false, state: clean,
        reason: "That course is no longer here." };
    entry.docs[doc] = !entry.docs[doc];
    return { ok: true, state: clean, course: entry,
      doc: doc, done: entry.docs[doc] };
  }
  function transferCreditIsAccepted(entry) {
    return !!entry &&
      (entry.status === "accepted-as-elective" ||
       entry.status === "accepted-for-requirement");
  }
  /* Credit totals by the status the student recorded.
     Sums of entered credits only — not a prediction.
     The receiving college decides what counts. */
  function transferCreditTotals(state) {
    var clean = transferCreditState(state);
    var byStatus = {};
    var counts = {};
    TRANSFER_CREDIT_STATUSES.forEach(function (st) {
      byStatus[st] = 0;
      counts[st] = 0;
    });
    var total = 0;
    clean.courses.forEach(function (entry) {
      byStatus[entry.status] = Math.round(
        (byStatus[entry.status] + entry.credits) *
          100) / 100;
      counts[entry.status]++;
      total = Math.round(
        (total + entry.credits) * 100) / 100;
    });
    var accepted = Math.round(
      (byStatus["accepted-as-elective"] +
       byStatus["accepted-for-requirement"]) * 100) /
      100;
    return { byStatus: byStatus, counts: counts,
      acceptedCredits: accepted,
      acceptedElectiveCredits:
        byStatus["accepted-as-elective"],
      acceptedRequirementCredits:
        byStatus["accepted-for-requirement"],
      underReviewCredits: byStatus["under-review"],
      notAcceptedCredits: byStatus["not-accepted"],
      totalCredits: total,
      courseCount: clean.courses.length,
      label: "Accepted so far (as you recorded it): " +
        accepted + " credits. Under review: " +
        byStatus["under-review"] + " credits. Not " +
        "accepted: " + byStatus["not-accepted"] +
        " credits. These are sums of your own " +
        "entries, not a prediction — the receiving " +
        "college decides what counts." };
  }
  function transferCreditReadiness(entry) {
    var docs = transferCreditCleanDocs(
      entry && entry.docs);
    var ready = TRANSFER_CREDIT_DOCS.filter(
      function (doc) { return docs[doc]; });
    var missing = TRANSFER_CREDIT_DOCS.filter(
      function (doc) { return !docs[doc]; });
    var label = ready.length === 0
      ? "No documents marked ready yet"
      : ready.length === TRANSFER_CREDIT_DOCS.length
        ? "All listed documents marked ready"
        : "Some documents marked ready";
    return { readyCount: ready.length,
      total: TRANSFER_CREDIT_DOCS.length, ready: ready,
      missing: missing, label: label,
      note: "Readiness is only your checklist count. " +
        "It does not mean a college requires every " +
        "listed document — check the receiving " +
        "college's own instructions for what it asks " +
        "for." };
  }
  function transferCreditFlags(entry) {
    entry = entry || {};
    var flags = [];
    var docs = transferCreditCleanDocs(entry.docs);
    if (transferCreditIsAccepted(entry) &&
        !docs["official-transcript"])
      flags.push({ id: "accepted-no-transcript",
        label: "Marked accepted, but no official " +
          "transcript is marked ready. If a " +
          "transcript was sent, mark it here so your " +
          "record matches what the receiving college " +
          "has; if not, ask the college what it " +
          "needs to record the decision." });
    if (entry.grade === "in-progress" &&
        transferCreditIsAccepted(entry))
      flags.push({ id: "in-progress-accepted",
        label: "Grade is in progress, but the status " +
          "says accepted. A course still in progress " +
          "usually has no final grade to decide on " +
          "yet — check which of the two is right and " +
          "fix the record." });
    if (entry.status === "not-accepted" &&
        !String(entry.note || "").trim())
      flags.push({ id: "not-accepted-no-note",
        label: "Marked not accepted with no note. " +
          "Write down what the receiving college " +
          "actually decided and who told you, so " +
          "you do not have to guess later." });
    return flags;
  }
  function transferCreditNextSteps(entry) {
    entry = entry || {};
    var steps = [];
    var docs = transferCreditCleanDocs(entry.docs);
    var readiness = transferCreditReadiness(entry);
    var course = entry.course || "this course";
    transferCreditFlags(entry).forEach(
      function (flag) {
        if (flag.id === "in-progress-accepted")
          steps.push("Fix the record first: " + course +
            " cannot be both in progress and " +
            "accepted. Update the grade or the " +
            "status to match what is true.");
        else if (flag.id === "not-accepted-no-note")
          steps.push("Record what the receiving " +
            "college decided about " + course + " in " +
            "the note, in your own words.");
      });
    if (entry.status === "not-accepted") {
      steps.push("Ask your advisor what " + course +
        " not counting means for your plan — a " +
        "different course, a different term, or an " +
        "elective you still need. ClassCircle does " +
        "not know the college's policy.");
      steps.push("Keep the documents you gathered; " +
        "they may still help for another course or " +
        "a later review if the college offers one.");
      return steps;
    }
    if (transferCreditIsAccepted(entry)) {
      if (!docs["official-transcript"])
        steps.push("Make sure an official transcript " +
          "for " + course + " reaches the receiving " +
          "college through its own channel, and " +
          "mark it here when it has.");
      steps.push("Check where the accepted credit " +
        "landed in your degree record" +
        (entry.targetRequirement
          ? " — you hoped it would fill " +
            entry.targetRequirement + "."
          : ".") +
        " If it landed somewhere else, ask your " +
        "advisor whether that is final.");
      return steps;
    }
    if (entry.status === "under-review" ||
        entry.status === "transcript-sent") {
      if (readiness.missing.length)
        steps.push("Be ready to send what is still " +
          "unmarked (" + readiness.missing.map(
            function (doc) {
              return TRANSFER_CREDIT_DOC_LABELS[doc];
            }).join(", ") + ") if the college asks — " +
          "mark each one here when you have it. " +
          "Nothing is uploaded here.");
      steps.push("Wait for the receiving college's " +
        "decision, and check the channel it told " +
        "you to watch. ClassCircle cannot check it " +
        "for you and nothing here was sent by " +
        "ClassCircle.");
      return steps;
    }
    if (entry.grade === "not-yet" ||
        entry.status === "planned")
      steps.push("Before you rely on " + course +
        " counting, ask the receiving college " +
        "whether it would accept it" +
        (entry.targetRequirement
          ? " for " + entry.targetRequirement
          : "") +
        " — get the answer in writing if you can. " +
        "ClassCircle does not know its policy and " +
        "will not invent one.");
    if (!docs["official-transcript"] &&
        entry.grade !== "not-yet" &&
        entry.grade !== "in-progress")
      steps.push("Order an official transcript from " +
        (entry.whereTaken || "where you took it") +
        " through that college's own channel, and " +
        "mark it here when it is sent.");
    if (readiness.missing.length)
      steps.push("Gather the documents that apply " +
        "(" + readiness.missing.map(function (doc) {
          return TRANSFER_CREDIT_DOC_LABELS[doc];
        }).join(", ") + ") and mark each one ready " +
        "by name. Not every document applies to " +
        "every course, and nothing is uploaded " +
        "here.");
    if (!entry.targetRequirement)
      steps.push("Write down which requirement you " +
        "hope " + course + " fills, or leave it " +
        "blank if you do not know yet — unknown " +
        "stays unknown.");
    steps.push("Use the registrar/advisor script " +
      "below, fill every bracketed placeholder with " +
      "your own facts, and ask through the " +
      "receiving college's own channel. The " +
      "receiving college decides; no outcome is " +
      "promised.");
    return steps;
  }
  /* Copyable script from the student's own entries
     only. Anything not entered is a bracketed
     placeholder, never an invented fact. */
  function transferCreditScript(entry) {
    entry = entry || {};
    var course = entry.course || "[course name/code]";
    var readiness = transferCreditReadiness(entry);
    var gradeLabel =
      TRANSFER_CREDIT_GRADE_LABELS[entry.grade];
    var credits =
      transferCreditCreditsValue(entry.credits);
    var lines = [
      "Hello,",
      "",
      "I am asking how one course I " +
        (entry.grade === "not-yet" ||
         entry.status === "planned"
          ? "plan to take" : "took") +
        " would be evaluated for transfer credit: " +
        course +
        (entry.whereTaken
          ? " at " + entry.whereTaken : " at " +
            "[where you took it]") +
        (credits !== null && isFinite(credits)
          ? ", " + credits + " credits"
          : ", [number] credits") +
        (gradeLabel
          ? ", grade: " + (gradeLabel.length === 1
              ? gradeLabel
              : gradeLabel.toLowerCase())
          : ", grade: [grade earned]") + ".",
      "",
      entry.targetRequirement
        ? "I am hoping it might fill: " +
          entry.targetRequirement + ". Could you " +
          "tell me whether it can count for that, " +
          "count as an elective, or not count?"
        : "Could you tell me whether it can count " +
          "toward a requirement, count as an " +
          "elective, or not count? [Add the " +
          "requirement you hope it fills, if you " +
          "know it.]",
      "",
      readiness.ready.length
        ? "I can provide: " +
          readiness.ready.map(function (doc) {
            return TRANSFER_CREDIT_DOC_LABELS[doc]
              .toLowerCase();
          }).join(", ") + "."
        : "I can provide: [list the documents you " +
          "can send].",
      "",
      "Please tell me the next steps and anything " +
        "else you need from me. Thank you for " +
        "checking.",
      "",
      "[Your full name]",
      "[Student ID, only if the college asks for it]"
    ];
    return lines.join("\n");
  }
  function transferCreditNote() {
    return "This is a thinking aid on this device " +
      "only — nothing is sent or synced, documents " +
      "are checklist names only with no uploads, and " +
      "every course is editable and deletable. The " +
      "receiving college decides what counts and no " +
      "outcome is promised. ClassCircle does not " +
      "know any college's transfer policy, deadline, " +
      "or minimum grade, and it never invents them; " +
      "what is not entered stays unknown. Never " +
      "type a password, SSN, or ID number here. " +
      "Safety and belonging are never paywalled.";
  }
  function transferCreditSummary(state) {
    var clean = transferCreditState(state);
    var totals = transferCreditTotals(clean);
    var lines = ["Transfer credit plan"];
    if (!clean.courses.length)
      lines.push("", "- Nothing here yet. Add a " +
        "course you hope will transfer when you are " +
        "ready.");
    else {
      lines.push("", totals.label);
      TRANSFER_CREDIT_STATUSES.forEach(
        function (st) {
          if (totals.counts[st])
            lines.push("- " +
              TRANSFER_CREDIT_STATUS_LABELS[st] +
              ": " + totals.byStatus[st] +
              " credits (" + totals.counts[st] +
              (totals.counts[st] === 1
                ? " course" : " courses") + ").");
        });
    }
    clean.courses.forEach(function (entry) {
      var readiness = transferCreditReadiness(entry);
      lines.push("", entry.course + " — " +
        entry.credits + " credits at " +
        entry.whereTaken + " (" +
        TRANSFER_CREDIT_STATUS_LABELS[entry.status] +
        ", grade " +
        TRANSFER_CREDIT_GRADE_LABELS[entry.grade] +
        ")");
      lines.push(entry.targetRequirement
        ? "- Hoping it fills: " +
          entry.targetRequirement + "."
        : "- Target requirement not entered — " +
          "unknown stays unknown.");
      lines.push("- Documents marked ready: " +
        readiness.readyCount + " of " +
        readiness.total + ".");
      if (entry.note)
        lines.push("- Note: " + entry.note);
      transferCreditFlags(entry).forEach(
        function (flag) {
          lines.push("- Flag: " + flag.label);
        });
    });
    lines.push("", transferCreditNote());
    return lines.join("\n");
  }

  /* v1.48.0 Degree Progress Planner: am I on track,
     from my own degree-audit numbers. Up to 16
     requirement categories copied by the student from
     their own degree audit or catalog: kind, credits
     required, done, and in progress, and a note.
     Remaining credits, percent done, flags, ordered
     next steps, and an advisor script are pure logic
     over the student's own entries; no requirement,
     catalog rule, graduation date, or guarantee is
     invented. The college degree audit and advisor
     are the source of truth. The secret/PII guard
     reuses the study-memory guard and never stores
     refused text. State stays on the device (app.js). */
  var DEGREE_PROGRESS_KINDS = ["general-education",
    "major", "minor", "elective", "other"];
  var DEGREE_PROGRESS_KIND_LABELS = {
    "general-education": "General education",
    major: "Major", minor: "Minor",
    elective: "Elective", other: "Other"
  };
  var DEGREE_PROGRESS_MAX_CATEGORIES = 16;
  var DEGREE_PROGRESS_MAX_NAME = 80;
  var DEGREE_PROGRESS_MAX_NOTE = 280;
  var DEGREE_PROGRESS_MAX_CREDITS = 200;
  function degreeProgressSecretRisk(text) {
    return studyMemorySecretRisk(text);
  }
  function degreeProgressNumber(input) {
    if (input === undefined || input === null ||
        (typeof input === "string" &&
         input.trim() === ""))
      return null;
    if (typeof input === "number") return input;
    if (typeof input === "string")
      return Number(input.trim());
    return NaN;
  }
  function degreeProgressRound(n) {
    return Math.round(n * 100) / 100;
  }
  function validateDegreeProgressInput(input) {
    input = input || {};
    var errors = {};
    var name = typeof input.name === "string"
      ? input.name.trim() : "";
    if (!name)
      errors.name = "Add the requirement category " +
        "name first — copy it from your degree " +
        "audit or catalog.";
    else if (name.length > DEGREE_PROGRESS_MAX_NAME)
      errors.name = "Keep the category name to " +
        DEGREE_PROGRESS_MAX_NAME +
        " characters or less.";
    if (DEGREE_PROGRESS_KINDS.indexOf(input.kind) === -1)
      errors.kind = "Pick a kind: general " +
        "education, major, minor, elective, or other.";
    [["creditsRequired", "Credits required"],
     ["creditsDone", "Credits done"],
     ["creditsInProgress", "Credits in progress"]]
      .forEach(function (pair) {
        var value = degreeProgressNumber(input[pair[0]]);
        if (value === null || !isFinite(value) ||
            value < 0 ||
            value > DEGREE_PROGRESS_MAX_CREDITS)
          errors[pair[0]] = pair[1] + " must be a " +
            "number from 0 to " +
            DEGREE_PROGRESS_MAX_CREDITS +
            " — the number from your own degree " +
            "audit, not a guess.";
      });
    if (input.note !== undefined && input.note !== null &&
        (typeof input.note !== "string" ||
         input.note.trim().length >
           DEGREE_PROGRESS_MAX_NOTE))
      errors.note = "Note is optional, up to " +
        DEGREE_PROGRESS_MAX_NOTE + " characters.";
    if (!errors.name && !errors.note) {
      var risk = degreeProgressSecretRisk(name) ||
        degreeProgressSecretRisk(
          String(input.note || ""));
      if (risk) errors.name = risk.reason;
    }
    return errors;
  }
  function degreeProgressFromInput(id, input) {
    return { id: id, name: input.name.trim(),
      kind: input.kind,
      creditsRequired: degreeProgressRound(
        degreeProgressNumber(input.creditsRequired)),
      creditsDone: degreeProgressRound(
        degreeProgressNumber(input.creditsDone)),
      creditsInProgress: degreeProgressRound(
        degreeProgressNumber(input.creditsInProgress)),
      note: String(input.note || "").trim() };
  }
  function degreeProgressCleanCategory(entry) {
    if (!entry || typeof entry !== "object")
      return null;
    var id = typeof entry.id === "string"
      ? entry.id.trim() : "";
    if (!id || id.length > 80) return null;
    var input = { name: entry.name, kind: entry.kind,
      creditsRequired: entry.creditsRequired,
      creditsDone: entry.creditsDone,
      creditsInProgress: entry.creditsInProgress,
      note: entry.note || "" };
    if (Object.keys(validateDegreeProgressInput(input))
        .length) return null;
    return degreeProgressFromInput(id, input);
  }
  function degreeProgressState(raw) {
    var categories = [];
    if (raw && Array.isArray(raw.categories)) {
      var seen = {};
      raw.categories.forEach(function (entry) {
        var clean = degreeProgressCleanCategory(entry);
        if (clean && !seen[clean.id]) {
          seen[clean.id] = 1;
          categories.push(clean);
        }
      });
      categories = categories.slice(
        0, DEGREE_PROGRESS_MAX_CATEGORIES);
    }
    return { categories: categories };
  }
  function degreeProgressAdd(state, input, meta) {
    var clean = degreeProgressState(state);
    meta = meta || {};
    var errors = validateDegreeProgressInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    if (clean.categories.length >=
        DEGREE_PROGRESS_MAX_CATEGORIES)
      return { ok: false, state: clean,
        reason: "Your planner holds " +
          DEGREE_PROGRESS_MAX_CATEGORIES +
          " categories, the on-device limit. " +
          "Delete a category you no longer need, " +
          "then add again." };
    var id = typeof meta.id === "string" && meta.id
      ? meta.id : "dp-" + (clean.categories.length + 1);
    var baseId = id, n = 2;
    while (clean.categories.some(function (c) {
        return c.id === id; }))
      id = baseId + "-" + (n++);
    var entry = degreeProgressFromInput(id, input);
    clean.categories = clean.categories.concat([entry]);
    return { ok: true, state: clean, category: entry };
  }
  function degreeProgressEdit(state, id, input) {
    var clean = degreeProgressState(state);
    var index = -1;
    clean.categories.forEach(function (c, i) {
      if (c.id === id) index = i;
    });
    if (index === -1)
      return { ok: false, state: clean,
        reason: "That category is no longer here." };
    var errors = validateDegreeProgressInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    clean.categories[index] =
      degreeProgressFromInput(id, input);
    return { ok: true, state: clean,
      category: clean.categories[index] };
  }
  function degreeProgressDelete(state, id) {
    var clean = degreeProgressState(state);
    var entry = clean.categories.filter(function (c) {
      return c.id === id; })[0] || null;
    if (!entry)
      return { ok: false, state: clean,
        reason: "That category is no longer here." };
    clean.categories = clean.categories.filter(
      function (c) { return c.id !== id; });
    return { ok: true, state: clean, category: entry };
  }
  /* Remaining and percent from entered numbers only.
     Arithmetic, not an official audit and not a
     graduation prediction. */
  function degreeProgressCategory(entry) {
    entry = entry || {};
    var required = degreeProgressNumber(
      entry.creditsRequired) || 0;
    var done = degreeProgressNumber(
      entry.creditsDone) || 0;
    var inProgress = degreeProgressNumber(
      entry.creditsInProgress) || 0;
    var remaining = degreeProgressRound(
      Math.max(0, required - done));
    var remainingAfterInProgress =
      degreeProgressRound(Math.max(0,
        required - done - inProgress));
    var percentDone = required > 0
      ? Math.round(done / required * 100) : null;
    var status = required === 0
      ? "no-requirement-entered"
      : done >= required ? "complete"
      : remainingAfterInProgress === 0
        ? "covered-by-in-progress"
        : "remaining";
    var label = status === "complete"
      ? "Complete as entered: " + done + " of " +
        required + " credits done."
      : status === "covered-by-in-progress"
        ? remaining + " credits still to finish, " +
          "covered by the " + inProgress +
          " in progress as entered — finishing " +
          "them is what counts."
        : status === "remaining"
          ? remainingAfterInProgress +
            " credits remaining after in-progress " +
            "credits, as entered."
          : "No credits required entered for this " +
            "category — unknown stays unknown.";
    return { creditsRequired: required,
      creditsDone: done,
      creditsInProgress: inProgress,
      remainingCredits: remaining,
      remainingAfterInProgress:
        remainingAfterInProgress,
      percentDone: percentDone, status: status,
      label: label };
  }
  function degreeProgressTotals(state) {
    var clean = degreeProgressState(state);
    var required = 0, done = 0, inProgress = 0;
    clean.categories.forEach(function (entry) {
      required = degreeProgressRound(
        required + entry.creditsRequired);
      done = degreeProgressRound(
        done + entry.creditsDone);
      inProgress = degreeProgressRound(
        inProgress + entry.creditsInProgress);
    });
    var remaining = degreeProgressRound(
      Math.max(0, required - done));
    var remainingAfterInProgress =
      degreeProgressRound(Math.max(0,
        required - done - inProgress));
    var percentDone = required > 0
      ? Math.round(done / required * 100) : null;
    return { categoryCount: clean.categories.length,
      creditsRequired: required, creditsDone: done,
      creditsInProgress: inProgress,
      remainingCredits: remaining,
      remainingAfterInProgress:
        remainingAfterInProgress,
      percentDone: percentDone,
      label: clean.categories.length
        ? "As you entered it: " + done + " of " +
          required + " credits done" +
          (percentDone === null ? ""
            : " (" + percentDone + "%)") + ", " +
          inProgress + " in progress, " +
          remainingAfterInProgress +
          " remaining after in-progress credits. " +
          "Arithmetic on your own entries, not an " +
          "official audit — your degree audit and " +
          "advisor are the source of truth."
        : "Nothing here yet. Copy a requirement " +
          "category from your own degree audit or " +
          "catalog to start." };
  }
  function degreeProgressFlags(entry) {
    entry = entry || {};
    var flags = [];
    var calc = degreeProgressCategory(entry);
    if (calc.creditsRequired > 0 &&
        calc.creditsDone > calc.creditsRequired)
      flags.push({ id: "done-above-required",
        label: "Credits done (" + calc.creditsDone +
          ") are above credits required (" +
          calc.creditsRequired + "). Extra credits " +
          "may count elsewhere or not at all — " +
          "check your degree audit, and fix the " +
          "numbers here if one is wrong." });
    else if (calc.creditsRequired > 0 &&
        calc.creditsDone + calc.creditsInProgress >
          calc.creditsRequired)
      flags.push({ id: "done-plus-in-progress-above",
        label: "Done plus in-progress credits (" +
          degreeProgressRound(calc.creditsDone +
            calc.creditsInProgress) +
          ") are above credits required (" +
          calc.creditsRequired + "). One of these " +
          "courses may not be needed for this " +
          "category — ask your advisor before you " +
          "rely on it." });
    if (calc.status === "remaining" &&
        !String(entry.note || "").trim())
      flags.push({ id: "remaining-no-note",
        label: calc.remainingAfterInProgress +
          " credits are still remaining with no " +
          "note. Write down which courses you plan " +
          "to use, so the plan is not only in your " +
          "head." });
    return flags;
  }
  function degreeProgressNextSteps(entry) {
    entry = entry || {};
    var calc = degreeProgressCategory(entry);
    var name = entry.name || "this category";
    var steps = [];
    degreeProgressFlags(entry).forEach(
      function (flag) {
        if (flag.id === "remaining-no-note")
          steps.push("Write the plan for " + name +
            " in the note: which courses, which " +
            "term, in your own words.");
        else
          steps.push("Check " + name + " against " +
            "your degree audit: " + flag.label);
      });
    if (calc.status === "complete") {
      steps.push("Confirm " + name + " shows as " +
        "complete in your official degree audit, " +
        "not only here.");
      return steps;
    }
    if (calc.status === "covered-by-in-progress") {
      steps.push("Finish the in-progress credits " +
        "for " + name + " — they only count when " +
        "the courses are completed and recorded.");
      steps.push("After grades post, update the " +
        "done credits here and check the official " +
        "degree audit matches.");
      return steps;
    }
    if (calc.status === "no-requirement-entered") {
      steps.push("Look up how many credits " + name +
        " requires in your catalog or degree " +
        "audit and enter that number — " +
        "ClassCircle will not invent it.");
      return steps;
    }
    steps.push("Pick courses for the remaining " +
      calc.remainingAfterInProgress + " credits " +
      "in " + name + " from your catalog, and " +
      "note them here before registration.");
    steps.push("Use the advisor script below, fill " +
      "every bracketed placeholder with your own " +
      "facts, and ask through your college's own " +
      "channel. Your advisor and degree audit " +
      "decide what counts; no outcome is promised.");
    return steps;
  }
  /* Copyable script from the student's own entries
     only. Anything not entered is a bracketed
     placeholder, never an invented fact. */
  function degreeProgressScript(state) {
    var clean = degreeProgressState(state);
    var totals = degreeProgressTotals(clean);
    var lines = [
      "Hello,",
      "",
      "I am checking my degree progress against " +
        "my own degree audit and would like to " +
        "confirm I am reading it right.",
      ""
    ];
    if (!clean.categories.length)
      lines.push("My requirement categories: " +
        "[copy each category from your degree " +
        "audit — name, credits required, done, " +
        "and in progress].");
    clean.categories.forEach(function (entry) {
      var calc = degreeProgressCategory(entry);
      lines.push("- " + entry.name + " (" +
        DEGREE_PROGRESS_KIND_LABELS[entry.kind]
          .toLowerCase() + "): " +
        calc.creditsDone + " of " +
        calc.creditsRequired + " credits done, " +
        calc.creditsInProgress + " in progress, " +
        calc.remainingAfterInProgress +
        " remaining after in-progress credits.");
    });
    if (clean.categories.length)
      lines.push("", "In total I read " +
        totals.creditsDone + " of " +
        totals.creditsRequired + " credits done, " +
        totals.remainingAfterInProgress +
        " remaining after in-progress credits.");
    lines.push("",
      "Could you tell me whether this matches my " +
        "official degree audit, and which courses " +
        "you recommend for what remains? [Add " +
        "your major and expected graduation term " +
        "if you know them.]",
      "",
      "Thank you for checking.",
      "",
      "[Your full name]",
      "[Student ID, only if the college asks " +
        "for it]");
    return lines.join("\n");
  }
  function degreeProgressNote() {
    return "This is a thinking aid on this device " +
      "only — nothing is sent or synced, and every " +
      "category is editable and deletable. The " +
      "numbers are the ones you copied from your " +
      "own degree audit or catalog; ClassCircle " +
      "does not know your college's requirements " +
      "and never invents them. Your degree audit " +
      "and advisor are the source of truth, and " +
      "no graduation outcome is promised. Never " +
      "type a password, SSN, or ID number here. " +
      "Safety and belonging are never paywalled.";
  }
  function degreeProgressSummary(state) {
    var clean = degreeProgressState(state);
    var totals = degreeProgressTotals(clean);
    var lines = ["Degree progress plan", "",
      totals.label];
    clean.categories.forEach(function (entry) {
      var calc = degreeProgressCategory(entry);
      lines.push("", entry.name + " — " +
        DEGREE_PROGRESS_KIND_LABELS[entry.kind]);
      lines.push("- " + calc.label);
      if (entry.note)
        lines.push("- Note: " + entry.note);
      degreeProgressFlags(entry).forEach(
        function (flag) {
          lines.push("- Flag: " + flag.label);
        });
    });
    lines.push("", degreeProgressNote());
    return lines.join("\n");
  }

  /* v1.49.0 Study Abroad Planner: compare programs
     from my own entered facts. Up to 6 programs with
     place, term, kind, status, an optional entered
     deadline, optional estimated cost and aid amounts,
     optional credits hoped for, checklist toggles by
     name only, and a note. Remaining cost, readiness,
     flags, ordered next steps, and an advisor script
     are pure logic over the student's own entries;
     unknown stays unknown and no program, deadline,
     cost, credit rule, eligibility rule, travel
     advice, or acceptance outcome is invented. The
     student's college and program decide. The
     secret/PII guard reuses the study-memory guard
     and never stores refused text. State stays on
     the device (app.js). */
  var STUDY_ABROAD_KINDS = ["semester", "summer",
    "year", "short-term", "other"];
  var STUDY_ABROAD_KIND_LABELS = {
    semester: "Semester", summer: "Summer",
    year: "Year", "short-term": "Short-term",
    other: "Other"
  };
  var STUDY_ABROAD_STATUSES = ["exploring",
    "advisor-meeting", "application-started",
    "submitted", "accepted", "not-going"];
  var STUDY_ABROAD_STATUS_LABELS = {
    exploring: "Exploring",
    "advisor-meeting": "Advisor meeting",
    "application-started": "Application started",
    submitted: "Submitted", accepted: "Accepted",
    "not-going": "Not going"
  };
  var STUDY_ABROAD_CHECKS = ["advisor-meeting",
    "course-approval", "budget-reviewed",
    "aid-checked", "passport-validity-checked",
    "housing-plan-noted"];
  var STUDY_ABROAD_CHECK_LABELS = {
    "advisor-meeting": "Advisor meeting done",
    "course-approval": "Course approval checked",
    "budget-reviewed": "Budget reviewed",
    "aid-checked": "Aid or scholarship checked",
    "passport-validity-checked":
      "Passport validity checked by me",
    "housing-plan-noted": "Housing plan noted"
  };
  var STUDY_ABROAD_MAX_PROGRAMS = 6;
  var STUDY_ABROAD_MAX_PROGRAM = 80;
  var STUDY_ABROAD_MAX_PLACE = 80;
  var STUDY_ABROAD_MAX_TERM = 40;
  var STUDY_ABROAD_MAX_NOTE = 280;
  var STUDY_ABROAD_MAX_CREDITS = 30;
  function studyAbroadSecretRisk(text) {
    return studyMemorySecretRisk(text);
  }
  function studyAbroadCleanChecks(checks) {
    var out = {};
    STUDY_ABROAD_CHECKS.forEach(function (check) {
      out[check] = Array.isArray(checks)
        ? checks.indexOf(check) !== -1
        : !!(checks && checks[check] === true);
    });
    return out;
  }
  function studyAbroadText(input, key) {
    return typeof input[key] === "string"
      ? input[key].trim() : "";
  }
  function validateStudyAbroadInput(input) {
    input = input || {};
    var errors = {};
    var program = studyAbroadText(input, "program");
    if (!program)
      errors.program = "Add the program name first — " +
        "the name as your college or program lists it.";
    else if (program.length > STUDY_ABROAD_MAX_PROGRAM)
      errors.program = "Keep the program name to " +
        STUDY_ABROAD_MAX_PROGRAM +
        " characters or less.";
    [["place", STUDY_ABROAD_MAX_PLACE, "Place"],
     ["term", STUDY_ABROAD_MAX_TERM, "Term"]]
      .forEach(function (pair) {
        var value = studyAbroadText(input, pair[0]);
        if (input[pair[0]] !== undefined &&
            input[pair[0]] !== null &&
            (typeof input[pair[0]] !== "string" ||
             value.length > pair[1]))
          errors[pair[0]] = pair[2] +
            " is optional, up to " + pair[1] +
            " characters.";
      });
    if (STUDY_ABROAD_KINDS.indexOf(input.kind) === -1)
      errors.kind = "Pick a kind: semester, summer, " +
        "year, short-term, or other.";
    if (STUDY_ABROAD_STATUSES.indexOf(input.status) ===
        -1)
      errors.status = "Pick a status: exploring, " +
        "advisor meeting, application started, " +
        "submitted, accepted, or not going.";
    var deadline = typeof input.deadline === "string"
      ? input.deadline.trim() : "";
    if (input.deadline !== undefined &&
        input.deadline !== null &&
        typeof input.deadline !== "string")
      errors.deadline = "Deadline is optional; use " +
        "the date your college or program gave you, " +
        "or leave it blank.";
    else if (deadline &&
        aidAppealDateValue(deadline) === null)
      errors.deadline = "Deadline must be a real date " +
        "like 2027-03-01, or left blank. ClassCircle " +
        "does not know your program's deadline.";
    [["estimatedCost", "Estimated total cost"],
     ["aidAmount", "Aid or scholarship amount"]]
      .forEach(function (pair) {
        var value = aidAppealAmountValue(input[pair[0]]);
        if (value !== null &&
            (!isFinite(value) || value < 0))
          errors[pair[0]] = pair[1] +
            " is optional; if you add it, use a " +
            "dollar amount of 0 or more, or leave it " +
            "blank for unknown.";
      });
    var credits = aidAppealAmountValue(input.credits);
    if (credits !== null &&
        (!isFinite(credits) || credits < 0 ||
         credits > STUDY_ABROAD_MAX_CREDITS))
      errors.credits = "Credits hoped for is optional; " +
        "if you add it, use a number from 0 to " +
        STUDY_ABROAD_MAX_CREDITS + ".";
    if (input.checks !== undefined &&
        input.checks !== null) {
      var checksOk = Array.isArray(input.checks)
        ? input.checks.every(function (check) {
            return STUDY_ABROAD_CHECKS
              .indexOf(check) !== -1;
          })
        : typeof input.checks === "object" &&
          Object.keys(input.checks).every(
            function (check) {
              return STUDY_ABROAD_CHECKS
                .indexOf(check) !== -1;
            });
      if (!checksOk)
        errors.checks = "Checklist items are names " +
          "only — pick from the listed checks. " +
          "Nothing is uploaded.";
    }
    if (input.note !== undefined && input.note !== null &&
        (typeof input.note !== "string" ||
         input.note.trim().length >
           STUDY_ABROAD_MAX_NOTE))
      errors.note = "Note is optional, up to " +
        STUDY_ABROAD_MAX_NOTE + " characters.";
    if (!errors.program && !errors.place &&
        !errors.term && !errors.note) {
      var risk = studyAbroadSecretRisk(program) ||
        studyAbroadSecretRisk(
          studyAbroadText(input, "place")) ||
        studyAbroadSecretRisk(
          studyAbroadText(input, "term")) ||
        studyAbroadSecretRisk(
          String(input.note || ""));
      if (risk) errors.program = risk.reason;
    }
    return errors;
  }
  function studyAbroadFromInput(id, input) {
    return { id: id,
      program: studyAbroadText(input, "program"),
      place: studyAbroadText(input, "place"),
      term: studyAbroadText(input, "term"),
      kind: input.kind, status: input.status,
      deadline: String(input.deadline || "").trim(),
      estimatedCost:
        aidAppealAmountValue(input.estimatedCost),
      aidAmount: aidAppealAmountValue(input.aidAmount),
      credits: aidAppealAmountValue(input.credits),
      checks: studyAbroadCleanChecks(input.checks),
      note: String(input.note || "").trim() };
  }
  function studyAbroadCleanProgram(entry) {
    if (!entry || typeof entry !== "object")
      return null;
    var id = typeof entry.id === "string"
      ? entry.id.trim() : "";
    if (!id || id.length > 80) return null;
    var input = { program: entry.program,
      place: entry.place || "", term: entry.term || "",
      kind: entry.kind, status: entry.status,
      deadline: entry.deadline || "",
      estimatedCost: entry.estimatedCost,
      aidAmount: entry.aidAmount,
      credits: entry.credits, checks: entry.checks,
      note: entry.note || "" };
    if (Object.keys(validateStudyAbroadInput(input))
        .length) return null;
    return studyAbroadFromInput(id, input);
  }
  function studyAbroadState(raw) {
    var programs = [];
    if (raw && Array.isArray(raw.programs)) {
      var seen = {};
      raw.programs.forEach(function (entry) {
        var clean = studyAbroadCleanProgram(entry);
        if (clean && !seen[clean.id]) {
          seen[clean.id] = 1;
          programs.push(clean);
        }
      });
      programs = programs.slice(
        0, STUDY_ABROAD_MAX_PROGRAMS);
    }
    return { programs: programs };
  }
  function studyAbroadAdd(state, input, meta) {
    var clean = studyAbroadState(state);
    meta = meta || {};
    var errors = validateStudyAbroadInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    if (clean.programs.length >=
        STUDY_ABROAD_MAX_PROGRAMS)
      return { ok: false, state: clean,
        reason: "Your planner holds " +
          STUDY_ABROAD_MAX_PROGRAMS + " programs, " +
          "the on-device limit. Delete a program " +
          "you no longer need, then add again." };
    var id = typeof meta.id === "string" && meta.id
      ? meta.id : "sa-" + (clean.programs.length + 1);
    var baseId = id, n = 2;
    while (clean.programs.some(function (p) {
        return p.id === id; }))
      id = baseId + "-" + (n++);
    var entry = studyAbroadFromInput(id, input);
    clean.programs = clean.programs.concat([entry]);
    return { ok: true, state: clean, program: entry };
  }
  function studyAbroadEdit(state, id, input) {
    var clean = studyAbroadState(state);
    var index = -1;
    clean.programs.forEach(function (p, i) {
      if (p.id === id) index = i;
    });
    if (index === -1)
      return { ok: false, state: clean,
        reason: "That program is no longer here." };
    var errors = validateStudyAbroadInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    clean.programs[index] =
      studyAbroadFromInput(id, input);
    return { ok: true, state: clean,
      program: clean.programs[index] };
  }
  function studyAbroadDelete(state, id) {
    var clean = studyAbroadState(state);
    var entry = clean.programs.filter(function (p) {
      return p.id === id; })[0] || null;
    if (!entry)
      return { ok: false, state: clean,
        reason: "That program is no longer here." };
    clean.programs = clean.programs.filter(
      function (p) { return p.id !== id; });
    return { ok: true, state: clean, program: entry };
  }
  function studyAbroadToggleCheck(state, id, check) {
    var clean = studyAbroadState(state);
    if (STUDY_ABROAD_CHECKS.indexOf(check) === -1)
      return { ok: false, state: clean,
        reason: "That check is not part of the " +
          "checklist. Checks are names only — " +
          "nothing is uploaded." };
    var entry = clean.programs.filter(function (p) {
      return p.id === id; })[0] || null;
    if (!entry)
      return { ok: false, state: clean,
        reason: "That program is no longer here." };
    entry.checks[check] = !entry.checks[check];
    return { ok: true, state: clean, program: entry,
      check: check, done: entry.checks[check] };
  }
  /* Remaining cost from entered amounts only. If
     either amount was not entered, it stays unknown. */
  function studyAbroadRemainingCost(entry) {
    entry = entry || {};
    var cost = aidAppealAmountValue(entry.estimatedCost);
    var aid = aidAppealAmountValue(entry.aidAmount);
    if (cost === null || aid === null ||
        !isFinite(cost) || !isFinite(aid))
      return { known: false, remainingCost: null,
        estimatedCost: cost, aidAmount: aid,
        label: "Remaining cost unknown — add both " +
          "the estimated total cost and the aid or " +
          "scholarship amount you entered to see it. " +
          "Unknown stays unknown; nothing is " +
          "estimated." };
    var remaining = Math.round((cost - aid) * 100) / 100;
    return { known: true, remainingCost: remaining,
      estimatedCost: cost, aidAmount: aid,
      label: "Remaining cost from your entered " +
        "amounts: " + aidAppealMoneyLabel(remaining) +
        " (" + aidAppealMoneyLabel(cost) +
        " estimated total cost minus " +
        aidAppealMoneyLabel(aid) +
        " aid or scholarship). Your college and " +
        "program decide the real cost; no outcome " +
        "is promised." };
  }
  function studyAbroadReadiness(entry) {
    var checks = studyAbroadCleanChecks(
      entry && entry.checks);
    var ready = STUDY_ABROAD_CHECKS.filter(
      function (check) { return checks[check]; });
    var missing = STUDY_ABROAD_CHECKS.filter(
      function (check) { return !checks[check]; });
    var label = ready.length === 0
      ? "No checks marked done yet"
      : ready.length === STUDY_ABROAD_CHECKS.length
        ? "All listed checks marked done"
        : "Some checks marked done";
    return { readyCount: ready.length,
      total: STUDY_ABROAD_CHECKS.length, ready: ready,
      missing: missing, label: label,
      note: "Readiness is only your checklist count. " +
        "It does not mean a program requires every " +
        "listed check — check your college's own " +
        "instructions for what it asks for." };
  }
  function studyAbroadDaysToDeadline(entry, today) {
    var deadline = entry && entry.deadline;
    if (!deadline) return null;
    var target = aidAppealDateValue(deadline);
    if (target === null) return null;
    var base;
    if (today instanceof Date)
      base = Date.UTC(today.getFullYear(),
        today.getMonth(), today.getDate());
    else if (typeof today === "string" && today)
      base = aidAppealDateValue(today);
    else {
      var now = new Date();
      base = Date.UTC(now.getFullYear(), now.getMonth(),
        now.getDate());
    }
    if (base === null || base === undefined)
      return null;
    return Math.round((target - base) / 86400000);
  }
  function studyAbroadFlags(entry, today) {
    entry = entry || {};
    var flags = [];
    var checks = studyAbroadCleanChecks(entry.checks);
    var days = studyAbroadDaysToDeadline(entry, today);
    var beforeSubmission = ["exploring",
      "advisor-meeting", "application-started"]
      .indexOf(entry.status) !== -1;
    if (days !== null && days < 0 && beforeSubmission)
      flags.push({ id: "deadline-passed",
        label: "The deadline you entered (" +
          entry.deadline + ") has passed and this " +
          "is not marked submitted. ClassCircle " +
          "does not know the program's policy — ask " +
          "your college whether it can still be " +
          "considered." });
    if ((entry.status === "submitted" ||
         entry.status === "accepted") &&
        !checks["course-approval"])
      flags.push({ id: "no-course-approval",
        label: "Marked " +
          STUDY_ABROAD_STATUS_LABELS[entry.status]
            .toLowerCase() +
          " without course approval checked. " +
          "Confirm how the courses would count " +
          "before you rely on the credits." });
    var remaining = studyAbroadRemainingCost(entry);
    if (remaining.known && remaining.remainingCost < 0)
      flags.push({ id: "aid-above-cost",
        label: "The aid or scholarship amount is " +
          "more than the estimated total cost you " +
          "entered. Check both numbers before you " +
          "rely on them." });
    if (entry.status === "accepted" &&
        (!checks["budget-reviewed"] ||
         !checks["aid-checked"]))
      flags.push({ id: "accepted-money-unchecked",
        label: "Marked accepted without budget and " +
          "aid checks both marked. Review the real " +
          "cost and aid with your college before " +
          "you commit." });
    return flags;
  }
  function studyAbroadNextSteps(entry, today) {
    entry = entry || {};
    var steps = [];
    var checks = studyAbroadCleanChecks(entry.checks);
    var readiness = studyAbroadReadiness(entry);
    var days = studyAbroadDaysToDeadline(entry, today);
    var program = entry.program || "this program";
    if (entry.status === "not-going") {
      steps.push("Keep the reason in your own notes " +
        "if it helps later, or delete " + program +
        " when you no longer need it here.");
      return steps;
    }
    if (days !== null && days < 0 &&
        ["exploring", "advisor-meeting",
         "application-started"]
          .indexOf(entry.status) !== -1)
      steps.push("The deadline you entered has " +
        "passed. Ask your college whether " + program +
        " can still be considered before spending " +
        "more time on it.");
    else if (days !== null && days >= 0 &&
        entry.status !== "submitted" &&
        entry.status !== "accepted")
      steps.push("Work backwards from the deadline " +
        "you entered (" + entry.deadline + ", " +
        days + (days === 1 ? " day" : " days") +
        " away) and aim to finish before it.");
    if ((entry.status === "submitted" ||
         entry.status === "accepted") &&
        !checks["course-approval"])
      steps.push("Confirm course approval for " +
        program + " with your advisor, so the " +
        "credits question is answered by your " +
        "college, not guessed here.");
    if (entry.status === "accepted") {
      if (!checks["budget-reviewed"] ||
          !checks["aid-checked"])
        steps.push("Review the budget and aid or " +
          "scholarship amount with your college and " +
          "mark those checks only when they are done.");
      steps.push("Ask your college for its own next " +
        "steps and dates, and enter only the dates " +
        "it gives you. ClassCircle does not know " +
        "them and will not invent them.");
      steps.push("Thank anyone who helped you get " +
        "here, in your own words, through your own " +
        "channel.");
      return steps;
    }
    if (entry.status === "submitted") {
      steps.push("Wait for the reply through the " +
        "channel your college or program told you " +
        "to watch. ClassCircle cannot check it for " +
        "you and nothing here was sent by " +
        "ClassCircle.");
      return steps;
    }
    if (readiness.readyCount === 0)
      steps.push("Start with an advisor meeting and " +
        "mark checks only as you actually do them. " +
        "Nothing is uploaded here.");
    else if (readiness.missing.length)
      steps.push("Decide which unmarked checks apply " +
        "to " + program + " (" +
        readiness.missing.map(function (check) {
          return STUDY_ABROAD_CHECK_LABELS[check]
            .toLowerCase();
        }).join(", ") + ") and do those next. Not " +
        "every check applies to every program.");
    if (aidAppealAmountValue(entry.estimatedCost) ===
          null ||
        aidAppealAmountValue(entry.aidAmount) === null)
      steps.push("Add the estimated total cost and " +
        "aid or scholarship amount if you know them, " +
        "so the remaining cost is a real number " +
        "instead of unknown.");
    if (aidAppealAmountValue(entry.credits) === null)
      steps.push("Ask how many credits " + program +
        " could carry and enter that number only " +
        "when your college confirms it.");
    if (!entry.deadline)
      steps.push("Ask your college for the deadline " +
        "and enter the date it gives you — " +
        "ClassCircle does not know it and will not " +
        "invent one.");
    steps.push("Use the advisor script below, fill " +
      "every bracketed placeholder with your own " +
      "facts, and ask through your college's own " +
      "channel. Your college and program decide; " +
      "no outcome is promised.");
    return steps;
  }
  /* Copyable script from the student's own entries
     only. Anything not entered is a bracketed
     placeholder, never an invented fact. */
  function studyAbroadScript(entry) {
    entry = entry || {};
    var program = entry.program || "[program name]";
    var kind = STUDY_ABROAD_KIND_LABELS[entry.kind];
    var status = STUDY_ABROAD_STATUS_LABELS[entry.status];
    var remaining = studyAbroadRemainingCost(entry);
    var readiness = studyAbroadReadiness(entry);
    var credits = aidAppealAmountValue(entry.credits);
    var lines = [
      "Hello,",
      "",
      "I am considering " + program +
        (entry.place ? " in " + entry.place : "") +
        (entry.term ? " for " + entry.term : "") +
        (kind ? " (" + kind.toLowerCase() + ")" : "") +
        (status ? ". My current status is " +
          status.toLowerCase() : "") + ".",
      "",
      entry.deadline
        ? "The deadline I have entered is " +
          entry.deadline + "."
        : "Could you tell me the deadline I should " +
          "work to? [Add the date only when your " +
          "college gives it.]",
      remaining.known
        ? "From the amounts I entered, the estimated " +
          "total cost is " +
          aidAppealMoneyLabel(remaining.estimatedCost) +
          ", aid or scholarship is " +
          aidAppealMoneyLabel(remaining.aidAmount) +
          ", and the remaining cost is " +
          aidAppealMoneyLabel(remaining.remainingCost) +
          "."
        : "I do not yet know the full cost and aid " +
          "picture. [Add the estimated total cost " +
          "and aid or scholarship amount if you " +
          "know them.]",
      credits !== null && isFinite(credits)
        ? "I am hoping for " + credits +
          " credits, if they are approved."
        : "I do not yet know how many credits this " +
          "could carry. [Add the number only when " +
          "your college confirms it.]",
      readiness.ready.length
        ? "So far I have marked done: " +
          readiness.ready.map(function (check) {
            return STUDY_ABROAD_CHECK_LABELS[check]
              .toLowerCase();
          }).join(", ") + "."
        : "So far I have marked done: [list the " +
          "checks you have actually done].",
      "",
      "Could you tell me whether the courses would " +
        "count toward my degree, what the real cost " +
        "and aid picture is, and what my next steps " +
        "should be?",
      "",
      "Thank you for helping me plan.",
      "",
      "[Your full name]",
      "[Student ID, only if the college asks for it]"
    ];
    return lines.join("\n");
  }
  function studyAbroadNote() {
    return "This is a thinking aid on this device " +
      "only — nothing is sent or synced, checks are " +
      "names only with no uploads, and every program " +
      "is editable and deletable. ClassCircle does " +
      "not know any program, deadline, cost, credit " +
      "rule, or eligibility rule, and it never " +
      "invents them; amounts and dates here are only " +
      "the ones you entered. Your college and " +
      "program decide, and no outcome is promised. " +
      "Never type a password, SSN, passport number, " +
      "or ID number here. Safety and belonging are " +
      "never paywalled.";
  }
  function studyAbroadSummary(state, today) {
    var clean = studyAbroadState(state);
    var lines = ["Study abroad plan"];
    if (!clean.programs.length)
      lines.push("", "- Nothing here yet. Add a " +
        "program you are considering to start.");
    clean.programs.forEach(function (entry) {
      var remaining = studyAbroadRemainingCost(entry);
      var readiness = studyAbroadReadiness(entry);
      var days = studyAbroadDaysToDeadline(entry, today);
      lines.push("", entry.program +
        (entry.place ? " — " + entry.place : "") +
        " (" + STUDY_ABROAD_KIND_LABELS[entry.kind] +
        ", " + STUDY_ABROAD_STATUS_LABELS[entry.status] +
        ")");
      if (entry.term)
        lines.push("- Term you entered: " + entry.term);
      lines.push("- " + remaining.label);
      lines.push("- Checks marked done: " +
        readiness.readyCount + " of " +
        readiness.total + ".");
      lines.push(entry.deadline
        ? "- Deadline you entered: " + entry.deadline +
          (days === null ? ""
            : days < 0
              ? " (passed " + (-days) + " days ago)"
              : " (" + days + " days away)") + "."
        : "- No deadline entered. ClassCircle does " +
          "not know the program's deadline.");
      if (entry.note)
        lines.push("- Note: " + entry.note);
      studyAbroadFlags(entry, today).forEach(
        function (flag) {
          lines.push("- Flag: " + flag.label);
        });
    });
    lines.push("", studyAbroadNote());
    return lines.join("\n");
  }


  /* v1.50.0 Research Opportunity Planner: track labs
     and programs from my own entered facts. Up to 8
     opportunities with lab, term, kind, status, an
     optional entered deadline, optional hours per
     week, compensation as entered, checklist toggles
     by name only, and a note. Weekly load, readiness,
     flags, ordered next steps, and an introduction
     script are pure logic over the student's own
     entries; unknown stays unknown and no lab,
     deadline, eligibility rule, pay term, or
     acceptance outcome is invented. The lab, program,
     and college decide. The secret/PII guard reuses
     the study-memory guard and never stores refused
     text. State stays on the device (app.js). */
  var RESEARCH_OPP_KINDS = ["faculty-lab",
    "summer-program", "course-based", "independent",
    "other"];
  var RESEARCH_OPP_KIND_LABELS = {
    "faculty-lab": "Faculty lab",
    "summer-program": "Summer program",
    "course-based": "Course-based",
    independent: "Independent", other: "Other"
  };
  var RESEARCH_OPP_STATUSES = ["exploring", "reading",
    "reaching-out", "application-started", "submitted",
    "accepted", "not-going"];
  var RESEARCH_OPP_STATUS_LABELS = {
    exploring: "Exploring", reading: "Reading",
    "reaching-out": "Reaching out",
    "application-started": "Application started",
    submitted: "Submitted", accepted: "Accepted",
    "not-going": "Not going"
  };
  var RESEARCH_OPP_COMPENSATION = ["unknown", "paid",
    "stipend", "course-credit", "unpaid", "other"];
  var RESEARCH_OPP_COMPENSATION_LABELS = {
    unknown: "Not known yet", paid: "Paid",
    stipend: "Stipend", "course-credit": "Course credit",
    unpaid: "Unpaid", other: "Other"
  };
  var RESEARCH_OPP_CHECKS = ["read-posting",
    "eligibility-checked", "cv-ready", "draft-ready",
    "mentor-asked", "schedule-checked"];
  var RESEARCH_OPP_CHECK_LABELS = {
    "read-posting": "Read the posting or lab page",
    "eligibility-checked":
      "Eligibility checked by me",
    "cv-ready": "CV or resume ready (name only)",
    "draft-ready": "Draft message ready",
    "mentor-asked": "Mentor or advisor asked",
    "schedule-checked": "Schedule checked"
  };
  var RESEARCH_OPP_MAX_OPPORTUNITIES = 8;
  var RESEARCH_OPP_MAX_TITLE = 80;
  var RESEARCH_OPP_MAX_LAB = 80;
  var RESEARCH_OPP_MAX_TERM = 40;
  var RESEARCH_OPP_MAX_NOTE = 280;
  var RESEARCH_OPP_MAX_HOURS = 40;
  function researchOpportunitySecretRisk(text) {
    return studyMemorySecretRisk(text);
  }
  function researchOpportunityCleanChecks(checks) {
    var out = {};
    RESEARCH_OPP_CHECKS.forEach(function (check) {
      out[check] = Array.isArray(checks)
        ? checks.indexOf(check) !== -1
        : !!(checks && checks[check] === true);
    });
    return out;
  }
  function researchOpportunityText(input, key) {
    return typeof input[key] === "string"
      ? input[key].trim() : "";
  }
  function validateResearchOpportunityInput(input) {
    input = input || {};
    var errors = {};
    var title = researchOpportunityText(input, "title");
    if (!title)
      errors.title = "Add the opportunity title first — " +
        "the name as the lab or program lists it.";
    else if (title.length > RESEARCH_OPP_MAX_TITLE)
      errors.title = "Keep the title to " +
        RESEARCH_OPP_MAX_TITLE +
        " characters or less.";
    [["lab", RESEARCH_OPP_MAX_LAB,
      "Lab, department, or program"],
     ["term", RESEARCH_OPP_MAX_TERM, "Term"]]
      .forEach(function (pair) {
        var value =
          researchOpportunityText(input, pair[0]);
        if (input[pair[0]] !== undefined &&
            input[pair[0]] !== null &&
            (typeof input[pair[0]] !== "string" ||
             value.length > pair[1]))
          errors[pair[0]] = pair[2] +
            " is optional, up to " + pair[1] +
            " characters.";
      });
    if (RESEARCH_OPP_KINDS.indexOf(input.kind) === -1)
      errors.kind = "Pick a kind: faculty lab, summer " +
        "program, course-based, independent, or other.";
    if (RESEARCH_OPP_STATUSES.indexOf(input.status) ===
        -1)
      errors.status = "Pick a status: exploring, " +
        "reading, reaching out, application started, " +
        "submitted, accepted, or not going.";
    if (RESEARCH_OPP_COMPENSATION
          .indexOf(input.compensation) === -1)
      errors.compensation = "Pick what you know: not " +
        "known yet, paid, stipend, course credit, " +
        "unpaid, or other. Unknown is an honest answer.";
    var deadline = typeof input.deadline === "string"
      ? input.deadline.trim() : "";
    if (input.deadline !== undefined &&
        input.deadline !== null &&
        typeof input.deadline !== "string")
      errors.deadline = "Deadline is optional; use " +
        "the date the lab or program gave you, " +
        "or leave it blank.";
    else if (deadline &&
        aidAppealDateValue(deadline) === null)
      errors.deadline = "Deadline must be a real date " +
        "like 2027-03-01, or left blank. ClassCircle " +
        "does not know the lab's deadline.";
    var hours = aidAppealAmountValue(input.hoursPerWeek);
    if (hours !== null &&
        (!isFinite(hours) || hours < 0 ||
         hours > RESEARCH_OPP_MAX_HOURS))
      errors.hoursPerWeek = "Hours per week is " +
        "optional; if you add it, use a number from " +
        "0 to " + RESEARCH_OPP_MAX_HOURS + ".";
    if (input.checks !== undefined &&
        input.checks !== null) {
      var checksOk = Array.isArray(input.checks)
        ? input.checks.every(function (check) {
            return RESEARCH_OPP_CHECKS
              .indexOf(check) !== -1;
          })
        : typeof input.checks === "object" &&
          Object.keys(input.checks).every(
            function (check) {
              return RESEARCH_OPP_CHECKS
                .indexOf(check) !== -1;
            });
      if (!checksOk)
        errors.checks = "Checklist items are names " +
          "only — pick from the listed checks. " +
          "Nothing is uploaded.";
    }
    if (input.note !== undefined && input.note !== null &&
        (typeof input.note !== "string" ||
         input.note.trim().length >
           RESEARCH_OPP_MAX_NOTE))
      errors.note = "Note is optional, up to " +
        RESEARCH_OPP_MAX_NOTE + " characters.";
    if (!errors.title && !errors.lab &&
        !errors.term && !errors.note) {
      var risk = researchOpportunitySecretRisk(title) ||
        researchOpportunitySecretRisk(
          researchOpportunityText(input, "lab")) ||
        researchOpportunitySecretRisk(
          researchOpportunityText(input, "term")) ||
        researchOpportunitySecretRisk(
          String(input.note || ""));
      if (risk) errors.title = risk.reason;
    }
    return errors;
  }
  function researchOpportunityFromInput(id, input) {
    return { id: id,
      title: researchOpportunityText(input, "title"),
      lab: researchOpportunityText(input, "lab"),
      term: researchOpportunityText(input, "term"),
      kind: input.kind, status: input.status,
      compensation: input.compensation,
      deadline: String(input.deadline || "").trim(),
      hoursPerWeek:
        aidAppealAmountValue(input.hoursPerWeek),
      checks: researchOpportunityCleanChecks(
        input.checks),
      note: String(input.note || "").trim() };
  }
  function researchOpportunityCleanEntry(entry) {
    if (!entry || typeof entry !== "object")
      return null;
    var id = typeof entry.id === "string"
      ? entry.id.trim() : "";
    if (!id || id.length > 80) return null;
    var input = { title: entry.title,
      lab: entry.lab || "", term: entry.term || "",
      kind: entry.kind, status: entry.status,
      compensation: entry.compensation,
      deadline: entry.deadline || "",
      hoursPerWeek: entry.hoursPerWeek,
      checks: entry.checks,
      note: entry.note || "" };
    if (Object.keys(
        validateResearchOpportunityInput(input))
        .length) return null;
    return researchOpportunityFromInput(id, input);
  }
  function researchOpportunityState(raw) {
    var opportunities = [];
    if (raw && Array.isArray(raw.opportunities)) {
      var seen = {};
      raw.opportunities.forEach(function (entry) {
        var clean =
          researchOpportunityCleanEntry(entry);
        if (clean && !seen[clean.id]) {
          seen[clean.id] = 1;
          opportunities.push(clean);
        }
      });
      opportunities = opportunities.slice(
        0, RESEARCH_OPP_MAX_OPPORTUNITIES);
    }
    return { opportunities: opportunities };
  }
  function researchOpportunityAdd(state, input, meta) {
    var clean = researchOpportunityState(state);
    meta = meta || {};
    var errors =
      validateResearchOpportunityInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    if (clean.opportunities.length >=
        RESEARCH_OPP_MAX_OPPORTUNITIES)
      return { ok: false, state: clean,
        reason: "Your planner holds " +
          RESEARCH_OPP_MAX_OPPORTUNITIES +
          " opportunities, the on-device limit. " +
          "Delete one you no longer need, then add " +
          "again." };
    var id = typeof meta.id === "string" && meta.id
      ? meta.id
      : "ro-" + (clean.opportunities.length + 1);
    var baseId = id, n = 2;
    while (clean.opportunities.some(function (p) {
        return p.id === id; }))
      id = baseId + "-" + (n++);
    var entry = researchOpportunityFromInput(id, input);
    clean.opportunities =
      clean.opportunities.concat([entry]);
    return { ok: true, state: clean, opportunity: entry };
  }
  function researchOpportunityEdit(state, id, input) {
    var clean = researchOpportunityState(state);
    var index = -1;
    clean.opportunities.forEach(function (p, i) {
      if (p.id === id) index = i;
    });
    if (index === -1)
      return { ok: false, state: clean,
        reason: "That opportunity is no longer here." };
    var errors =
      validateResearchOpportunityInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    clean.opportunities[index] =
      researchOpportunityFromInput(id, input);
    return { ok: true, state: clean,
      opportunity: clean.opportunities[index] };
  }
  function researchOpportunityDelete(state, id) {
    var clean = researchOpportunityState(state);
    var entry = clean.opportunities.filter(function (p) {
      return p.id === id; })[0] || null;
    if (!entry)
      return { ok: false, state: clean,
        reason: "That opportunity is no longer here." };
    clean.opportunities = clean.opportunities.filter(
      function (p) { return p.id !== id; });
    return { ok: true, state: clean, opportunity: entry };
  }
  function researchOpportunityToggleCheck(
      state, id, check) {
    var clean = researchOpportunityState(state);
    if (RESEARCH_OPP_CHECKS.indexOf(check) === -1)
      return { ok: false, state: clean,
        reason: "That check is not part of the " +
          "checklist. Checks are names only — " +
          "nothing is uploaded." };
    var entry = clean.opportunities.filter(function (p) {
      return p.id === id; })[0] || null;
    if (!entry)
      return { ok: false, state: clean,
        reason: "That opportunity is no longer here." };
    entry.checks[check] = !entry.checks[check];
    return { ok: true, state: clean, opportunity: entry,
      check: check, done: entry.checks[check] };
  }
  /* Weekly load from entered hours only, accepted
     opportunities only. Missing hours stay unknown. */
  function researchOpportunityWeeklyLoad(state) {
    var clean = researchOpportunityState(state);
    var accepted = clean.opportunities.filter(
      function (p) { return p.status === "accepted"; });
    var knownHours = 0, unknownCount = 0;
    accepted.forEach(function (p) {
      var hours = aidAppealAmountValue(p.hoursPerWeek);
      if (hours === null || !isFinite(hours))
        unknownCount++;
      else knownHours += hours;
    });
    knownHours = Math.round(knownHours * 100) / 100;
    var label;
    if (!accepted.length)
      label = "No accepted research opportunity yet, " +
        "so there is no weekly research load to add " +
        "up. Nothing is estimated.";
    else if (unknownCount)
      label = "Accepted research load from your " +
        "entered hours: " + knownHours + " hours per " +
        "week known, plus " + unknownCount +
        (unknownCount === 1
          ? " accepted opportunity" :
            " accepted opportunities") +
        " with hours not entered. Unknown stays " +
        "unknown; nothing is estimated.";
    else
      label = "Accepted research load from your " +
        "entered hours: " + knownHours + " hours per " +
        "week. Your lab or program decides the real " +
        "schedule; no outcome is promised.";
    return { acceptedCount: accepted.length,
      knownHours: knownHours,
      unknownCount: unknownCount, label: label };
  }
  function researchOpportunityReadiness(entry) {
    var checks = researchOpportunityCleanChecks(
      entry && entry.checks);
    var ready = RESEARCH_OPP_CHECKS.filter(
      function (check) { return checks[check]; });
    var missing = RESEARCH_OPP_CHECKS.filter(
      function (check) { return !checks[check]; });
    var label = ready.length === 0
      ? "No checks marked done yet"
      : ready.length === RESEARCH_OPP_CHECKS.length
        ? "All listed checks marked done"
        : "Some checks marked done";
    return { readyCount: ready.length,
      total: RESEARCH_OPP_CHECKS.length, ready: ready,
      missing: missing, label: label,
      note: "Readiness is only your checklist count. " +
        "It does not mean a lab requires every " +
        "listed check — check the posting's own " +
        "instructions for what it asks for." };
  }
  function researchOpportunityDaysToDeadline(
      entry, today) {
    var deadline = entry && entry.deadline;
    if (!deadline) return null;
    var target = aidAppealDateValue(deadline);
    if (target === null) return null;
    var base;
    if (today instanceof Date)
      base = Date.UTC(today.getFullYear(),
        today.getMonth(), today.getDate());
    else if (typeof today === "string" && today)
      base = aidAppealDateValue(today);
    else {
      var now = new Date();
      base = Date.UTC(now.getFullYear(), now.getMonth(),
        now.getDate());
    }
    if (base === null || base === undefined)
      return null;
    return Math.round((target - base) / 86400000);
  }
  function researchOpportunityFlags(entry, today) {
    entry = entry || {};
    var flags = [];
    var checks = researchOpportunityCleanChecks(
      entry.checks);
    var days = researchOpportunityDaysToDeadline(
      entry, today);
    var beforeSubmission = ["exploring", "reading",
      "reaching-out", "application-started"]
      .indexOf(entry.status) !== -1;
    if (days !== null && days < 0 && beforeSubmission)
      flags.push({ id: "deadline-passed",
        label: "The deadline you entered (" +
          entry.deadline + ") has passed and this " +
          "is not marked submitted. ClassCircle " +
          "does not know the lab's policy — ask " +
          "whether it can still be considered." });
    if (["reaching-out", "application-started",
         "submitted"].indexOf(entry.status) !== -1 &&
        !checks["read-posting"])
      flags.push({ id: "not-read-posting",
        label: "Marked " +
          RESEARCH_OPP_STATUS_LABELS[entry.status]
            .toLowerCase() +
          " without reading the posting or lab page " +
          "marked. Read what they actually ask for " +
          "before you rely on your draft." });
    if ((entry.status === "submitted" ||
         entry.status === "accepted") &&
        !checks["eligibility-checked"])
      flags.push({ id: "no-eligibility-check",
        label: "Marked " +
          RESEARCH_OPP_STATUS_LABELS[entry.status]
            .toLowerCase() +
          " without eligibility checked by you. " +
          "Confirm the posting's own requirements " +
          "before you rely on this." });
    if (entry.status === "accepted" &&
        (aidAppealAmountValue(entry.hoursPerWeek) ===
           null ||
         entry.compensation === "unknown" ||
         !entry.compensation))
      flags.push({ id: "accepted-terms-unknown",
        label: "Marked accepted while hours per week " +
          "or compensation are still unknown here. " +
          "Confirm the real terms with the lab or " +
          "program before you commit your week." });
    return flags;
  }
  function researchOpportunityNextSteps(entry, today) {
    entry = entry || {};
    var steps = [];
    var checks = researchOpportunityCleanChecks(
      entry.checks);
    var readiness = researchOpportunityReadiness(entry);
    var days = researchOpportunityDaysToDeadline(
      entry, today);
    var title = entry.title || "this opportunity";
    if (entry.status === "not-going") {
      steps.push("Keep the reason in your own notes " +
        "if it helps later, or delete " + title +
        " when you no longer need it here.");
      return steps;
    }
    if (days !== null && days < 0 &&
        ["exploring", "reading", "reaching-out",
         "application-started"]
          .indexOf(entry.status) !== -1)
      steps.push("The deadline you entered has " +
        "passed. Ask whether " + title +
        " can still be considered before spending " +
        "more time on it.");
    else if (days !== null && days >= 0 &&
        entry.status !== "submitted" &&
        entry.status !== "accepted")
      steps.push("Work backwards from the deadline " +
        "you entered (" + entry.deadline + ", " +
        days + (days === 1 ? " day" : " days") +
        " away) and aim to finish before it.");
    if (["reaching-out", "application-started",
         "submitted"].indexOf(entry.status) !== -1 &&
        !checks["read-posting"])
      steps.push("Read the posting or lab page for " +
        title + " and note what it actually asks " +
        "for, in your own words.");
    if ((entry.status === "submitted" ||
         entry.status === "accepted") &&
        !checks["eligibility-checked"])
      steps.push("Check the posting's own " +
        "requirements yourself and mark eligibility " +
        "only when you have actually checked them.");
    if (entry.status === "accepted") {
      if (aidAppealAmountValue(entry.hoursPerWeek) ===
            null ||
          entry.compensation === "unknown" ||
          !entry.compensation)
        steps.push("Confirm hours per week and " +
          "compensation with the lab or program and " +
          "enter only what they tell you.");
      steps.push("Ask the lab or program for its own " +
        "next steps and dates, and enter only the " +
        "dates it gives you. ClassCircle does not " +
        "know them and will not invent them.");
      steps.push("Thank anyone who helped you get " +
        "here, in your own words, through your own " +
        "channel.");
      return steps;
    }
    if (entry.status === "submitted") {
      steps.push("Wait for the reply through the " +
        "channel the lab or program told you to " +
        "watch. ClassCircle cannot check it for " +
        "you and nothing here was sent by " +
        "ClassCircle.");
      return steps;
    }
    if (readiness.readyCount === 0)
      steps.push("Start by reading the posting or lab " +
        "page and mark checks only as you actually " +
        "do them. Nothing is uploaded here.");
    else if (readiness.missing.length)
      steps.push("Decide which unmarked checks apply " +
        "to " + title + " (" +
        readiness.missing.map(function (check) {
          return RESEARCH_OPP_CHECK_LABELS[check]
            .toLowerCase();
        }).join(", ") + ") and do those next. Not " +
        "every check applies to every opportunity.");
    if (aidAppealAmountValue(entry.hoursPerWeek) ===
          null)
      steps.push("Ask how many hours per week " +
        title + " would take and enter that number " +
        "only when the lab or program confirms it.");
    if (!entry.deadline)
      steps.push("Ask for the deadline and enter the " +
        "date you are given — ClassCircle does not " +
        "know it and will not invent one.");
    steps.push("Use the introduction script below, " +
      "fill every bracketed placeholder with your " +
      "own facts, and ask through your college's " +
      "own channel. The lab, program, and college " +
      "decide; no outcome is promised.");
    return steps;
  }
  /* Copyable script from the student's own entries
     only. Anything not entered is a bracketed
     placeholder, never an invented fact. */
  function researchOpportunityScript(entry) {
    entry = entry || {};
    var title = entry.title || "[opportunity title]";
    var kind = RESEARCH_OPP_KIND_LABELS[entry.kind];
    var status =
      RESEARCH_OPP_STATUS_LABELS[entry.status];
    var readiness = researchOpportunityReadiness(entry);
    var hours = aidAppealAmountValue(entry.hoursPerWeek);
    var lines = [
      "Hello [Professor or mentor name],",
      "",
      "I am interested in " + title +
        (entry.lab ? " with " + entry.lab : "") +
        (entry.term ? " for " + entry.term : "") +
        (kind ? " (" + kind.toLowerCase() + ")" : "") +
        (status ? ". My current status is " +
          status.toLowerCase() : "") + ".",
      "",
      "[One or two sentences, in your own words, on " +
        "what you read on the posting or lab page " +
        "and why it interests you.]",
      entry.deadline
        ? "The deadline I have entered is " +
          entry.deadline + "."
        : "Could you tell me the deadline I should " +
          "work to? [Add the date only when you are " +
          "given it.]",
      hours !== null && isFinite(hours)
        ? "I could offer about " + hours +
          " hours per week, if that fits the role."
        : "I do not yet know the weekly hours this " +
          "would take. [Add the number only when " +
          "it is confirmed.]",
      readiness.ready.length
        ? "So far I have marked done: " +
          readiness.ready.map(function (check) {
            return RESEARCH_OPP_CHECK_LABELS[check]
              .toLowerCase();
          }).join(", ") + "."
        : "So far I have marked done: [list the " +
          "checks you have actually done].",
      "",
      "Could you tell me whether I am eligible, " +
        "what you would like to see from me, and " +
        "what my next steps should be?",
      "",
      "Thank you for your time.",
      "",
      "[Your full name]",
      "[Student ID, only if the college asks for it]"
    ];
    return lines.join("\n");
  }
  function researchOpportunityNote() {
    return "This is a thinking aid on this device " +
      "only — nothing is sent or synced, checks are " +
      "names only with no uploads, and every " +
      "opportunity is editable and deletable. " +
      "ClassCircle does not know any lab, deadline, " +
      "eligibility rule, or pay term, and it never " +
      "invents them; hours and dates here are only " +
      "the ones you entered. The lab, program, and " +
      "college decide, and no outcome is promised. " +
      "Never type a password, SSN, or ID number " +
      "here. Safety and belonging are never " +
      "paywalled.";
  }
  function researchOpportunitySummary(state, today) {
    var clean = researchOpportunityState(state);
    var load = researchOpportunityWeeklyLoad(clean);
    var lines = ["Research opportunity plan"];
    if (!clean.opportunities.length)
      lines.push("", "- Nothing here yet. Add a lab " +
        "or program you are considering to start.");
    clean.opportunities.forEach(function (entry) {
      var readiness =
        researchOpportunityReadiness(entry);
      var days = researchOpportunityDaysToDeadline(
        entry, today);
      lines.push("", entry.title +
        (entry.lab ? " — " + entry.lab : "") +
        " (" + RESEARCH_OPP_KIND_LABELS[entry.kind] +
        ", " + RESEARCH_OPP_STATUS_LABELS[entry.status] +
        ")");
      if (entry.term)
        lines.push("- Term you entered: " + entry.term);
      lines.push("- Compensation you entered: " +
        RESEARCH_OPP_COMPENSATION_LABELS[
          entry.compensation] + ".");
      lines.push(entry.hoursPerWeek !== null &&
          entry.hoursPerWeek !== undefined
        ? "- Hours per week you entered: " +
          entry.hoursPerWeek + "."
        : "- Hours per week unknown. Nothing is " +
          "estimated.");
      lines.push("- Checks marked done: " +
        readiness.readyCount + " of " +
        readiness.total + ".");
      lines.push(entry.deadline
        ? "- Deadline you entered: " + entry.deadline +
          (days === null ? ""
            : days < 0
              ? " (passed " + (-days) + " days ago)"
              : " (" + days + " days away)") + "."
        : "- No deadline entered. ClassCircle does " +
          "not know the lab's deadline.");
      if (entry.note)
        lines.push("- Note: " + entry.note);
      researchOpportunityFlags(entry, today).forEach(
        function (flag) {
          lines.push("- Flag: " + flag.label);
        });
    });
    lines.push("", load.label);
    lines.push("", researchOpportunityNote());
    return lines.join("\n");
  }



  /* v1.51.0 Graduate School Application Planner:
     track programs from my own entered facts. Up to
     8 programs with school or department, term, kind,
     status, an optional entered deadline, optional
     estimated yearly cost and funding amount, funding
     type as entered, checklist toggles by name only,
     and a note. Remaining yearly cost, readiness,
     flags, ordered next steps, and an advisor or
     recommender script are pure logic over the
     student's own entries; unknown stays unknown and
     no program, deadline, requirement, funding term,
     or admission outcome is invented. The program
     decides. The secret/PII guard reuses the
     study-memory guard and never stores refused text.
     State stays on the device (app.js). */
  var GRAD_SCHOOL_KINDS = ["masters", "phd",
    "professional", "certificate", "other"];
  var GRAD_SCHOOL_KIND_LABELS = {
    masters: "Master's", phd: "PhD",
    professional: "Professional",
    certificate: "Certificate", other: "Other"
  };
  var GRAD_SCHOOL_STATUSES = ["exploring",
    "application-started", "submitted", "interview",
    "accepted", "waitlisted", "declined", "not-going"];
  var GRAD_SCHOOL_STATUS_LABELS = {
    exploring: "Exploring",
    "application-started": "Application started",
    submitted: "Submitted", interview: "Interview",
    accepted: "Accepted", waitlisted: "Waitlisted",
    declined: "Declined", "not-going": "Not going"
  };
  var GRAD_SCHOOL_FUNDING_TYPES = ["unknown",
    "fellowship", "assistantship", "employer",
    "self-funded", "other"];
  var GRAD_SCHOOL_FUNDING_LABELS = {
    unknown: "Not known yet", fellowship: "Fellowship",
    assistantship: "Assistantship", employer: "Employer",
    "self-funded": "Self-funded", other: "Other"
  };
  var GRAD_SCHOOL_CHECKS = ["read-program-page",
    "eligibility-checked", "transcripts-ready",
    "letters-requested", "statement-draft-ready",
    "funding-checked"];
  var GRAD_SCHOOL_CHECK_LABELS = {
    "read-program-page": "Read the program page",
    "eligibility-checked":
      "Eligibility checked by me",
    "transcripts-ready":
      "Transcripts ready (name only)",
    "letters-requested": "Letters requested",
    "statement-draft-ready": "Statement draft ready",
    "funding-checked": "Funding checked"
  };
  var GRAD_SCHOOL_MAX_PROGRAMS = 8;
  var GRAD_SCHOOL_MAX_NAME = 80;
  var GRAD_SCHOOL_MAX_SCHOOL = 80;
  var GRAD_SCHOOL_MAX_TERM = 40;
  var GRAD_SCHOOL_MAX_NOTE = 280;
  function gradSchoolSecretRisk(text) {
    return studyMemorySecretRisk(text);
  }
  function gradSchoolCleanChecks(checks) {
    var out = {};
    GRAD_SCHOOL_CHECKS.forEach(function (check) {
      out[check] = Array.isArray(checks)
        ? checks.indexOf(check) !== -1
        : !!(checks && checks[check] === true);
    });
    return out;
  }
  function gradSchoolText(input, key) {
    return typeof input[key] === "string"
      ? input[key].trim() : "";
  }
  function validateGradSchoolInput(input) {
    input = input || {};
    var errors = {};
    var name = gradSchoolText(input, "name");
    if (!name)
      errors.name = "Add the program name first — " +
        "the name as the program lists it.";
    else if (name.length > GRAD_SCHOOL_MAX_NAME)
      errors.name = "Keep the name to " +
        GRAD_SCHOOL_MAX_NAME +
        " characters or less.";
    [["school", GRAD_SCHOOL_MAX_SCHOOL,
      "School or department"],
     ["term", GRAD_SCHOOL_MAX_TERM, "Term"]]
      .forEach(function (pair) {
        var value = gradSchoolText(input, pair[0]);
        if (input[pair[0]] !== undefined &&
            input[pair[0]] !== null &&
            (typeof input[pair[0]] !== "string" ||
             value.length > pair[1]))
          errors[pair[0]] = pair[2] +
            " is optional, up to " + pair[1] +
            " characters.";
      });
    if (GRAD_SCHOOL_KINDS.indexOf(input.kind) === -1)
      errors.kind = "Pick a kind: master's, PhD, " +
        "professional, certificate, or other.";
    if (GRAD_SCHOOL_STATUSES.indexOf(input.status) ===
        -1)
      errors.status = "Pick a status: exploring, " +
        "application started, submitted, interview, " +
        "accepted, waitlisted, declined, or not going.";
    if (GRAD_SCHOOL_FUNDING_TYPES
          .indexOf(input.fundingType) === -1)
      errors.fundingType = "Pick what you know: not " +
        "known yet, fellowship, assistantship, " +
        "employer, self-funded, or other. Unknown " +
        "is an honest answer.";
    var deadline = typeof input.deadline === "string"
      ? input.deadline.trim() : "";
    if (input.deadline !== undefined &&
        input.deadline !== null &&
        typeof input.deadline !== "string")
      errors.deadline = "Deadline is optional; use " +
        "the date the program gave you, " +
        "or leave it blank.";
    else if (deadline &&
        aidAppealDateValue(deadline) === null)
      errors.deadline = "Deadline must be a real date " +
        "like 2027-03-01, or left blank. ClassCircle " +
        "does not know the program's deadline.";
    [["estimatedYearlyCost",
      "Estimated yearly cost"],
     ["fundingAmount", "Funding amount"]]
      .forEach(function (pair) {
        var value = aidAppealAmountValue(input[pair[0]]);
        if (value !== null &&
            (!isFinite(value) || value < 0))
          errors[pair[0]] = pair[1] +
            " is optional; if you add it, use a " +
            "dollar amount of 0 or more, or leave it " +
            "blank for unknown.";
      });
    if (input.checks !== undefined &&
        input.checks !== null) {
      var checksOk = Array.isArray(input.checks)
        ? input.checks.every(function (check) {
            return GRAD_SCHOOL_CHECKS
              .indexOf(check) !== -1;
          })
        : typeof input.checks === "object" &&
          Object.keys(input.checks).every(
            function (check) {
              return GRAD_SCHOOL_CHECKS
                .indexOf(check) !== -1;
            });
      if (!checksOk)
        errors.checks = "Checklist items are names " +
          "only — pick from the listed checks. " +
          "Nothing is uploaded.";
    }
    if (input.note !== undefined && input.note !== null &&
        (typeof input.note !== "string" ||
         input.note.trim().length >
           GRAD_SCHOOL_MAX_NOTE))
      errors.note = "Note is optional, up to " +
        GRAD_SCHOOL_MAX_NOTE + " characters.";
    if (!errors.name && !errors.school &&
        !errors.term && !errors.note) {
      var risk = gradSchoolSecretRisk(name) ||
        gradSchoolSecretRisk(
          gradSchoolText(input, "school")) ||
        gradSchoolSecretRisk(
          gradSchoolText(input, "term")) ||
        gradSchoolSecretRisk(
          String(input.note || ""));
      if (risk) errors.name = risk.reason;
    }
    return errors;
  }
  function gradSchoolFromInput(id, input) {
    return { id: id,
      name: gradSchoolText(input, "name"),
      school: gradSchoolText(input, "school"),
      term: gradSchoolText(input, "term"),
      kind: input.kind, status: input.status,
      fundingType: input.fundingType,
      deadline: String(input.deadline || "").trim(),
      estimatedYearlyCost:
        aidAppealAmountValue(input.estimatedYearlyCost),
      fundingAmount:
        aidAppealAmountValue(input.fundingAmount),
      checks: gradSchoolCleanChecks(input.checks),
      note: String(input.note || "").trim() };
  }
  function gradSchoolCleanProgram(entry) {
    if (!entry || typeof entry !== "object")
      return null;
    var id = typeof entry.id === "string"
      ? entry.id.trim() : "";
    if (!id || id.length > 80) return null;
    var input = { name: entry.name,
      school: entry.school || "", term: entry.term || "",
      kind: entry.kind, status: entry.status,
      fundingType: entry.fundingType,
      deadline: entry.deadline || "",
      estimatedYearlyCost: entry.estimatedYearlyCost,
      fundingAmount: entry.fundingAmount,
      checks: entry.checks,
      note: entry.note || "" };
    if (Object.keys(
        validateGradSchoolInput(input))
        .length) return null;
    return gradSchoolFromInput(id, input);
  }
  function gradSchoolState(raw) {
    var programs = [];
    if (raw && Array.isArray(raw.programs)) {
      var seen = {};
      raw.programs.forEach(function (entry) {
        var clean = gradSchoolCleanProgram(entry);
        if (clean && !seen[clean.id]) {
          seen[clean.id] = 1;
          programs.push(clean);
        }
      });
      programs = programs.slice(
        0, GRAD_SCHOOL_MAX_PROGRAMS);
    }
    return { programs: programs };
  }
  function gradSchoolAdd(state, input, meta) {
    var clean = gradSchoolState(state);
    meta = meta || {};
    var errors = validateGradSchoolInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    if (clean.programs.length >=
        GRAD_SCHOOL_MAX_PROGRAMS)
      return { ok: false, state: clean,
        reason: "Your planner holds " +
          GRAD_SCHOOL_MAX_PROGRAMS +
          " programs, the on-device limit. " +
          "Delete one you no longer need, then add " +
          "again." };
    var id = typeof meta.id === "string" && meta.id
      ? meta.id
      : "gs-" + (clean.programs.length + 1);
    var baseId = id, n = 2;
    while (clean.programs.some(function (p) {
        return p.id === id; }))
      id = baseId + "-" + (n++);
    var entry = gradSchoolFromInput(id, input);
    clean.programs = clean.programs.concat([entry]);
    return { ok: true, state: clean, program: entry };
  }
  function gradSchoolEdit(state, id, input) {
    var clean = gradSchoolState(state);
    var index = -1;
    clean.programs.forEach(function (p, i) {
      if (p.id === id) index = i;
    });
    if (index === -1)
      return { ok: false, state: clean,
        reason: "That program is no longer here." };
    var errors = validateGradSchoolInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    clean.programs[index] =
      gradSchoolFromInput(id, input);
    return { ok: true, state: clean,
      program: clean.programs[index] };
  }
  function gradSchoolDelete(state, id) {
    var clean = gradSchoolState(state);
    var entry = clean.programs.filter(function (p) {
      return p.id === id; })[0] || null;
    if (!entry)
      return { ok: false, state: clean,
        reason: "That program is no longer here." };
    clean.programs = clean.programs.filter(
      function (p) { return p.id !== id; });
    return { ok: true, state: clean, program: entry };
  }
  function gradSchoolToggleCheck(state, id, check) {
    var clean = gradSchoolState(state);
    if (GRAD_SCHOOL_CHECKS.indexOf(check) === -1)
      return { ok: false, state: clean,
        reason: "That check is not part of the " +
          "checklist. Checks are names only — " +
          "nothing is uploaded." };
    var entry = clean.programs.filter(function (p) {
      return p.id === id; })[0] || null;
    if (!entry)
      return { ok: false, state: clean,
        reason: "That program is no longer here." };
    entry.checks[check] = !entry.checks[check];
    return { ok: true, state: clean, program: entry,
      check: check, done: entry.checks[check] };
  }
  /* Remaining yearly cost from entered amounts only.
     If either amount was not entered, it stays
     unknown. */
  function gradSchoolRemainingCost(entry) {
    entry = entry || {};
    var cost =
      aidAppealAmountValue(entry.estimatedYearlyCost);
    var funding =
      aidAppealAmountValue(entry.fundingAmount);
    if (cost === null || funding === null ||
        !isFinite(cost) || !isFinite(funding))
      return { known: false, remainingCost: null,
        estimatedYearlyCost: cost,
        fundingAmount: funding,
        label: "Remaining yearly cost unknown — add " +
          "both the estimated yearly cost and the " +
          "funding amount you entered to see it. " +
          "Unknown stays unknown; nothing is " +
          "estimated." };
    var remaining =
      Math.round((cost - funding) * 100) / 100;
    return { known: true, remainingCost: remaining,
      estimatedYearlyCost: cost,
      fundingAmount: funding,
      label: "Remaining yearly cost from your " +
        "entered amounts: " +
        aidAppealMoneyLabel(remaining) + " (" +
        aidAppealMoneyLabel(cost) +
        " estimated yearly cost minus " +
        aidAppealMoneyLabel(funding) +
        " funding). The program decides the real " +
        "cost and funding; no outcome is promised." };
  }
  function gradSchoolReadiness(entry) {
    var checks = gradSchoolCleanChecks(
      entry && entry.checks);
    var ready = GRAD_SCHOOL_CHECKS.filter(
      function (check) { return checks[check]; });
    var missing = GRAD_SCHOOL_CHECKS.filter(
      function (check) { return !checks[check]; });
    var label = ready.length === 0
      ? "No checks marked done yet"
      : ready.length === GRAD_SCHOOL_CHECKS.length
        ? "All listed checks marked done"
        : "Some checks marked done";
    return { readyCount: ready.length,
      total: GRAD_SCHOOL_CHECKS.length, ready: ready,
      missing: missing, label: label,
      note: "Readiness is only your checklist count. " +
        "It does not mean a program requires every " +
        "listed check — check the program's own " +
        "instructions for what it asks for." };
  }
  function gradSchoolDaysToDeadline(entry, today) {
    var deadline = entry && entry.deadline;
    if (!deadline) return null;
    var target = aidAppealDateValue(deadline);
    if (target === null) return null;
    var base;
    if (today instanceof Date)
      base = Date.UTC(today.getFullYear(),
        today.getMonth(), today.getDate());
    else if (typeof today === "string" && today)
      base = aidAppealDateValue(today);
    else {
      var now = new Date();
      base = Date.UTC(now.getFullYear(), now.getMonth(),
        now.getDate());
    }
    if (base === null || base === undefined)
      return null;
    return Math.round((target - base) / 86400000);
  }
  function gradSchoolFlags(entry, today) {
    entry = entry || {};
    var flags = [];
    var checks = gradSchoolCleanChecks(entry.checks);
    var days = gradSchoolDaysToDeadline(entry, today);
    var beforeSubmission = ["exploring",
      "application-started"]
      .indexOf(entry.status) !== -1;
    if (days !== null && days < 0 && beforeSubmission)
      flags.push({ id: "deadline-passed",
        label: "The deadline you entered (" +
          entry.deadline + ") has passed and this " +
          "is not marked submitted. ClassCircle " +
          "does not know the program's policy — ask " +
          "whether it can still be considered." });
    if (entry.status === "submitted" &&
        !checks["read-program-page"])
      flags.push({ id: "not-read-program-page",
        label: "Marked submitted without reading " +
          "the program page marked. Read what the " +
          "program actually asks for before you " +
          "rely on this." });
    if (entry.status === "submitted" &&
        !checks["eligibility-checked"])
      flags.push({ id: "no-eligibility-check",
        label: "Marked submitted without " +
          "eligibility checked by you. Confirm the " +
          "program's own requirements before you " +
          "rely on this." });
    if (entry.status === "accepted" &&
        (entry.fundingType === "unknown" ||
         !entry.fundingType ||
         aidAppealAmountValue(entry.fundingAmount) ===
           null))
      flags.push({ id: "accepted-funding-unknown",
        label: "Marked accepted while funding is " +
          "still unknown here. Confirm the real " +
          "funding with the program before you " +
          "commit." });
    var remaining = gradSchoolRemainingCost(entry);
    if (remaining.known && remaining.remainingCost < 0)
      flags.push({ id: "funding-above-cost",
        label: "The funding amount is more than " +
          "the estimated yearly cost you entered. " +
          "Check both numbers before you rely on " +
          "them." });
    return flags;
  }
  function gradSchoolNextSteps(entry, today) {
    entry = entry || {};
    var steps = [];
    var checks = gradSchoolCleanChecks(entry.checks);
    var readiness = gradSchoolReadiness(entry);
    var days = gradSchoolDaysToDeadline(entry, today);
    var name = entry.name || "this program";
    if (entry.status === "not-going" ||
        entry.status === "declined") {
      steps.push("Keep the reason in your own notes " +
        "if it helps later, or delete " + name +
        " when you no longer need it here.");
      return steps;
    }
    if (days !== null && days < 0 &&
        ["exploring", "application-started"]
          .indexOf(entry.status) !== -1)
      steps.push("The deadline you entered has " +
        "passed. Ask whether " + name +
        " can still be considered before spending " +
        "more time on it.");
    else if (days !== null && days >= 0 &&
        ["exploring", "application-started"]
          .indexOf(entry.status) !== -1)
      steps.push("Work backwards from the deadline " +
        "you entered (" + entry.deadline + ", " +
        days + (days === 1 ? " day" : " days") +
        " away) and aim to finish before it.");
    if (entry.status === "submitted" &&
        !checks["read-program-page"])
      steps.push("Read the program page for " + name +
        " and note what it actually asks for, in " +
        "your own words.");
    if (entry.status === "submitted" &&
        !checks["eligibility-checked"])
      steps.push("Check the program's own " +
        "requirements yourself and mark eligibility " +
        "only when you have actually checked them.");
    if (entry.status === "accepted") {
      if (entry.fundingType === "unknown" ||
          !entry.fundingType ||
          aidAppealAmountValue(entry.fundingAmount) ===
            null)
        steps.push("Confirm the funding type and " +
          "amount with the program and enter only " +
          "what it tells you.");
      steps.push("Ask the program for its own next " +
        "steps and dates, and enter only the dates " +
        "it gives you. ClassCircle does not know " +
        "them and will not invent them.");
      steps.push("Thank anyone who helped you get " +
        "here, in your own words, through your own " +
        "channel.");
      return steps;
    }
    if (entry.status === "interview") {
      steps.push("Prepare from the program page you " +
        "read and your own entered facts, and ask " +
        "the program what to expect. ClassCircle " +
        "does not know its interview format and " +
        "will not invent one.");
      steps.push("Thank the people you meet, in your " +
        "own words, through your own channel.");
      return steps;
    }
    if (entry.status === "waitlisted") {
      steps.push("Ask the program what, if anything, " +
        "it wants from waitlisted students and by " +
        "when, and enter only the dates it gives " +
        "you. Nothing here was sent by ClassCircle.");
      return steps;
    }
    if (entry.status === "submitted") {
      steps.push("Wait for the reply through the " +
        "channel the program told you to watch. " +
        "ClassCircle cannot check it for you and " +
        "nothing here was sent by ClassCircle.");
      return steps;
    }
    if (readiness.readyCount === 0)
      steps.push("Start by reading the program page " +
        "and mark checks only as you actually do " +
        "them. Nothing is uploaded here.");
    else if (readiness.missing.length)
      steps.push("Decide which unmarked checks apply " +
        "to " + name + " (" +
        readiness.missing.map(function (check) {
          return GRAD_SCHOOL_CHECK_LABELS[check]
            .toLowerCase();
        }).join(", ") + ") and do those next. Not " +
        "every check applies to every program.");
    if (!checks["funding-checked"])
      steps.push("Check what funding " + name +
        " describes on its own page and enter only " +
        "the type and amount it confirms.");
    if (!entry.deadline)
      steps.push("Ask for the deadline and enter the " +
        "date you are given — ClassCircle does not " +
        "know it and will not invent one.");
    steps.push("Use the advisor or recommender " +
      "script below, fill every bracketed " +
      "placeholder with your own facts, and ask " +
      "through your own channel. The program " +
      "decides; no outcome is promised.");
    return steps;
  }
  /* Copyable script from the student's own entries
     only. Anything not entered is a bracketed
     placeholder, never an invented fact. */
  function gradSchoolScript(entry) {
    entry = entry || {};
    var name = entry.name || "[program name]";
    var kind = GRAD_SCHOOL_KIND_LABELS[entry.kind];
    var status = GRAD_SCHOOL_STATUS_LABELS[entry.status];
    var readiness = gradSchoolReadiness(entry);
    var remaining = gradSchoolRemainingCost(entry);
    var lines = [
      "Hello [Advisor or recommender name],",
      "",
      "I am considering " + name +
        (entry.school ? " at " + entry.school : "") +
        (entry.term ? " for " + entry.term : "") +
        (kind ? " (" + kind.toLowerCase() + ")" : "") +
        (status ? ". My current status is " +
          status.toLowerCase() : "") + ".",
      "",
      "[One or two sentences, in your own words, on " +
        "what you read on the program page and why " +
        "it interests you.]",
      entry.deadline
        ? "The deadline I have entered is " +
          entry.deadline + "."
        : "I do not yet know the deadline I should " +
          "work to. [Add the date only when you are " +
          "given it.]",
      remaining.known
        ? "From the amounts I entered, the remaining " +
          "yearly cost would be " +
          aidAppealMoneyLabel(remaining.remainingCost) +
          "."
        : "I do not yet know the remaining yearly " +
          "cost. [Add the amounts only when they " +
          "are confirmed.]",
      readiness.ready.length
        ? "So far I have marked done: " +
          readiness.ready.map(function (check) {
            return GRAD_SCHOOL_CHECK_LABELS[check]
              .toLowerCase();
          }).join(", ") + "."
        : "So far I have marked done: [list the " +
          "checks you have actually done].",
      "",
      "Could you advise me on whether this program " +
        "fits my goals, what I should strengthen, " +
        "and whether you would be willing to write " +
        "a letter if the program asks for one?",
      "",
      "Thank you for your time.",
      "",
      "[Your full name]",
      "[Student ID, only if the program asks for it]"
    ];
    return lines.join("\n");
  }
  function gradSchoolNote() {
    return "This is a thinking aid on this device " +
      "only — nothing is sent or synced, checks are " +
      "names only with no uploads, and every " +
      "program is editable and deletable. " +
      "ClassCircle does not know any program, " +
      "deadline, requirement, or funding term, and " +
      "it never invents them; costs, funding, and " +
      "dates here are only the ones you entered. " +
      "The program decides, and no outcome is " +
      "promised. Never type a password, SSN, or ID " +
      "number here. Safety and belonging are never " +
      "paywalled.";
  }
  function gradSchoolSummary(state, today) {
    var clean = gradSchoolState(state);
    var lines = ["Graduate school plan"];
    if (!clean.programs.length)
      lines.push("", "- Nothing here yet. Add a " +
        "program you are considering to start.");
    clean.programs.forEach(function (entry) {
      var readiness = gradSchoolReadiness(entry);
      var days = gradSchoolDaysToDeadline(entry, today);
      var remaining = gradSchoolRemainingCost(entry);
      lines.push("", entry.name +
        (entry.school ? " — " + entry.school : "") +
        " (" + GRAD_SCHOOL_KIND_LABELS[entry.kind] +
        ", " + GRAD_SCHOOL_STATUS_LABELS[entry.status] +
        ")");
      if (entry.term)
        lines.push("- Term you entered: " + entry.term);
      lines.push("- Funding you entered: " +
        GRAD_SCHOOL_FUNDING_LABELS[entry.fundingType] +
        ".");
      lines.push("- " + remaining.label);
      lines.push("- Checks marked done: " +
        readiness.readyCount + " of " +
        readiness.total + ".");
      lines.push(entry.deadline
        ? "- Deadline you entered: " + entry.deadline +
          (days === null ? ""
            : days < 0
              ? " (passed " + (-days) + " days ago)"
              : " (" + days + " days away)") + "."
        : "- No deadline entered. ClassCircle does " +
          "not know the program's deadline.");
      if (entry.note)
        lines.push("- Note: " + entry.note);
      gradSchoolFlags(entry, today).forEach(
        function (flag) {
          lines.push("- Flag: " + flag.label);
        });
    });
    lines.push("", gradSchoolNote());
    return lines.join("\n");
  }


  /* v1.52.0 Accessibility Support Planner: plan
     support requests from my own entered facts. Up
     to 8 plans with the support needed, course or
     setting, term, kind, status, an optional entered
     review or expiry date, checklist toggles by name
     only, and a note. No diagnosis or medical detail
     is ever asked for, stored, or needed — enter
     only the support needed, never a diagnosis,
     medical record, or document contents. Readiness,
     flags, ordered next steps, and an accessibility-
     office or instructor script are pure logic over
     the student's own entries; unknown stays unknown
     and no office rule, deadline, or outcome is
     invented. The accessibility office decides. The
     secret/PII guard reuses the study-memory guard
     and never stores refused text. State stays on
     the device (app.js). */
  var ACCESS_PLAN_KINDS = ["exam", "classroom",
    "materials", "technology", "housing",
    "transport", "other"];
  var ACCESS_PLAN_KIND_LABELS = {
    exam: "Exam", classroom: "Classroom",
    materials: "Materials", technology: "Technology",
    housing: "Housing", transport: "Transport",
    other: "Other"
  };
  var ACCESS_PLAN_STATUSES = ["exploring", "asking",
    "approved-in-place", "needs-renewal",
    "not-needed"];
  var ACCESS_PLAN_STATUS_LABELS = {
    exploring: "Exploring", asking: "Asking",
    "approved-in-place": "Approved and in place",
    "needs-renewal": "Needs renewal",
    "not-needed": "Not needed"
  };
  var ACCESS_PLAN_CHECKS = ["read-office-page",
    "checked-office-asks", "documents-ready",
    "asked-office", "told-instructor",
    "checked-works"];
  var ACCESS_PLAN_CHECK_LABELS = {
    "read-office-page":
      "Read the accessibility office page",
    "checked-office-asks":
      "Checked what the office asks for",
    "documents-ready":
      "Documents ready (name only)",
    "asked-office": "Asked the accessibility office",
    "told-instructor": "Told the instructor",
    "checked-works": "Checked it works in the room"
  };
  var ACCESS_PLAN_MAX_PLANS = 8;
  var ACCESS_PLAN_MAX_SUPPORT = 80;
  var ACCESS_PLAN_MAX_COURSE = 80;
  var ACCESS_PLAN_MAX_TERM = 40;
  var ACCESS_PLAN_MAX_NOTE = 280;
  function accessPlanSecretRisk(text) {
    return studyMemorySecretRisk(text);
  }
  function accessPlanCleanChecks(checks) {
    var out = {};
    ACCESS_PLAN_CHECKS.forEach(function (check) {
      out[check] = Array.isArray(checks)
        ? checks.indexOf(check) !== -1
        : !!(checks && checks[check] === true);
    });
    return out;
  }
  function accessPlanText(input, key) {
    return typeof input[key] === "string"
      ? input[key].trim() : "";
  }
  function validateAccessPlanInput(input) {
    input = input || {};
    var errors = {};
    var support = accessPlanText(input, "support");
    if (!support)
      errors.support = "Add the support you need " +
        "first — only the support, never a " +
        "diagnosis or medical detail.";
    else if (support.length > ACCESS_PLAN_MAX_SUPPORT)
      errors.support = "Keep the support needed to " +
        ACCESS_PLAN_MAX_SUPPORT +
        " characters or less.";
    [["course", ACCESS_PLAN_MAX_COURSE,
      "Course or setting"],
     ["term", ACCESS_PLAN_MAX_TERM, "Term"]]
      .forEach(function (pair) {
        var value = accessPlanText(input, pair[0]);
        if (input[pair[0]] !== undefined &&
            input[pair[0]] !== null &&
            (typeof input[pair[0]] !== "string" ||
             value.length > pair[1]))
          errors[pair[0]] = pair[2] +
            " is optional, up to " + pair[1] +
            " characters.";
      });
    if (ACCESS_PLAN_KINDS.indexOf(input.kind) === -1)
      errors.kind = "Pick a kind: exam, classroom, " +
        "materials, technology, housing, transport, " +
        "or other.";
    if (ACCESS_PLAN_STATUSES.indexOf(input.status) ===
        -1)
      errors.status = "Pick a status: exploring, " +
        "asking, approved and in place, needs " +
        "renewal, or not needed.";
    var reviewDate =
      typeof input.reviewDate === "string"
        ? input.reviewDate.trim() : "";
    if (input.reviewDate !== undefined &&
        input.reviewDate !== null &&
        typeof input.reviewDate !== "string")
      errors.reviewDate = "Review or expiry date is " +
        "optional; use the date you were given, " +
        "or leave it blank.";
    else if (reviewDate &&
        aidAppealDateValue(reviewDate) === null)
      errors.reviewDate = "Review or expiry date " +
        "must be a real date like 2027-03-01, or " +
        "left blank. ClassCircle does not know " +
        "your review date.";
    if (input.checks !== undefined &&
        input.checks !== null) {
      var checksOk = Array.isArray(input.checks)
        ? input.checks.every(function (check) {
            return ACCESS_PLAN_CHECKS
              .indexOf(check) !== -1;
          })
        : typeof input.checks === "object" &&
          Object.keys(input.checks).every(
            function (check) {
              return ACCESS_PLAN_CHECKS
                .indexOf(check) !== -1;
            });
      if (!checksOk)
        errors.checks = "Checklist items are names " +
          "only — pick from the listed checks. " +
          "Nothing is uploaded.";
    }
    if (input.note !== undefined && input.note !== null &&
        (typeof input.note !== "string" ||
         input.note.trim().length >
           ACCESS_PLAN_MAX_NOTE))
      errors.note = "Note is optional, up to " +
        ACCESS_PLAN_MAX_NOTE + " characters.";
    if (!errors.support && !errors.course &&
        !errors.term && !errors.note) {
      var risk = accessPlanSecretRisk(support) ||
        accessPlanSecretRisk(
          accessPlanText(input, "course")) ||
        accessPlanSecretRisk(
          accessPlanText(input, "term")) ||
        accessPlanSecretRisk(
          String(input.note || ""));
      if (risk) errors.support = risk.reason;
    }
    return errors;
  }
  function accessPlanFromInput(id, input) {
    return { id: id,
      support: accessPlanText(input, "support"),
      course: accessPlanText(input, "course"),
      term: accessPlanText(input, "term"),
      kind: input.kind, status: input.status,
      reviewDate: String(input.reviewDate || "").trim(),
      checks: accessPlanCleanChecks(input.checks),
      note: String(input.note || "").trim() };
  }
  function accessPlanCleanPlan(entry) {
    if (!entry || typeof entry !== "object")
      return null;
    var id = typeof entry.id === "string"
      ? entry.id.trim() : "";
    if (!id || id.length > 80) return null;
    var input = { support: entry.support,
      course: entry.course || "",
      term: entry.term || "",
      kind: entry.kind, status: entry.status,
      reviewDate: entry.reviewDate || "",
      checks: entry.checks,
      note: entry.note || "" };
    if (Object.keys(
        validateAccessPlanInput(input))
        .length) return null;
    return accessPlanFromInput(id, input);
  }
  function accessPlanState(raw) {
    var plans = [];
    if (raw && Array.isArray(raw.plans)) {
      var seen = {};
      raw.plans.forEach(function (entry) {
        var clean = accessPlanCleanPlan(entry);
        if (clean && !seen[clean.id]) {
          seen[clean.id] = 1;
          plans.push(clean);
        }
      });
      plans = plans.slice(0, ACCESS_PLAN_MAX_PLANS);
    }
    return { plans: plans };
  }
  function accessPlanAdd(state, input, meta) {
    var clean = accessPlanState(state);
    meta = meta || {};
    var errors = validateAccessPlanInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    if (clean.plans.length >= ACCESS_PLAN_MAX_PLANS)
      return { ok: false, state: clean,
        reason: "Your planner holds " +
          ACCESS_PLAN_MAX_PLANS +
          " plans, the on-device limit. " +
          "Delete one you no longer need, then add " +
          "again." };
    var id = typeof meta.id === "string" && meta.id
      ? meta.id
      : "ap-" + (clean.plans.length + 1);
    var baseId = id, n = 2;
    while (clean.plans.some(function (p) {
        return p.id === id; }))
      id = baseId + "-" + (n++);
    var entry = accessPlanFromInput(id, input);
    clean.plans = clean.plans.concat([entry]);
    return { ok: true, state: clean, plan: entry };
  }
  function accessPlanEdit(state, id, input) {
    var clean = accessPlanState(state);
    var index = -1;
    clean.plans.forEach(function (p, i) {
      if (p.id === id) index = i;
    });
    if (index === -1)
      return { ok: false, state: clean,
        reason: "That plan is no longer here." };
    var errors = validateAccessPlanInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    clean.plans[index] =
      accessPlanFromInput(id, input);
    return { ok: true, state: clean,
      plan: clean.plans[index] };
  }
  function accessPlanDelete(state, id) {
    var clean = accessPlanState(state);
    var entry = clean.plans.filter(function (p) {
      return p.id === id; })[0] || null;
    if (!entry)
      return { ok: false, state: clean,
        reason: "That plan is no longer here." };
    clean.plans = clean.plans.filter(
      function (p) { return p.id !== id; });
    return { ok: true, state: clean, plan: entry };
  }
  function accessPlanToggleCheck(state, id, check) {
    var clean = accessPlanState(state);
    if (ACCESS_PLAN_CHECKS.indexOf(check) === -1)
      return { ok: false, state: clean,
        reason: "That check is not part of the " +
          "checklist. Checks are names only — " +
          "nothing is uploaded." };
    var entry = clean.plans.filter(function (p) {
      return p.id === id; })[0] || null;
    if (!entry)
      return { ok: false, state: clean,
        reason: "That plan is no longer here." };
    entry.checks[check] = !entry.checks[check];
    return { ok: true, state: clean, plan: entry,
      check: check, done: entry.checks[check] };
  }
  function accessPlanReadiness(entry) {
    var checks = accessPlanCleanChecks(
      entry && entry.checks);
    var ready = ACCESS_PLAN_CHECKS.filter(
      function (check) { return checks[check]; });
    var missing = ACCESS_PLAN_CHECKS.filter(
      function (check) { return !checks[check]; });
    var label = ready.length === 0
      ? "No checks marked done yet"
      : ready.length === ACCESS_PLAN_CHECKS.length
        ? "All listed checks marked done"
        : "Some checks marked done";
    return { readyCount: ready.length,
      total: ACCESS_PLAN_CHECKS.length, ready: ready,
      missing: missing, label: label,
      note: "Readiness is only your checklist count. " +
        "It does not mean the accessibility office " +
        "requires every listed check — check the " +
        "office's own page for what it asks for." };
  }
  function accessPlanDaysToReview(entry, today) {
    var reviewDate = entry && entry.reviewDate;
    if (!reviewDate) return null;
    var target = aidAppealDateValue(reviewDate);
    if (target === null) return null;
    var base;
    if (today instanceof Date)
      base = Date.UTC(today.getFullYear(),
        today.getMonth(), today.getDate());
    else if (typeof today === "string" && today)
      base = aidAppealDateValue(today);
    else {
      var now = new Date();
      base = Date.UTC(now.getFullYear(), now.getMonth(),
        now.getDate());
    }
    if (base === null || base === undefined)
      return null;
    return Math.round((target - base) / 86400000);
  }
  function accessPlanFlags(entry, today) {
    entry = entry || {};
    var flags = [];
    var checks = accessPlanCleanChecks(entry.checks);
    var days = accessPlanDaysToReview(entry, today);
    if (days !== null && days < 0 &&
        ["asking", "approved-in-place"]
          .indexOf(entry.status) !== -1)
      flags.push({ id: "review-date-passed",
        label: "The review or expiry date you " +
          "entered (" + entry.reviewDate + ") has " +
          "passed and this support is still marked " +
          (entry.status === "asking"
            ? "asking" : "in place") +
          ". ClassCircle does not know the office's " +
          "policy — ask whether it needs renewal." });
    if (entry.status === "asking" &&
        !checks["read-office-page"])
      flags.push({ id: "asking-not-read-office-page",
        label: "Marked asking without reading the " +
          "accessibility office page marked. Read " +
          "what the office actually asks for before " +
          "you rely on this." });
    if (entry.status === "asking" &&
        !checks["checked-office-asks"])
      flags.push({
        id: "asking-not-checked-office-asks",
        label: "Marked asking without checking " +
          "what the office asks for marked. Confirm " +
          "the office's own process before you rely " +
          "on this." });
    if (entry.status === "approved-in-place" &&
        !checks["told-instructor"])
      flags.push({
        id: "in-place-not-told-instructor",
        label: "Marked in place without telling " +
          "the instructor marked. The instructor " +
          "may not know to set it up — tell them " +
          "through your own channel." });
    if (entry.status === "approved-in-place" &&
        !checks["checked-works"])
      flags.push({ id: "in-place-not-checked-works",
        label: "Marked in place without checking " +
          "it works in the room marked. Check it " +
          "in the real room or setting before you " +
          "rely on it." });
    return flags;
  }
  function accessPlanNextSteps(entry, today) {
    entry = entry || {};
    var steps = [];
    var checks = accessPlanCleanChecks(entry.checks);
    var readiness = accessPlanReadiness(entry);
    var days = accessPlanDaysToReview(entry, today);
    var support = entry.support || "this support";
    if (entry.status === "not-needed") {
      steps.push("Keep the reason in your own notes " +
        "if it helps later, or delete " + support +
        " when you no longer need it here.");
      return steps;
    }
    if (days !== null && days < 0 &&
        ["asking", "approved-in-place",
         "needs-renewal"].indexOf(entry.status) !== -1)
      steps.push("The review or expiry date you " +
        "entered has passed. Ask the accessibility " +
        "office whether " + support +
        " needs renewal before you rely on it.");
    else if (days !== null && days >= 0)
      steps.push("Work backwards from the review " +
        "or expiry date you entered (" +
        entry.reviewDate + ", " + days +
        (days === 1 ? " day" : " days") +
        " away) and ask about renewal before it " +
        "if you will still need this support.");
    if (entry.status === "asking" &&
        !checks["read-office-page"])
      steps.push("Read the accessibility office " +
        "page and note what it actually asks for, " +
        "in your own words.");
    if (entry.status === "asking" &&
        !checks["checked-office-asks"])
      steps.push("Check what the office asks for " +
        "yourself and mark it only when you have " +
        "actually checked. Documents are names " +
        "only here — nothing is uploaded.");
    if (entry.status === "approved-in-place" &&
        !checks["told-instructor"])
      steps.push("Tell the instructor about " +
        support + " through your own channel, so " +
        "they can set it up.");
    if (entry.status === "approved-in-place" &&
        !checks["checked-works"])
      steps.push("Check that " + support +
        " works in the real room or setting, and " +
        "tell the office or instructor if it does " +
        "not.");
    if (entry.status === "exploring" ||
        entry.status === "needs-renewal") {
      if (readiness.readyCount === 0)
        steps.push("Start by reading the " +
          "accessibility office page and mark " +
          "checks only as you actually do them. " +
          "Nothing is uploaded here.");
      else if (readiness.missing.length)
        steps.push("Decide which unmarked checks " +
          "apply to " + support + " (" +
          readiness.missing.map(function (check) {
            return ACCESS_PLAN_CHECK_LABELS[check]
              .toLowerCase();
          }).join(", ") + ") and do those next. " +
          "Not every check applies to every plan.");
    }
    if (!entry.reviewDate)
      steps.push("Ask the office whether this " +
        "support has a review or expiry date and " +
        "enter only the date you are given — " +
        "ClassCircle does not know it and will " +
        "not invent one.");
    steps.push("Use the accessibility-office or " +
      "instructor script below, fill every " +
      "bracketed placeholder with your own facts, " +
      "and ask through your own channel. Enter " +
      "only the support you need — never a " +
      "diagnosis or medical detail. The " +
      "accessibility office decides; no outcome " +
      "is promised.");
    return steps;
  }
  /* Copyable script from the student's own entries
     only. Anything not entered is a bracketed
     placeholder, never an invented fact, and no
     diagnosis or medical detail is included. */
  function accessPlanScript(entry) {
    entry = entry || {};
    var support = entry.support ||
      "[support you need]";
    var kind = ACCESS_PLAN_KIND_LABELS[entry.kind];
    var status =
      ACCESS_PLAN_STATUS_LABELS[entry.status];
    var readiness = accessPlanReadiness(entry);
    var lines = [
      "Hello [Accessibility office or instructor " +
        "name],",
      "",
      "I am writing about support I need: " +
        support +
        (entry.course ? " for " + entry.course
          : " for [course or setting]") +
        (entry.term ? " in " + entry.term : "") +
        (kind ? " (" + kind.toLowerCase() + ")"
          : "") +
        (status ? ". My current status is " +
          status.toLowerCase() : "") + ".",
      "",
      "[One or two sentences, in your own words, " +
        "on what you read on the accessibility " +
        "office page and what you are asking for.]",
      entry.reviewDate
        ? "The review or expiry date I have " +
          "entered is " + entry.reviewDate + "."
        : "I do not yet know whether this support " +
          "has a review or expiry date. [Add the " +
          "date only when you are given it.]",
      readiness.ready.length
        ? "So far I have marked done: " +
          readiness.ready.map(function (check) {
            return ACCESS_PLAN_CHECK_LABELS[check]
              .toLowerCase();
          }).join(", ") + "."
        : "So far I have marked done: [list the " +
          "checks you have actually done].",
      "",
      "I have not included any diagnosis or " +
        "medical detail here. Please tell me what, " +
        "if anything, you need from me through " +
        "your own process, and what the next steps " +
        "are.",
      "",
      "Thank you for your time.",
      "",
      "[Your full name]",
      "[Student ID, only if the office asks for it]"
    ];
    return lines.join("\n");
  }
  function accessPlanNote() {
    return "This is a thinking aid on this device " +
      "only — nothing is sent or synced, checks " +
      "are names only with no uploads, and every " +
      "plan is editable and deletable. Enter only " +
      "the support you need — never a diagnosis, " +
      "medical record, or document contents. " +
      "ClassCircle does not need them, and they " +
      "do not belong in a browser note. " +
      "ClassCircle does not know any office rule, " +
      "deadline, or requirement and never invents " +
      "them; dates here are only the ones you " +
      "entered. The accessibility office decides, " +
      "and no outcome is promised. Never type a " +
      "password, SSN, or ID number here. Safety " +
      "and belonging are never paywalled.";
  }
  function accessPlanSummary(state, today) {
    var clean = accessPlanState(state);
    var lines = ["Accessibility support plan"];
    if (!clean.plans.length)
      lines.push("", "- Nothing here yet. Add a " +
        "support you need to start.");
    clean.plans.forEach(function (entry) {
      var readiness = accessPlanReadiness(entry);
      var days = accessPlanDaysToReview(entry, today);
      lines.push("", entry.support +
        (entry.course ? " — " + entry.course : "") +
        " (" + ACCESS_PLAN_KIND_LABELS[entry.kind] +
        ", " +
        ACCESS_PLAN_STATUS_LABELS[entry.status] +
        ")");
      if (entry.term)
        lines.push("- Term you entered: " +
          entry.term);
      lines.push("- Checks marked done: " +
        readiness.readyCount + " of " +
        readiness.total + ".");
      lines.push(entry.reviewDate
        ? "- Review or expiry date you entered: " +
          entry.reviewDate +
          (days === null ? ""
            : days < 0
              ? " (passed " + (-days) + " days ago)"
              : " (" + days + " days away)") + "."
        : "- No review or expiry date entered. " +
          "ClassCircle does not know your review " +
          "date.");
      if (entry.note)
        lines.push("- Note: " + entry.note);
      accessPlanFlags(entry, today).forEach(
        function (flag) {
          lines.push("- Flag: " + flag.label);
        });
    });
    lines.push("", accessPlanNote());
    return lines.join("\n");
  }


  /* v1.53.0 Commuter Student Planner: plan my
     commute from my own entered facts. Up to 8
     plans with a route name, mode, optional
     one-way minutes, days per week, and monthly
     cost the student enters, status, an optional
     entered review date, checklist toggles by
     name only, and a note. Weekly minutes and
     monthly cost totals are computed only from
     entered facts; unknown stays unknown. No
     live transit data, schedule, price, or pass
     rule is ever fetched or invented. A thinking
     aid — nothing is sent. The secret/PII guard
     reuses the study-memory guard and never
     stores refused text. State stays on the
     device (app.js). */
  var COMMUTE_PLAN_MODES = ["drive", "bus", "train",
    "walk", "bike", "mixed", "other"];
  var COMMUTE_PLAN_MODE_LABELS = {
    drive: "Drive", bus: "Bus", train: "Train",
    walk: "Walk", bike: "Bike", mixed: "Mixed",
    other: "Other"
  };
  var COMMUTE_PLAN_STATUSES = ["planning",
    "testing", "settled", "needs-change"];
  var COMMUTE_PLAN_STATUS_LABELS = {
    planning: "Planning", testing: "Testing it",
    settled: "Settled",
    "needs-change": "Needs change"
  };
  var COMMUTE_PLAN_CHECKS = ["checked-schedule",
    "backup-route", "pass-sorted", "leave-by-time",
    "weather-plan", "tried-route"];
  var COMMUTE_PLAN_CHECK_LABELS = {
    "checked-schedule":
      "Checked the transit or parking schedule myself",
    "backup-route": "Backup route worked out",
    "pass-sorted":
      "Parking or transit pass sorted (name only)",
    "leave-by-time": "Leave-by time set",
    "weather-plan": "Weather plan worked out",
    "tried-route": "Tried the route once"
  };
  var COMMUTE_PLAN_MAX_PLANS = 8;
  var COMMUTE_PLAN_MAX_ROUTE_NAME = 80;
  var COMMUTE_PLAN_MAX_NOTE = 280;
  var COMMUTE_PLAN_LONG_ONE_WAY_MINUTES = 60;
  function commutePlanSecretRisk(text) {
    return studyMemorySecretRisk(text);
  }
  function commutePlanCleanChecks(checks) {
    var out = {};
    COMMUTE_PLAN_CHECKS.forEach(function (check) {
      out[check] = Array.isArray(checks)
        ? checks.indexOf(check) !== -1
        : !!(checks && checks[check] === true);
    });
    return out;
  }
  function commutePlanText(input, key) {
    return typeof input[key] === "string"
      ? input[key].trim() : "";
  }
  function validateCommutePlanInput(input) {
    input = input || {};
    var errors = {};
    var routeName = commutePlanText(input,
      "routeName");
    if (!routeName)
      errors.routeName = "Name the route first — " +
        "your own words for how you get to campus.";
    else if (routeName.length >
        COMMUTE_PLAN_MAX_ROUTE_NAME)
      errors.routeName = "Keep the route name to " +
        COMMUTE_PLAN_MAX_ROUTE_NAME +
        " characters or less.";
    if (COMMUTE_PLAN_MODES.indexOf(input.mode) === -1)
      errors.mode = "Pick a mode: drive, bus, " +
        "train, walk, bike, mixed, or other.";
    if (COMMUTE_PLAN_STATUSES.indexOf(input.status) ===
        -1)
      errors.status = "Pick a status: planning, " +
        "testing it, settled, or needs change.";
    var oneWay =
      aidAppealAmountValue(input.oneWayMinutes);
    if (oneWay !== null &&
        (!isFinite(oneWay) || oneWay <= 0 ||
         oneWay > 720))
      errors.oneWayMinutes = "One-way minutes are " +
        "optional; if you add them, use a number " +
        "over 0 and up to 720, or leave it blank " +
        "for unknown. ClassCircle has no live " +
        "transit data.";
    var days =
      aidAppealAmountValue(input.daysPerWeek);
    if (days !== null &&
        (!isFinite(days) || days < 1 || days > 7 ||
         Math.round(days) !== days))
      errors.daysPerWeek = "Days per week are " +
        "optional; if you add them, use a whole " +
        "number from 1 to 7, or leave it blank " +
        "for unknown.";
    var cost =
      aidAppealAmountValue(input.monthlyCost);
    if (cost !== null &&
        (!isFinite(cost) || cost < 0 ||
         cost > 100000))
      errors.monthlyCost = "Monthly cost is " +
        "optional; if you add it, use the amount " +
        "you actually pay, 0 or more, or leave " +
        "it blank for unknown. ClassCircle does " +
        "not know pass prices.";
    var reviewDate =
      typeof input.reviewDate === "string"
        ? input.reviewDate.trim() : "";
    if (input.reviewDate !== undefined &&
        input.reviewDate !== null &&
        typeof input.reviewDate !== "string")
      errors.reviewDate = "Review date is " +
        "optional; use a date you pick to look " +
        "again, or leave it blank.";
    else if (reviewDate &&
        aidAppealDateValue(reviewDate) === null)
      errors.reviewDate = "Review date must be a " +
        "real date like 2027-03-01, or left " +
        "blank.";
    if (input.checks !== undefined &&
        input.checks !== null) {
      var checksOk = Array.isArray(input.checks)
        ? input.checks.every(function (check) {
            return COMMUTE_PLAN_CHECKS
              .indexOf(check) !== -1;
          })
        : typeof input.checks === "object" &&
          Object.keys(input.checks).every(
            function (check) {
              return COMMUTE_PLAN_CHECKS
                .indexOf(check) !== -1;
            });
      if (!checksOk)
        errors.checks = "Checklist items are names " +
          "only — pick from the listed checks. " +
          "Nothing is uploaded.";
    }
    if (input.note !== undefined && input.note !== null &&
        (typeof input.note !== "string" ||
         input.note.trim().length >
           COMMUTE_PLAN_MAX_NOTE))
      errors.note = "Note is optional, up to " +
        COMMUTE_PLAN_MAX_NOTE + " characters.";
    if (!errors.routeName && !errors.note) {
      var risk = commutePlanSecretRisk(routeName) ||
        commutePlanSecretRisk(
          String(input.note || ""));
      if (risk) errors.routeName = risk.reason;
    }
    return errors;
  }
  function commutePlanFromInput(id, input) {
    return { id: id,
      routeName: commutePlanText(input, "routeName"),
      mode: input.mode, status: input.status,
      oneWayMinutes:
        aidAppealAmountValue(input.oneWayMinutes),
      daysPerWeek:
        aidAppealAmountValue(input.daysPerWeek),
      monthlyCost:
        aidAppealAmountValue(input.monthlyCost),
      reviewDate: String(input.reviewDate || "").trim(),
      checks: commutePlanCleanChecks(input.checks),
      note: String(input.note || "").trim() };
  }
  function commutePlanCleanPlan(entry) {
    if (!entry || typeof entry !== "object")
      return null;
    var id = typeof entry.id === "string"
      ? entry.id.trim() : "";
    if (!id || id.length > 80) return null;
    var input = { routeName: entry.routeName,
      mode: entry.mode, status: entry.status,
      oneWayMinutes: entry.oneWayMinutes,
      daysPerWeek: entry.daysPerWeek,
      monthlyCost: entry.monthlyCost,
      reviewDate: entry.reviewDate || "",
      checks: entry.checks,
      note: entry.note || "" };
    if (Object.keys(
        validateCommutePlanInput(input))
        .length) return null;
    return commutePlanFromInput(id, input);
  }
  function commutePlanState(raw) {
    var plans = [];
    if (raw && Array.isArray(raw.plans)) {
      var seen = {};
      raw.plans.forEach(function (entry) {
        var clean = commutePlanCleanPlan(entry);
        if (clean && !seen[clean.id]) {
          seen[clean.id] = 1;
          plans.push(clean);
        }
      });
      plans = plans.slice(0, COMMUTE_PLAN_MAX_PLANS);
    }
    return { plans: plans };
  }
  function commutePlanAdd(state, input, meta) {
    var clean = commutePlanState(state);
    meta = meta || {};
    var errors = validateCommutePlanInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    if (clean.plans.length >= COMMUTE_PLAN_MAX_PLANS)
      return { ok: false, state: clean,
        reason: "Your planner holds " +
          COMMUTE_PLAN_MAX_PLANS +
          " plans, the on-device limit. " +
          "Delete one you no longer need, then add " +
          "again." };
    var id = typeof meta.id === "string" && meta.id
      ? meta.id
      : "cp-" + (clean.plans.length + 1);
    var baseId = id, n = 2;
    while (clean.plans.some(function (p) {
        return p.id === id; }))
      id = baseId + "-" + (n++);
    var entry = commutePlanFromInput(id, input);
    clean.plans = clean.plans.concat([entry]);
    return { ok: true, state: clean, plan: entry };
  }
  function commutePlanEdit(state, id, input) {
    var clean = commutePlanState(state);
    var index = -1;
    clean.plans.forEach(function (p, i) {
      if (p.id === id) index = i;
    });
    if (index === -1)
      return { ok: false, state: clean,
        reason: "That plan is no longer here." };
    var errors = validateCommutePlanInput(input);
    if (Object.keys(errors).length)
      return { ok: false, errors: errors,
        reason: errors[Object.keys(errors)[0]],
        state: clean };
    clean.plans[index] =
      commutePlanFromInput(id, input);
    return { ok: true, state: clean,
      plan: clean.plans[index] };
  }
  function commutePlanDelete(state, id) {
    var clean = commutePlanState(state);
    var entry = clean.plans.filter(function (p) {
      return p.id === id; })[0] || null;
    if (!entry)
      return { ok: false, state: clean,
        reason: "That plan is no longer here." };
    clean.plans = clean.plans.filter(
      function (p) { return p.id !== id; });
    return { ok: true, state: clean, plan: entry };
  }
  function commutePlanToggleCheck(state, id, check) {
    var clean = commutePlanState(state);
    if (COMMUTE_PLAN_CHECKS.indexOf(check) === -1)
      return { ok: false, state: clean,
        reason: "That check is not part of the " +
          "checklist. Checks are names only — " +
          "nothing is uploaded." };
    var entry = clean.plans.filter(function (p) {
      return p.id === id; })[0] || null;
    if (!entry)
      return { ok: false, state: clean,
        reason: "That plan is no longer here." };
    entry.checks[check] = !entry.checks[check];
    return { ok: true, state: clean, plan: entry,
      check: check, done: entry.checks[check] };
  }
  /* Weekly minutes only from entered facts:
     one-way minutes x 2 (there and back) x days
     per week. Either fact missing = unknown. */
  function commutePlanWeeklyMinutes(entry) {
    entry = entry || {};
    var oneWay =
      aidAppealAmountValue(entry.oneWayMinutes);
    var days =
      aidAppealAmountValue(entry.daysPerWeek);
    if (oneWay === null || days === null ||
        !isFinite(oneWay) || !isFinite(days))
      return null;
    return oneWay * 2 * days;
  }
  /* Totals across plans, entered facts only. A
     plan with no cost entered is not free, and a
     plan with no minutes or days adds no weekly
     minutes — both are counted so the label can
     say exactly what the total covers. */
  function commutePlanTotals(state) {
    var clean = commutePlanState(state);
    var weekly = 0, weeklyKnown = 0;
    var cost = 0, costKnown = 0;
    clean.plans.forEach(function (entry) {
      var minutes = commutePlanWeeklyMinutes(entry);
      if (minutes !== null) {
        weekly += minutes;
        weeklyKnown++;
      }
      var entered =
        aidAppealAmountValue(entry.monthlyCost);
      if (entered !== null && isFinite(entered)) {
        cost += entered;
        costKnown++;
      }
    });
    return { planCount: clean.plans.length,
      weeklyMinutes: weeklyKnown ? weekly : null,
      weeklyMinutesKnown: weeklyKnown,
      monthlyCostTotal: costKnown
        ? Math.round(cost * 100) / 100 : null,
      monthlyCostKnown: costKnown };
  }
  function commutePlanReadiness(entry) {
    var checks = commutePlanCleanChecks(
      entry && entry.checks);
    var ready = COMMUTE_PLAN_CHECKS.filter(
      function (check) { return checks[check]; });
    var missing = COMMUTE_PLAN_CHECKS.filter(
      function (check) { return !checks[check]; });
    var label = ready.length === 0
      ? "No checks marked done yet"
      : ready.length === COMMUTE_PLAN_CHECKS.length
        ? "All listed checks marked done"
        : "Some checks marked done";
    return { readyCount: ready.length,
      total: COMMUTE_PLAN_CHECKS.length, ready: ready,
      missing: missing, label: label,
      note: "Readiness is only your checklist count. " +
        "It does not mean the transit or parking " +
        "office requires every listed check — " +
        "check the office's own page for what it " +
        "asks for." };
  }
  function commutePlanDaysToReview(entry, today) {
    var reviewDate = entry && entry.reviewDate;
    if (!reviewDate) return null;
    var target = aidAppealDateValue(reviewDate);
    if (target === null) return null;
    var base;
    if (today instanceof Date)
      base = Date.UTC(today.getFullYear(),
        today.getMonth(), today.getDate());
    else if (typeof today === "string" && today)
      base = aidAppealDateValue(today);
    else {
      var now = new Date();
      base = Date.UTC(now.getFullYear(), now.getMonth(),
        now.getDate());
    }
    if (base === null || base === undefined)
      return null;
    return Math.round((target - base) / 86400000);
  }
  function commutePlanFlags(entry, today) {
    entry = entry || {};
    var flags = [];
    var checks = commutePlanCleanChecks(entry.checks);
    var days = commutePlanDaysToReview(entry, today);
    var oneWay =
      aidAppealAmountValue(entry.oneWayMinutes);
    if (days !== null && days < 0)
      flags.push({ id: "review-date-passed",
        label: "The review date you entered (" +
          entry.reviewDate + ") has passed. " +
          "Look at this plan again and set a new " +
          "date if it still fits." });
    if ((entry.status === "testing" ||
         entry.status === "settled") &&
        !checks["backup-route"])
      flags.push({ id: "no-backup-route",
        label: "No backup route checked yet. " +
          "Work out how you get to campus when " +
          "this route fails, before you rely on " +
          "it." });
    if (oneWay !== null && isFinite(oneWay) &&
        oneWay > COMMUTE_PLAN_LONG_ONE_WAY_MINUTES)
      flags.push({ id: "long-commute",
        label: "Long commute: the one-way time " +
          "you entered (" + oneWay + " minutes) " +
          "is over the " +
          COMMUTE_PLAN_LONG_ONE_WAY_MINUTES +
          "-minute mark. Protect study and sleep " +
          "time around it, and keep a backup " +
          "route." });
    if (entry.status === "settled" &&
        !checks["leave-by-time"])
      flags.push({ id: "settled-no-leave-by",
        label: "Marked settled without a " +
          "leave-by time set. Set the time you " +
          "must leave, from your own timetable, " +
          "before you rely on this." });
    return flags;
  }
  function commutePlanNextSteps(entry, today) {
    entry = entry || {};
    var steps = [];
    var checks = commutePlanCleanChecks(entry.checks);
    var readiness = commutePlanReadiness(entry);
    var days = commutePlanDaysToReview(entry, today);
    var route = entry.routeName || "this route";
    if (days !== null && days < 0)
      steps.push("The review date you entered " +
        "has passed. Check whether " + route +
        " still fits your timetable and costs, " +
        "then set a new review date.");
    else if (days !== null && days >= 0)
      steps.push("Work backwards from the review " +
        "date you entered (" + entry.reviewDate +
        ", " + days +
        (days === 1 ? " day" : " days") +
        " away) and look at this plan again " +
        "before it.");
    if ((entry.status === "testing" ||
         entry.status === "settled") &&
        !checks["backup-route"])
      steps.push("Work out a backup route for " +
        "the day this one fails, and mark it " +
        "only when you have actually worked it " +
        "out.");
    if (!checks["checked-schedule"])
      steps.push("Check the transit or parking " +
        "schedule yourself and note what it " +
        "actually says, in your own words. " +
        "ClassCircle has no live transit data.");
    if (entry.status === "settled" &&
        !checks["leave-by-time"])
      steps.push("Set your leave-by time from " +
        "your own timetable and mark it done.");
    if (entry.status === "needs-change")
      steps.push("Name what must change about " +
        route + " in the note, then compare it " +
        "with another plan here before you " +
        "switch.");
    if (entry.status === "planning" ||
        entry.status === "testing") {
      if (readiness.readyCount === 0)
        steps.push("Start by checking the " +
          "schedule yourself and trying the route " +
          "once, and mark checks only as you " +
          "actually do them.");
      else if (readiness.missing.length)
        steps.push("Decide which unmarked checks " +
          "apply to " + route + " (" +
          readiness.missing.map(function (check) {
            return COMMUTE_PLAN_CHECK_LABELS[check]
              .toLowerCase();
          }).join(", ") + ") and do those next. " +
          "Not every check applies to every plan.");
    }
    if (commutePlanWeeklyMinutes(entry) === null)
      steps.push("Add your one-way minutes and " +
        "days per week only when you know them " +
        "from your own trips — ClassCircle does " +
        "not know your commute time and will " +
        "not invent one.");
    if (!entry.reviewDate)
      steps.push("Pick a review date to look at " +
        "this plan again — for example when " +
        "your timetable changes. ClassCircle " +
        "does not know that date.");
    steps.push("Use the transit or parking " +
      "office script below, fill every bracketed " +
      "placeholder with your own facts, and ask " +
      "through your own channel. This is a " +
      "thinking aid — no schedule, price, or " +
      "outcome is promised.");
    return steps;
  }
  /* Copyable script from the student's own entries
     only. Anything not entered is a bracketed
     placeholder, never an invented schedule,
     price, or pass rule. */
  function commutePlanScript(entry) {
    entry = entry || {};
    var route = entry.routeName ||
      "[your route, in your own words]";
    var mode = COMMUTE_PLAN_MODE_LABELS[entry.mode];
    var status =
      COMMUTE_PLAN_STATUS_LABELS[entry.status];
    var readiness = commutePlanReadiness(entry);
    var weekly = commutePlanWeeklyMinutes(entry);
    var lines = [
      "Hello [Transit or parking office name],",
      "",
      "I am a student planning my commute to " +
        "campus: " + route +
        (mode ? " (" + mode.toLowerCase() + ")"
          : "") +
        (status ? ". My current status is " +
          status.toLowerCase() : "") + ".",
      "",
      "[One or two sentences, in your own words, " +
        "on what you read on the office page and " +
        "what you are asking about — for example " +
        "a bus pass, a parking pass, or where to " +
        "check the schedule.]",
      weekly !== null
        ? "From my own trips, this route takes " +
          "about " + entry.oneWayMinutes +
          " minutes one way, " +
          entry.daysPerWeek + " days a week."
        : "I do not yet know my exact one-way " +
          "time or days per week. [Add them only " +
          "when you know them from your own " +
          "trips.]",
      entry.monthlyCost !== null &&
        entry.monthlyCost !== undefined
        ? "The monthly cost I have entered for " +
          "myself is " +
          formatMoney(Math.round(
            entry.monthlyCost * 100)) + "."
        : "I do not yet know what this will cost " +
          "me each month. [Add the amount only " +
          "when you know what you actually pay.]",
      readiness.ready.length
        ? "So far I have marked done: " +
          readiness.ready.map(function (check) {
            return COMMUTE_PLAN_CHECK_LABELS[check]
              .toLowerCase();
          }).join(", ") + "."
        : "So far I have marked done: [list the " +
          "checks you have actually done].",
      "",
      "Please tell me what, if anything, you " +
        "need from me through your own process, " +
        "and where I should check for current " +
        "schedules and pass rules.",
      "",
      "Thank you for your time.",
      "",
      "[Your full name]",
      "[Student ID, only if the office asks for it]"
    ];
    return lines.join("\n");
  }
  function commutePlanNote() {
    return "This is a thinking aid on this device " +
      "only — nothing is sent or synced, checks " +
      "are names only with no uploads, and every " +
      "plan is editable and deletable. Minutes, " +
      "days, and costs here are only the ones " +
      "you entered; ClassCircle has no live " +
      "transit data and never invents schedules, " +
      "prices, or pass rules. Weekly minutes " +
      "assume there and back on each day you " +
      "entered. Never type a password, SSN, or " +
      "ID number here. Safety and belonging are " +
      "never paywalled.";
  }
  function commutePlanSummary(state, today) {
    var clean = commutePlanState(state);
    var totals = commutePlanTotals(clean);
    var lines = ["Commuter student plan"];
    if (!clean.plans.length)
      lines.push("", "- Nothing here yet. Add a " +
        "route to start.");
    clean.plans.forEach(function (entry) {
      var readiness = commutePlanReadiness(entry);
      var days = commutePlanDaysToReview(entry, today);
      var weekly = commutePlanWeeklyMinutes(entry);
      lines.push("", entry.routeName + " (" +
        COMMUTE_PLAN_MODE_LABELS[entry.mode] +
        ", " +
        COMMUTE_PLAN_STATUS_LABELS[entry.status] +
        ")");
      lines.push(weekly !== null
        ? "- Weekly commute minutes from your " +
          "entries: " + weekly + " (" +
          entry.oneWayMinutes + " one way x 2 x " +
          entry.daysPerWeek + " days)."
        : "- Weekly commute minutes unknown — " +
          "add one-way minutes and days per week " +
          "only when you know them.");
      lines.push(entry.monthlyCost !== null
        ? "- Monthly cost you entered: " +
          formatMoney(Math.round(
            entry.monthlyCost * 100)) + "."
        : "- No monthly cost entered. A plan " +
          "with no cost entered is not free — " +
          "it is unknown.");
      lines.push("- Checks marked done: " +
        readiness.readyCount + " of " +
        readiness.total + ".");
      lines.push(entry.reviewDate
        ? "- Review date you entered: " +
          entry.reviewDate +
          (days === null ? ""
            : days < 0
              ? " (passed " + (-days) + " days ago)"
              : " (" + days + " days away)") + "."
        : "- No review date entered.");
      if (entry.note)
        lines.push("- Note: " + entry.note);
      commutePlanFlags(entry, today).forEach(
        function (flag) {
          lines.push("- Flag: " + flag.label);
        });
    });
    if (clean.plans.length) {
      lines.push("", totals.weeklyMinutes !== null
        ? "Weekly commute minutes across " +
          totals.weeklyMinutesKnown + " of " +
          totals.planCount + " plans with minutes " +
          "and days entered: " +
          totals.weeklyMinutes + "."
        : "Weekly commute minutes unknown — no " +
          "plan has both minutes and days entered.");
      lines.push(totals.monthlyCostTotal !== null
        ? "Monthly cost total across " +
          totals.monthlyCostKnown + " of " +
          totals.planCount + " plans with a cost " +
          "entered: " +
          formatMoney(Math.round(
            totals.monthlyCostTotal * 100)) + "."
        : "Monthly cost total unknown — no plan " +
          "has a cost entered.");
    }
    lines.push("", commutePlanNote());
    return lines.join("\n");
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
    PRO_FEE_RATE: PRO_FEE_RATE,
    PLAN_LIMITS: PLAN_LIMITS,
    normalizePlan: normalizePlan,
    isProPlan: isProPlan,
    planLimits: planLimits,
    feeRateForPlan: feeRateForPlan,
    canAddApplication: canAddApplication,
    sessionEarnings: sessionEarnings,
    WEEKDAY_LABELS: WEEKDAY_LABELS,
    BOOKING_RULES: BOOKING_RULES,
    validateAvailability: validateAvailability,
    validateAvailabilityException: validateAvailabilityException,
    openSlots: openSlots,
    isHttpsMeetingUrl: isHttpsMeetingUrl,
    validateMeetingDetails: validateMeetingDetails,
    bookingCancelState: bookingCancelState,
    bookingRescheduleState: bookingRescheduleState,
    validateGroupSession: validateGroupSession,
    groupSeatState: groupSeatState,
    tutorPricing: tutorPricing,
    validateTutorPackage: validateTutorPackage,
    validateVerification: validateVerification,
    verificationBadge: verificationBadge,
    sessionHistory: sessionHistory,
    tutorLedger: tutorLedger,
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
    AUTOPILOT_TYPES: AUTOPILOT_TYPES,
    parseSyllabus: parseSyllabus,
    cleanAutopilot: cleanAutopilot,
    mergeAutopilot: mergeAutopilot,
    autopilotItems: autopilotItems,
    weeklyPlan: weeklyPlan,
    gradeSimulator: gradeSimulator,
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
    SCHOLARSHIP_LEVELS: SCHOLARSHIP_LEVELS,
    SCHOLARSHIP_BASES: SCHOLARSHIP_BASES,
    INCOME_BANDS: INCOME_BANDS,
    incomeBand: incomeBand,
    SAVED_SCHOLARSHIP_STATUSES: SAVED_SCHOLARSHIP_STATUSES,
    savedScholarshipStatusLabel: savedScholarshipStatusLabel,
    filterScholarships: filterScholarships,
    scholarshipMatch: scholarshipMatch,
    rankScholarships: rankScholarships,
    validateSavedScholarship: validateSavedScholarship,
    moneyBandRange: moneyBandRange,
    netPriceEstimate: netPriceEstimate,
    compareNetPrice: compareNetPrice,
    feeWaiverGuidance: feeWaiverGuidance,
    INTERVIEW_CATEGORIES: INTERVIEW_CATEGORIES,
    INTERVIEW_QUESTIONS: INTERVIEW_QUESTIONS,
    interviewQuestions: interviewQuestions,
    interviewSelfReview: interviewSelfReview,
    collegeInterviewNotes: collegeInterviewNotes,
    validateInterviewPractice: validateInterviewPractice,
    RESUME_TEMPLATES: RESUME_TEMPLATES,
    RESUME_SECTIONS: RESUME_SECTIONS,
    emptyResume: emptyResume,
    cleanResume: cleanResume,
    validateResume: validateResume,
    resumeCompleteness: resumeCompleteness,
    resumePlainText: resumePlainText,
    RECOMMENDER_STATUSES: RECOMMENDER_STATUSES,
    recommenderStatusLabel: recommenderStatusLabel,
    validateRecommender: validateRecommender,
    recommenderNextStep: recommenderNextStep,
    thankYouNote: thankYouNote,
    validateAidOffer: validateAidOffer,
    aidOfferSummary: aidOfferSummary,
    compareAidOffers: compareAidOffers,
    admissionsCalendar: admissionsCalendar,
    RIASEC_TYPES: RIASEC_TYPES,
    ASSESSMENT_STRENGTHS: ASSESSMENT_STRENGTHS,
    ASSESSMENT_WORK_STYLES: ASSESSMENT_WORK_STYLES,
    ASSESSMENT_QUESTIONS: ASSESSMENT_QUESTIONS,
    ASSESSMENT_GUIDANCE_NOTE: ASSESSMENT_GUIDANCE_NOTE,
    validateAssessmentAnswers: validateAssessmentAnswers,
    scoreAssessment: scoreAssessment,
    assessmentMatches: assessmentMatches,
    strengthLabel: strengthLabel,
    workStyleLabel: workStyleLabel,
    riasecLabel: riasecLabel,
    careersForMajor: careersForMajor,
    majorsForCareer: majorsForCareer,
    typicalCoursesForMajor: typicalCoursesForMajor,
    filterMajors: filterMajors,
    compareMajors: compareMajors,
    GROWTH_OUTLOOKS: GROWTH_OUTLOOKS,
    growthOutlookLabel: growthOutlookLabel,
    SALARY_SOURCE_NOTE: SALARY_SOURCE_NOTE,
    ROADMAP_STAGES: ROADMAP_STAGES,
    roadmapSteps: roadmapSteps,
    roadmapProgress: roadmapProgress,
    validateRoadmapProgress: validateRoadmapProgress,
    validateAssessmentRow: validateAssessmentRow,
    CERT_FIELDS: CERT_FIELDS,
    certFieldLabel: certFieldLabel,
    filterCertifications: filterCertifications,
    filterOnlineCourses: filterOnlineCourses,
    prerequisiteChain: prerequisiteChain,
    coursesUnlockedBy: coursesUnlockedBy,
    majorMinorCompare: majorMinorCompare,
    filterCourses: filterCourses,
    MARKETPLACE_TYPES: MARKETPLACE_TYPES,
    MARKETPLACE_CATEGORIES: MARKETPLACE_CATEGORIES,
    marketplaceCategory: marketplaceCategory,
    marketplaceCategoryCounts: marketplaceCategoryCounts,
    MARKETPLACE_FORMATS: MARKETPLACE_FORMATS,
    MARKETPLACE_MAX_PRICE_CENTS: MARKETPLACE_MAX_PRICE_CENTS,
    commissionSplit: commissionSplit,
    validateMarketplaceListing: validateMarketplaceListing,
    marketplaceSort: marketplaceSort,
    normalizeSearch: normalizeSearch,
    SUBJECT_SYNONYMS: SUBJECT_SYNONYMS,
    textMatchesQuery: textMatchesQuery,
    collegeMatches: collegeMatches,
    collegeMatchScore: collegeMatchScore,
    resolveCollege: resolveCollege,
    collegeSuggestions: collegeSuggestions,
    subjectSuggestions: subjectSuggestions,
    marketplaceSearch: marketplaceSearch,
    marketplaceClosest: marketplaceClosest,
    browseCounts: browseCounts,
    formatPrice: formatPrice,
    freshnessLabel: freshnessLabel,
    CIRCLE_KINDS: CIRCLE_KINDS,
    CIRCLE_POST_KINDS: CIRCLE_POST_KINDS,
    validateCircle: validateCircle,
    circleSlug: circleSlug,
    validateCirclePost: validateCirclePost,
    validateHelpRequest: validateHelpRequest,
    normalizeCourseCode: normalizeCourseCode,
    studyRoomTopic: studyRoomTopic,
    parseStudyRoom: parseStudyRoom,
    studyRoomName: studyRoomName,
    daysUntilExam: daysUntilExam,
    validateStudyRoom: validateStudyRoom,
    findDuplicateStudyRoom: findDuplicateStudyRoom,
    sortStudyRooms: sortStudyRooms,
    filterStudyRooms: filterStudyRooms,
    studyRoomPlan: studyRoomPlan,
    studyStreak: studyStreak,
    challengeProgress: challengeProgress,
    FEATURE_MATRIX: FEATURE_MATRIX,
    proFeature: proFeature,
    applicationStatusLabel: applicationStatusLabel,
    componentStatusLabel: componentStatusLabel,
    plainRound: plainRound,
    applicationJourney: applicationJourney,
    nextApplicationStep: nextApplicationStep,
    groupDeadlines: groupDeadlines,
    personaDoors: personaDoors,
    US_REGIONS: US_REGIONS,
    US_STATE_NAMES: US_STATE_NAMES,
    isUSCollege: isUSCollege,
    collegeClosest: collegeClosest,
    CHAT_STARTERS: CHAT_STARTERS,
    presenceLabel: presenceLabel,
    isOnlineNow: isOnlineNow,
    filterBuddies: filterBuddies,
    moderateMessage: moderateMessage,
    normalizeForModeration: normalizeForModeration,
    canChat: canChat,
    validateStudySession: validateStudySession,
    pairProgress: pairProgress,
    PERSONAS: PERSONAS,
    APPLICATION_PATHS: APPLICATION_PATHS,
    PERSONA_NAV: PERSONA_NAV,
    personaOf: personaOf,
    personaLabel: personaLabel,
    applicationPaths: applicationPaths,
    showsApply: showsApply,
    applyLabel: applyLabel,
    showsEarn: showsEarn,
    navForPersona: navForPersona,
    navShows: navShows,
    dashboardWidgets: dashboardWidgets,
    dashboardNextStep: dashboardNextStep,
    examWindowsFor: examWindowsFor,
    profileSections: profileSections,
    PILLARS: PILLARS,
    pillarSummary: pillarSummary,
    DOORS: DOORS,
    DOOR_ROUTES: DOOR_ROUTES,
    DOOR_ITEMS: DOOR_ITEMS,
    doorForRoute: doorForRoute,
    doorItems: doorItems,
    askRoute: askRoute,
    myDay: myDay,
    normalizeDailyGoals: normalizeDailyGoals,
    toggleDailyGoal: toggleDailyGoal,
    focusPlan: focusPlan,
    PRICING_TIERS: PRICING_TIERS,
    GROWTH: GROWTH,
    referralPoints: referralPoints,
    retentionPct: retentionPct,
    classInvitePath: classInvitePath,
    ambassadorEligible: ambassadorEligible,
    validateAmbassadorApplication: validateAmbassadorApplication,
    ACADEMIC_KINDS: ACADEMIC_KINDS,
    ACADEMIC_STATUSES: ACADEMIC_STATUSES,
    ACADEMIC_PRIORITIES: ACADEMIC_PRIORITIES,
    ATTENDANCE_STATUSES: ATTENDANCE_STATUSES,
    TOPIC_CONFIDENCE: TOPIC_CONFIDENCE,
    DAY_NAMES: DAY_NAMES,
    ATTENDANCE_WARN_PCT: ATTENDANCE_WARN_PCT,
    academicLabels: academicLabels,
    validateAssignment: validateAssignment,
    normalizeSubtasks: normalizeSubtasks,
    subtaskProgress: subtaskProgress,
    assignmentDone: assignmentDone,
    groupAssignments: groupAssignments,
    assignmentStats: assignmentStats,
    validateClassSlot: validateClassSlot,
    timetableByDay: timetableByDay,
    classesToday: classesToday,
    GRADE_POINTS: GRADE_POINTS,
    letterForPercent: letterForPercent,
    gradePercent: gradePercent,
    validateGrade: validateGrade,
    courseGrades: courseGrades,
    gpa: gpa,
    gradeForecast: gradeForecast,
    gradeTrend: gradeTrend,
    attendanceSummary: attendanceSummary,
    topicProgress: topicProgress,
    academicReport: academicReport,
    STUDY_SOURCES: STUDY_SOURCES, CARD_GRADES: CARD_GRADES,
    STUDY_NOTE_KINDS: STUDY_NOTE_KINDS,
    QUIZ_MAX_QUESTIONS: QUIZ_MAX_QUESTIONS,
    DECK_MAX_CARDS: DECK_MAX_CARDS, DOC_MAX_CHARS: DOC_MAX_CHARS,
    normalizeQuizQuestions: normalizeQuizQuestions,
    validateQuiz: validateQuiz, scoreQuiz: scoreQuiz,
    shortAnswerCorrect: shortAnswerCorrect,
    normalizeCards: normalizeCards, validateDeck: validateDeck,
    sm2Review: sm2Review, dueCards: dueCards, deckStats: deckStats,
    weakTopics: weakTopics, revisionPlan: revisionPlan,
    parseAiQuiz: parseAiQuiz, parseAiCards: parseAiCards,
    documentSearch: documentSearch, lectureOutline: lectureOutline,
    studyStats: studyStats,
    HABIT_CATEGORIES: HABIT_CATEGORIES,
    PLAN_BLOCK_TYPES: PLAN_BLOCK_TYPES,
    DISTRACTION_TRIGGERS: DISTRACTION_TRIGGERS,
    CHALLENGE_DURATIONS: CHALLENGE_DURATIONS,
    REMINDER_CATEGORIES: REMINDER_CATEGORIES,
    weekStart: weekStart, weekDays: weekDays,
    validateHabit: validateHabit, habitStats: habitStats,
    normalizeReminderPrefs: normalizeReminderPrefs,
    buildReminders: buildReminders,
    validatePlanBlock: validatePlanBlock,
    planBlocksOn: planBlocksOn, planWeek: planWeek,
    planOverlaps: planOverlaps,
    validateDistraction: validateDistraction,
    distractionPatterns: distractionPatterns,
    validateChallenge: validateChallenge,
    challengeState: challengeState,
    ACCOUNTABILITY_PROMPTS: ACCOUNTABILITY_PROMPTS,
    accountabilityPrompt: accountabilityPrompt,
    accountabilityEligible: accountabilityEligible,
    validateSharedGoal: validateSharedGoal,
    validatePartnerCheckin: validatePartnerCheckin,
    DAILY_QUESTIONS: DAILY_QUESTIONS,
    dailyQuestion: dailyQuestion,
    dailyAnswerStreak: dailyAnswerStreak,
    TODAYS_CHALLENGES: TODAYS_CHALLENGES,
    todaysChallenge: todaysChallenge,
    focusAnalytics: focusAnalytics,
    weeklyProgress: weeklyProgress,
    burnoutSignals: burnoutSignals,
    EVENT_TYPES: EVENT_TYPES, EVENT_VISIBILITIES: EVENT_VISIBILITIES,
    FEED_FILTERS: FEED_FILTERS, FEED_PAGE_SIZE: FEED_PAGE_SIZE,
    PRESENCE_MODES: PRESENCE_MODES, MENTOR_TOPICS: MENTOR_TOPICS,
    buildActivityFeed: buildActivityFeed,
    validateEvent: validateEvent, eventState: eventState,
    filterEvents: filterEvents,
    validateMentorOffer: validateMentorOffer,
    mentorMatch: mentorMatch, rankMentors: rankMentors,
    validateMentorshipRequest: validateMentorshipRequest,
    validatePresence: validatePresence,
    presenceStudyLabel: presenceStudyLabel,
    filterPresence: filterPresence,
    validateQaQuestion: validateQaQuestion,
    validateQaAnswer: validateQaAnswer,
    sortQaAnswers: sortQaAnswers, searchQa: searchQa,
    BOOKS_INTEGRITY_NOTE: BOOKS_INTEGRITY_NOTE,
    BOOK_CACHE_TTL_DAYS: BOOK_CACHE_TTL_DAYS,
    READING_LIST_VISIBILITIES: READING_LIST_VISIBILITIES,
    READING_REQUIREMENTS: READING_REQUIREMENTS,
    READING_MARKS: READING_MARKS,
    SHELF_STATUSES: SHELF_STATUSES, SHELF_KINDS: SHELF_KINDS,
    REVIEW_BASES: REVIEW_BASES,
    REVIEW_BASIS_LABELS: REVIEW_BASIS_LABELS,
    REVIEW_HONESTY_NOTE: REVIEW_HONESTY_NOTE,
    SHARED_NOTE_ATTESTATION: SHARED_NOTE_ATTESTATION,
    OER_LEVELS: OER_LEVELS, OER_TYPES: OER_TYPES,
    normalizeIsbn: normalizeIsbn, isValidIsbn: isValidIsbn,
    isbn13: isbn13, looksLikeIsbn: looksLikeIsbn, bookKey: bookKey,
    openLibrarySearchUrl: openLibrarySearchUrl,
    openLibraryIsbnUrl: openLibraryIsbnUrl,
    openLibraryCoverUrl: openLibraryCoverUrl,
    parseOpenLibraryDoc: parseOpenLibraryDoc,
    parseOpenLibrarySearch: parseOpenLibrarySearch,
    parseOpenLibraryEdition: parseOpenLibraryEdition,
    bookCacheFresh: bookCacheFresh, bookCacheLabel: bookCacheLabel,
    librarySearchUrl: librarySearchUrl,
    matchListingsForBook: matchListingsForBook,
    filterBooks: filterBooks,
    validateReadingList: validateReadingList,
    validateReadingListItem: validateReadingListItem,
    readingListProgress: readingListProgress,
    filterOer: filterOer,
    oerAlternativesForBook: oerAlternativesForBook,
    normalizeShelfProgress: normalizeShelfProgress,
    validateShelfItem: validateShelfItem, shelfStats: shelfStats,
    reviewableShelfItems: reviewableShelfItems,
    reviewBasisForShelfItem: reviewBasisForShelfItem,
    validateSharedNote: validateSharedNote,
    searchSharedNotes: searchSharedNotes,
    noteQualityLabel: noteQualityLabel,
    validateBookReview: validateBookReview,
    reviewSummary: reviewSummary,
    CAREER_HONESTY_NOTE: CAREER_HONESTY_NOTE,
    REFERRAL_HONESTY_NOTE: REFERRAL_HONESTY_NOTE,
    LINKEDIN_HONESTY_NOTE: LINKEDIN_HONESTY_NOTE,
    isHttpsUrl: isHttpsUrl, cleanTags: cleanTags,
    PORTFOLIO_KINDS: PORTFOLIO_KINDS,
    PORTFOLIO_VISIBILITIES: PORTFOLIO_VISIBILITIES,
    portfolioKindLabel: portfolioKindLabel,
    validatePortfolioItem: validatePortfolioItem,
    portfolioStats: portfolioStats,
    portfolioPlainText: portfolioPlainText,
    filterInternshipPrograms: filterInternshipPrograms,
    INTERNSHIP_STATUSES: INTERNSHIP_STATUSES,
    internshipStatusLabel: internshipStatusLabel,
    validateInternship: validateInternship,
    internshipPipeline: internshipPipeline,
    MOCK_FIELDS: MOCK_FIELDS, MOCK_KINDS: MOCK_KINDS,
    MOCK_QUESTIONS: MOCK_QUESTIONS, mockQuestions: mockQuestions,
    validateMockPractice: validateMockPractice,
    mockSelfReview: mockSelfReview,
    LINKEDIN_CHECKLIST: LINKEDIN_CHECKLIST,
    linkedinProgress: linkedinProgress,
    linkedinHeadlineTemplates: linkedinHeadlineTemplates,
    linkedinSummaryTemplate: linkedinSummaryTemplate,
    NETWORKING_TEMPLATES: NETWORKING_TEMPLATES,
    validateLinkedinProgress: validateLinkedinProgress,
    ALUMNI_TOPICS: ALUMNI_TOPICS,
    validateAlumniProfile: validateAlumniProfile,
    alumniMatch: alumniMatch, rankAlumni: rankAlumni,
    CERT_TRACK_STATUSES: CERT_TRACK_STATUSES,
    validateCertTrack: validateCertTrack,
    careerDashboard: careerDashboard,
    careerFraming: careerFraming,
    EXTRAS_HONESTY_NOTE: EXTRAS_HONESTY_NOTE,
    SCAM_SAFETY_TIPS: SCAM_SAFETY_TIPS,
    containsStreetAddress: containsStreetAddress,
    extrasAdultGate: extrasAdultGate,
    RENTAL_KINDS: RENTAL_KINDS, RENTAL_PERIODS: RENTAL_PERIODS,
    RENTAL_STATUSES: RENTAL_STATUSES,
    rentalPeriodLabel: rentalPeriodLabel,
    validateRentalListing: validateRentalListing,
    rentalQuote: rentalQuote,
    validateRentalRequest: validateRentalRequest,
    rentalCanTransition: rentalCanTransition,
    rentalLedger: rentalLedger,
    ROOMMATE_SLEEP: ROOMMATE_SLEEP,
    ROOMMATE_CLEAN: ROOMMATE_CLEAN,
    ROOMMATE_GUESTS: ROOMMATE_GUESTS,
    validateRoommateProfile: validateRoommateProfile,
    roommateMatch: roommateMatch, rankRoommates: rankRoommates,
    DEAL_CATEGORIES: DEAL_CATEGORIES, dealLabel: dealLabel,
    filterDeals: filterDeals, validateDeal: validateDeal,
    ACCOMMODATION_KINDS: ACCOMMODATION_KINDS,
    validateAccommodation: validateAccommodation,
    accommodationScamFlags: accommodationScamFlags,
    FEATURED_POINTS_COST: FEATURED_POINTS_COST,
    FEATURED_DAYS: FEATURED_DAYS,
    sellerAnalytics: sellerAnalytics,
    featuredState: featuredState,
    sortWithFeatured: sortWithFeatured,
    WELLBEING_NOTE: WELLBEING_NOTE,
    CRISIS_RESOURCES: CRISIS_RESOURCES,
    crisisResource: crisisResource,
    MOOD_TAGS: MOOD_TAGS, SCALE_LABELS: SCALE_LABELS,
    scaleLabel: scaleLabel, cleanMoodTags: cleanMoodTags,
    validateMoodCheckin: validateMoodCheckin,
    moodTrends: moodTrends,
    JOURNAL_PROMPT_KINDS: JOURNAL_PROMPT_KINDS,
    JOURNAL_PROMPTS: JOURNAL_PROMPTS,
    journalPrompt: journalPrompt,
    validateJournalEntry: validateJournalEntry,
    searchJournal: searchJournal,
    journalExportText: journalExportText,
    BREATHING_PATTERNS: BREATHING_PATTERNS,
    breathingPattern: breathingPattern,
    breathingPlan: breathingPlan,
    MINDFULNESS_EXERCISES: MINDFULNESS_EXERCISES,
    mindfulnessExercise: mindfulnessExercise,
    breakReminderDue: breakReminderDue,
    timeToMinutes: timeToMinutes,
    sleepDurationMinutes: sleepDurationMinutes,
    validateSleepLog: validateSleepLog,
    sleepStats: sleepStats,
    WIND_DOWN_ITEMS: WIND_DOWN_ITEMS,
    windDownProgress: windDownProgress,
    SUPPORT_KINDS: SUPPORT_KINDS,
    supportKindLabel: supportKindLabel,
    validateSupportResource: validateSupportResource,
    filterSupportResources: filterSupportResources,
    GROUNDING_EXERCISES: GROUNDING_EXERCISES,
    examStressPlanTemplate: examStressPlanTemplate,
    validateExamStressPlan: validateExamStressPlan,
    normalizePlanSteps: normalizePlanSteps,
    examPlanProgress: examPlanProgress,
    studyBreakPlan: studyBreakPlan,
    PEER_CIRCLE_RULES: PEER_CIRCLE_RULES,
    validateWellbeingCircle: validateWellbeingCircle,
    cleanPseudonym: cleanPseudonym,
    validateWellbeingPost: validateWellbeingPost,
    wellbeingPostDisplay: wellbeingPostDisplay,
    INTELLIGENCE_NOTE: INTELLIGENCE_NOTE,
    CONSENT_TYPES: CONSENT_TYPES,
    normalizeConsent: normalizeConsent,
    consentAllows: consentAllows,
    LEARNING_PREFERENCES: LEARNING_PREFERENCES,
    validateJourneyProfile: validateJourneyProfile,
    normalizeJourneyProfile: normalizeJourneyProfile,
    journeyCompleteness: journeyCompleteness,
    journeyAiContext: journeyAiContext,
    buildRecommendations: buildRecommendations,
    progressCoach: progressCoach,
    eligibilityAssessment: eligibilityAssessment,
    collegeRecommendations: collegeRecommendations,
    collegeLinksFor: collegeLinksFor,
    validateCollegeLink: validateCollegeLink,
    canReviewCollege: canReviewCollege,
    validateCollegeReview: validateCollegeReview,
    collegeReviewSummary: collegeReviewSummary,
    CAMPUS_INFO_KINDS: CAMPUS_INFO_KINDS,
    validateCampusInfo: validateCampusInfo,
    askSuggestions: askSuggestions,
    buildDataExport: buildDataExport,
    journeyStage: journeyStage,
    suggestedTermEnd: suggestedTermEnd,
    progressionProposal: progressionProposal,
    applyProgression: applyProgression,
    validateProgressionInput: validateProgressionInput,
    prioritizedDay: prioritizedDay,
    progressTimeline: progressTimeline,
    MATERIAL_KINDS: MATERIAL_KINDS,
    normalizeIsbn: normalizeIsbn,
    validIsbn: validIsbn,
    materialKindOf: materialKindOf,
    isMaterialListing: isMaterialListing,
    materialsSearch: materialsSearch,
    usedPriceGuidance: usedPriceGuidance,
    wantedMatches: wantedMatches,
    sellerChatGate: sellerChatGate,
    validateMaterialFields: validateMaterialFields,
    OFFICE_HOURS_PURPOSES: OFFICE_HOURS_PURPOSES,
    officeHoursPrep: officeHoursPrep,
    validateOfficeHoursInput: validateOfficeHoursInput,
    GRADE_RESCUE_MAX_TOPICS: GRADE_RESCUE_MAX_TOPICS,
    gradeRescuePlan: gradeRescuePlan,
    validateGradeRescueInput: validateGradeRescueInput,
    SUMMER_BRIDGE_AID_STATUSES: SUMMER_BRIDGE_AID_STATUSES,
    summerBridgePlan: summerBridgePlan,
    validateSummerBridgeInput: validateSummerBridgeInput,
    MAJOR_FIT_VERDICTS: MAJOR_FIT_VERDICTS,
    majorFitPlan: majorFitPlan,
    validateMajorFitInput: validateMajorFitInput,
    GROUP_PROJECT_STRENGTHS: GROUP_PROJECT_STRENGTHS,
    GROUP_PROJECT_WORK_STYLES: GROUP_PROJECT_WORK_STYLES,
    GROUP_PROJECT_MAX_PARTS: GROUP_PROJECT_MAX_PARTS,
    groupProjectPlan: groupProjectPlan,
    validateGroupProjectInput: validateGroupProjectInput,
    MONEY_CUSHION_GOAL: MONEY_CUSHION_GOAL,
    moneyCompanionPlan: moneyCompanionPlan,
    validateMoneyCompanionInput: validateMoneyCompanionInput,
    HOUSING_CHECKLIST: HOUSING_CHECKLIST,
    housingSafetyPlan: housingSafetyPlan,
    validateHousingSafetyInput: validateHousingSafetyInput,
    CAMPUS_OFFICES: CAMPUS_OFFICES,
    CAMPUS_URGENCIES: CAMPUS_URGENCIES,
    CAMPUS_TRIED: CAMPUS_TRIED,
    campusOfficePlan: campusOfficePlan,
    validateCampusOfficeInput: validateCampusOfficeInput,
    COURSE_DROP_REASONS: COURSE_DROP_REASONS,
    COURSE_DROP_OUTLOOKS: COURSE_DROP_OUTLOOKS,
    COURSE_DROP_REQUIRED: COURSE_DROP_REQUIRED,
    COURSE_DROP_RETAKE: COURSE_DROP_RETAKE,
    COURSE_DROP_CHECKS: COURSE_DROP_CHECKS,
    COURSE_DROP_VERDICTS: COURSE_DROP_VERDICTS,
    courseDropPlan: courseDropPlan,
    validateCourseDropInput: validateCourseDropInput,
    ROOMMATE_SPLIT_METHODS: ROOMMATE_SPLIT_METHODS,
    ROOMMATE_CHORES: ROOMMATE_CHORES,
    ROOMMATE_CHORE_LABELS: ROOMMATE_CHORE_LABELS,
    ROOMMATE_QUIET_HOURS: ROOMMATE_QUIET_HOURS,
    ROOMMATE_GUEST_POLICIES: ROOMMATE_GUEST_POLICIES,
    ROOMMATE_CONCERNS: ROOMMATE_CONCERNS,
    ROOMMATE_CONCERN_LABELS: ROOMMATE_CONCERN_LABELS,
    ROOMMATE_READINESS: ROOMMATE_READINESS,
    roommateAgreementPlan: roommateAgreementPlan,
    validateRoommateAgreementInput:
      validateRoommateAgreementInput,
    TEXTBOOK_REQUIREMENTS: TEXTBOOK_REQUIREMENTS,
    TEXTBOOK_ACCESS: TEXTBOOK_ACCESS,
    TEXTBOOK_LIBRARY: TEXTBOOK_LIBRARY,
    TEXTBOOK_OLDER: TEXTBOOK_OLDER,
    TEXTBOOK_CHECKS: TEXTBOOK_CHECKS,
    TEXTBOOK_CHECK_LABELS: TEXTBOOK_CHECK_LABELS,
    TEXTBOOK_VERDICTS: TEXTBOOK_VERDICTS,
    textbookSaverPlan: textbookSaverPlan,
    validateTextbookSaverInput:
      validateTextbookSaverInput,
    STUDY_MEMORY_CATEGORIES: STUDY_MEMORY_CATEGORIES,
    STUDY_MEMORY_CATEGORY_LABELS:
      STUDY_MEMORY_CATEGORY_LABELS,
    STUDY_MEMORY_STATUSES: STUDY_MEMORY_STATUSES,
    STUDY_MEMORY_ACTIONS: STUDY_MEMORY_ACTIONS,
    STUDY_MEMORY_MAX_ITEMS: STUDY_MEMORY_MAX_ITEMS,
    STUDY_MEMORY_MAX_LOG: STUDY_MEMORY_MAX_LOG,
    STUDY_MEMORY_MAX_TEXT: STUDY_MEMORY_MAX_TEXT,
    studyMemorySecretRisk: studyMemorySecretRisk,
    validateStudyMemoryInput:
      validateStudyMemoryInput,
    studyMemoryState: studyMemoryState,
    studyMemoryCapture: studyMemoryCapture,
    studyMemoryReview: studyMemoryReview,
    studyMemoryEdit: studyMemoryEdit,
    studyMemoryClearArchived: studyMemoryClearArchived,
    studyMemoryCounts: studyMemoryCounts,
    studyMemoryWeeklySummary: studyMemoryWeeklySummary,
    studyMemoryNote: studyMemoryNote,
    REGISTRATION_PRIORITIES: REGISTRATION_PRIORITIES,
    REGISTRATION_PRIORITY_LABELS:
      REGISTRATION_PRIORITY_LABELS,
    REGISTRATION_DAYS: REGISTRATION_DAYS,
    REGISTRATION_DAY_LABELS: REGISTRATION_DAY_LABELS,
    REGISTRATION_CHECKS: REGISTRATION_CHECKS,
    REGISTRATION_CHECK_LABELS:
      REGISTRATION_CHECK_LABELS,
    REGISTRATION_MAX_COURSES: REGISTRATION_MAX_COURSES,
    REGISTRATION_MAX_NAME: REGISTRATION_MAX_NAME,
    REGISTRATION_MAX_NOTE: REGISTRATION_MAX_NOTE,
    registrationSecretRisk: registrationSecretRisk,
    validateRegistrationInput:
      validateRegistrationInput,
    registrationState: registrationState,
    registrationAdd: registrationAdd,
    registrationEdit: registrationEdit,
    registrationDelete: registrationDelete,
    registrationToggleCheck: registrationToggleCheck,
    registrationConflicts: registrationConflicts,
    registrationLoad: registrationLoad,
    registrationSummary: registrationSummary,
    registrationNote: registrationNote,
    AID_APPEAL_TYPES: AID_APPEAL_TYPES,
    AID_APPEAL_TYPE_LABELS: AID_APPEAL_TYPE_LABELS,
    AID_APPEAL_STATUSES: AID_APPEAL_STATUSES,
    AID_APPEAL_STATUS_LABELS: AID_APPEAL_STATUS_LABELS,
    AID_APPEAL_DOCS: AID_APPEAL_DOCS,
    AID_APPEAL_DOC_LABELS: AID_APPEAL_DOC_LABELS,
    AID_APPEAL_MAX_APPEALS: AID_APPEAL_MAX_APPEALS,
    AID_APPEAL_MAX_COLLEGE: AID_APPEAL_MAX_COLLEGE,
    AID_APPEAL_MAX_NOTE: AID_APPEAL_MAX_NOTE,
    aidAppealSecretRisk: aidAppealSecretRisk,
    validateAidAppealInput: validateAidAppealInput,
    aidAppealState: aidAppealState,
    aidAppealAdd: aidAppealAdd,
    aidAppealEdit: aidAppealEdit,
    aidAppealDelete: aidAppealDelete,
    aidAppealToggleDoc: aidAppealToggleDoc,
    aidAppealGap: aidAppealGap,
    aidAppealReadiness: aidAppealReadiness,
    aidAppealDaysToDeadline: aidAppealDaysToDeadline,
    aidAppealFlags: aidAppealFlags,
    aidAppealNextSteps: aidAppealNextSteps,
    aidAppealScript: aidAppealScript,
    aidAppealSummary: aidAppealSummary,
    aidAppealNote: aidAppealNote,
    TRANSFER_CREDIT_GRADES: TRANSFER_CREDIT_GRADES,
    TRANSFER_CREDIT_GRADE_LABELS:
      TRANSFER_CREDIT_GRADE_LABELS,
    TRANSFER_CREDIT_STATUSES: TRANSFER_CREDIT_STATUSES,
    TRANSFER_CREDIT_STATUS_LABELS:
      TRANSFER_CREDIT_STATUS_LABELS,
    TRANSFER_CREDIT_DOCS: TRANSFER_CREDIT_DOCS,
    TRANSFER_CREDIT_DOC_LABELS:
      TRANSFER_CREDIT_DOC_LABELS,
    TRANSFER_CREDIT_MAX_COURSES:
      TRANSFER_CREDIT_MAX_COURSES,
    TRANSFER_CREDIT_MAX_COURSE:
      TRANSFER_CREDIT_MAX_COURSE,
    TRANSFER_CREDIT_MAX_WHERE:
      TRANSFER_CREDIT_MAX_WHERE,
    TRANSFER_CREDIT_MAX_TARGET:
      TRANSFER_CREDIT_MAX_TARGET,
    TRANSFER_CREDIT_MAX_NOTE: TRANSFER_CREDIT_MAX_NOTE,
    TRANSFER_CREDIT_MAX_CREDITS:
      TRANSFER_CREDIT_MAX_CREDITS,
    transferCreditSecretRisk:
      transferCreditSecretRisk,
    validateTransferCreditInput:
      validateTransferCreditInput,
    transferCreditState: transferCreditState,
    transferCreditAdd: transferCreditAdd,
    transferCreditEdit: transferCreditEdit,
    transferCreditDelete: transferCreditDelete,
    transferCreditToggleDoc: transferCreditToggleDoc,
    transferCreditTotals: transferCreditTotals,
    transferCreditReadiness: transferCreditReadiness,
    transferCreditFlags: transferCreditFlags,
    transferCreditNextSteps: transferCreditNextSteps,
    transferCreditScript: transferCreditScript,
    transferCreditSummary: transferCreditSummary,
    transferCreditNote: transferCreditNote,
    DEGREE_PROGRESS_KINDS: DEGREE_PROGRESS_KINDS,
    DEGREE_PROGRESS_KIND_LABELS:
      DEGREE_PROGRESS_KIND_LABELS,
    DEGREE_PROGRESS_MAX_CATEGORIES:
      DEGREE_PROGRESS_MAX_CATEGORIES,
    DEGREE_PROGRESS_MAX_NAME: DEGREE_PROGRESS_MAX_NAME,
    DEGREE_PROGRESS_MAX_NOTE: DEGREE_PROGRESS_MAX_NOTE,
    DEGREE_PROGRESS_MAX_CREDITS:
      DEGREE_PROGRESS_MAX_CREDITS,
    degreeProgressSecretRisk:
      degreeProgressSecretRisk,
    validateDegreeProgressInput:
      validateDegreeProgressInput,
    degreeProgressState: degreeProgressState,
    degreeProgressAdd: degreeProgressAdd,
    degreeProgressEdit: degreeProgressEdit,
    degreeProgressDelete: degreeProgressDelete,
    degreeProgressCategory: degreeProgressCategory,
    degreeProgressTotals: degreeProgressTotals,
    degreeProgressFlags: degreeProgressFlags,
    degreeProgressNextSteps: degreeProgressNextSteps,
    degreeProgressScript: degreeProgressScript,
    degreeProgressSummary: degreeProgressSummary,
    degreeProgressNote: degreeProgressNote,
    STUDY_ABROAD_KINDS: STUDY_ABROAD_KINDS,
    STUDY_ABROAD_KIND_LABELS: STUDY_ABROAD_KIND_LABELS,
    STUDY_ABROAD_STATUSES: STUDY_ABROAD_STATUSES,
    STUDY_ABROAD_STATUS_LABELS:
      STUDY_ABROAD_STATUS_LABELS,
    STUDY_ABROAD_CHECKS: STUDY_ABROAD_CHECKS,
    STUDY_ABROAD_CHECK_LABELS:
      STUDY_ABROAD_CHECK_LABELS,
    STUDY_ABROAD_MAX_PROGRAMS:
      STUDY_ABROAD_MAX_PROGRAMS,
    STUDY_ABROAD_MAX_PROGRAM: STUDY_ABROAD_MAX_PROGRAM,
    STUDY_ABROAD_MAX_PLACE: STUDY_ABROAD_MAX_PLACE,
    STUDY_ABROAD_MAX_TERM: STUDY_ABROAD_MAX_TERM,
    STUDY_ABROAD_MAX_NOTE: STUDY_ABROAD_MAX_NOTE,
    STUDY_ABROAD_MAX_CREDITS: STUDY_ABROAD_MAX_CREDITS,
    studyAbroadSecretRisk: studyAbroadSecretRisk,
    validateStudyAbroadInput: validateStudyAbroadInput,
    studyAbroadState: studyAbroadState,
    studyAbroadAdd: studyAbroadAdd,
    studyAbroadEdit: studyAbroadEdit,
    studyAbroadDelete: studyAbroadDelete,
    studyAbroadToggleCheck: studyAbroadToggleCheck,
    studyAbroadRemainingCost: studyAbroadRemainingCost,
    studyAbroadReadiness: studyAbroadReadiness,
    studyAbroadDaysToDeadline:
      studyAbroadDaysToDeadline,
    studyAbroadFlags: studyAbroadFlags,
    studyAbroadNextSteps: studyAbroadNextSteps,
    studyAbroadScript: studyAbroadScript,
    studyAbroadSummary: studyAbroadSummary,
    studyAbroadNote: studyAbroadNote,
    RESEARCH_OPP_KINDS: RESEARCH_OPP_KINDS,
    RESEARCH_OPP_KIND_LABELS:
      RESEARCH_OPP_KIND_LABELS,
    RESEARCH_OPP_STATUSES: RESEARCH_OPP_STATUSES,
    RESEARCH_OPP_STATUS_LABELS:
      RESEARCH_OPP_STATUS_LABELS,
    RESEARCH_OPP_COMPENSATION:
      RESEARCH_OPP_COMPENSATION,
    RESEARCH_OPP_COMPENSATION_LABELS:
      RESEARCH_OPP_COMPENSATION_LABELS,
    RESEARCH_OPP_CHECKS: RESEARCH_OPP_CHECKS,
    RESEARCH_OPP_CHECK_LABELS:
      RESEARCH_OPP_CHECK_LABELS,
    RESEARCH_OPP_MAX_OPPORTUNITIES:
      RESEARCH_OPP_MAX_OPPORTUNITIES,
    RESEARCH_OPP_MAX_TITLE: RESEARCH_OPP_MAX_TITLE,
    RESEARCH_OPP_MAX_LAB: RESEARCH_OPP_MAX_LAB,
    RESEARCH_OPP_MAX_TERM: RESEARCH_OPP_MAX_TERM,
    RESEARCH_OPP_MAX_NOTE: RESEARCH_OPP_MAX_NOTE,
    RESEARCH_OPP_MAX_HOURS: RESEARCH_OPP_MAX_HOURS,
    researchOpportunitySecretRisk:
      researchOpportunitySecretRisk,
    validateResearchOpportunityInput:
      validateResearchOpportunityInput,
    researchOpportunityState:
      researchOpportunityState,
    researchOpportunityAdd: researchOpportunityAdd,
    researchOpportunityEdit: researchOpportunityEdit,
    researchOpportunityDelete:
      researchOpportunityDelete,
    researchOpportunityToggleCheck:
      researchOpportunityToggleCheck,
    researchOpportunityWeeklyLoad:
      researchOpportunityWeeklyLoad,
    researchOpportunityReadiness:
      researchOpportunityReadiness,
    researchOpportunityDaysToDeadline:
      researchOpportunityDaysToDeadline,
    researchOpportunityFlags:
      researchOpportunityFlags,
    researchOpportunityNextSteps:
      researchOpportunityNextSteps,
    researchOpportunityScript:
      researchOpportunityScript,
    researchOpportunitySummary:
      researchOpportunitySummary,
    researchOpportunityNote: researchOpportunityNote,
    GRAD_SCHOOL_KINDS: GRAD_SCHOOL_KINDS,
    GRAD_SCHOOL_KIND_LABELS:
      GRAD_SCHOOL_KIND_LABELS,
    GRAD_SCHOOL_STATUSES: GRAD_SCHOOL_STATUSES,
    GRAD_SCHOOL_STATUS_LABELS:
      GRAD_SCHOOL_STATUS_LABELS,
    GRAD_SCHOOL_FUNDING_TYPES:
      GRAD_SCHOOL_FUNDING_TYPES,
    GRAD_SCHOOL_FUNDING_LABELS:
      GRAD_SCHOOL_FUNDING_LABELS,
    GRAD_SCHOOL_CHECKS: GRAD_SCHOOL_CHECKS,
    GRAD_SCHOOL_CHECK_LABELS:
      GRAD_SCHOOL_CHECK_LABELS,
    GRAD_SCHOOL_MAX_PROGRAMS:
      GRAD_SCHOOL_MAX_PROGRAMS,
    GRAD_SCHOOL_MAX_NAME: GRAD_SCHOOL_MAX_NAME,
    GRAD_SCHOOL_MAX_SCHOOL: GRAD_SCHOOL_MAX_SCHOOL,
    GRAD_SCHOOL_MAX_TERM: GRAD_SCHOOL_MAX_TERM,
    GRAD_SCHOOL_MAX_NOTE: GRAD_SCHOOL_MAX_NOTE,
    gradSchoolSecretRisk: gradSchoolSecretRisk,
    validateGradSchoolInput:
      validateGradSchoolInput,
    gradSchoolState: gradSchoolState,
    gradSchoolAdd: gradSchoolAdd,
    gradSchoolEdit: gradSchoolEdit,
    gradSchoolDelete: gradSchoolDelete,
    gradSchoolToggleCheck: gradSchoolToggleCheck,
    gradSchoolRemainingCost:
      gradSchoolRemainingCost,
    gradSchoolReadiness: gradSchoolReadiness,
    gradSchoolDaysToDeadline:
      gradSchoolDaysToDeadline,
    gradSchoolFlags: gradSchoolFlags,
    gradSchoolNextSteps: gradSchoolNextSteps,
    gradSchoolScript: gradSchoolScript,
    gradSchoolSummary: gradSchoolSummary,
    gradSchoolNote: gradSchoolNote,
    ACCESS_PLAN_KINDS: ACCESS_PLAN_KINDS,
    ACCESS_PLAN_KIND_LABELS:
      ACCESS_PLAN_KIND_LABELS,
    ACCESS_PLAN_STATUSES: ACCESS_PLAN_STATUSES,
    ACCESS_PLAN_STATUS_LABELS:
      ACCESS_PLAN_STATUS_LABELS,
    ACCESS_PLAN_CHECKS: ACCESS_PLAN_CHECKS,
    ACCESS_PLAN_CHECK_LABELS:
      ACCESS_PLAN_CHECK_LABELS,
    ACCESS_PLAN_MAX_PLANS: ACCESS_PLAN_MAX_PLANS,
    ACCESS_PLAN_MAX_SUPPORT:
      ACCESS_PLAN_MAX_SUPPORT,
    ACCESS_PLAN_MAX_COURSE: ACCESS_PLAN_MAX_COURSE,
    ACCESS_PLAN_MAX_TERM: ACCESS_PLAN_MAX_TERM,
    ACCESS_PLAN_MAX_NOTE: ACCESS_PLAN_MAX_NOTE,
    accessPlanSecretRisk: accessPlanSecretRisk,
    validateAccessPlanInput:
      validateAccessPlanInput,
    accessPlanState: accessPlanState,
    accessPlanAdd: accessPlanAdd,
    accessPlanEdit: accessPlanEdit,
    accessPlanDelete: accessPlanDelete,
    accessPlanToggleCheck: accessPlanToggleCheck,
    accessPlanReadiness: accessPlanReadiness,
    accessPlanDaysToReview: accessPlanDaysToReview,
    accessPlanFlags: accessPlanFlags,
    accessPlanNextSteps: accessPlanNextSteps,
    accessPlanScript: accessPlanScript,
    accessPlanSummary: accessPlanSummary,
    accessPlanNote: accessPlanNote,
    COMMUTE_PLAN_MODES: COMMUTE_PLAN_MODES,
    COMMUTE_PLAN_MODE_LABELS:
      COMMUTE_PLAN_MODE_LABELS,
    COMMUTE_PLAN_STATUSES: COMMUTE_PLAN_STATUSES,
    COMMUTE_PLAN_STATUS_LABELS:
      COMMUTE_PLAN_STATUS_LABELS,
    COMMUTE_PLAN_CHECKS: COMMUTE_PLAN_CHECKS,
    COMMUTE_PLAN_CHECK_LABELS:
      COMMUTE_PLAN_CHECK_LABELS,
    COMMUTE_PLAN_MAX_PLANS: COMMUTE_PLAN_MAX_PLANS,
    COMMUTE_PLAN_MAX_ROUTE_NAME:
      COMMUTE_PLAN_MAX_ROUTE_NAME,
    COMMUTE_PLAN_MAX_NOTE: COMMUTE_PLAN_MAX_NOTE,
    COMMUTE_PLAN_LONG_ONE_WAY_MINUTES:
      COMMUTE_PLAN_LONG_ONE_WAY_MINUTES,
    commutePlanSecretRisk: commutePlanSecretRisk,
    validateCommutePlanInput:
      validateCommutePlanInput,
    commutePlanState: commutePlanState,
    commutePlanAdd: commutePlanAdd,
    commutePlanEdit: commutePlanEdit,
    commutePlanDelete: commutePlanDelete,
    commutePlanToggleCheck:
      commutePlanToggleCheck,
    commutePlanWeeklyMinutes:
      commutePlanWeeklyMinutes,
    commutePlanTotals: commutePlanTotals,
    commutePlanReadiness: commutePlanReadiness,
    commutePlanDaysToReview:
      commutePlanDaysToReview,
    commutePlanFlags: commutePlanFlags,
    commutePlanNextSteps: commutePlanNextSteps,
    commutePlanScript: commutePlanScript,
    commutePlanSummary: commutePlanSummary,
    commutePlanNote: commutePlanNote
  };
  global.CCLogic = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
