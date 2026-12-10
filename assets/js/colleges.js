/* College explorer: search/filter the seed dataset, save colleges,
   and send them to the application tracker. */
(function (global) {
  "use strict";
  var L = global.CCLogic, S = global.CCStore;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  global.CCEsc = esc;

  function unique(values) {
    var seen = {}, out = [];
    values.forEach(function (v) { if (v && !seen[v]) { seen[v] = 1; out.push(v); } });
    return out.sort();
  }

  function render(root) {
    var data = global.CC_DATA.colleges;
    var colleges = data.colleges;
    var majors = unique([].concat.apply([], colleges.map(function (c) { return c.strengths; })));
    var regions = unique(colleges.map(function (c) { return c.region; }));

    root.innerHTML =
      '<p class="note">Seed dataset of ' + colleges.length + ' colleges. Cost and ' +
      'acceptance are broad bands for exploring - always verify on the college\'s ' +
      'own site. The data is open: see <code>data/colleges.json</code>.</p>' +
      '<div class="filters">' +
      '  <input id="cc-q" type="search" placeholder="Search name, city, subject..." aria-label="Search colleges">' +
      '  <select id="cc-major" aria-label="Major interest"><option value="">Any major</option>' +
      majors.map(function (m) { return '<option>' + esc(m) + '</option>'; }).join("") + '</select>' +
      '  <select id="cc-cost" aria-label="Cost band"><option value="">Any cost</option>' +
      Object.keys(data.costBands).map(function (b) {
        return '<option value="' + b + '">' + b + ' - ' + esc(data.costBands[b]) + '</option>';
      }).join("") + '</select>' +
      '  <select id="cc-region" aria-label="Region"><option value="">Any region</option>' +
      regions.map(function (r) { return '<option>' + esc(r) + '</option>'; }).join("") + '</select>' +
      '  <select id="cc-size" aria-label="Size"><option value="">Any size</option>' +
      '<option>small</option><option>medium</option><option>large</option></select>' +
      '  <select id="cc-acc" aria-label="Acceptance band"><option value="">Any selectivity</option>' +
      Object.keys(data.acceptanceBands).map(function (b) {
        return '<option value="' + b + '">' + esc(data.acceptanceBands[b]) + '</option>';
      }).join("") + '</select>' +
      '</div><div id="cc-results" class="cards"></div>';

    function draw() {
      var filters = {
        query: root.querySelector("#cc-q").value,
        major: root.querySelector("#cc-major").value,
        costBand: root.querySelector("#cc-cost").value,
        region: root.querySelector("#cc-region").value,
        size: root.querySelector("#cc-size").value,
        acceptanceBand: root.querySelector("#cc-acc").value
      };
      var saved = S.savedColleges();
      var results = L.filterColleges(colleges, filters);
      root.querySelector("#cc-results").innerHTML =
        '<p class="count">' + results.length + ' college' +
        (results.length === 1 ? "" : "s") + ' found</p>' +
        (results.length ? results.map(function (c) {
          var isSaved = saved.indexOf(c.id) !== -1;
          return '<article class="card"><h3>' + esc(c.name) + '</h3>' +
            '<p class="meta">' + esc(c.city) + ', ' + esc(c.region) + ' · ' +
            esc(c.type) + ' · ' + esc(c.size) + '</p>' +
            '<p>' + esc(c.vibe) + '</p>' +
            '<p class="tags">' + c.strengths.map(function (s) {
              return '<span class="tag">' + esc(s) + '</span>';
            }).join("") + '</p>' +
            '<p class="meta">Cost band <strong>' + esc(c.costBand) + '</strong> · ' +
            esc(data.acceptanceBands[c.acceptanceBand]) + '</p>' +
            '<button class="btn small" data-save="' + esc(c.id) + '">' +
            (isSaved ? "Saved ✓ - tap to remove" : "Save to my list") + '</button> ' +
            '<button class="btn small ghost" data-track="' + esc(c.id) +
            '">Track application</button></article>';
        }).join("") : '<p>No colleges match those filters yet. Try widening cost or region.</p>');

      root.querySelectorAll("[data-save]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var list = S.savedColleges(), id = btn.getAttribute("data-save");
          var i = list.indexOf(id);
          if (i === -1) list.push(id); else list.splice(i, 1);
          S.saveSavedColleges(list); draw();
        });
      });
      root.querySelectorAll("[data-track]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-track");
          var college = colleges.filter(function (c) { return c.id === id; })[0];
          var apps = S.applications();
          if (!apps.some(function (a) { return a.collegeId === id; })) {
            apps.push({ collegeId: id, name: college.name, deadlineType: "Regular",
                        deadline: "", steps: {} });
            S.saveApplications(apps);
          }
          global.CCApp.go("tracker");
        });
      });
    }
    ["#cc-q", "#cc-major", "#cc-cost", "#cc-region", "#cc-size", "#cc-acc"]
      .forEach(function (sel) {
        root.querySelector(sel).addEventListener("input", draw);
        root.querySelector(sel).addEventListener("change", draw);
      });
    draw();
  }

  global.CCColleges = { render: render };
})(window);
