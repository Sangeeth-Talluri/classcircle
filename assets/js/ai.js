/* ClassCircle Circle AI client helpers.
 *
 * Pure helpers are shared by the browser UI and Node tests. The
 * Gemini key never reaches this file or the browser: requests go to
 * the authenticated /api/ai Vercel Function.
 */
(function (global) {
  "use strict";

  var MODES = {
    advisor: {
      label: "Advisor",
      title: "Ask Circle AI",
      sub: "College fit, applications, majors, careers and next steps — grounded in your ClassCircle journey when you allow it.",
      placeholder: "Which colleges fit my budget and computer science goals?",
      prompts: [
        "Help me choose between my colleges",
        "What should I focus on this month?",
        "Which major fits my interests?",
        "How do I find a study routine that sticks?"
      ]
    },
    essay_coach: {
      label: "Essay coach",
      title: "Essay coach, not ghostwriter",
      sub: "Paste your own draft for feedback on structure, clarity, voice and prompt fit. Circle AI will not write or rewrite your essay.",
      placeholder: "Paste your draft and the prompt. Ask for feedback, not a rewrite…",
      prompts: [
        "Give feedback on this draft's structure and voice",
        "Where does my essay lose specificity?",
        "What questions should I answer in revision?"
      ]
    },
    study_coach: {
      label: "Study coach",
      title: "Study & exam coach",
      sub: "Socratic hints, original practice questions and a realistic revision plan from your subjects and exam dates.",
      placeholder: "Explain derivatives with hints, or make practice questions…",
      prompts: [
        "Build my revision plan for the next 7 days",
        "Generate 5 original practice questions for my subject",
        "Explain this concept step by step with hints"
      ]
    },
    deadline_plan: {
      label: "Deadlines",
      title: "What should I do this week?",
      sub: "Circle AI turns your applications, components, exams and semester milestones into one calm order of work.",
      placeholder: "Plan my week around my deadlines…",
      prompts: [
        "What should I do this week?",
        "I only have 30 minutes today — what matters most?",
        "Which deadline is most at risk?"
      ]
    },
    explain15: {
      label: "Explain like I'm 15",
      title: "Explain it simply, step by step",
      sub: "Simple words, a small example, and a step-by-step method you can follow yourself. Circle AI teaches the method — it will not hand you copy-ready graded work.",
      placeholder: "Explain photosynthesis like I am 15…",
      prompts: [
        "Explain fractions like I am 15",
        "Walk me through solving a quadratic step by step",
        "What is inflation, with a small example?"
      ]
    },
    quiz_gen: {
      label: "Quiz generator",
      title: "Make a practice quiz",
      sub: "Original AI-generated practice questions from your topic or notes.",
      placeholder: "Quiz me on…",
      prompts: ["Make a quiz from my notes"]
    },
    flashcard_gen: {
      label: "Flashcard generator",
      title: "Make flashcards",
      sub: "AI-generated cards from your topic or notes, ready for spaced review.",
      placeholder: "Make flashcards on…",
      prompts: ["Make flashcards from my notes"]
    },
    document_tutor: {
      label: "Document tutor",
      title: "Ask your document",
      sub: "Answers grounded only in the document you paste or upload.",
      placeholder: "Ask about your document…",
      prompts: ["What is the main idea of this document?"]
    },
    lecture_summary: {
      label: "Lecture summarizer",
      title: "Summarize my lecture",
      sub: "Structured summary, key terms and likely exam points from your notes.",
      placeholder: "Paste lecture notes…",
      prompts: ["Summarize these lecture notes"]
    },
    interview_coach: {
      label: "Interview coach",
      title: "Interview practice feedback",
      sub: "Feedback on your own practice answer — structure, specificity and timing. Circle AI will not script answers for you to memorize.",
      placeholder: "Paste your practice answer and the question…",
      prompts: ["Give feedback on my practice answer"]
    },
    match_explain: {
      label: "Match explainer",
      title: "Why this match?",
      sub: "Plain-language reasons behind buddy and tutor matches.",
      placeholder: "Explain this match…",
      prompts: ["Explain this match in plain language"]
    }
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* Minimal, safe markdown-ish rendering: escape first, then allow
     bold, inline code, headings, bullets and numbered lines only. */
  function formatAiText(text) {
    var lines = String(text || "").split(/\r?\n/);
    var html = "";
    var inList = false;
    function inline(s) {
      return esc(s)
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/`([^`]+)`/g, "<code>$1</code>");
    }
    lines.forEach(function (line) {
      var trimmed = line.trim();
      var bullet = trimmed.match(/^[-*]\s+(.*)$/);
      var numbered = trimmed.match(/^\d+[.)]\s+(.*)$/);
      if (bullet || numbered) {
        if (!inList) { html += "<ul class=\"ai-list\">"; inList = true; }
        html += "<li>" + inline((bullet || numbered)[1]) + "</li>";
        return;
      }
      if (inList) { html += "</ul>"; inList = false; }
      if (!trimmed) return;
      var heading = trimmed.match(/^#{1,3}\s+(.*)$/);
      if (heading) html += "<h4>" + inline(heading[1]) + "</h4>";
      else html += "<p>" + inline(trimmed) + "</p>";
    });
    if (inList) html += "</ul>";
    return html || "<p></p>";
  }

  function words(text) {
    return String(text || "").toLowerCase().match(/[a-z0-9][a-z0-9-]{2,}/g) || [];
  }

  function scoreText(queryWords, text) {
    var hay = " " + String(text || "").toLowerCase() + " ";
    return queryWords.reduce(function (score, word) {
      return score + (hay.indexOf(word) !== -1 ? 1 : 0);
    }, 0);
  }

  function pickFields(row, fields) {
    var out = {};
    fields.forEach(function (field) {
      if (row && row[field] != null && row[field] !== "") out[field] = row[field];
    });
    return out;
  }

  /* Select a small, relevant slice of ClassCircle's own datasets so
     the model is grounded instead of guessing. Approximate bands
     keep their labels; nothing personal is included here. */
  function selectGrounding(query, data, limit) {
    data = data || {};
    var max = Math.min(limit || 5, 8);
    var q = words(query);
    function top(rows, textOf, fields) {
      return (rows || []).map(function (row) {
        return { row: row, score: scoreText(q, textOf(row)) };
      }).filter(function (x) { return x.score > 0; })
        .sort(function (a, b) { return b.score - a.score; })
        .slice(0, max)
        .map(function (x) { return pickFields(x.row, fields); });
    }

    var colleges = top(
      data.colleges && data.colleges.colleges,
      function (c) {
        return [c.name, c.city, c.state, c.type, c.size, c.vibe]
          .concat(c.strengths || [], c.notablePrograms || []).join(" ");
      },
      ["name", "city", "state", "type", "size", "acceptanceRateBand",
       "tuitionBand", "netPriceBand", "satBand", "actBand",
       "applicationSystems", "deadlines", "supplementBand",
       "applicationFeeBand", "feeWaiver", "strengths", "notablePrograms", "vibe"]
    );
    var courses = top(
      data.courses && data.courses.catalog,
      function (c) {
        return [c.title, c.subject, c.description]
          .concat(c.prerequisites || [], c.majorIds || []).join(" ");
      },
      ["title", "subject", "level", "credits", "description", "prerequisites", "majorIds"]
    );
    var professions = top(
      data.professions && data.professions.professions,
      function (p) {
        return [p.name, p.dayInLife, p.entryPath]
          .concat(p.skills || [], p.majorIds || []).join(" ");
      },
      ["name", "dayInLife", "skills", "entryPath", "salaryBand", "majorIds"]
    );
    var majors = top(
      data.majors && data.majors.majors,
      function (m) {
        return [m.name, m.honestNote, m.tryFirst]
          .concat(m.interests || [], m.subjects || [], m.careers || []).join(" ");
      },
      ["name", "interests", "subjects", "careers", "honestNote", "tryFirst"]
    );
    var questions = top(
      data["past-questions"] && data["past-questions"].questions,
      function (x) { return [x.subject, x.course, x.title, x.body].join(" "); },
      ["subject", "course", "examType", "title", "isSample"]
    );

    var out = {};
    if (colleges.length) out.colleges = colleges;
    if (courses.length) out.courses = courses;
    if (professions.length) out.professions = professions;
    if (majors.length) out.majors = majors;
    if (questions.length) out.pastQuestionTopics = questions;
    if (Object.keys(out).length) {
      out.groundingNote = "ClassCircle dataset slice. College figures are approximate bands; verify official deadlines, fees and requirements.";
    }
    return out;
  }

  function profileContext(profile) {
    if (!profile) return null;
    return pickFields(profile, [
      "display_name", "role", "level", "school", "subjects", "goals",
      "study_style", "timezone", "languages", "headline", "is_minor",
      "guardian_consent", "verified_student"
    ]);
  }

  function applicationContext(apps, components) {
    return {
      applications: (apps || []).slice(0, 20).map(function (a) {
        return pickFields(a, [
          "college_name", "college_id", "deadline", "round", "status",
          "application_system", "fee_waiver"
        ]);
      }),
      openComponents: (components || []).filter(function (c) {
        return ["submitted", "waived"].indexOf(c.status) === -1;
      }).slice(0, 40).map(function (c) {
        return pickFields(c, ["title", "kind", "status", "due_date", "application_id"]);
      })
    };
  }

  function examContext(exams, semesterPlan) {
    var out = {
      exams: (exams || []).slice(0, 20).map(function (e) {
        return pickFields(e, ["subject", "exam_date", "confidence"]);
      })
    };
    if (semesterPlan) {
      out.semester = pickFields(semesterPlan, [
        "termLabel", "term_label", "gpaGoal", "gpa_goal", "courses", "milestones"
      ]);
    }
    return out;
  }

  function fallbackMatchExplanation(reasons, score) {
    var clean = (reasons || []).filter(Boolean);
    if (clean.length) {
      return (score != null ? score + " match — " : "") + clean.join(" · ") +
        ". Start with a shared subject and a short, specific intro.";
    }
    return "This match is based on shared subjects, goals and study style. Start with a short, specific intro.";
  }

  function notConfiguredMessage() {
    return "Circle AI is not configured yet. The owner needs to add GEMINI_API_KEY in Vercel environment variables, then redeploy. Everything else in ClassCircle still works.";
  }

  var api = {
    MODES: MODES,
    formatAiText: formatAiText,
    selectGrounding: selectGrounding,
    profileContext: profileContext,
    applicationContext: applicationContext,
    examContext: examContext,
    fallbackMatchExplanation: fallbackMatchExplanation,
    notConfiguredMessage: notConfiguredMessage
  };
  global.CCAI = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
