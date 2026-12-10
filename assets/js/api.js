/* ClassCircle data layer — Supabase Auth + Postgres via supabase-js.
   Publishable key only; Row Level Security protects the data.
   Every function returns {data, error} and never throws to the UI. */
(function (global) {
  "use strict";
  var cfg = global.CLASSCIRCLE_CONFIG || {};
  var client = null;
  if (cfg.supabaseUrl && cfg.supabaseAnonKey && global.supabase) {
    client = global.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  }
  function off() { return { data: null, error: { message: "Backend not configured" } }; }
  function wrap(p) {
    return p.then(function (r) { return { data: r.data, error: r.error }; })
            .catch(function (e) { return { data: null, error: e }; });
  }

  var api = {
    connected: !!client,
    client: client,

    /* ---- auth ---- */
    getSession: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.auth.getSession()).then(function (r) {
        return { data: r.data && r.data.session, error: r.error };
      });
    },
    onAuth: function (cb) {
      if (client) client.auth.onAuthStateChange(function (_e, s) { cb(s); });
    },
    signUp: function (email, password, name) {
      if (!client) return Promise.resolve(off());
      return wrap(client.auth.signUp({
        email: email, password: password,
        options: { data: { display_name: name },
                   emailRedirectTo: location.origin + location.pathname }
      }));
    },
    signIn: function (email, password) {
      if (!client) return Promise.resolve(off());
      return wrap(client.auth.signInWithPassword({ email: email, password: password }));
    },
    signInGoogle: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: location.origin + location.pathname }
      }));
    },
    resetPassword: function (email) {
      if (!client) return Promise.resolve(off());
      return wrap(client.auth.resetPasswordForEmail(email, {
        redirectTo: location.origin + location.pathname + "#/reset"
      }));
    },
    updatePassword: function (password) {
      if (!client) return Promise.resolve(off());
      return wrap(client.auth.updateUser({ password: password }));
    },
    signOut: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.auth.signOut());
    },

    /* ---- profiles ---- */
    myProfile: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("my_profile")).then(function (r) {
        return { data: (r.data && r.data[0]) || null, error: r.error };
      });
    },
    createProfile: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("profiles").insert(row).select("id").single());
    },
    updateProfile: function (id, patch) {
      if (!client) return Promise.resolve(off());
      patch.updated_at = new Date().toISOString();
      return wrap(client.from("profiles").update(patch).eq("id", id));
    },
    listProfiles: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("profiles")
        .select("id,display_name,role,level,subjects,languages,headline,bio,verified_student,created_at")
        .order("created_at", { ascending: false });
      if (opts.role) q = q.eq("role", opts.role);
      if (opts.level) q = q.eq("level", opts.level);
      if (opts.subjects && opts.subjects.length) q = q.overlaps("subjects", opts.subjects);
      var lim = Math.min(opts.limit || 60, 100);
      var off = opts.offset || 0;
      return wrap(q.range(off, off + lim - 1));
    },
    resolveInvite: function (code) {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("resolve_invite", { code: code })).then(function (r) {
        return { data: (r.data && r.data[0]) || null, error: r.error };
      });
    },
    inviteCount: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("invite_count"));
    },

    /* ---- buddy requests ---- */
    sendBuddyRequest: function (fromId, toId, intro) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("buddy_requests")
        .insert({ from_profile: fromId, to_profile: toId, intro_message: intro || null })
        .select().single());
    },
    myBuddyRequests: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("buddy_requests").select("*")
        .or("from_profile.eq." + uid + ",to_profile.eq." + uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    respondBuddy: function (id, status) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("buddy_requests")
        .update({ status: status, updated_at: new Date().toISOString() }).eq("id", id));
    },
    withdrawBuddy: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("buddy_requests").delete().eq("id", id));
    },
    subscribeRequests: function (uid, cb) {
      if (!client) return null;
      return client.channel("cc-requests-" + uid)
        .on("postgres_changes", { event: "*", schema: "public", table: "buddy_requests",
            filter: "to_profile=eq." + uid }, cb)
        .on("postgres_changes", { event: "*", schema: "public", table: "buddy_requests",
            filter: "from_profile=eq." + uid }, cb)
        .on("postgres_changes", { event: "*", schema: "public", table: "session_requests",
            filter: "tutor_id=eq." + uid }, cb)
        .on("postgres_changes", { event: "*", schema: "public", table: "session_requests",
            filter: "student_id=eq." + uid }, cb)
        .subscribe();
    },

    /* ---- tutors & sessions ---- */
    listTutorListings: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("tutor_listings")
        .select("id,profile_id,display_name,subject,level,rate_band,rate_cents,headline,about,languages,is_sample,created_at")
        .eq("active", true).order("created_at", { ascending: false });
      if (opts.subject) q = q.eq("subject", opts.subject);
      if (opts.level) q = q.in("level", [opts.level, "both"]);
      var lim = Math.min(opts.limit || 80, 100);
      var off2 = opts.offset || 0;
      return wrap(q.range(off2, off2 + lim - 1));
    },
    myListings: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("tutor_listings").select("*")
        .eq("profile_id", uid).order("created_at", { ascending: false }).limit(50));
    },
    createListing: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("tutor_listings").insert(row).select().single());
    },
    updateListing: function (id, patch) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("tutor_listings").update(patch).eq("id", id));
    },
    deleteListing: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("tutor_listings").delete().eq("id", id));
    },
    requestSession: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("session_requests").insert(row).select().single());
    },
    mySessions: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("session_requests").select("*")
        .or("student_id.eq." + uid + ",tutor_id.eq." + uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    updateSession: function (id, status) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("session_requests")
        .update({ status: status, updated_at: new Date().toISOString() }).eq("id", id));
    },
    rateSession: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("session_ratings").insert(row));
    },
    tutorRatings: function (tutorId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("session_ratings").select("stars,review,created_at")
        .eq("tutor_id", tutorId).order("created_at", { ascending: false }).limit(50));
    },

    /* ---- applications & exams ---- */
    myApplications: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("applications").select("*")
        .eq("profile_id", uid).order("deadline", { ascending: true, nullsFirst: false }).limit(200));
    },
    saveApplication: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) return wrap(client.from("applications").update(row).eq("id", row.id).select().single());
      return wrap(client.from("applications").insert(row).select().single());
    },
    deleteApplication: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("applications").delete().eq("id", id));
    },
    myExams: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("exam_plans").select("*")
        .eq("profile_id", uid).order("exam_date", { ascending: true }).limit(200));
    },
    saveExam: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) return wrap(client.from("exam_plans").update(row).eq("id", row.id).select().single());
      return wrap(client.from("exam_plans").insert(row).select().single());
    },
    deleteExam: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("exam_plans").delete().eq("id", id));
    },

    /* ---- pilot: feedback + admin ---- */
    sendFeedback: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("feedback").insert(row));
    },
    adminStats: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("admin_stats"));
    }
  };
  global.CCApi = api;
})(window);
