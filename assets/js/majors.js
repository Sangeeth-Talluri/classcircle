/* Subject/major guide: interests -> subjects -> careers, with honest notes. */
(function (global) {
  "use strict";
  var esc = global.CCEsc;
  function render(root) {
    var majors = global.CC_DATA.majors.majors;
    root.innerHTML =
      '<p class="note">Roughly 4 in 10 graduates would choose a different major ' +
      'if they could redo it - mostly from unclear job paths and salary surprises. ' +
      'These cards link interests to subjects to real careers, with the honest ' +
      'catches included.</p>' +
      '<div class="filters"><input id="cc-mq" type="search" ' +
      'placeholder="Search an interest, e.g. helping people, AI, money..." ' +
      'aria-label="Search majors"></div><div id="cc-majors" class="cards"></div>';

    function draw() {
      var q = root.querySelector("#cc-mq").value.toLowerCase();
      var results = majors.filter(function (m) {
        if (!q) return true;
        return [m.name].concat(m.interests, m.subjects, m.careers)
          .join(" ").toLowerCase().indexOf(q) !== -1;
      });
      root.querySelector("#cc-majors").innerHTML = results.map(function (m) {
        return '<article class="card"><h3>' + esc(m.name) + '</h3>' +
          '<p class="tags">' + m.interests.map(function (i) {
            return '<span class="tag">' + esc(i) + '</span>';
          }).join("") + '</p>' +
          '<ul class="reasons">' +
          '<li><strong>Subjects to take:</strong> ' + esc(m.subjects.join(", ")) + '</li>' +
          '<li><strong>Careers it opens:</strong> ' + esc(m.careers.join(", ")) + '</li>' +
          '<li><strong>Honest note:</strong> ' + esc(m.honestNote) + '</li>' +
          '<li><strong>Try first:</strong> ' + esc(m.tryFirst) + '</li></ul></article>';
      }).join("") || '<p>No majors match that interest yet - try a broader word.</p>';
    }
    root.querySelector("#cc-mq").addEventListener("input", draw);
    draw();
  }
  global.CCMajors = { render: render };
})(window);
