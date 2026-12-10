/* Exam planner: add exams, get a revision plan from days left + confidence. */
(function (global) {
  "use strict";
  var L = global.CCLogic, S = global.CCStore, esc = global.CCEsc;

  function render(root) {
    function draw() {
      var exams = S.exams().slice().sort(function (a, b) {
        return a.date < b.date ? -1 : 1;
      });
      root.innerHTML =
        '<p class="note">Add each exam and how confident you feel (1 = lost, ' +
        '5 = ready). The plan adjusts sessions per week and focus as the date ' +
        'gets closer. Saved only on this device.</p>' +
        '<form id="cc-add-exam" class="inline-form">' +
        '<input name="subject" required placeholder="Subject (e.g. AP Biology)" aria-label="Subject">' +
        '<input name="date" type="date" required aria-label="Exam date">' +
        '<label>Confidence <select name="confidence" aria-label="Confidence">' +
        '<option>1</option><option>2</option><option selected>3</option>' +
        '<option>4</option><option>5</option></select></label>' +
        '<button class="btn" type="submit">Add exam</button></form>' +
        (exams.length ? exams.map(function (e) {
          var idx = S.exams().indexOf(e);
          var plan = L.examPlan(e);
          return '<article class="card"><h3>' + esc(e.subject) + '</h3>' +
            '<p class="meta">' + esc(e.date) + ' · <strong>' +
            (plan.daysLeft < 0 ? "passed" : plan.daysLeft + " days left") +
            '</strong> · confidence ' + e.confidence + '/5</p>' +
            '<p><strong>' + plan.sessionsPerWeek + ' sessions/week</strong> - ' +
            esc(plan.focus) + '</p>' +
            (plan.milestones.length
              ? '<ul class="reasons">' + plan.milestones.map(function (m) {
                  return '<li><strong>' + esc(m.when) + ':</strong> ' + esc(m.task) + '</li>';
                }).join("") + '</ul>' : '') +
            '<button class="btn small ghost" data-remove="' + idx + '">Remove</button>' +
            '</article>';
        }).join("") : '<p>No exams yet. Add the first one - future you is already grateful.</p>');

      root.querySelector("#cc-add-exam").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var f = ev.target, list = S.exams();
        list.push({ subject: f.subject.value.trim(), date: f.date.value,
                    confidence: Number(f.confidence.value) });
        S.saveExams(list); draw();
      });
      root.querySelectorAll("[data-remove]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var list = S.exams();
          list.splice(Number(btn.getAttribute("data-remove")), 1);
          S.saveExams(list); draw();
        });
      });
    }
    draw();
  }

  global.CCExams = { render: render };
})(window);
