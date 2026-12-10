/* Tutor & mentor directory (seed profiles). Paid booking and student
   earning are Layer 4 - the directory says so plainly. */
(function (global) {
  "use strict";
  var L = global.CCLogic, S = global.CCStore, esc = global.CCEsc;

  function render(root) {
    var tutors = global.CC_DATA.tutors.tutors;
    var subjects = [], seen = {};
    tutors.forEach(function (t) { t.subjects.forEach(function (s) {
      if (!seen[s]) { seen[s] = 1; subjects.push(s); } }); });
    subjects.sort();

    root.innerHTML =
      '<p class="note">Sample directory - these profiles show how it will work. ' +
      'Booking and student earning arrive in Layer 4 with verified student ' +
      'status, ratings, and a transparent small platform fee (big marketplaces ' +
      'keep 18-33% today; we will publish ours and keep it small).</p>' +
      '<div class="filters">' +
      '<input id="cc-tq" type="search" placeholder="Search subject, language..." aria-label="Search tutors">' +
      '<select id="cc-tsubject" aria-label="Subject"><option value="">Any subject</option>' +
      subjects.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join("") +
      '</select>' +
      '<select id="cc-tlevel" aria-label="Level"><option value="">Any level</option>' +
      '<option>High school</option><option>College</option></select>' +
      '<select id="cc-trole" aria-label="Role"><option value="">Tutors & mentors</option>' +
      '<option>Tutor</option><option>Student tutor</option><option>Mentor</option></select>' +
      '<select id="cc-trate" aria-label="Max rate band"><option value="">Any rate</option>' +
      '<option value="$">$ - most affordable</option><option value="$$">$$ and under</option>' +
      '<option value="$$$">$$$ and under</option></select></div>' +
      '<div id="cc-tutors" class="cards"></div>';

    function draw() {
      var results = L.filterTutors(tutors, {
        query: root.querySelector("#cc-tq").value,
        subject: root.querySelector("#cc-tsubject").value,
        level: root.querySelector("#cc-tlevel").value,
        role: root.querySelector("#cc-trole").value,
        maxRateBand: root.querySelector("#cc-trate").value
      });
      var profile = S.profile() || { level: "student", subjects: [], goals: [] };
      root.querySelector("#cc-tutors").innerHTML =
        '<p class="count">' + results.length + ' tutor' +
        (results.length === 1 ? "" : "s") + ' & mentors</p>' +
        results.map(function (t) {
          return '<article class="card"><h3>' + esc(t.name) +
            ' <span class="score">★ ' + t.rating.toFixed(1) + '</span></h3>' +
            '<p class="meta">' + esc(t.role) + ' · ' + esc(t.levels.join(" & ")) +
            ' · rate band ' + esc(t.rateBand) + ' · ' + t.sessions + ' sessions · ' +
            esc(t.languages.join(", ")) + '</p>' +
            '<p>' + esc(t.about) + '</p>' +
            '<p class="tags">' + t.subjects.map(function (s) {
              return '<span class="tag">' + esc(s) + '</span>';
            }).join("") + '</p>' +
            '<button class="btn small" data-intro="' + esc(t.id) +
            '">Copy intro message</button>' +
            '<textarea class="intro" id="intro-' + esc(t.id) + '" hidden readonly>' +
            esc(L.introMessage(profile, t, "tutor")) + '</textarea></article>';
        }).join("");
      root.querySelectorAll("[data-intro]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var ta = root.querySelector("#intro-" + btn.getAttribute("data-intro"));
          ta.hidden = false; ta.select();
          if (navigator.clipboard) navigator.clipboard.writeText(ta.value);
          btn.textContent = "Copied - booking opens in Layer 4";
        });
      });
    }
    ["#cc-tq", "#cc-tsubject", "#cc-tlevel", "#cc-trole", "#cc-trate"]
      .forEach(function (sel) {
        root.querySelector(sel).addEventListener("input", draw);
        root.querySelector(sel).addEventListener("change", draw);
      });
    draw();
  }

  global.CCTutors = { render: render };
})(window);
