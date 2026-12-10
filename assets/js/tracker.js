/* Application tracker: deadlines, countdowns, checklist. localStorage only. */
(function (global) {
  "use strict";
  var L = global.CCLogic, S = global.CCStore, esc = global.CCEsc;
  var STEP_LABELS = { essays: "Essays", recommendations: "Recommendations",
    scores: "Test scores sent", aidForms: "Financial aid forms", submitted: "Submitted" };

  function render(root) {
    function draw() {
      var apps = S.applications();
      var sorted = apps.slice().sort(function (a, b) {
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return a.deadline < b.deadline ? -1 : 1;
      });
      root.innerHTML =
        '<p class="note">Your applications, saved only on this device. ' +
        'Add colleges from the Explorer, or type one below.</p>' +
        '<form id="cc-add-app" class="inline-form">' +
        '<input name="name" required placeholder="College name" aria-label="College name">' +
        '<select name="deadlineType" aria-label="Deadline type">' +
        '<option>Early Action</option><option>Early Decision</option>' +
        '<option selected>Regular</option><option>Rolling</option></select>' +
        '<input name="deadline" type="date" aria-label="Deadline date">' +
        '<button class="btn" type="submit">Add</button></form>' +
        (sorted.length ? sorted.map(function (a) {
          var idx = apps.indexOf(a);
          var days = a.deadline ? L.daysUntil(a.deadline) : null;
          var when = days === null ? "No deadline set"
            : days < 0 ? "Deadline passed " + (-days) + "d ago"
            : days === 0 ? "Due TODAY"
            : days + " days left";
          return '<article class="card"><h3>' + esc(a.name) + '</h3>' +
            '<p class="meta">' + esc(a.deadlineType) +
            (a.deadline ? ' · ' + esc(a.deadline) : '') +
            ' · <strong>' + when + '</strong></p>' +
            '<div class="progress"><div style="width:' +
            L.applicationProgress(a) + '%"></div></div>' +
            '<p class="meta">' + L.applicationProgress(a) + '% complete</p>' +
            '<div class="checks">' + L.APP_STEPS.map(function (step) {
              return '<label><input type="checkbox" data-app="' + idx +
                '" data-step="' + step + '"' +
                (a.steps && a.steps[step] ? " checked" : "") + '> ' +
                STEP_LABELS[step] + '</label>';
            }).join("") + '</div>' +
            '<label class="meta">Deadline <input type="date" data-deadline="' + idx +
            '" value="' + esc(a.deadline || "") + '"></label> ' +
            '<button class="btn small ghost" data-remove="' + idx + '">Remove</button>' +
            '</article>';
        }).join("") : '<p>No applications yet. Your future self says thanks for starting early.</p>');

      root.querySelector("#cc-add-app").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var f = ev.target;
        apps.push({ collegeId: "", name: f.name.value.trim(),
                    deadlineType: f.deadlineType.value,
                    deadline: f.deadline.value, steps: {} });
        S.saveApplications(apps); draw();
      });
      root.querySelectorAll("[data-step]").forEach(function (box) {
        box.addEventListener("change", function () {
          var a = apps[Number(box.getAttribute("data-app"))];
          a.steps = a.steps || {};
          a.steps[box.getAttribute("data-step")] = box.checked;
          S.saveApplications(apps); draw();
        });
      });
      root.querySelectorAll("[data-deadline]").forEach(function (input) {
        input.addEventListener("change", function () {
          apps[Number(input.getAttribute("data-deadline"))].deadline = input.value;
          S.saveApplications(apps); draw();
        });
      });
      root.querySelectorAll("[data-remove]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          apps.splice(Number(btn.getAttribute("data-remove")), 1);
          S.saveApplications(apps); draw();
        });
      });
    }
    draw();
  }

  global.CCTracker = { render: render };
})(window);
