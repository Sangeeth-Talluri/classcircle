/* ClassCircle local storage. Everything a student enters stays on their
   device in v0.1 - no accounts, no server, nothing leaves the phone. */
(function (global) {
  "use strict";
  var PREFIX = "classcircle.v1.";
  function read(key, fallback) {
    try {
      var raw = global.localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { global.localStorage.setItem(PREFIX + key, JSON.stringify(value)); }
    catch (e) { /* private mode etc. - app still works for the session */ }
  }
  global.CCStore = {
    profile: function () { return read("profile", null); },
    saveProfile: function (p) { write("profile", p); },
    applications: function () { return read("applications", []); },
    saveApplications: function (a) { write("applications", a); },
    exams: function () { return read("exams", []); },
    saveExams: function (e) { write("exams", e); },
    savedColleges: function () { return read("savedColleges", []); },
    saveSavedColleges: function (c) { write("savedColleges", c); }
  };
})(window);
