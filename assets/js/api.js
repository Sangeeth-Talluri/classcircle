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
  function fail(message) {
    return Promise.resolve({ data: null, error: { message: message } });
  }

  /* v1.4 application documents: private bucket, owner-folder paths.
     Limits mirror migration 7 (bucket + metadata checks enforce
     them server-side; these give the UI a fast, friendly error). */
  var APP_DOC_BUCKET = "application-documents";
  var APP_DOC_MAX_BYTES = 10485760; /* 10 MiB */
  var APP_DOC_MIME_TYPES = [
    "application/pdf", "image/png", "image/jpeg", "image/webp",
    "text/plain",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ];
  var APP_DOC_EXT_MIME = {
    pdf: "application/pdf", png: "image/png", jpg: "image/jpeg",
    jpeg: "image/jpeg", webp: "image/webp", txt: "text/plain",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  };
  function appDocMime(file) {
    if (file && APP_DOC_MIME_TYPES.indexOf(file.type) !== -1) return file.type;
    var ext = String((file && file.name) || "").split(".").pop().toLowerCase();
    return APP_DOC_EXT_MIME[ext] || null;
  }
  function appDocSafeName(name) {
    var safe = String(name || "document")
      .replace(/[^A-Za-z0-9._-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^[.-]+/, "")
      .slice(0, 120);
    return safe || "document";
  }
  function appDocUuid() {
    if (global.crypto && global.crypto.randomUUID) return global.crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === "x" ? r : (r & 0x3 | 0x8)).toString(16);
    });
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
        .select("id,display_name,role,level,subjects,languages,headline,bio,verified_student,plan,is_demo,created_at,school,major,study_style,goals")
        .order("created_at", { ascending: false });
      if (opts.role) q = q.eq("role", opts.role);
      if (opts.level) q = q.eq("level", opts.level);
      if (opts.subjects && opts.subjects.length) q = q.overlaps("subjects", opts.subjects);
      var lim = Math.min(opts.limit || 60, 100);
      var off = opts.offset || 0;
      return wrap(q.range(off, off + lim - 1));
    },
    /* ---- v1.13 demo community ---- */
    demoProfileIds: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("profiles").select("id").eq("is_demo", true).limit(200));
    },
    demoStats: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("demo_community_stats")).then(function (r) {
        return { data: (r.data && r.data[0]) || null, error: r.error };
      });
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
    /* ---- v1.11: healthy buddy chat + presence + study sessions ----
       Chat exists only between accepted buddies; the database holds
       flagged messages for review, auto-hides reported ones, blocks
       blocked pairs, rate-limits senders and gates minors. Text
       only — there is no attachment path in this API at all. */
    presenceFor: function (ids) {
      if (!client) return Promise.resolve(off());
      if (!ids || !ids.length) return Promise.resolve({ data: [], error: null });
      return wrap(client.rpc("presence_for", { ids: ids.slice(0, 100) }));
    },
    touchPresence: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("touch_presence"));
    },
    myBlocks: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("buddy_blocks")
        .select("blocked_id,created_at").eq("blocker_id", uid).limit(200));
    },
    blockBuddy: function (uid, otherId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("buddy_blocks")
        .insert({ blocker_id: uid, blocked_id: otherId }));
    },
    unblockBuddy: function (uid, otherId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("buddy_blocks").delete()
        .eq("blocker_id", uid).eq("blocked_id", otherId));
    },
    buddyMessages: function (requestId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("buddy_messages")
        .select("id,request_id,sender_id,recipient_id,kind,body,status,created_at")
        .eq("request_id", requestId)
        .order("created_at", { ascending: true }).limit(200));
    },
    sendBuddyMessage: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("buddy_messages").insert({
        request_id: row.request_id, sender_id: row.sender_id,
        recipient_id: row.recipient_id, kind: row.kind || "text",
        body: row.body
      }).select("id,request_id,sender_id,recipient_id,kind,body,status,created_at")
        .single());
    },
    reportMessage: function (messageId, reporterId, reason) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("message_reports").insert({
        message_id: messageId, reporter_id: reporterId,
        reason: reason || "other"
      }));
    },
    subscribeMessages: function (requestId, cb) {
      if (!client) return null;
      return client.channel("cc-chat-" + requestId)
        .on("postgres_changes",
          { event: "INSERT", schema: "public", table: "buddy_messages",
            filter: "request_id=eq." + requestId },
          function (payload) { cb(payload.new); })
        .subscribe();
    },
    studySessions: function (requestId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_sessions").select("*")
        .eq("request_id", requestId)
        .order("starts_at", { ascending: true }).limit(100));
    },
    proposeStudySession: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_sessions").insert(row)
        .select().single());
    },
    updateStudySession: function (id, status) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_sessions")
        .update({ status: status, updated_at: new Date().toISOString() })
        .eq("id", id));
    },
    /* Owner moderation queue: held + reported messages (RLS: owner
       only) and the reports behind them. */
    moderationQueue: function () {
      if (!client) return Promise.resolve(off());
      return Promise.all([
        wrap(client.from("buddy_messages")
          .select("id,request_id,sender_id,recipient_id,body,status,created_at")
          .in("status", ["held", "hidden"])
          .order("created_at", { ascending: false }).limit(100)),
        wrap(client.from("message_reports")
          .select("id,message_id,reporter_id,reason,created_at")
          .order("created_at", { ascending: false }).limit(100))
      ]).then(function (r) {
        return { data: { messages: r[0].data || [], reports: r[1].data || [] },
                 error: r[0].error || r[1].error };
      });
    },
    moderateMessage: function (id, status) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("buddy_messages")
        .update({ status: status }).eq("id", id));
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
        .on("postgres_changes", { event: "*", schema: "public", table: "marketplace_requests",
            filter: "seller_id=eq." + uid }, cb)
        .on("postgres_changes", { event: "*", schema: "public", table: "marketplace_requests",
            filter: "buyer_id=eq." + uid }, cb)
        .subscribe();
    },

    /* ---- tutors & sessions ---- */
    listTutorListings: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("tutor_listings")
        .select("id,profile_id,display_name,subject,level,rate_band,rate_cents,headline,about,languages,is_sample,credential_verified,created_at")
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


    /* ---- v1.22 tutors complete: availability, booking, group,
       packages, credential verification (migration 22). All
       authenticated-only tables; RLS + triggers enforce minors,
       capacity, transitions and the verified badge. ---- */
    listAvailability: function (tutorId) {
      if (!client) return Promise.resolve(off());
      var q = client.from("tutor_availability").select("*")
        .eq("active", true).order("weekday").order("start_time")
        .limit(100);
      if (tutorId) q = q.eq("tutor_id", tutorId);
      return wrap(q);
    },
    myAvailability: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("tutor_availability").select("*")
        .eq("tutor_id", uid).order("weekday").order("start_time")
        .limit(100));
    },
    saveAvailability: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row); delete patch.id;
        delete patch.tutor_id; delete patch.created_at;
        return wrap(client.from("tutor_availability").update(patch)
          .eq("id", row.id).select().single());
      }
      return wrap(client.from("tutor_availability").insert(row)
        .select().single());
    },
    deleteAvailability: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("tutor_availability").delete().eq("id", id));
    },
    listAvailabilityExceptions: function (tutorId) {
      if (!client) return Promise.resolve(off());
      var q = client.from("tutor_availability_exceptions").select("*")
        .gte("exception_date", new Date().toISOString().slice(0, 10))
        .order("exception_date").limit(100);
      if (tutorId) q = q.eq("tutor_id", tutorId);
      return wrap(q);
    },
    saveAvailabilityException: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("tutor_availability_exceptions")
        .insert(row).select().single());
    },
    deleteAvailabilityException: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("tutor_availability_exceptions")
        .delete().eq("id", id));
    },
    /* Patch a booking (confirm with meeting details, decline,
       cancel, reschedule, complete, notes). The DB guard trigger
       decides what each party may actually change. */
    updateSessionBooking: function (id, patch) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("session_requests")
        .update(Object.assign({}, patch,
          { updated_at: new Date().toISOString() }))
        .eq("id", id).select().single());
    },
    mySessionRatings: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("session_ratings")
        .select("session_id,stars,review,created_at")
        .eq("student_id", uid).limit(100));
    },
    listGroupSessions: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("group_tutoring_sessions").select("*")
        .in("status", ["published", "completed"])
        .gte("starts_at", new Date(Date.now() - 86400000).toISOString())
        .order("starts_at").limit(100));
    },
    myGroupSessions: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("group_tutoring_sessions").select("*")
        .eq("tutor_id", uid).order("starts_at", { ascending: false })
        .limit(100));
    },
    createGroupSession: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("group_tutoring_sessions").insert(row)
        .select().single());
    },
    updateGroupSession: function (id, patch) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("group_tutoring_sessions").update(patch)
        .eq("id", id).select().single());
    },
    myGroupJoins: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("group_tutoring_joins").select("*")
        .eq("student_id", uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    groupRoster: function (groupSessionId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("group_tutoring_joins").select("*")
        .eq("group_session_id", groupSessionId)
        .eq("status", "joined").limit(100));
    },
    joinGroupSession: function (uid, groupSessionId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("group_tutoring_joins")
        .upsert({ group_session_id: groupSessionId, student_id: uid,
                  status: "joined" },
                { onConflict: "group_session_id,student_id" })
        .select().single());
    },
    leaveGroupSession: function (joinId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("group_tutoring_joins")
        .update({ status: "cancelled",
                  updated_at: new Date().toISOString() })
        .eq("id", joinId).select().single());
    },
    listTutorPackages: function (tutorId) {
      if (!client) return Promise.resolve(off());
      var q = client.from("tutor_packages").select("*")
        .eq("active", true).order("price_cents").limit(100);
      if (tutorId) q = q.eq("tutor_id", tutorId);
      return wrap(q);
    },
    myTutorPackages: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("tutor_packages").select("*")
        .eq("tutor_id", uid).order("created_at", { ascending: false })
        .limit(50));
    },
    saveTutorPackage: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row); delete patch.id;
        delete patch.tutor_id; delete patch.listing_id;
        delete patch.created_at;
        return wrap(client.from("tutor_packages").update(patch)
          .eq("id", row.id).select().single());
      }
      return wrap(client.from("tutor_packages").insert(row)
        .select().single());
    },
    deleteTutorPackage: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("tutor_packages").delete().eq("id", id));
    },
    myTutorVerification: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("tutor_verifications").select("*")
        .eq("profile_id", uid).maybeSingle());
    },
    /* Submit / resubmit credentials. Optional document goes to the
       private tutor-credentials bucket under <uid>/ first; if the
       row write fails the uploaded object is removed. Resubmitting
       sends status back to pending in the DB trigger. */
    submitTutorVerification: function (uid, row, file) {
      if (!client) return Promise.resolve(off());
      function writeRow(extra) {
        var payload = Object.assign({}, row, extra,
          { profile_id: uid });
        return wrap(client.from("tutor_verifications")
          .upsert(payload, { onConflict: "profile_id" })
          .select().single());
      }
      if (!file) return writeRow({});
      if (file.size > APP_DOC_MAX_BYTES)
        return fail("File is too large (max 10 MB)");
      var mime = appDocMime(file);
      if (!mime)
        return fail("Unsupported file type (PDF, PNG, JPEG, WebP, text or Word .docx)");
      var path = uid + "/" + appDocUuid() + "-" +
        appDocSafeName(file.name);
      return wrap(client.storage.from("tutor-credentials")
        .upload(path, file, { contentType: mime, upsert: false })
      ).then(function (up) {
        if (up.error) return { data: null, error: up.error };
        return writeRow({ document_path: path,
          document_name: String(file.name || "document").slice(0, 255)
        }).then(function (ins) {
          if (!ins.error) return ins;
          return wrap(client.storage.from("tutor-credentials")
            .remove([path]))
            .then(function () { return { data: null, error: ins.error }; });
        });
      }).catch(function (e) { return { data: null, error: e }; });
    },
    /* Owner review queue (RLS: owner sees all, tutors only own). */
    listTutorVerifications: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("tutor_verifications").select("*")
        .order("submitted_at", { ascending: false }).limit(100));
    },
    reviewTutorVerification: function (id, status, note) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("tutor_verifications")
        .update({ status: status, reviewer_note: note || null })
        .eq("id", id).select().single());
    },
    credentialSignedUrl: function (path) {
      if (!client) return Promise.resolve(off());
      if (!path) return fail("No document uploaded");
      return wrap(client.storage.from("tutor-credentials")
        .createSignedUrl(path, 300));
    },

    /* ---- v1.23 admissions extras (migration 23): saved
       scholarships, interview practice, resumes, recommenders,
       aid offers. All owner-only tables; RLS decides. Income band
       and eligibility inputs never reach this layer. ---- */
    mySavedScholarships: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("saved_scholarships").select("*")
        .eq("profile_id", uid)
        .order("deadline", { ascending: true, nullsFirst: false })
        .limit(200));
    },
    saveSavedScholarship: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.profile_id;
        delete patch.scholarship_id; delete patch.created_at;
        return wrap(client.from("saved_scholarships").update(patch)
          .eq("id", row.id).select().single());
      }
      return wrap(client.from("saved_scholarships")
        .upsert(row, { onConflict: "profile_id,scholarship_id" })
        .select().single());
    },
    deleteSavedScholarship: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("saved_scholarships").delete()
        .eq("id", id));
    },
    myInterviewPractice: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("interview_practice").select("*")
        .eq("profile_id", uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    saveInterviewPractice: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.profile_id;
        delete patch.question_id; delete patch.question;
        delete patch.created_at;
        return wrap(client.from("interview_practice").update(patch)
          .eq("id", row.id).select().single());
      }
      return wrap(client.from("interview_practice").insert(row)
        .select().single());
    },
    deleteInterviewPractice: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("interview_practice").delete()
        .eq("id", id));
    },
    myResumes: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("student_resumes").select("*")
        .eq("profile_id", uid)
        .order("updated_at", { ascending: false }).limit(50));
    },
    saveResume: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.profile_id;
        delete patch.created_at;
        return wrap(client.from("student_resumes").update(patch)
          .eq("id", row.id).select().single());
      }
      return wrap(client.from("student_resumes").insert(row)
        .select().single());
    },
    deleteResume: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("student_resumes").delete().eq("id", id));
    },
    myRecommenders: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("recommenders").select("*")
        .eq("profile_id", uid)
        .order("deadline", { ascending: true, nullsFirst: false })
        .limit(100));
    },
    saveRecommender: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.profile_id;
        delete patch.created_at;
        return wrap(client.from("recommenders").update(patch)
          .eq("id", row.id).select().single());
      }
      return wrap(client.from("recommenders").insert(row)
        .select().single());
    },
    deleteRecommender: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("recommenders").delete().eq("id", id));
    },
    myAidOffers: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("aid_offers").select("*")
        .eq("profile_id", uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    saveAidOffer: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.profile_id;
        delete patch.created_at;
        return wrap(client.from("aid_offers").update(patch)
          .eq("id", row.id).select().single());
      }
      return wrap(client.from("aid_offers")
        .upsert(row, { onConflict: "profile_id,college_name" })
        .select().single());
    },
    deleteAidOffer: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("aid_offers").delete().eq("id", id));
    },

    /* ---- v1.24 course & career discovery (migration 24):
       assessment attempts + roadmap checklists. Owner-only;
       results are private guidance, never shared or ranked. ---- */
    myCareerAssessments: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("career_assessments").select("*")
        .eq("profile_id", uid)
        .order("created_at", { ascending: false }).limit(50));
    },
    saveCareerAssessment: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("career_assessments").insert(row)
        .select().single());
    },
    deleteCareerAssessment: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("career_assessments").delete()
        .eq("id", id));
    },
    myRoadmapProgress: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("career_roadmap_progress").select("*")
        .eq("profile_id", uid)
        .order("updated_at", { ascending: false }).limit(100));
    },
    saveRoadmapProgress: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.profile_id;
        delete patch.career_id; delete patch.created_at;
        return wrap(client.from("career_roadmap_progress")
          .update(patch).eq("id", row.id).select().single());
      }
      return wrap(client.from("career_roadmap_progress")
        .upsert(row, { onConflict: "profile_id,career_id" })
        .select().single());
    },
    deleteRoadmapProgress: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("career_roadmap_progress").delete()
        .eq("id", id));
    },


    /* ---- v1.25 books & resources (migration 25): metadata cache,
       reading lists + marks, personal shelf, shared notes with
       helpful/save signals, shelf-checked reviews, reports.
       report_count / attestation columns are never requested
       (no client grant). No anon access anywhere. ---- */
    bookCacheByIsbn: function (isbn13) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("book_cache")
        .select("isbn13,title,authors,publisher,publish_year,pages,subjects,cover_url,source,source_url,fetched_at")
        .eq("isbn13", isbn13).maybeSingle());
    },
    searchBookCache: function (query) {
      if (!client) return Promise.resolve(off());
      var safe = String(query || "").replace(/[%_,()]/g, " ").trim();
      if (!safe) return Promise.resolve({ data: [], error: null });
      return wrap(client.from("book_cache")
        .select("isbn13,title,authors,publisher,publish_year,pages,subjects,cover_url,source,source_url,fetched_at")
        .ilike("title", "%" + safe + "%")
        .order("fetched_at", { ascending: false }).limit(20));
    },
    saveBookCache: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("book_cache")
        .upsert(row, { onConflict: "isbn13" })
        .select("isbn13,title,authors,publisher,publish_year,pages,subjects,cover_url,source,source_url,fetched_at")
        .single());
    },
    listReadingLists: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("reading_lists")
        .select("id,owner_id,display_name,title,subject,course_code,college,description,visibility,is_sample,item_count,created_at,updated_at")
        .order("created_at", { ascending: false });
      if (opts.subject) q = q.ilike("subject", String(opts.subject).replace(/[%_]/g, " ").trim());
      if (opts.query) {
        var safe = String(opts.query).replace(/[%_,()]/g, " ").trim();
        if (safe) q = q.or("title.ilike.%" + safe + "%,subject.ilike.%" +
          safe + "%,course_code.ilike.%" + safe + "%,college.ilike.%" +
          safe + "%");
      }
      var lim = Math.min(opts.limit || 60, 100);
      return wrap(q.range(0, lim - 1));
    },
    saveReadingList: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.owner_id; delete patch.is_sample;
        delete patch.item_count; delete patch.created_at;
        return wrap(client.from("reading_lists").update(patch)
          .eq("id", row.id)
          .select("id,owner_id,display_name,title,subject,course_code,college,description,visibility,is_sample,item_count,created_at,updated_at")
          .single());
      }
      return wrap(client.from("reading_lists").insert(row)
        .select("id,owner_id,display_name,title,subject,course_code,college,description,visibility,is_sample,item_count,created_at,updated_at")
        .single());
    },
    deleteReadingList: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("reading_lists").delete().eq("id", id));
    },
    readingListItems: function (listId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("reading_list_items")
        .select("id,list_id,added_by,title,author,isbn13,edition,requirement,note,sort_order,is_sample,created_at")
        .eq("list_id", listId)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }).limit(100));
    },
    saveReadingListItem: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.list_id; delete patch.added_by;
        delete patch.is_sample; delete patch.created_at;
        return wrap(client.from("reading_list_items").update(patch)
          .eq("id", row.id)
          .select("id,list_id,added_by,title,author,isbn13,edition,requirement,note,sort_order,is_sample,created_at")
          .single());
      }
      return wrap(client.from("reading_list_items").insert(row)
        .select("id,list_id,added_by,title,author,isbn13,edition,requirement,note,sort_order,is_sample,created_at")
        .single());
    },
    deleteReadingListItem: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("reading_list_items").delete()
        .eq("id", id));
    },
    myReadingListMarks: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("reading_list_marks").select("*")
        .eq("profile_id", uid)
        .order("updated_at", { ascending: false }).limit(200));
    },
    saveReadingListMark: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("reading_list_marks")
        .upsert(row, { onConflict: "list_item_id,profile_id" })
        .select().single());
    },
    deleteReadingListMark: function (itemId, uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("reading_list_marks").delete()
        .eq("list_item_id", itemId).eq("profile_id", uid));
    },
    myShelf: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("personal_library").select("*")
        .eq("profile_id", uid)
        .order("updated_at", { ascending: false }).limit(200));
    },
    saveShelfItem: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.profile_id;
        delete patch.book_key; delete patch.created_at;
        return wrap(client.from("personal_library").update(patch)
          .eq("id", row.id).select().single());
      }
      return wrap(client.from("personal_library")
        .upsert(row, { onConflict: "profile_id,book_key" })
        .select().single());
    },
    deleteShelfItem: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("personal_library").delete()
        .eq("id", id));
    },
    listSharedNotes: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("shared_notes")
        .select("id,author_id,display_name,title,subject,course_code,college,summary,body,tags,published,is_sample,helpful_count,save_count,created_at,updated_at")
        .order("helpful_count", { ascending: false })
        .order("created_at", { ascending: false });
      if (opts.subject) q = q.ilike("subject", String(opts.subject).replace(/[%_]/g, " ").trim());
      if (opts.query) {
        var safe = String(opts.query).replace(/[%_,()]/g, " ").trim();
        if (safe) q = q.or("title.ilike.%" + safe + "%,subject.ilike.%" +
          safe + "%,course_code.ilike.%" + safe + "%");
      }
      var lim = Math.min(opts.limit || 60, 100);
      return wrap(q.range(0, lim - 1));
    },
    saveSharedNote: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.author_id;
        delete patch.is_sample; delete patch.helpful_count;
        delete patch.save_count; delete patch.created_at;
        delete patch.own_work_attested;
        return wrap(client.from("shared_notes").update(patch)
          .eq("id", row.id)
          .select("id,author_id,display_name,title,subject,course_code,college,summary,body,tags,published,is_sample,helpful_count,save_count,created_at,updated_at")
          .single());
      }
      return wrap(client.from("shared_notes").insert(row)
        .select("id,author_id,display_name,title,subject,course_code,college,summary,body,tags,published,is_sample,helpful_count,save_count,created_at,updated_at")
        .single());
    },
    deleteSharedNote: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("shared_notes").delete().eq("id", id));
    },
    mySharedNoteVotes: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("shared_note_votes").select("*")
        .eq("voter_id", uid).limit(200));
    },
    voteSharedNote: function (noteId, uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("shared_note_votes")
        .insert({ note_id: noteId, voter_id: uid }).select().single());
    },
    unvoteSharedNote: function (noteId, uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("shared_note_votes").delete()
        .eq("note_id", noteId).eq("voter_id", uid));
    },
    mySharedNoteSaves: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("shared_note_saves").select("*")
        .eq("profile_id", uid).limit(200));
    },
    saveSharedNoteBookmark: function (noteId, uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("shared_note_saves")
        .insert({ note_id: noteId, profile_id: uid })
        .select().single());
    },
    unsaveSharedNoteBookmark: function (noteId, uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("shared_note_saves").delete()
        .eq("note_id", noteId).eq("profile_id", uid));
    },
    listBookReviews: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("book_reviews")
        .select("id,profile_id,display_name,book_key,isbn13,title,author,rating,headline,body,basis,is_sample,created_at,updated_at")
        .order("created_at", { ascending: false });
      if (opts.bookKey) q = q.eq("book_key", opts.bookKey);
      if (opts.query) {
        var safe = String(opts.query).replace(/[%_,()]/g, " ").trim();
        if (safe) q = q.or("title.ilike.%" + safe + "%,author.ilike.%" +
          safe + "%");
      }
      var lim = Math.min(opts.limit || 60, 100);
      return wrap(q.range(0, lim - 1));
    },
    saveBookReview: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.profile_id;
        delete patch.book_key; delete patch.isbn13;
        delete patch.title; delete patch.author;
        delete patch.is_sample; delete patch.created_at;
        return wrap(client.from("book_reviews").update(patch)
          .eq("id", row.id)
          .select("id,profile_id,display_name,book_key,isbn13,title,author,rating,headline,body,basis,is_sample,created_at,updated_at")
          .single());
      }
      return wrap(client.from("book_reviews").insert(row)
        .select("id,profile_id,display_name,book_key,isbn13,title,author,rating,headline,body,basis,is_sample,created_at,updated_at")
        .single());
    },
    deleteBookReview: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("book_reviews").delete().eq("id", id));
    },
    reportBooksTarget: function (targetType, targetId, uid, reason) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("books_reports").insert({
        target_type: targetType, target_id: targetId,
        reporter_id: uid, reason: reason || "other"
      }));
    },


    /* ---- v1.27 marketplace extras (migration 27): rentals,
       adults-only roommates + accommodation, saved deals, seller
       analytics + featured. report_count / owner_adult columns
       are never requested (no client grant). No anon access:
       roommate/accommodation rows are adult signed-in only in
       RLS, minors excluded entirely. ---- */
    listRentals: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("rental_listings")
        .select("id,seller_id,display_name,college,kind,title,description,price_cents,period,deposit_cents,avail_from,avail_to,active,is_sample,created_at,updated_at")
        .eq("active", true)
        .order("created_at", { ascending: false });
      if (opts.kind) q = q.eq("kind", opts.kind);
      if (opts.college)
        q = q.ilike("college",
          String(opts.college).replace(/[%_]/g, " ").trim());
      return wrap(q.limit(Math.min(opts.limit || 60, 100)));
    },
    myRentals: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("rental_listings")
        .select("id,seller_id,display_name,college,kind,title,description,price_cents,period,deposit_cents,avail_from,avail_to,active,is_sample,created_at,updated_at")
        .eq("seller_id", uid)
        .order("created_at", { ascending: false }).limit(50));
    },
    createRental: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("rental_listings").insert(row)
        .select("id,seller_id,display_name,college,kind,title,description,price_cents,period,deposit_cents,avail_from,avail_to,active,is_sample,created_at,updated_at")
        .single());
    },
    updateRental: function (id, patch) {
      if (!client) return Promise.resolve(off());
      patch = Object.assign({}, patch,
        { updated_at: new Date().toISOString() });
      delete patch.seller_id; delete patch.is_sample;
      delete patch.report_count; delete patch.owner_adult;
      return wrap(client.from("rental_listings").update(patch)
        .eq("id", id));
    },
    deleteRental: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("rental_listings").delete()
        .eq("id", id));
    },
    requestRental: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("rental_requests").insert(row)
        .select().single());
    },
    myRentalRequests: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("rental_requests").select("*")
        .or("renter_id.eq." + uid + ",owner_id.eq." + uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    updateRentalRequest: function (id, status) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("rental_requests")
        .update({ status: status,
                  updated_at: new Date().toISOString() })
        .eq("id", id));
    },
    rentalEarnings: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("my_rental_earnings"))
        .then(function (r) {
          return { data: (r.data && r.data[0]) || null,
                   error: r.error };
        });
    },
    listRoommates: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("roommate_profiles")
        .select("id,profile_id,display_name,college,budget_min_cents,budget_max_cents,move_in,sleep_schedule,cleanliness,guests,study_at_home,about,looking,is_sample,created_at,updated_at")
        .eq("looking", true)
        .order("created_at", { ascending: false });
      if (opts.college)
        q = q.ilike("college",
          String(opts.college).replace(/[%_]/g, " ").trim());
      return wrap(q.limit(Math.min(opts.limit || 60, 100)));
    },
    myRoommateProfile: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("roommate_profiles")
        .select("id,profile_id,display_name,college,budget_min_cents,budget_max_cents,move_in,sleep_schedule,cleanliness,guests,study_at_home,about,looking,is_sample,created_at,updated_at")
        .eq("profile_id", uid).maybeSingle());
    },
    saveRoommateProfile: function (row) {
      if (!client) return Promise.resolve(off());
      var cols = "id,profile_id,display_name,college,budget_min_cents,budget_max_cents,move_in,sleep_schedule,cleanliness,guests,study_at_home,about,looking,is_sample,created_at,updated_at";
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.profile_id;
        delete patch.is_sample; delete patch.created_at;
        patch.updated_at = new Date().toISOString();
        return wrap(client.from("roommate_profiles").update(patch)
          .eq("id", row.id).select(cols).single());
      }
      return wrap(client.from("roommate_profiles").insert(row)
        .select(cols).single());
    },
    deleteRoommateProfile: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("roommate_profiles").delete()
        .eq("id", id));
    },
    sendRoommateInterest: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("roommate_interests").insert(row)
        .select().single());
    },
    myRoommateInterests: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("roommate_interests").select("*")
        .or("from_id.eq." + uid + ",to_id.eq." + uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    updateRoommateInterest: function (id, status) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("roommate_interests")
        .update({ status: status,
                  updated_at: new Date().toISOString() })
        .eq("id", id));
    },
    listAccommodation: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("accommodation_listings")
        .select("id,poster_id,display_name,college,kind,area_label,price_cents,avail_from,avail_to,furnished,utilities_included,description,active,is_sample,created_at,updated_at")
        .eq("active", true)
        .order("created_at", { ascending: false });
      if (opts.kind) q = q.eq("kind", opts.kind);
      if (opts.college)
        q = q.ilike("college",
          String(opts.college).replace(/[%_]/g, " ").trim());
      return wrap(q.limit(Math.min(opts.limit || 60, 100)));
    },
    myAccommodation: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("accommodation_listings")
        .select("id,poster_id,display_name,college,kind,area_label,price_cents,avail_from,avail_to,furnished,utilities_included,description,active,is_sample,created_at,updated_at")
        .eq("poster_id", uid)
        .order("created_at", { ascending: false }).limit(50));
    },
    createAccommodation: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("accommodation_listings").insert(row)
        .select("id,poster_id,display_name,college,kind,area_label,price_cents,avail_from,avail_to,furnished,utilities_included,description,active,is_sample,created_at,updated_at")
        .single());
    },
    updateAccommodation: function (id, patch) {
      if (!client) return Promise.resolve(off());
      patch = Object.assign({}, patch,
        { updated_at: new Date().toISOString() });
      delete patch.poster_id; delete patch.is_sample;
      delete patch.report_count; delete patch.owner_adult;
      return wrap(client.from("accommodation_listings")
        .update(patch).eq("id", id));
    },
    deleteAccommodation: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("accommodation_listings").delete()
        .eq("id", id));
    },
    sendAccommodationInterest: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("accommodation_interests")
        .insert(row).select().single());
    },
    myAccommodationInterests: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("accommodation_interests")
        .select("*")
        .or("requester_id.eq." + uid + ",poster_id.eq." + uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    updateAccommodationInterest: function (id, status) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("accommodation_interests")
        .update({ status: status,
                  updated_at: new Date().toISOString() })
        .eq("id", id));
    },
    /* Write-only reports (auto-hide at 3 in the database). */
    reportExtras: function (targetType, targetId, uid, reason) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("extras_reports").insert({
        target_type: targetType, target_id: targetId,
        reporter_id: uid, reason: reason || "other"
      }));
    },
    mySavedDeals: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("saved_deals")
        .select("deal_id,created_at").eq("profile_id", uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    saveDeal: function (uid, dealId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("saved_deals")
        .insert({ profile_id: uid, deal_id: dealId }));
    },
    unsaveDeal: function (uid, dealId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("saved_deals").delete()
        .eq("profile_id", uid).eq("deal_id", dealId));
    },
    /* Real view events: one per signed-in viewer per listing per
       day (unique index); duplicates are ignored by the caller. */
    recordListingView: function (listingId, viewerId, sellerId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_listing_views").insert({
        listing_id: listingId, viewer_id: viewerId,
        seller_id: sellerId
      }));
    },
    /* Pro-gated in the database; free plans get an empty result
       and the UI shows the honest upgrade note. */
    sellerAnalytics: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("my_seller_analytics"));
    },
    listFeatured: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("featured_listings")
        .select("id,listing_id,seller_id,points_spent,status,starts_at,ends_at,created_at")
        .eq("status", "active")
        .gte("ends_at", new Date().toISOString())
        .order("created_at", { ascending: false }).limit(100));
    },
    myFeatured: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("featured_listings")
        .select("id,listing_id,seller_id,points_spent,status,starts_at,ends_at,created_at")
        .eq("seller_id", uid)
        .order("created_at", { ascending: false }).limit(50));
    },
    featureListing: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("featured_listings").insert(row)
        .select("id,listing_id,seller_id,points_spent,status,starts_at,ends_at,created_at")
        .single());
    },

    /* ---- v1.26 career & future (migration 26): portfolio,
       internship tracker, mock interview practice, LinkedIn
       progress, alumni directory, certification tracking.
       report_count columns are never requested (no client grant).
       No anon access anywhere; public portfolio/alumni rows are
       signed-in only. ---- */
    myPortfolio: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("portfolio_items")
        .select("id,owner_id,display_name,title,kind,role_title,org,summary,outcomes,skills,link_url,dates_label,visibility,sort_order,is_sample,created_at,updated_at")
        .eq("owner_id", uid)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }).limit(100));
    },
    publicPortfolio: function (ownerId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("portfolio_items")
        .select("id,owner_id,display_name,title,kind,role_title,org,summary,outcomes,skills,link_url,dates_label,visibility,sort_order,is_sample,created_at,updated_at")
        .eq("owner_id", ownerId).eq("visibility", "public")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }).limit(100));
    },
    samplePortfolio: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("portfolio_items")
        .select("id,owner_id,display_name,title,kind,role_title,org,summary,outcomes,skills,link_url,dates_label,visibility,sort_order,is_sample,created_at,updated_at")
        .eq("is_sample", true)
        .order("created_at", { ascending: false }).limit(20));
    },
    savePortfolioItem: function (row) {
      if (!client) return Promise.resolve(off());
      var cols = "id,owner_id,display_name,title,kind,role_title,org,summary,outcomes,skills,link_url,dates_label,visibility,sort_order,is_sample,created_at,updated_at";
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.owner_id;
        delete patch.is_sample; delete patch.created_at;
        patch.updated_at = new Date().toISOString();
        return wrap(client.from("portfolio_items").update(patch)
          .eq("id", row.id).select(cols).single());
      }
      return wrap(client.from("portfolio_items").insert(row)
        .select(cols).single());
    },
    deletePortfolioItem: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("portfolio_items").delete()
        .eq("id", id));
    },
    reportPortfolioItem: function (itemId, uid, reason) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("career_reports").insert({
        target_type: "portfolio", target_id: itemId,
        reporter_id: uid, reason: reason || "other"
      }));
    },
    myInternships: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("internship_applications")
        .select("*").eq("profile_id", uid)
        .order("deadline", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: false }).limit(200));
    },
    saveInternship: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.profile_id;
        delete patch.created_at;
        patch.updated_at = new Date().toISOString();
        return wrap(client.from("internship_applications")
          .update(patch).eq("id", row.id).select().single());
      }
      return wrap(client.from("internship_applications")
        .insert(row).select().single());
    },
    deleteInternship: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("internship_applications").delete()
        .eq("id", id));
    },
    myMockPractice: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mock_interview_practice")
        .select("*").eq("profile_id", uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    saveMockPractice: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mock_interview_practice")
        .insert(row).select().single());
    },
    deleteMockPractice: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mock_interview_practice").delete()
        .eq("id", id));
    },
    myLinkedinProgress: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("linkedin_progress").select("*")
        .eq("profile_id", uid).maybeSingle());
    },
    saveLinkedinProgress: function (row) {
      if (!client) return Promise.resolve(off());
      row = Object.assign({}, row,
        { updated_at: new Date().toISOString() });
      return wrap(client.from("linkedin_progress")
        .upsert(row, { onConflict: "profile_id" })
        .select().single());
    },
    listAlumni: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("alumni_profiles")
        .select("id,profile_id,display_name,college,graduation_year,major,job_title,employer,field,headline,bio,topics,office_hours,referral_guidance,directory_opt_in,mentor_opt_in,capacity,is_sample,created_at,updated_at")
        .order("created_at", { ascending: false });
      if (opts.query) {
        var safe = String(opts.query).replace(/[%_,()]/g, " ").trim();
        if (safe) q = q.or("display_name.ilike.%" + safe +
          "%,college.ilike.%" + safe + "%,major.ilike.%" + safe +
          "%,job_title.ilike.%" + safe + "%,field.ilike.%" +
          safe + "%");
      }
      var lim = Math.min(opts.limit || 60, 100);
      return wrap(q.range(0, lim - 1));
    },
    myAlumniProfile: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("alumni_profiles")
        .select("id,profile_id,display_name,college,graduation_year,major,job_title,employer,field,headline,bio,topics,office_hours,referral_guidance,directory_opt_in,mentor_opt_in,capacity,is_sample,created_at,updated_at")
        .eq("profile_id", uid).maybeSingle());
    },
    saveAlumniProfile: function (row) {
      if (!client) return Promise.resolve(off());
      var cols = "id,profile_id,display_name,college,graduation_year,major,job_title,employer,field,headline,bio,topics,office_hours,referral_guidance,directory_opt_in,mentor_opt_in,capacity,is_sample,created_at,updated_at";
      row = Object.assign({}, row,
        { updated_at: new Date().toISOString() });
      delete row.is_sample;
      return wrap(client.from("alumni_profiles")
        .upsert(row, { onConflict: "profile_id" })
        .select(cols).single());
    },
    deleteAlumniProfile: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("alumni_profiles").delete()
        .eq("profile_id", uid));
    },
    reportAlumniProfile: function (alumId, uid, reason) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("career_reports").insert({
        target_type: "alumni", target_id: alumId,
        reporter_id: uid, reason: reason || "other"
      }));
    },
    myCertifications: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("certification_progress")
        .select("*").eq("profile_id", uid)
        .order("target_date", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: false }).limit(100));
    },
    saveCertification: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row);
        delete patch.id; delete patch.profile_id;
        delete patch.created_at;
        patch.updated_at = new Date().toISOString();
        return wrap(client.from("certification_progress")
          .update(patch).eq("id", row.id).select().single());
      }
      return wrap(client.from("certification_progress")
        .insert(row).select().single());
    },
    deleteCertification: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("certification_progress").delete()
        .eq("id", id));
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

    /* ---- v1.4: application components & documents ----
       Owner-only rows (RLS) + private storage bucket; documents are
       read through 5-minute signed URLs, never public links.
       Bounded pages per docs/SCALE.md (<=100 rows/page). */
    myApplicationComponents: function (uid, opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("application_components").select("*")
        .eq("profile_id", uid)
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("sort_order", { ascending: true });
      if (opts.applicationId) q = q.eq("application_id", opts.applicationId);
      if (opts.status) q = q.eq("status", opts.status);
      var lim = Math.min(opts.limit || 100, 100);
      var off4 = opts.offset || 0;
      return wrap(q.range(off4, off4 + lim - 1));
    },
    saveApplicationComponent: function (row) {
      if (!client) return Promise.resolve(off());
      row = row || {};
      if (row.id) {
        var patch = Object.assign({}, row, { updated_at: new Date().toISOString() });
        delete patch.id; delete patch.profile_id; delete patch.application_id;
        return wrap(client.from("application_components").update(patch)
          .eq("id", row.id).select().single());
      }
      return wrap(client.from("application_components").insert(row).select().single());
    },
    deleteApplicationComponent: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("application_components").delete().eq("id", id));
    },
    myApplicationDocuments: function (uid, opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("application_documents").select("*")
        .eq("profile_id", uid)
        .order("created_at", { ascending: false });
      if (opts.applicationId) q = q.eq("application_id", opts.applicationId);
      var lim = Math.min(opts.limit || 100, 100);
      var off5 = opts.offset || 0;
      return wrap(q.range(off5, off5 + lim - 1));
    },
    createApplicationDocument: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("application_documents").insert(row).select().single());
    },
    /* Metadata row only; use deleteApplicationDocumentFile to also
       remove the stored file. */
    deleteApplicationDocument: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("application_documents").delete().eq("id", id));
    },
    /* Upload bytes to <uid>/<uuid>-<name> in the private bucket,
       then record metadata. If the metadata insert fails, the
       uploaded object is removed again (no orphan files). meta:
       {application_id?, document_kind?}. Resolves to the metadata
       row. Never throws. */
    uploadApplicationDocument: function (uid, file, meta) {
      if (!client) return Promise.resolve(off());
      meta = meta || {};
      if (!uid) return fail("Sign in to upload documents");
      if (!file) return fail("Choose a file to upload");
      if (file.size > APP_DOC_MAX_BYTES) {
        return fail("File is too large (max 10 MB)");
      }
      var mime = appDocMime(file);
      if (!mime) {
        return fail("Unsupported file type (PDF, PNG, JPEG, WebP, text or Word .docx)");
      }
      var path = uid + "/" + appDocUuid() + "-" + appDocSafeName(file.name);
      var row = {
        application_id: meta.application_id || null,
        profile_id: uid,
        storage_path: path,
        file_name: String(file.name || "document").slice(0, 255),
        mime_type: mime,
        size_bytes: file.size,
        document_kind: meta.document_kind || "other"
      };
      return wrap(client.storage.from(APP_DOC_BUCKET)
        .upload(path, file, { contentType: mime, upsert: false })
      ).then(function (up) {
        if (up.error) return { data: null, error: up.error };
        return api.createApplicationDocument(row).then(function (ins) {
          if (!ins.error) return ins;
          return wrap(client.storage.from(APP_DOC_BUCKET).remove([path]))
            .then(function () { return { data: null, error: ins.error }; });
        });
      }).catch(function (e) { return { data: null, error: e }; });
    },
    /* Short-lived signed URL (300s) for a metadata row (or a raw
       storage_path string). data.signedUrl is the link. */
    downloadApplicationDocument: function (doc) {
      if (!client) return Promise.resolve(off());
      var path = typeof doc === "string" ? doc : doc && doc.storage_path;
      if (!path) return fail("Document has no stored file");
      return wrap(client.storage.from(APP_DOC_BUCKET).createSignedUrl(path, 300));
    },
    /* Remove the stored file first, then the metadata row; if the
       file removal fails the row is kept so the delete can retry. */
    deleteApplicationDocumentFile: function (doc) {
      if (!client) return Promise.resolve(off());
      doc = doc || {};
      if (!doc.storage_path) {
        return doc.id ? api.deleteApplicationDocument(doc.id)
                      : fail("Document has no stored file");
      }
      return wrap(client.storage.from(APP_DOC_BUCKET).remove([doc.storage_path]))
        .then(function (rm) {
          if (rm.error) return { data: null, error: rm.error };
          return doc.id ? api.deleteApplicationDocument(doc.id) : rm;
        }).catch(function (e) { return { data: null, error: e }; });
    },

    /* ---- v1.3: past questions ----
       Public read returns approved rows only (RLS); contributor_id is
       not in the public column grant and is never requested. Bounded
       page size per docs/SCALE.md. */
    listPastQuestions: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("past_questions")
        .select("id,subject,course,exam_type,year,title,body,answer,status,is_sample,created_at")
        .eq("status", "approved")
        .order("created_at", { ascending: false });
      if (opts.subject) q = q.eq("subject", opts.subject);
      if (opts.examType) q = q.eq("exam_type", opts.examType);
      if (opts.year) q = q.eq("year", Number(opts.year));
      if (opts.query) {
        var safe = String(opts.query).replace(/[%_,()]/g, " ").trim();
        if (safe) q = q.or("title.ilike.%" + safe + "%,course.ilike.%" + safe + "%");
      }
      var lim = Math.min(opts.limit || 50, 100);
      var off3 = opts.offset || 0;
      return wrap(q.range(off3, off3 + lim - 1));
    },
    myPastQuestions: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("my_past_questions"));
    },
    createPastQuestion: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("past_questions").insert(row).select("id,status").single());
    },
    deletePastQuestion: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("past_questions").delete().eq("id", id));
    },
    reportPastQuestion: function (id, reason) {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("report_past_question",
        { question_id: id, reason: reason || "other" }));
    },

    /* ---- v1.3: lecturer ratings ----
       Aggregates only via RPC (thresholded in the database); raw
       rows are never requested by the client. */
    lecturerAggregates: function (names) {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("lecturer_aggregates",
        { lecturer_names: (names || []).slice(0, 50) }));
    },
    submitLecturerRating: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("lecturer_ratings").insert(row).select("id").single());
    },

    /* ---- v1.3: semester plans (owner-only rows) ---- */
    mySemesterPlans: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("semester_plans").select("*")
        .eq("profile_id", uid)
        .order("updated_at", { ascending: false }).limit(20));
    },
    saveSemesterPlan: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row, { updated_at: new Date().toISOString() });
        delete patch.id; delete patch.profile_id;
        return wrap(client.from("semester_plans").update(patch).eq("id", row.id)
          .select().single());
      }
      return wrap(client.from("semester_plans").insert(row).select().single());
    },
    deleteSemesterPlan: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("semester_plans").delete().eq("id", id));
    },

    /* ---- Circle AI (serverless; Gemini key stays in Vercel env) ----
       The browser sends only the Supabase session JWT. On GitHub
       Pages / file:// there is no /api/ai function, so status and
       ask resolve to the honest not-configured state. */
    aiStatus: function () {
      return fetch("/api/ai", { headers: { Accept: "application/json" } })
        .then(function (r) {
          return r.json().catch(function () { return null; }).then(function (body) {
            if (!body || typeof body.configured !== "boolean") {
              return { data: { configured: false }, error: null };
            }
            return { data: body, error: null };
          });
        })
        .catch(function () { return { data: { configured: false }, error: null }; });
    },
    aiAsk: function (payload) {
      if (!client) return Promise.resolve(off());
      return client.auth.getSession().then(function (r) {
        var session = r.data && r.data.session;
        if (!session || !session.access_token) {
          return { data: null, error: { message: "Log in to use Circle AI.", code: "auth_required" } };
        }
        return fetch("/api/ai", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: "Bearer " + session.access_token
          },
          body: JSON.stringify(payload || {})
        }).then(function (resp) {
          return resp.json().catch(function () { return null; }).then(function (body) {
            if (resp.ok && body && body.ok) return { data: body, error: null };
            if (body && body.code === "ai_not_configured") {
              return { data: { configured: false }, error: { message: body.error, code: body.code } };
            }
            return {
              data: body || null,
              error: {
                message: (body && body.error) ||
                  "Circle AI is not configured yet on this deployment.",
                code: (body && body.code) || "ai_not_configured",
                status: resp.status
              }
            };
          });
        }).catch(function () {
          return {
            data: { configured: false },
            error: {
              message: "Circle AI is not configured yet on this deployment.",
              code: "ai_not_configured"
            }
          };
        });
      }).catch(function (e) { return { data: null, error: e }; });
    },

    /* ---- v1.6: same-college course marketplace ----
       Public read returns visible rows only (RLS: active, <3 reports,
       sample or adult seller); report_count / attestations /
       owner_adult are not in the client column grant and are never
       requested. Bounded pages per docs/SCALE.md. Selling is
       adult-gated in the database; requests carry the minors gate
       and a price snapshot pinned to the listing (migration 9). */
    listMarketplace: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("marketplace_listings")
        .select("id,seller_id,display_name,college,course_code,subject,title,description,listing_type,category,pack_sessions,price_cents,format,active,is_sample,material_kind,isbn,edition,condition,new_price_cents,pickup_area,seller_year,created_at,updated_at")
        .eq("active", true)
        .order("created_at", { ascending: false });
      if (opts.college) q = q.ilike("college", String(opts.college).replace(/[%_]/g, " ").trim());
      if (opts.subject) q = q.eq("subject", opts.subject);
      if (opts.type) q = q.eq("listing_type", opts.type);
      if (opts.category) q = q.eq("category", opts.category);
      if (opts.sellerId) q = q.eq("seller_id", opts.sellerId);
      if (opts.course) {
        var safeCourse = String(opts.course).replace(/[%_,()]/g, " ").trim();
        if (safeCourse) q = q.ilike("course_code", "%" + safeCourse + "%");
      }
      if (opts.query) {
        var safe = String(opts.query).replace(/[%_,()]/g, " ").trim();
        if (safe) q = q.or("title.ilike.%" + safe + "%,subject.ilike.%" + safe +
                           "%,course_code.ilike.%" + safe + "%");
      }
      var lim = Math.min(opts.limit || 60, 100);
      var off6 = opts.offset || 0;
      return wrap(q.range(off6, off6 + lim - 1));
    },
    myMarketplaceListings: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_listings")
        .select("id,seller_id,display_name,college,course_code,subject,title,description,listing_type,category,pack_sessions,price_cents,format,active,is_sample,material_kind,isbn,edition,condition,new_price_cents,pickup_area,seller_year,created_at,updated_at")
        .eq("seller_id", uid)
        .order("created_at", { ascending: false }).limit(50));
    },
    createMarketplaceListing: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_listings").insert(row)
        .select("id,seller_id,display_name,college,course_code,subject,title,description,listing_type,category,pack_sessions,price_cents,format,active,is_sample,material_kind,isbn,edition,condition,new_price_cents,pickup_area,seller_year,created_at,updated_at")
        .single());
    },
    updateMarketplaceListing: function (id, patch) {
      if (!client) return Promise.resolve(off());
      patch = Object.assign({}, patch, { updated_at: new Date().toISOString() });
      delete patch.seller_id; delete patch.is_sample;
      delete patch.report_count; delete patch.owner_adult;
      return wrap(client.from("marketplace_listings").update(patch).eq("id", id));
    },
    deleteMarketplaceListing: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_listings").delete().eq("id", id));
    },
    requestMarketplace: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_requests").insert(row).select().single());
    },
    myMarketplaceRequests: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_requests").select("*")
        .or("buyer_id.eq." + uid + ",seller_id.eq." + uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    updateMarketplaceRequest: function (id, status) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_requests")
        .update({ status: status, updated_at: new Date().toISOString() }).eq("id", id));
    },
    withdrawMarketplaceRequest: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_requests").delete().eq("id", id));
    },
    rateMarketplace: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_ratings").insert(row));
    },
    marketplaceRatings: function (sellerId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_ratings")
        .select("stars,review,created_at")
        .eq("seller_id", sellerId)
        .order("created_at", { ascending: false }).limit(50));
    },
    /* Write-only table (no select grant): insert with return=minimal,
       exactly like feedback. One report per user per listing (PK). */
    reportMarketplace: function (listingId, reporterId, reason) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_reports").insert({
        listing_id: listingId, reporter_id: reporterId,
        reason: reason || "other"
      }));
    },
    /* Ledger over completed sales (90/10 split); authenticated-only
       RPC pinned to the caller. Not a payout — payments launch later. */
    marketplaceEarnings: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("my_marketplace_earnings")).then(function (r) {
        return { data: (r.data && r.data[0]) || null, error: r.error };
      });
    },

    /* ---- v1.9: wanted board + favorites + storefront ---- */
    listWanted: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("marketplace_wanted")
        .select("id,buyer_id,display_name,college,category,subject,course_code,title,description,budget_cents,format,status,is_sample,isbn,material_kind,created_at")
        .eq("status", "open")
        .order("created_at", { ascending: false });
      if (opts.category) q = q.eq("category", opts.category);
      return wrap(q.limit(Math.min(opts.limit || 60, 100)));
    },
    myWanted: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_wanted")
        .select("id,buyer_id,display_name,college,category,subject,course_code,title,description,budget_cents,format,status,is_sample,isbn,material_kind,created_at")
        .eq("buyer_id", uid)
        .order("created_at", { ascending: false }).limit(50));
    },
    createWanted: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_wanted").insert(row)
        .select("id,buyer_id,display_name,college,category,subject,course_code,title,description,budget_cents,format,status,is_sample,isbn,material_kind,created_at")
        .single());
    },
    updateWanted: function (id, patch) {
      if (!client) return Promise.resolve(off());
      patch = Object.assign({}, patch, { updated_at: new Date().toISOString() });
      delete patch.buyer_id; delete patch.is_sample; delete patch.poster_ok;
      return wrap(client.from("marketplace_wanted").update(patch).eq("id", id));
    },
    deleteWanted: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_wanted").delete().eq("id", id));
    },
    respondWanted: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_wanted_responses").insert(row)
        .select().single());
    },
    myWantedResponses: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_wanted_responses").select("*")
        .or("buyer_id.eq." + uid + ",seller_id.eq." + uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    myFavorites: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_favorites")
        .select("listing_id,created_at").eq("user_id", uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    addFavorite: function (uid, listingId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_favorites")
        .insert({ user_id: uid, listing_id: listingId }));
    },
    removeFavorite: function (uid, listingId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_favorites").delete()
        .eq("user_id", uid).eq("listing_id", listingId));
    },

    /* ---- v1.31: progression, seller chat, wanted alerts ---- */
    myProgression: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("student_progression").select("*")
        .eq("profile_id", uid).maybeSingle());
    },
    saveProgression: function (row) {
      if (!client) return Promise.resolve(off());
      row = Object.assign({}, row,
        { updated_at: new Date().toISOString() });
      return wrap(client.from("student_progression")
        .upsert(row, { onConflict: "profile_id" })
        .select().single());
    },
    marketplaceMessages: function (requestId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_messages")
        .select("id,request_id,sender_id,recipient_id,body,status,created_at")
        .eq("request_id", requestId)
        .order("created_at", { ascending: true }).limit(200));
    },
    sendMarketplaceMessage: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_messages").insert(row)
        .select("id,request_id,sender_id,recipient_id,body,status,created_at")
        .single());
    },
    myWantedAlerts: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_wanted_alerts")
        .select("id,wanted_id,listing_id,reason,seen_at,created_at")
        .eq("buyer_id", uid)
        .order("created_at", { ascending: false }).limit(50));
    },
    markWantedAlertsSeen: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("marketplace_wanted_alerts")
        .update({ seen_at: new Date().toISOString() })
        .eq("buyer_id", uid).is("seen_at", null));
    },

    /* ---- Pro founding waitlist (intent only; no checkout yet) ---- */
    joinProWaitlist: function (profileId, interest, note) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("pro_waitlist").upsert({
        profile_id: profileId,
        plan_interest: interest || "founding",
        note: note || null
      }, { onConflict: "profile_id,plan_interest" }).select().single());
    },
    myProWaitlist: function (profileId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("pro_waitlist").select("*")
        .eq("profile_id", profileId).order("created_at", { ascending: false }));
    },


    /* ---- v1.8: dynamic content + social circle core ---- */
    listColleges: function (opts) {
      if (!client) return Promise.resolve(off());
      opts = opts || {};
      var q = client.from("colleges")
        .select("slug,name,city,state,country,data,source,cycle_year,verified_at,updated_at")
        .order("name").limit(Math.min(opts.limit || 200, 500));
      return wrap(q);
    },
    submitCorrection: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("data_corrections").insert(row).select().single());
    },
    myCorrections: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("data_corrections").select("*")
        .eq("profile_id", uid).order("created_at", { ascending: false }).limit(50));
    },
    listLecturers: function (college) {
      if (!client) return Promise.resolve(off());
      var q = client.from("lecturers")
        .select("id,college,name,department,courses,is_sample,status,created_at")
        .order("name").limit(200);
      if (college) q = q.ilike("college", "%" + college + "%");
      return wrap(q);
    },
    addLecturer: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("lecturers").insert(row).select().single());
    },
    listCircles: function (opts) {
      if (!client) return Promise.resolve(off());
      opts = opts || {};
      var q = client.from("circles")
        .select("id,slug,name,kind,college,topic,description,is_sample,created_by,member_count,created_at")
        .order("member_count", { ascending: false }).limit(Math.min(opts.limit || 100, 200));
      if (opts.kind) q = q.eq("kind", opts.kind);
      return wrap(q);
    },
    createCircle: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("circles").insert(row).select().single());
    },
    myMemberships: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("circle_members").select("circle_id,role,joined_at")
        .eq("profile_id", uid).limit(200));
    },
    joinCircle: function (circleId, uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("circle_members")
        .insert({ circle_id: circleId, profile_id: uid }).select().single());
    },
    leaveCircle: function (circleId, uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("circle_members").delete()
        .eq("circle_id", circleId).eq("profile_id", uid));
    },
    circlePosts: function (circleId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("circle_posts")
        .select("id,circle_id,author_id,display_name,kind,title,body,is_sample,created_at")
        .eq("circle_id", circleId)
        .order("created_at", { ascending: false }).limit(100));
    },
    createCirclePost: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("circle_posts").insert(row).select().single());
    },
    deleteCirclePost: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("circle_posts").delete().eq("id", id));
    },
    reportCirclePost: function (postId, reporterId, reason) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("circle_post_reports").insert({
        post_id: postId, reporter_id: reporterId, reason: reason || "other"
      }));
    },
    subscribeCirclePosts: function (circleId, cb) {
      if (!client) return null;
      var ch = client.channel("circle-" + circleId)
        .on("postgres_changes",
          { event: "INSERT", schema: "public", table: "circle_posts",
            filter: "circle_id=eq." + circleId },
          function (payload) { cb(payload.new); })
        .subscribe();
      return ch;
    },
    unsubscribe: function (ch) {
      if (client && ch) client.removeChannel(ch);
    },
    listHelpRequests: function (opts) {
      if (!client) return Promise.resolve(off());
      opts = opts || {};
      var q = client.from("help_requests")
        .select("id,profile_id,display_name,kind,subject,college,title,body,status,is_sample,created_at")
        .eq("status", "open")
        .order("created_at", { ascending: false }).limit(100);
      if (opts.kind) q = q.eq("kind", opts.kind);
      return wrap(q);
    },
    createHelpRequest: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("help_requests").insert(row).select().single());
    },
    closeHelpRequest: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("help_requests")
        .update({ status: "closed" }).eq("id", id));
    },
    sendKudos: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("kudos").insert(row).select().single());
    },
    myKudos: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("kudos").select("*").eq("to_id", uid)
        .order("created_at", { ascending: false }).limit(50));
    },
    myCheckins: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_checkins").select("day,minutes")
        .eq("profile_id", uid).order("day", { ascending: false }).limit(400));
    },
    checkIn: function (uid, day, minutes) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_checkins")
        .upsert({ profile_id: uid, day: day, minutes: minutes || 0 },
                { onConflict: "profile_id,day" }).select().single());
    },

    /* ---- v1.17 growth engine: invite your class, referrals,
       ambassadors, founder metrics (docs/STRATEGY.md) ---- */
    circleInviteCode: function (circleId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("circle_invite_code", { circle_id: circleId }));
    },
    resolveCircleInvite: function (circleCode, inviterCode) {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("resolve_circle_invite", {
        circle_code: circleCode, inviter_code: inviterCode || null
      })).then(function (r) {
        return { data: (r.data && r.data[0]) || null, error: r.error };
      });
    },
    recordReferral: function (inviterId, circleId, source) {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("record_referral", {
        inviter: inviterId, circle: circleId || null,
        src: source || "invite_link"
      }));
    },
    myReferralStats: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("my_referral_stats"));
    },
    myPointsLedger: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("points_ledger")
        .select("kind,points,created_at").eq("profile_id", uid)
        .order("created_at", { ascending: false }).limit(50));
    },
    myAmbassadorApplication: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("ambassador_applications")
        .select("id,campus,pitch,status,created_at,reviewed_at")
        .eq("profile_id", uid).maybeSingle());
    },
    applyAmbassador: function (campus, pitch) {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("reapply_ambassador", {
        campus_name: campus, pitch_text: pitch
      }));
    },
    ambassadorQueue: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("ambassador_queue"));
    },
    reviewAmbassador: function (applicationId, approve) {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("review_ambassador", {
        application_id: applicationId, approve: !!approve
      }));
    },
    founderMetrics: function (includeDemo) {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("founder_metrics",
        { include_demo: !!includeDemo }));
    },

    /* ---- v1.18 Academic Hub: owner-only academic records ----
       Bounded lists (docs/SCALE.md rule 1); RLS keeps every row
       private to its owner — no public read path exists. */
    academicList: function (table, uid, orderCol, ascending) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from(table).select("*").eq("profile_id", uid)
        .order(orderCol, { ascending: ascending !== false }).limit(200));
    },
    academicSave: function (table, row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row,
          { updated_at: new Date().toISOString() });
        delete patch.id; delete patch.profile_id; delete patch.created_at;
        return wrap(client.from(table).update(patch).eq("id", row.id)
          .select().single());
      }
      return wrap(client.from(table).insert(row).select().single());
    },
    academicDelete: function (table, id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from(table).delete().eq("id", id));
    },
    myAssignments: function (uid) {
      return api.academicList("academic_assignments", uid, "due_at", true);
    },
    saveAssignment: function (row) {
      return api.academicSave("academic_assignments", row);
    },
    deleteAssignment: function (id) {
      return api.academicDelete("academic_assignments", id);
    },
    myClasses: function (uid) {
      return api.academicList("academic_classes", uid, "day_of_week", true);
    },
    saveClassSlot: function (row) {
      return api.academicSave("academic_classes", row);
    },
    deleteClassSlot: function (id) {
      return api.academicDelete("academic_classes", id);
    },
    myGrades: function (uid) {
      return api.academicList("academic_grades", uid, "graded_on", false);
    },
    saveGrade: function (row) {
      return api.academicSave("academic_grades", row);
    },
    deleteGrade: function (id) {
      return api.academicDelete("academic_grades", id);
    },
    myAttendance: function (uid) {
      return api.academicList("academic_attendance", uid, "day", false);
    },
    saveAttendance: function (row) {
      if (!client) return Promise.resolve(off());
      /* One mark per course per day: re-marking updates it. */
      return wrap(client.from("academic_attendance").upsert(row,
        { onConflict: "profile_id,course,day" }).select().single());
    },
    deleteAttendance: function (id) {
      return api.academicDelete("academic_attendance", id);
    },
    myTopics: function (uid) {
      return api.academicList("academic_topics", uid, "created_at", true);
    },
    saveTopic: function (row) {
      return api.academicSave("academic_topics", row);
    },
    deleteTopic: function (id) {
      return api.academicDelete("academic_topics", id);
    },

    /* ---- v1.19 AI Study Buddy: quizzes, flashcards, attempts,
       study notes. Owner-only RLS; quizzes/decks optionally
       shared read-only to one circle (members can take/copy,
       never edit). Attempts and notes are never shared. Lists
       bounded (docs/SCALE.md rule 1). ---- */
    myQuizzes: function (uid) {
      return api.academicList("study_quizzes", uid, "created_at", false);
    },
    sharedQuizzes: function () {
      if (!client) return Promise.resolve(off());
      /* RLS narrows this to quizzes shared with circles the
         caller belongs to (plus their own). */
      return wrap(client.from("study_quizzes").select("*")
        .not("shared_circle_id", "is", null)
        .order("created_at", { ascending: false }).limit(100));
    },
    saveQuiz: function (row) {
      return api.academicSave("study_quizzes", row);
    },
    deleteQuiz: function (id) {
      return api.academicDelete("study_quizzes", id);
    },
    myAttempts: function (uid) {
      return api.academicList("study_attempts", uid, "created_at", false);
    },
    saveAttempt: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_attempts").insert(row)
        .select().single());
    },
    myDecks: function (uid) {
      return api.academicList("study_decks", uid, "created_at", false);
    },
    sharedDecks: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_decks").select("*")
        .not("shared_circle_id", "is", null)
        .order("created_at", { ascending: false }).limit(100));
    },
    saveDeck: function (row) {
      return api.academicSave("study_decks", row);
    },
    deleteDeck: function (id) {
      return api.academicDelete("study_decks", id);
    },
    myCards: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_cards").select("*")
        .eq("profile_id", uid)
        .order("due_on", { ascending: true }).limit(1000));
    },
    cardsForDeck: function (deckId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_cards").select("*")
        .eq("deck_id", deckId)
        .order("created_at", { ascending: true }).limit(500));
    },
    saveCard: function (row) {
      return api.academicSave("study_cards", row);
    },
    insertCards: function (rows) {
      if (!client) return Promise.resolve(off());
      if (!rows || !rows.length)
        return Promise.resolve({ data: [], error: null });
      return wrap(client.from("study_cards").insert(rows).select());
    },
    deleteCard: function (id) {
      return api.academicDelete("study_cards", id);
    },
    myStudyNotes: function (uid) {
      return api.academicList("study_notes", uid, "created_at", false);
    },
    saveStudyNote: function (row) {
      return api.academicSave("study_notes", row);
    },
    deleteStudyNote: function (id) {
      return api.academicDelete("study_notes", id);
    },

    /* ---- v1.20 Focus & Productivity: habits, planner, journal,
       challenges, accountability, reminders, daily question.
       Owner-only RLS except circle challenges (member read,
       aggregate counts only) and accountability (accepted buddy
       pair + partner accept). Lists bounded (SCALE rule 1).
       Reminder email preferences are stored only — no sender
       exists yet and the UI says so (docs/FOCUS.md). ---- */
    myHabits: function (uid) {
      return api.academicList("focus_habits", uid, "created_at", true);
    },
    saveHabit: function (row) {
      return api.academicSave("focus_habits", row);
    },
    deleteHabit: function (id) {
      return api.academicDelete("focus_habits", id);
    },
    myHabitCheckins: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_habit_checkins").select("*")
        .eq("profile_id", uid)
        .order("day", { ascending: false }).limit(400));
    },
    habitCheckIn: function (uid, habitId, day) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_habit_checkins")
        .upsert({ profile_id: uid, habit_id: habitId, day: day },
                { onConflict: "habit_id,day" }).select().single());
    },
    habitUncheck: function (habitId, day) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_habit_checkins").delete()
        .eq("habit_id", habitId).eq("day", day));
    },
    myDailyGoals: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_daily_goals").select("*")
        .eq("profile_id", uid)
        .order("day", { ascending: false })
        .order("position", { ascending: true }).limit(200));
    },
    saveDailyGoal: function (row) {
      return api.academicSave("focus_daily_goals", row);
    },
    deleteDailyGoal: function (id) {
      return api.academicDelete("focus_daily_goals", id);
    },
    myFocusSessions: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_sessions").select("*")
        .eq("profile_id", uid)
        .order("day", { ascending: false }).limit(400));
    },
    logFocusSession: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_sessions").insert(row)
        .select().single());
    },
    deleteFocusSession: function (id) {
      return api.academicDelete("focus_sessions", id);
    },
    myPlanBlocks: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_plan_blocks").select("*")
        .eq("profile_id", uid)
        .order("day", { ascending: true })
        .order("start_time", { ascending: true }).limit(300));
    },
    savePlanBlock: function (row) {
      return api.academicSave("focus_plan_blocks", row);
    },
    deletePlanBlock: function (id) {
      return api.academicDelete("focus_plan_blocks", id);
    },
    myDistractions: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_distractions").select("*")
        .eq("profile_id", uid)
        .order("day", { ascending: false }).limit(200));
    },
    saveDistraction: function (row) {
      return api.academicSave("focus_distractions", row);
    },
    deleteDistraction: function (id) {
      return api.academicDelete("focus_distractions", id);
    },
    myReminderPrefs: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_reminder_prefs").select("*")
        .eq("profile_id", uid).maybeSingle());
    },
    saveReminderPrefs: function (uid, prefs) {
      if (!client) return Promise.resolve(off());
      var row = Object.assign({ profile_id: uid }, prefs);
      return wrap(client.from("focus_reminder_prefs")
        .upsert(row, { onConflict: "profile_id" }).select().single());
    },
    myReminderStates: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_reminder_states").select("*")
        .eq("profile_id", uid)
        .order("updated_at", { ascending: false }).limit(200));
    },
    saveReminderState: function (uid, key, state, snoozeUntil) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_reminder_states").upsert({
        profile_id: uid, reminder_key: key, state: state,
        snooze_until: snoozeUntil || null
      }, { onConflict: "profile_id,reminder_key" }).select().single());
    },
    myChallenges: function (uid) {
      if (!client) return Promise.resolve(off());
      /* RLS narrows to own + joined + circle-member challenges. */
      return wrap(client.from("focus_challenges").select("*")
        .order("starts_on", { ascending: false }).limit(100));
    },
    saveChallenge: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row,
          { updated_at: new Date().toISOString() });
        delete patch.id; delete patch.creator_id;
        delete patch.kind; delete patch.circle_id;
        delete patch.created_at;
        return wrap(client.from("focus_challenges").update(patch)
          .eq("id", row.id).select().single());
      }
      return wrap(client.from("focus_challenges").insert(row)
        .select().single());
    },
    deleteChallenge: function (id) {
      return api.academicDelete("focus_challenges", id);
    },
    myChallengeParticipations: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_challenge_participants")
        .select("*").eq("profile_id", uid).limit(100));
    },
    joinChallenge: function (challengeId, uid) {
      if (!client) return Promise.resolve(off());
      /* Insert forces status=active in the DB (no insert grant on
         status); rejoining after leaving flips it back. */
      return wrap(client.from("focus_challenge_participants")
        .insert({ challenge_id: challengeId, profile_id: uid })
        .select().single()).then(function (r) {
        if (!r.error) return r;
        return wrap(client.from("focus_challenge_participants")
          .update({ status: "active" })
          .eq("challenge_id", challengeId).eq("profile_id", uid)
          .select().single());
      });
    },
    leaveChallenge: function (challengeId, uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_challenge_participants")
        .update({ status: "left" })
        .eq("challenge_id", challengeId).eq("profile_id", uid));
    },
    myChallengeCheckins: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_challenge_checkins").select("*")
        .eq("profile_id", uid)
        .order("day", { ascending: false }).limit(400));
    },
    challengeCheckIn: function (uid, challengeId, day, minutes) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_challenge_checkins").upsert({
        profile_id: uid, challenge_id: challengeId, day: day,
        minutes: minutes || 0
      }, { onConflict: "challenge_id,profile_id,day" })
        .select().single());
    },
    challengeAggregate: function (challengeId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("challenge_aggregate",
        { p_challenge: challengeId }));
    },
    myAccountability: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_accountability").select("*")
        .or("proposer_id.eq." + uid + ",partner_id.eq." + uid)
        .order("created_at", { ascending: false }).limit(50));
    },
    proposeAccountability: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_accountability").insert(row)
        .select().single());
    },
    respondAccountability: function (id, status) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_accountability")
        .update({ status: status,
                  updated_at: new Date().toISOString() })
        .eq("id", id).select().single());
    },
    mySharedGoals: function () {
      if (!client) return Promise.resolve(off());
      /* RLS: own goals + accepted partner's shared goals. */
      return wrap(client.from("focus_shared_goals").select("*")
        .order("created_at", { ascending: false }).limit(100));
    },
    saveSharedGoal: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id) {
        var patch = Object.assign({}, row,
          { updated_at: new Date().toISOString() });
        delete patch.id; delete patch.owner_id;
        delete patch.accountability_id; delete patch.created_at;
        return wrap(client.from("focus_shared_goals").update(patch)
          .eq("id", row.id).select().single());
      }
      return wrap(client.from("focus_shared_goals").insert(row)
        .select().single());
    },
    deleteSharedGoal: function (id) {
      return api.academicDelete("focus_shared_goals", id);
    },
    myPartnerCheckins: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_partner_checkins").select("*")
        .order("week_start", { ascending: false }).limit(100));
    },
    savePartnerCheckin: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_partner_checkins").upsert(row,
        { onConflict: "accountability_id,profile_id,week_start" })
        .select().single());
    },
    myDailyAnswers: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_daily_answers").select("*")
        .eq("profile_id", uid)
        .order("day", { ascending: false }).limit(400));
    },
    saveDailyAnswer: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("focus_daily_answers").insert(row)
        .select().single());
    },
    /* Accepted-buddy study sessions for reminders/analytics. */
    myStudySessionsAll: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_sessions").select("*")
        .or("proposer_id.eq." + uid + ",partner_id.eq." + uid)
        .order("starts_at", { ascending: false }).limit(100));
    },

    /* ---- v1.21 People & Community extras ----
       Feed is a read model over existing RLS-scoped sources;
       events/mentorship/presence/Q&A are migration-21 tables.
       Every list is bounded (docs/SCALE.md rule 1); safety flags
       and moderation counters are never requested or written. */
    feedCirclePosts: function (circleIds) {
      if (!client) return Promise.resolve(off());
      var ids = (circleIds || []).slice(0, 100);
      var q = client.from("circle_posts")
        .select("id,circle_id,author_id,display_name,kind,title,body,is_sample,created_at")
        .order("created_at", { ascending: false }).limit(100);
      if (ids.length) q = q.in("circle_id", ids);
      else q = q.eq("is_sample", true);
      return wrap(q);
    },
    listEvents: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("community_events")
        .select("id,creator_id,display_name,title,description,event_type,visibility,college,circle_id,subject,starts_at,ends_at,location_kind,location_label,online_url,capacity,status,is_sample,rsvp_count,created_at")
        .order("starts_at", { ascending: true })
        .limit(Math.min(opts.limit || 100, 100));
      if (!opts.includePast)
        q = q.gte("starts_at",
          new Date(Date.now() - 3600000).toISOString());
      if (opts.type) q = q.eq("event_type", opts.type);
      if (opts.college) q = q.ilike("college",
        String(opts.college).replace(/[%_]/g, " ").trim());
      if (opts.circleId) q = q.eq("circle_id", opts.circleId);
      return wrap(q);
    },
    createEvent: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("community_events").insert(row)
        .select().single());
    },
    updateEvent: function (id, patch) {
      if (!client) return Promise.resolve(off());
      patch = Object.assign({}, patch,
        { updated_at: new Date().toISOString() });
      delete patch.creator_id; delete patch.is_sample;
      delete patch.report_count; delete patch.creator_minor;
      delete patch.rsvp_count;
      return wrap(client.from("community_events")
        .update(patch).eq("id", id));
    },
    deleteEvent: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("community_events")
        .delete().eq("id", id));
    },
    myEventRsvps: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("community_event_rsvps")
        .select("event_id,profile_id,status,created_at")
        .eq("profile_id", uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    eventRsvps: function (eventId) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("community_event_rsvps")
        .select("event_id,profile_id,status,created_at")
        .eq("event_id", eventId).limit(500));
    },
    rsvpEvent: function (eventId, uid, status) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("community_event_rsvps").upsert({
        event_id: eventId, profile_id: uid,
        status: status || "going",
        updated_at: new Date().toISOString()
      }, { onConflict: "event_id,profile_id" }).select().single());
    },
    reportEvent: function (eventId, reporterId, reason) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("community_event_reports").insert({
        event_id: eventId, reporter_id: reporterId,
        reason: reason || "other"
      }));
    },
    listMentorOffers: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("mentorship_offers")
        .select("profile_id,display_name,college,major,subjects,topics,headline,capacity,active,is_sample,created_at")
        .eq("active", true)
        .order("created_at", { ascending: false }).limit(100);
      if (opts.college) q = q.ilike("college",
        String(opts.college).replace(/[%_]/g, " ").trim());
      return wrap(q);
    },
    myMentorOffer: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mentorship_offers")
        .select("profile_id,display_name,college,major,subjects,topics,headline,capacity,active,is_sample,created_at")
        .eq("profile_id", uid).maybeSingle());
    },
    saveMentorOffer: function (row) {
      if (!client) return Promise.resolve(off());
      row = Object.assign({}, row,
        { updated_at: new Date().toISOString() });
      delete row.is_sample;
      return wrap(client.from("mentorship_offers").upsert(row,
        { onConflict: "profile_id" }).select().single());
    },
    deleteMentorOffer: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mentorship_offers")
        .delete().eq("profile_id", uid));
    },
    myMentorshipRequests: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mentorship_requests").select("*")
        .or("mentor_id.eq." + uid + ",mentee_id.eq." + uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    requestMentorship: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mentorship_requests").insert(row)
        .select().single());
    },
    respondMentorship: function (id, status) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mentorship_requests")
        .update({ status: status,
                  updated_at: new Date().toISOString() })
        .eq("id", id));
    },
    withdrawMentorship: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mentorship_requests")
        .delete().eq("id", id));
    },
    mentorshipGoals: function (requestIds) {
      if (!client) return Promise.resolve(off());
      var ids = (requestIds || []).slice(0, 50);
      if (!ids.length) return Promise.resolve({ data: [], error: null });
      return wrap(client.from("mentorship_goals").select("*")
        .in("request_id", ids)
        .order("created_at", { ascending: true }).limit(200));
    },
    saveMentorshipGoal: function (row) {
      if (!client) return Promise.resolve(off());
      if (row.id)
        return wrap(client.from("mentorship_goals")
          .update({ title: row.title, status: row.status,
                    updated_at: new Date().toISOString() })
          .eq("id", row.id));
      return wrap(client.from("mentorship_goals").insert(row)
        .select().single());
    },
    deleteMentorshipGoal: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mentorship_goals")
        .delete().eq("id", id));
    },
    mentorshipCheckins: function (requestIds) {
      if (!client) return Promise.resolve(off());
      var ids = (requestIds || []).slice(0, 50);
      if (!ids.length) return Promise.resolve({ data: [], error: null });
      return wrap(client.from("mentorship_checkins").select("*")
        .in("request_id", ids)
        .order("created_at", { ascending: false }).limit(200));
    },
    addMentorshipCheckin: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mentorship_checkins").insert(row)
        .select().single());
    },
    deleteMentorshipCheckin: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mentorship_checkins")
        .delete().eq("id", id));
    },
    listStudyPresence: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_presence")
        .select("profile_id,display_name,subject,course_code,mode,circle_id,opt_in,visible_until,updated_at")
        .eq("opt_in", true)
        .gt("visible_until", new Date().toISOString())
        .order("visible_until", { ascending: true }).limit(100));
    },
    myStudyPresence: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_presence")
        .select("profile_id,display_name,subject,course_code,mode,circle_id,opt_in,visible_until,updated_at")
        .eq("profile_id", uid).maybeSingle());
    },
    saveStudyPresence: function (row) {
      if (!client) return Promise.resolve(off());
      row = Object.assign({}, row,
        { updated_at: new Date().toISOString() });
      delete row.owner_minor; delete row.owner_consent;
      return wrap(client.from("study_presence").upsert(row,
        { onConflict: "profile_id" }).select().single());
    },
    clearStudyPresence: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_presence")
        .update({ opt_in: false,
                  visible_until: new Date().toISOString(),
                  updated_at: new Date().toISOString() })
        .eq("profile_id", uid));
    },
    myStudyProposals: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_proposals").select("*")
        .or("from_id.eq." + uid + ",to_id.eq." + uid)
        .order("created_at", { ascending: false }).limit(100));
    },
    proposeStudy: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_proposals").insert(row)
        .select().single());
    },
    respondStudyProposal: function (id, status) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("study_proposals")
        .update({ status: status,
                  updated_at: new Date().toISOString() })
        .eq("id", id));
    },
    listQaQuestions: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var q = client.from("qa_questions")
        .select("id,author_id,display_name,subject,course_code,college,title,body,status,accepted_answer_id,is_sample,answer_count,created_at")
        .order("created_at", { ascending: false })
        .limit(Math.min(opts.limit || 100, 100));
      if (opts.subject) q = q.eq("subject", opts.subject);
      if (opts.status) q = q.eq("status", opts.status);
      if (opts.query) {
        var safe = String(opts.query).replace(/[%_,()]/g, " ").trim();
        if (safe) q = q.or("title.ilike.%" + safe +
          "%,body.ilike.%" + safe + "%,subject.ilike.%" + safe +
          "%,course_code.ilike.%" + safe + "%");
      }
      return wrap(q);
    },
    createQaQuestion: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("qa_questions").insert(row)
        .select().single());
    },
    updateQaQuestion: function (id, patch) {
      if (!client) return Promise.resolve(off());
      patch = Object.assign({}, patch,
        { updated_at: new Date().toISOString() });
      delete patch.author_id; delete patch.is_sample;
      delete patch.report_count; delete patch.answer_count;
      return wrap(client.from("qa_questions")
        .update(patch).eq("id", id));
    },
    deleteQaQuestion: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("qa_questions")
        .delete().eq("id", id));
    },
    qaAnswers: function (questionIds) {
      if (!client) return Promise.resolve(off());
      var ids = (questionIds || []).slice(0, 100);
      if (!ids.length) return Promise.resolve({ data: [], error: null });
      return wrap(client.from("qa_answers")
        .select("id,question_id,author_id,display_name,body,is_sample,helpful_count,created_at")
        .in("question_id", ids)
        .order("created_at", { ascending: true }).limit(500));
    },
    createQaAnswer: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("qa_answers").insert(row)
        .select().single());
    },
    deleteQaAnswer: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("qa_answers").delete().eq("id", id));
    },
    myQaVotes: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("qa_votes")
        .select("answer_id,created_at").eq("voter_id", uid)
        .limit(500));
    },
    voteQaAnswer: function (answerId, uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("qa_votes")
        .insert({ answer_id: answerId, voter_id: uid }));
    },
    unvoteQaAnswer: function (answerId, uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("qa_votes").delete()
        .eq("answer_id", answerId).eq("voter_id", uid));
    },
    reportHelp: function (helpId, reporterId, reason) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("help_reports").insert({
        help_id: helpId, reporter_id: reporterId,
        reason: reason || "other"
      }));
    },
    reportQa: function (targetType, targetId, reporterId, reason) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("qa_reports").insert({
        target_type: targetType, target_id: targetId,
        reporter_id: reporterId, reason: reason || "other"
      }));
    },

    /* ---- v1.28 wellbeing & support (migration 28): mood,
       journal, sleep, settings, mindfulness, exam plans are
       owner-private in RLS (no public read ever); campus
       resources are owner-moderated; peer posts are pseudonym
       only (author_id is never selected — no client grant).
       No anon access anywhere. ---- */
    myMoodCheckins: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mood_checkins").select("*")
        .eq("profile_id", uid)
        .order("checkin_date", { ascending: false }).limit(90));
    },
    saveMoodCheckin: function (row) {
      if (!client) return Promise.resolve(off());
      row = Object.assign({}, row,
        { updated_at: new Date().toISOString() });
      return wrap(client.from("mood_checkins")
        .upsert(row, { onConflict: "profile_id,checkin_date" })
        .select().single());
    },
    deleteMoodCheckin: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mood_checkins").delete()
        .eq("id", id));
    },
    myJournal: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("journal_entries").select("*")
        .eq("profile_id", uid)
        .order("created_at", { ascending: false }).limit(200));
    },
    createJournal: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("journal_entries").insert(row)
        .select().single());
    },
    updateJournal: function (id, patch) {
      if (!client) return Promise.resolve(off());
      patch = Object.assign({}, patch,
        { updated_at: new Date().toISOString() });
      delete patch.profile_id;
      return wrap(client.from("journal_entries").update(patch)
        .eq("id", id).select().single());
    },
    deleteJournal: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("journal_entries").delete()
        .eq("id", id));
    },
    mySleepLogs: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("sleep_logs").select("*")
        .eq("profile_id", uid)
        .order("log_date", { ascending: false }).limit(90));
    },
    saveSleepLog: function (row) {
      if (!client) return Promise.resolve(off());
      row = Object.assign({}, row,
        { updated_at: new Date().toISOString() });
      return wrap(client.from("sleep_logs")
        .upsert(row, { onConflict: "profile_id,log_date" })
        .select().single());
    },
    deleteSleepLog: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("sleep_logs").delete().eq("id", id));
    },
    myWellbeingSettings: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("wellbeing_settings").select("*")
        .eq("profile_id", uid).maybeSingle());
    },
    saveWellbeingSettings: function (row) {
      if (!client) return Promise.resolve(off());
      row = Object.assign({}, row,
        { updated_at: new Date().toISOString() });
      return wrap(client.from("wellbeing_settings")
        .upsert(row, { onConflict: "profile_id" })
        .select().single());
    },
    myMindfulness: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mindfulness_sessions").select("*")
        .eq("profile_id", uid)
        .order("created_at", { ascending: false }).limit(90));
    },
    logMindfulness: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("mindfulness_sessions").insert(row)
        .select().single());
    },
    myExamStressPlans: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("exam_stress_plans").select("*")
        .eq("profile_id", uid)
        .order("created_at", { ascending: false }).limit(50));
    },
    createExamStressPlan: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("exam_stress_plans").insert(row)
        .select().single());
    },
    updateExamStressPlan: function (id, patch) {
      if (!client) return Promise.resolve(off());
      patch = Object.assign({}, patch,
        { updated_at: new Date().toISOString() });
      delete patch.profile_id;
      return wrap(client.from("exam_stress_plans").update(patch)
        .eq("id", id).select().single());
    },
    deleteExamStressPlan: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("exam_stress_plans").delete()
        .eq("id", id));
    },
    listSupportResources: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var cols = "id,submitted_by,college,name,kind,description," +
        "url,phone,location_label,hours_label,status,is_sample," +
        "created_at,updated_at";
      var q = client.from("campus_support_resources").select(cols)
        .order("college", { ascending: true });
      if (opts.status) q = q.eq("status", opts.status);
      return wrap(q.limit(Math.min(opts.limit || 100, 100)));
    },
    createSupportResource: function (row) {
      if (!client) return Promise.resolve(off());
      var cols = "id,submitted_by,college,name,kind,description," +
        "url,phone,location_label,hours_label,status,is_sample," +
        "created_at,updated_at";
      return wrap(client.from("campus_support_resources")
        .insert(row).select(cols).single());
    },
    updateSupportResource: function (id, patch) {
      if (!client) return Promise.resolve(off());
      patch = Object.assign({}, patch,
        { updated_at: new Date().toISOString() });
      delete patch.submitted_by; delete patch.is_sample;
      return wrap(client.from("campus_support_resources")
        .update(patch).eq("id", id));
    },
    deleteSupportResource: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("campus_support_resources")
        .delete().eq("id", id));
    },
    listWellbeingCircles: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("wellbeing_circles")
        .select("id,slug,name,college,description,is_sample,created_by,member_count,created_at")
        .order("member_count", { ascending: false }).limit(60));
    },
    createWellbeingCircle: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("wellbeing_circles").insert(row)
        .select("id,slug,name,college,description,is_sample,created_by,member_count,created_at")
        .single());
    },
    deleteWellbeingCircle: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("wellbeing_circles").delete()
        .eq("id", id));
    },
    myWellbeingMemberships: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("wellbeing_circle_members")
        .select("circle_id,joined_at").eq("profile_id", uid)
        .limit(100));
    },
    joinWellbeingCircle: function (circleId, uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("wellbeing_circle_members")
        .insert({ circle_id: circleId, profile_id: uid }));
    },
    leaveWellbeingCircle: function (circleId, uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("wellbeing_circle_members").delete()
        .eq("circle_id", circleId).eq("profile_id", uid));
    },
    listWellbeingPosts: function (circleId) {
      if (!client) return Promise.resolve(off());
      /* Pseudonym only — author_id has no client grant and is
         never requested. */
      return wrap(client.from("wellbeing_posts")
        .select("id,circle_id,pseudonym,body,is_sample,created_at")
        .eq("circle_id", circleId)
        .order("created_at", { ascending: false }).limit(100));
    },
    createWellbeingPost: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("wellbeing_posts").insert(row)
        .select("id,circle_id,pseudonym,body,is_sample,created_at")
        .single());
    },
    deleteWellbeingPost: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("wellbeing_posts").delete()
        .eq("id", id));
    },
    myWellbeingPostIds: function () {
      if (!client) return Promise.resolve(off());
      return wrap(client.rpc("my_wellbeing_post_ids"));
    },
    reportWellbeingPost: function (postId, uid, reason) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("wellbeing_post_reports").insert({
        post_id: postId, reporter_id: uid,
        reason: reason || "other"
      }));
    },

    /* ---- v1.29 intelligence + college discovery (migration
       29): journey profile + recommendation feedback are
       owner-private; college reviews are verified-enrolled
       only (RLS) and moderated; campus info and official/tour
       links are community-contributed and moderated. No anon
       access anywhere. ---- */
    myJourneyProfile: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("journey_profiles").select("*")
        .eq("profile_id", uid).maybeSingle());
    },
    saveJourneyProfile: function (row) {
      if (!client) return Promise.resolve(off());
      row = Object.assign({}, row,
        { updated_at: new Date().toISOString() });
      return wrap(client.from("journey_profiles")
        .upsert(row, { onConflict: "profile_id" })
        .select().single());
    },
    deleteJourneyProfile: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("journey_profiles").delete()
        .eq("profile_id", uid));
    },
    myRecommendationFeedback: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("recommendation_feedback")
        .select("*").eq("profile_id", uid)
        .order("created_at", { ascending: false }).limit(200));
    },
    saveRecommendationFeedback: function (row) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("recommendation_feedback")
        .upsert(row, { onConflict: "profile_id,rec_key,action" })
        .select().single());
    },
    deleteRecommendationFeedback: function (uid) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("recommendation_feedback").delete()
        .eq("profile_id", uid));
    },
    listCollegeReviews: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var cols = "id,author_id,college_slug,college_name,teaching," +
        "campus,support,title,body,status,is_sample,report_count," +
        "created_at,updated_at";
      var q = client.from("college_reviews").select(cols)
        .order("created_at", { ascending: false });
      if (opts.collegeSlug) q = q.eq("college_slug", opts.collegeSlug);
      if (opts.status) q = q.eq("status", opts.status);
      return wrap(q.limit(Math.min(opts.limit || 100, 100)));
    },
    createCollegeReview: function (row) {
      if (!client) return Promise.resolve(off());
      var cols = "id,author_id,college_slug,college_name,teaching," +
        "campus,support,title,body,status,is_sample,report_count," +
        "created_at,updated_at";
      return wrap(client.from("college_reviews").insert(row)
        .select(cols).single());
    },
    updateCollegeReview: function (id, patch) {
      if (!client) return Promise.resolve(off());
      patch = Object.assign({}, patch,
        { updated_at: new Date().toISOString() });
      delete patch.author_id; delete patch.is_sample;
      return wrap(client.from("college_reviews").update(patch)
        .eq("id", id));
    },
    deleteCollegeReview: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("college_reviews").delete()
        .eq("id", id));
    },
    reportCollegeReview: function (reviewId, uid, reason) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("college_review_reports").insert({
        review_id: reviewId, reporter_id: uid,
        reason: reason || "other"
      }));
    },
    listCollegeCampusInfo: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var cols = "id,submitted_by,college_slug,college_name,kind," +
        "title,body,status,is_sample,created_at,updated_at";
      var q = client.from("college_campus_info").select(cols)
        .order("created_at", { ascending: false });
      if (opts.collegeSlug) q = q.eq("college_slug", opts.collegeSlug);
      if (opts.status) q = q.eq("status", opts.status);
      return wrap(q.limit(Math.min(opts.limit || 100, 100)));
    },
    createCollegeCampusInfo: function (row) {
      if (!client) return Promise.resolve(off());
      var cols = "id,submitted_by,college_slug,college_name,kind," +
        "title,body,status,is_sample,created_at,updated_at";
      return wrap(client.from("college_campus_info").insert(row)
        .select(cols).single());
    },
    updateCollegeCampusInfo: function (id, patch) {
      if (!client) return Promise.resolve(off());
      patch = Object.assign({}, patch,
        { updated_at: new Date().toISOString() });
      delete patch.submitted_by; delete patch.is_sample;
      return wrap(client.from("college_campus_info").update(patch)
        .eq("id", id));
    },
    deleteCollegeCampusInfo: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("college_campus_info").delete()
        .eq("id", id));
    },
    listCollegeLinks: function (opts) {
      opts = opts || {};
      if (!client) return Promise.resolve(off());
      var cols = "id,submitted_by,college_slug,college_name,kind," +
        "label,url,status,is_sample,created_at,updated_at";
      var q = client.from("college_links").select(cols)
        .order("created_at", { ascending: false });
      if (opts.collegeSlug) q = q.eq("college_slug", opts.collegeSlug);
      if (opts.status) q = q.eq("status", opts.status);
      return wrap(q.limit(Math.min(opts.limit || 100, 100)));
    },
    createCollegeLink: function (row) {
      if (!client) return Promise.resolve(off());
      var cols = "id,submitted_by,college_slug,college_name,kind," +
        "label,url,status,is_sample,created_at,updated_at";
      return wrap(client.from("college_links").insert(row)
        .select(cols).single());
    },
    updateCollegeLink: function (id, patch) {
      if (!client) return Promise.resolve(off());
      patch = Object.assign({}, patch,
        { updated_at: new Date().toISOString() });
      delete patch.submitted_by; delete patch.is_sample;
      return wrap(client.from("college_links").update(patch)
        .eq("id", id));
    },
    deleteCollegeLink: function (id) {
      if (!client) return Promise.resolve(off());
      return wrap(client.from("college_links").delete().eq("id", id));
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
