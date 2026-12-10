/* Lecturer insights: structured guidance + fictional example cards.
   No anonymous ratings of real people - see specs/lecturer-reviews.md. */
(function (global) {
  "use strict";
  var esc = global.CCEsc;
  function render(root) {
    var data = global.CC_DATA.lecturers;
    root.innerHTML =
      '<p class="note">Choosing a lecturer well beats chasing an easy grade. ' +
      'Anonymous rating sites are biased toward easy and likeable; we teach you ' +
      'what to look at instead. Example cards below are fictional.</p>' +
      '<h3>How to choose a course & lecturer</h3><div class="cards">' +
      data.howToChoose.map(function (h) {
        return '<article class="card"><h4>' + esc(h.title) + '</h4><p>' +
          esc(h.detail) + '</p></article>';
      }).join("") + '</div>' +
      '<h3>Example lecturer cards (fictional)</h3><div class="cards">' +
      data.examples.map(function (e) {
        return '<article class="card"><h4>' + esc(e.name) + '</h4>' +
          '<p class="meta">' + esc(e.course) + '</p>' +
          '<ul class="reasons">' +
          '<li><strong>Style:</strong> ' + esc(e.style) + '</li>' +
          '<li><strong>Workload:</strong> ' + esc(e.workload) + '</li>' +
          '<li><strong>Grading:</strong> ' + esc(e.grading) + '</li>' +
          '<li><strong>Support:</strong> ' + esc(e.support) + '</li>' +
          '<li><strong>Best for:</strong> ' + esc(e.bestFor) + '</li></ul></article>';
      }).join("") + '</div>';
  }
  global.CCLecturers = { render: render };
})(window);
