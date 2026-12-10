/* ClassCircle app shell: tab navigation between feature modules.
   Each feature is its own module so osf/oah can extend one at a time. */
(function (global) {
  "use strict";
  var ROUTES = {
    home: { label: "Home", icon: "⌂" },
    colleges: { label: "Colleges", icon: "🎓", module: "CCColleges",
                title: "College explorer" },
    tracker: { label: "Applications", icon: "🗂", module: "CCTracker",
               title: "Application tracker" },
    buddies: { label: "Buddies", icon: "👥", module: "CCBuddies",
               title: "Study buddy finder" },
    tutors: { label: "Tutors", icon: "🧑‍🏫", module: "CCTutors",
              title: "Tutors & mentors" },
    lecturers: { label: "Lecturers", icon: "📚", module: "CCLecturers",
                 title: "Lecturer insights" },
    exams: { label: "Exams", icon: "📝", module: "CCExams",
             title: "Exam planner" },
    majors: { label: "Majors", icon: "🧭", module: "CCMajors",
              title: "Subject & major guide" }
  };

  function go(route) {
    if (!ROUTES[route]) route = "home";
    global.location.hash = route;
    render(route);
  }

  function renderHome(root) {
    var cards = [
      ["colleges", "🎓 Find your college",
       "Search colleges by major, cost band, region and size - no ads, no lead-selling."],
      ["tracker", "🗂 Track applications",
       "Deadlines, countdowns and checklists for essays, recommendations and aid forms."],
      ["buddies", "👥 Find a study buddy",
       "Match on subjects, goals and study style - with reasons you can see."],
      ["tutors", "🧑‍🏫 Tutors & mentors",
       "Find help by subject and budget. Students will earn as tutors in a later layer."],
      ["lecturers", "📚 Choose lecturers wisely",
       "What to look at beyond star ratings - style, workload, grading, support."],
      ["exams", "📝 Plan your exams",
       "A revision plan that adapts to days left and your confidence."],
      ["majors", "🧭 Pick subjects & majors",
       "Interests to subjects to careers, with the honest catches included."]
    ];
    root.innerHTML =
      '<section class="hero"><h2>One trusted circle for student life.</h2>' +
      '<p>Choosing a college, applying, finding study buddies and tutors, ' +
      'picking lecturers and majors, surviving exams - ClassCircle brings the ' +
      'whole journey into one place, built for students, not advertisers.</p>' +
      '<p class="note">v0.1 is free, works on your phone, and keeps your data ' +
      'on your device. Sample profiles are labeled; accounts, messaging and ' +
      'paid tutoring arrive in later layers - see the roadmap in the repo.</p></section>' +
      '<div class="cards">' + cards.map(function (c) {
        return '<article class="card tappable" data-go="' + c[0] + '"><h3>' +
          c[1] + '</h3><p>' + c[2] + '</p></article>';
      }).join("") + '</div>';
    root.querySelectorAll("[data-go]").forEach(function (el) {
      el.addEventListener("click", function () { go(el.getAttribute("data-go")); });
    });
  }

  function render(route) {
    var main = document.getElementById("cc-main");
    var title = document.getElementById("cc-title");
    document.querySelectorAll("[data-route]").forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-route") === route);
    });
    if (route === "home") {
      title.textContent = "ClassCircle";
      renderHome(main);
    } else {
      title.textContent = ROUTES[route].title;
      global[ROUTES[route].module].render(main);
    }
    global.scrollTo(0, 0);
  }

  function init() {
    var nav = document.getElementById("cc-nav");
    nav.innerHTML = Object.keys(ROUTES).map(function (r) {
      return '<a href="#' + r + '" data-route="' + r + '"><span>' +
        ROUTES[r].icon + '</span>' + ROUTES[r].label + '</a>';
    }).join("");
    global.addEventListener("hashchange", function () {
      render((global.location.hash || "#home").slice(1));
    });
    render((global.location.hash || "#home").slice(1));
  }

  global.CCApp = { go: go, init: init };
  document.addEventListener("DOMContentLoaded", init);
})(window);
