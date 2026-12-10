/* Study buddy finder: profile quiz -> explainable matches against seed
   profiles. Honest v0.1: profiles are samples, and "request" produces a
   copyable intro message - there is no backend or messaging yet, and no
   open contact with strangers (important for high-school users). */
(function (global) {
  "use strict";
  var L = global.CCLogic, S = global.CCStore, esc = global.CCEsc;

  var LEVELS = ["High school junior", "High school senior", "College freshman",
    "College sophomore", "College junior", "College senior"];
  var SUBJECTS = ["Mathematics", "Calculus", "Biology", "Chemistry", "Physics",
    "Computer Science", "English", "History", "Spanish", "Statistics",
    "Economics", "Psychology"];
  var GOALS = ["College applications", "AP exams", "SAT prep", "Pass first semester",
    "Find study group", "Internship prep", "MCAT prep", "Essay feedback"];
  var STYLES = ["Quiet focus, then discuss", "Problem sets together",
    "Pomodoro sprints", "Talk it through", "Teach-back method"];

  function checkboxGroup(name, options, selected) {
    return '<fieldset><legend>' + name + '</legend><div class="checks">' +
      options.map(function (o) {
        return '<label><input type="checkbox" name="' + name + '" value="' + esc(o) + '"' +
          (selected.indexOf(o) !== -1 ? " checked" : "") + '> ' + esc(o) + '</label>';
      }).join("") + '</div></fieldset>';
  }

  function render(root) {
    var profile = S.profile() || { level: "", subjects: [], goals: [], style: "",
                                   timezone: "", languages: ["English"] };
    root.innerHTML =
      '<p class="note">Tell us how you study; we rank sample buddy profiles with ' +
      'reasons you can see. Real profiles and safe in-app contact arrive with ' +
      'accounts (Layer 3) - for now, copy the intro message and send it through ' +
      'a channel you already trust.</p>' +
      '<form id="cc-profile" class="profile-form">' +
      '<label>Your level <select name="level"><option value="">Choose...</option>' +
      LEVELS.map(function (l) {
        return '<option' + (profile.level === l ? " selected" : "") + '>' + l + '</option>';
      }).join("") + '</select></label>' +
      checkboxGroup("subjects", SUBJECTS, profile.subjects || []) +
      checkboxGroup("goals", GOALS, profile.goals || []) +
      '<label>Study style <select name="style"><option value="">Choose...</option>' +
      STYLES.map(function (s) {
        return '<option' + (profile.style === s ? " selected" : "") + '>' + s + '</option>';
      }).join("") + '</select></label>' +
      '<label>Timezone <input name="timezone" placeholder="e.g. UTC-5 (Eastern)" value="' +
      esc(profile.timezone || "") + '"></label>' +
      '<button class="btn" type="submit">Find my buddies</button></form>' +
      '<div id="cc-matches" class="cards"></div>';

    function drawMatches(p) {
      var ranked = L.rankBuddies(p, global.CC_DATA.buddies.buddies);
      root.querySelector("#cc-matches").innerHTML = ranked.map(function (r) {
        var b = r.buddy;
        return '<article class="card"><h3>' + esc(b.name) +
          ' <span class="score">' + r.score + '% match</span></h3>' +
          '<p class="meta">' + esc(b.level) + ' · ' + esc(b.timezone) + ' · ' +
          esc(b.languages.join(", ")) + '</p>' +
          '<p>' + esc(b.about) + '</p>' +
          '<p class="tags">' + b.subjects.map(function (s) {
            return '<span class="tag">' + esc(s) + '</span>';
          }).join("") + '</p>' +
          (r.reasons.length
            ? '<ul class="reasons">' + r.reasons.map(function (x) {
                return '<li>' + esc(x) + '</li>';
              }).join("") + '</ul>'
            : '<p class="meta">No overlap yet - add subjects/goals above.</p>') +
          '<button class="btn small" data-intro="' + esc(b.id) +
          '">Copy intro message</button>' +
          '<textarea class="intro" id="intro-' + esc(b.id) + '" hidden readonly>' +
          esc(L.introMessage(p, b, "buddy")) + '</textarea></article>';
      }).join("");
      root.querySelectorAll("[data-intro]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var ta = root.querySelector("#intro-" + btn.getAttribute("data-intro"));
          ta.hidden = false; ta.select();
          if (navigator.clipboard) navigator.clipboard.writeText(ta.value);
          btn.textContent = "Copied - paste it where you already talk";
        });
      });
    }

    root.querySelector("#cc-profile").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var f = ev.target;
      function checked(name) {
        return Array.prototype.map.call(
          f.querySelectorAll('input[name="' + name + '"]:checked'),
          function (i) { return i.value; });
      }
      var p = { level: f.level.value, subjects: checked("subjects"),
                goals: checked("goals"), style: f.style.value,
                timezone: f.timezone.value.trim(), languages: ["English"] };
      S.saveProfile(p);
      drawMatches(p);
    });
    drawMatches(profile);
  }

  global.CCBuddies = { render: render };
})(window);
