#!/usr/bin/env python3
"""Seed the ClassCircle living demo community (v1.13.0).

Creates ~12 clearly-labeled demo accounts (demo+<name>@classcircle.example)
through the real Supabase Auth signup flow and real activity through the
real REST tables/RLS: tutor + marketplace listings, wanted posts, circles,
help board, buddy pairs with healthy chat, study sessions, completed
session/marketplace requests with ratings, applications, past questions,
kudos and streaks.

Honesty rules: demo members are badged "Demo member" in the UI
(profiles.is_demo, set by owner SQL after seeding — see docs/DEMO.md),
never presented as real students, adults only, random passwords that are
never printed or committed (kept only in a local /tmp file for the E2E
proof, then deleted). Purge: docs/DEMO.md.

Usage: python3 tools/seed-demo-community.py
Reads the publishable key from assets/js/config.js (public by design).
"""
import json, os, re, secrets, sys, urllib.request, urllib.error
from datetime import date, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = open(os.path.join(ROOT, "assets/js/config.js")).read()
URL = re.search(r'supabaseUrl:\s*"([^"]+)"', cfg).group(1)
KEY = re.search(r'supabaseAnonKey:\s*"([^"]+)"', cfg).group(1)
CRED_FILE = "/tmp/classcircle-demo-creds.json"

PEOPLE = [
    # key, name, role, level, school, major, subjects, birth, headline
    ("maya", "Maya Chen", "student", "high_school", "Riverside High School",
     "Undecided", ["Mathematics", "English"], "2008-03-01",
     "HS senior building my college list"),
    ("jordan", "Jordan Ellis", "student", "college", "Georgia State University",
     "Computer Science", ["Computer Science", "Mathematics"], "2007-05-14",
     "GSU freshman, CS major"),
    ("priya", "Priya Nair", "tutor", "college", "Georgia State University",
     "Biology", ["Chemistry", "Biology"], "2006-02-11",
     "GSU sophomore · chemistry & biology tutor"),
    ("marcus", "Marcus Lee", "tutor", "college", "Georgia State University",
     "Mathematics", ["Mathematics", "Statistics"], "2005-08-23",
     "GSU junior · calculus tutor, step by step"),
    ("sofia", "Sofia Ramirez", "tutor", "college", "Georgia Institute of Technology",
     "Computer Science", ["Computer Science", "Programming"], "2006-11-02",
     "Georgia Tech sophomore · CS tutor"),
    ("ethan", "Ethan Brooks", "student", "college", "University of Georgia",
     "Biology", ["Biology", "Chemistry"], "2005-04-19",
     "UGA junior, pre-med track"),
    ("aisha", "Aisha Khan", "tutor", "college", "Kennesaw State University",
     "English", ["English", "Writing"], "2007-01-27",
     "Kennesaw freshman · writing coach"),
    ("liam", "Liam O'Connor", "student", "college", "Georgia Institute of Technology",
     "Mechanical Engineering", ["Physics", "Mathematics"], "2004-09-08",
     "Georgia Tech senior, passing it on"),
    ("grace", "Grace Kim", "mentor", "college", "Georgia State University",
     "Psychology", ["Psychology", "Statistics"], "2004-06-30",
     "GSU senior · first-gen mentor"),
    ("noah", "Noah Williams", "student", "college", "University of Georgia",
     "Economics", ["Economics", "Finance"], "2006-07-15",
     "UGA sophomore, econ major"),
    ("zoe", "Zoe Carter", "student", "college", "Kennesaw State University",
     "Nursing", ["Biology", "Health Sciences"], "2005-12-05",
     "Kennesaw junior, nursing"),
    ("daniel", "Daniel Park", "student", "college", "Georgia State University",
     "Finance", ["Finance", "Mathematics"], "2006-10-21",
     "GSU sophomore, finance"),
]

failures = []
counts = {}

def call(method, path, token=None, body=None, prefer=None):
    req = urllib.request.Request(URL + path, method=method)
    req.add_header("apikey", KEY)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    if prefer:
        req.add_header("Prefer", prefer)
    data = json.dumps(body).encode() if body is not None else None
    try:
        with urllib.request.urlopen(req, data=data, timeout=30) as r:
            raw = r.read().decode()
            return r.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, raw

NO_ID = {"circle_members", "marketplace_favorites", "study_checkins"}
def insert(user, table, row, label):
    # select=id only: several tables have column-limited SELECT grants,
    # so returning * fails even when the insert itself is allowed.
    if table in NO_ID:
        st, res = call("POST", f"/rest/v1/{table}", user["token"], row,
                       "return=minimal")
        if st in (200, 201, 204):
            counts[label] = counts.get(label, 0) + 1
            return {}
    else:
        st, res = call("POST", f"/rest/v1/{table}?select=id",
                       user["token"], row, "return=representation")
        if st in (200, 201) and isinstance(res, list) and res:
            counts[label] = counts.get(label, 0) + 1
            return res[0]
    failures.append(f"{label}: {st} {str(res)[:160]}")
    return None

def patch(user, table, row_id, patch_body, label):
    st, res = call("PATCH", f"/rest/v1/{table}?id=eq.{row_id}",
                   user["token"], patch_body, "return=minimal")
    if st in (200, 204):
        counts[label] = counts.get(label, 0) + 1
        return True
    failures.append(f"{label}: {st} {str(res)[:160]}")
    return False

def main():
    creds = {}
    if os.path.exists(CRED_FILE):
        creds = json.load(open(CRED_FILE))
    users = {}
    for key, name, role, level, school, major, subjects, birth, headline in PEOPLE:
        email = f"demo+{key}@classcircle.example"
        pw = creds.get(key, {}).get("password") or secrets.token_urlsafe(24)
        st, res = call("POST", "/auth/v1/signup",
                       body={"email": email, "password": pw})
        if st not in (200, 201):
            # Already exists: sign in with stored password if we have it.
            pass
        st, res = call("POST", "/auth/v1/token?grant_type=password",
                       body={"email": email, "password": pw})
        if st != 200 or not res.get("access_token"):
            failures.append(f"auth {key}: {st} {str(res)[:120]}")
            continue
        creds[key] = {"email": email, "password": pw}
        uid = res["user"]["id"]
        users[key] = {"id": uid, "token": res["access_token"], "name": name,
                      "school": school}
        # Profile (insert basic fields, then update headline/bio/birth).
        st, res2 = call("POST", "/rest/v1/profiles?select=id", users[key]["token"], {
            "id": uid, "display_name": name, "role": role, "level": level,
            "school": school, "major": major, "subjects": subjects,
            "goals": "Grow with my circle, help others, and keep deadlines calm.",
            "study_style": "Small group, weekly plan",
            "timezone": "America/New_York", "languages": ["English"],
            "is_online_optin": True,
        }, "return=representation,resolution=ignore-duplicates")
        if st not in (200, 201, 409):
            failures.append(f"profile {key}: {st} {str(res2)[:140]}")
        call("PATCH", f"/rest/v1/profiles?id=eq.{uid}", users[key]["token"], {
            "headline": headline, "birth_date": birth,
            "bio": headline + ". Demo member of the ClassCircle pilot "
                   "community — here so new students can see how everything "
                   "works. Real students replace demo members as the pilot grows.",
        })
        counts["profiles"] = counts.get("profiles", 0) + 1
    fd = os.open(CRED_FILE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    os.write(fd, json.dumps(creds).encode()); os.close(fd)
    if len(users) < 10:
        print("Too few demo users created:", len(users)); print(failures)
        return 1
    U = users
    today = date.today()
    st, existing = call("GET", "/rest/v1/buddy_requests?select=id",
                        U["jordan"]["token"])
    already = st == 200 and isinstance(existing, list) and len(existing) > 0
    if already:
        print("Buddy/activity sections already seeded; skipping duplicates.")

    # ---- tutor listings ----
    tutors = [] if already else [
        ("marcus", "Mathematics", "college", 2500, "Calculus I & II, step by step",
         "I break every problem into small steps and we practice together until it clicks. Evenings and weekends."),
        ("priya", "Chemistry", "both", 2200, "General chemistry without the panic",
         "Stoichiometry, equilibrium and organic basics explained with real examples. Bring your homework questions."),
        ("sofia", "Computer Science", "college", 2800, "Intro CS and data structures",
         "Python and Java help, debugging together, and how to think like a programmer. No doing your assignments — we learn it."),
        ("aisha", "English", "both", 1800, "Essay feedback and writing confidence",
         "I read drafts and give honest, kind feedback on structure and clarity. Your words stay yours."),
        ("grace", "Statistics", "college", 2000, "Statistics for social sciences",
         "SPSS/R basics, reading output, and choosing the right test. First-gen friendly, no question is silly."),
        ("priya", "Biology", "college", 2000, "Cell biology and genetics",
         "Diagrams first, memorization second. Weekly review plans before exams."),
    ]
    tutor_rows = {}
    for key, subj, lvl, rate, head, about in tutors:
        r = insert(U[key], "tutor_listings", {
            "profile_id": U[key]["id"], "display_name": U[key]["name"],
            "subject": subj, "level": lvl, "rate_band": "$$",
            "rate_cents": rate, "headline": head, "about": about,
            "languages": ["English"], "active": True,
        }, "tutor_listings")
        if r:
            tutor_rows[(key, subj)] = r["id"]

    # ---- marketplace listings ----
    listings = [] if already else [
        ("marcus", "tutoring_pack", "Mathematics", "MATH 2211", "Calculus I exam pack — 4 sessions",
         "Four 60-minute sessions before your final: limits, derivatives, integrals, mixed practice. My own practice problems included.", 8000, 4),
        ("priya", "notes", "Chemistry", "CHEM 1211", "My CHEM 1211 notes, organized by chapter",
         "Handwritten-then-typed notes with worked examples and the mistakes I made so you can skip them.", 1200, None),
        ("sofia", "study_guide", "Computer Science", "CS 1301", "CS 1301 final study guide + practice set",
         "Original practice problems with solutions, covering loops, lists, dictionaries and recursion.", 1500, None),
        ("aisha", "essay_feedback", "English", "ENGL 1101", "College essay draft feedback (48h)",
         "Send your draft, get margin comments on structure, voice and clarity. Feedback only — never ghostwriting.", 2000, None),
        ("liam", "used_book", "Physics", "PHYS 2211", "University Physics textbook, lightly used",
         "Moving to senior design, passing this on. Highlighting in first chapters only. Campus pickup.", 3500, None),
        ("liam", "dorm_stuff", "Dorm", None, "Mini fridge + desk lamp bundle",
         "Graduating in May. Both work perfectly. Pickup near Georgia Tech dorms.", 4500, None),
        ("noah", "notes", "Economics", "ECON 2106", "Microeconomics notes with graphs explained",
         "Supply/demand to market structures, every graph redrawn and explained in plain words.", 1000, None),
        ("zoe", "materials", "Health Sciences", "NURS 3200", "Anatomy flashcards + lab kit supplies",
         "400 flashcards I made for A&P, plus unused lab supplies. Helped me earn an A.", 1800, None),
        ("grace", "resume_review", "Career", None, "Resume review for first internships",
         "I have reviewed 30+ resumes for our career center. Honest feedback within 3 days.", 1500, None),
        ("daniel", "language_practice", "Languages", None, "Korean conversation practice, weekly",
         "Native speaker, patient partner for beginners. 45 minutes, topics you choose.", 1600, None),
        ("ethan", "free_giveaway", "Biology", "BIOL 1107", "Free: biology lab coat, size M",
         "Bought two by mistake. Free to a pre-med who needs one. UGA campus pickup.", 0, None),
        ("jordan", "free_giveaway", "Dorm", None, "Free: moving boxes (10) + packing tape",
         "Just moved in, boxes are yours. GSU downtown pickup.", 0, None),
        ("sofia", "creative_services", "Design", None, "Club poster & social graphics",
         "Clean posters for your student org, two revisions included. Portfolio on request.", 2500, None),
        ("marcus", "practice_pack", "Mathematics", "MATH 2212", "Calculus II integration practice pack",
         "60 original problems sorted by technique, full solutions. Made for my own students.", 900, None),
    ]
    listing_rows = {}
    for key, typ, subj, course, title, desc, price, pack in listings:
        row = {
            "seller_id": U[key]["id"], "display_name": U[key]["name"],
            "college": U[key]["school"], "course_code": course,
            "subject": subj, "title": title, "description": desc,
            "listing_type": typ, "price_cents": price, "format": "both",
            "active": True,
            "own_work_attested": True, "integrity_attested": True,
        }
        if pack:
            row["pack_sessions"] = pack
        r = insert(U[key], "marketplace_listings", row, "marketplace_listings")
        if r:
            listing_rows[title] = (r["id"], key, price)

    # ---- wanted board + responses ----
    wanted = [] if already else [
        ("jordan", "learn", "Mathematics", "MATH 1111", "Need algebra help before midterms",
         "Weekly sessions, evenings. I learn best with lots of practice problems.", 2000),
        ("maya", "learn", "English", None, "Looking for essay feedback for applications",
         "Senior applying this fall. Want honest feedback on my main essay draft.", 2500),
        ("ethan", "stuff", "Biology", "BIOL 1108", "Want used genetics textbook",
         "Any edition from the last 3 years. UGA pickup preferred.", 3000),
        ("zoe", "services", "Career", None, "Mock interview practice for nursing program",
         "Two practice sessions with feedback before my interview next month.", 2000),
    ]
    wanted_rows = {}
    for key, cat, subj, course, title, desc, budget in wanted:
        r = insert(U[key], "marketplace_wanted", {
            "buyer_id": U[key]["id"], "display_name": U[key]["name"],
            "college": U[key]["school"], "category": cat, "subject": subj,
            "course_code": course, "title": title, "description": desc,
            "budget_cents": budget, "format": "both",
        }, "wanted")
        if r:
            wanted_rows[title] = (r["id"], key)
    if already and not wanted_rows:
        for title, buyer in [("Need algebra help before midterms", "jordan"),
                             ("Looking for essay feedback for applications", "maya")]:
            import urllib.parse
            q = urllib.parse.quote(title)
            st, rows = call("GET", f"/rest/v1/marketplace_wanted?select=id&title=eq.{q}", U[buyer]["token"])
            if st == 200 and rows:
                wanted_rows[title] = (rows[0]["id"], buyer)
    if "Need algebra help before midterms" in wanted_rows:
        wid, buyer = wanted_rows["Need algebra help before midterms"]
        insert(U["marcus"], "marketplace_wanted_responses", {
            "wanted_id": wid, "seller_id": U["marcus"]["id"],
            "buyer_id": U[buyer]["id"],
            "message": "I tutor algebra and calculus at GSU — evenings work. First session we make a midterm plan together.",
            "price_cents": 2000}, "wanted_responses")
    if "Looking for essay feedback for applications" in wanted_rows:
        wid, buyer = wanted_rows["Looking for essay feedback for applications"]
        insert(U["aisha"], "marketplace_wanted_responses", {
            "wanted_id": wid, "seller_id": U["aisha"]["id"],
            "buyer_id": U[buyer]["id"],
            "message": "Happy to read your draft and give kind, honest feedback. Your story, your words.",
            "price_cents": 2000}, "wanted_responses")

    # ---- circles + members + posts ----
    circles = [] if already else [
        ("grace", "gsu-first-gen-circle", "GSU First-Gen Circle", "interest",
         "Georgia State University", "First-generation students",
         "First in the family to go to college? You belong here. Wins, questions, resources — no silly questions."),
        ("sofia", "gt-cs-study-room", "Georgia Tech CS Study Room", "major",
         "Georgia Institute of Technology", "Computer Science",
         "Weekly study sessions, project help and exam prep for CS majors."),
        ("ethan", "uga-premed-path", "UGA Pre-Med Path", "interest",
         "University of Georgia", "Pre-med",
         "Course planning, MCAT timelines, shadowing and volunteering — together."),
        ("maya", "class-of-2030-applicants", "Class of 2030 Applicants", "year",
         None, "College applications",
         "Seniors applying this year: lists, essays, deadlines and decisions, shared honestly."),
    ]
    circle_rows = {}
    for key, slug, name, kind, college, topic, desc in circles:
        r = insert(U[key], "circles", {
            "slug": slug, "name": name, "kind": kind, "college": college,
            "topic": topic, "description": desc,
            "created_by": U[key]["id"]}, "circles")
        if r:
            circle_rows[slug] = r["id"]
    memberships = [
        ("gsu-first-gen-circle", ["grace", "jordan", "daniel", "priya"]),
        ("gt-cs-study-room", ["sofia", "liam"]),
        ("uga-premed-path", ["ethan", "noah"]),
        ("class-of-2030-applicants", ["maya", "aisha", "grace"]),
    ]
    for slug, members in memberships:
        if slug not in circle_rows:
            continue
        for m in members:
            insert(U[m], "circle_members", {
                "circle_id": circle_rows[slug], "profile_id": U[m]["id"],
                "role": "member"}, "circle_members")
    posts = [
        ("gsu-first-gen-circle", "grace", "win", "I got my first internship offer!",
         "First-gen, senior year, and today an offer letter arrived. If you are where I was freshman year: keep going, and ask questions early."),
        ("gsu-first-gen-circle", "jordan", "question", "How do office hours actually work?",
         "Do I just show up? What do I say? First semester and I do not want to waste the professor's time."),
        ("gsu-first-gen-circle", "priya", "resource", "Free tutoring center hours this semester",
         "The learning center extended evening hours for chemistry and math. Walk-ins welcome, bring your problem set."),
        ("gt-cs-study-room", "sofia", "post", "Data structures study session Thursday",
         "Library room booked 6-8pm Thursday. Bring one problem you are stuck on; we solve together."),
        ("gt-cs-study-room", "liam", "resource", "My senior design lessons, written up",
         "What I wish I knew before capstone: scope small, demo early, document decisions. Happy to answer questions."),
        ("uga-premed-path", "ethan", "question", "Organic chem now or next year?",
         "Planning my junior schedule. Take orgo with physics or split them? What worked for you?"),
        ("uga-premed-path", "noah", "win", "Volunteering placement confirmed",
         "Starting at the hospital welcome desk next month. Small steps toward the application."),
        ("class-of-2030-applicants", "maya", "post", "My list is finally balanced",
         "Two reach, three match, two safety — and I actually like all of them. Essay draft two starts this week."),
        ("class-of-2030-applicants", "aisha", "resource", "Essay feedback offer for seniors",
         "I coach writing at Kennesaw and I am happy to read application drafts. Feedback only, your voice stays yours."),
        ("gsu-first-gen-circle", "daniel", "win", "First finance club meeting attended",
         "Nervous walking in, left with two new friends and a mentor. Show up — it gets easier."),
    ]
    for slug, author, kind, title, body in posts:
        if slug in circle_rows:
            insert(U[author], "circle_posts", {
                "circle_id": circle_rows[slug], "author_id": U[author]["id"],
                "display_name": U[author]["name"], "kind": kind,
                "title": title, "body": body},
                "circle_posts")

    # ---- help board ----
    help_posts = [] if already else [
        ("jordan", "ask", "Computer Science", "Stuck on recursion homework concepts",
         "I understand loops but recursion tracing confuses me. Can someone walk through one example with me?"),
        ("sofia", "offer", "Computer Science", "Offering intro CS concept help",
         "Happy to explain recursion, lists and debugging basics in the library or online."),
        ("maya", "ask", "Applications", "How many colleges is too many?",
         "My list has nine. Counselor says fine, parents say too many fees. What did you do?"),
        ("grace", "offer", "Mentoring", "First-gen questions welcome",
         "FAFSA, office hours, choosing classes — ask me anything, I have been there."),
        ("zoe", "ask", "Biology", "A&P study partner for finals?",
         "Looking for weekly quizzing sessions, flashcards ready to share."),
        ("ethan", "offer", "Biology", "Genetics notes and study group",
         "Sharing my genetics study guide and hosting a Sunday review."),
    ]
    for key, kind, subj, title, body in help_posts:
        insert(U[key], "help_requests", {
            "profile_id": U[key]["id"], "display_name": U[key]["name"],
            "kind": kind, "subject": subj, "college": U[key]["school"],
            "title": title, "body": body}, "help_posts")

    # ---- buddy pairs + healthy chat + study sessions ----
    pairs = [] if already else [("jordan", "daniel"), ("priya", "grace"), ("ethan", "noah"),
             ("maya", "aisha"), ("zoe", "priya"), ("sofia", "liam")]
    chats = {
        ("jordan", "daniel"): [
            ("jordan", "Hey! We are both GSU sophomores-ish — want to study together before midterms?"),
            ("daniel", "Yes please. I am in finance but math is where I need a partner."),
            ("jordan", "Library Thursday 5pm? I will bring practice problems."),
            ("daniel", "Perfect. I will book a room.")],
        ("priya", "grace"): [
            ("grace", "Your chemistry tutoring reviews are lovely. How is the semester going?"),
            ("priya", "Busy but good! Your stats session tips helped my bio class too."),
            ("grace", "Circle wins. Coffee after the first-gen meetup?")],
        ("ethan", "noah"): [
            ("ethan", "UGA study partners? Genetics is eating my weekends."),
            ("noah", "Econ here, but I quiz well. Trade: you quiz my graphs, I quiz your pathways."),
            ("ethan", "Deal. Sunday library, bring flashcards.")],
        ("maya", "aisha"): [
            ("maya", "Thank you for offering essay feedback. Draft two is almost ready."),
            ("aisha", "Send it when ready. We will look at structure first, sentences second."),
            ("maya", "You are a lifesaver. Deadline is in three weeks.")],
        ("zoe", "priya"): [
            ("zoe", "Your biology notes listing looks great. Study partners for A&P?"),
            ("priya", "Yes! Diagrams first, that is my whole method."),
            ("zoe", "Weekly quizzing then. I bring flashcards.")],
        ("sofia", "liam"): [
            ("sofia", "Capstone advice post was gold. Can I ask about scoping?"),
            ("liam", "Anytime. Small scope, demo early — that is the whole secret."),
            ("sofia", "Study room Thursday, bring your lessons list?")],
    }
    buddy_rows = {}
    for a, b in pairs:
        r = insert(U[a], "buddy_requests", {
            "from_profile": U[a]["id"], "to_profile": U[b]["id"],
            "status": "pending",
            "intro_message": "Hi! Same circle energy — study partners?"}, "buddy_requests")
        if not r:
            continue
        buddy_rows[(a, b)] = r["id"]
        patch(U[b], "buddy_requests", r["id"], {"status": "accepted"},
              "buddy_accepted")
        for sender, body in chats.get((a, b), []):
            other = b if sender == a else a
            insert(U[sender], "buddy_messages", {
                "request_id": r["id"], "sender_id": U[sender]["id"],
                "recipient_id": U[other]["id"], "kind": "text",
                "body": body}, "buddy_messages")
    if already and not buddy_rows:
        rev = {v["id"]: k for k, v in U.items()}
        st, rows = call("GET", "/rest/v1/buddy_requests?select=id,from_profile,to_profile&status=eq.accepted", U["jordan"]["token"])
        # jordan only sees own; query as each proposer instead below
        for a, b in [("jordan","daniel"),("ethan","noah"),("zoe","priya"),("sofia","liam")]:
            st, rows = call("GET", f"/rest/v1/buddy_requests?select=id&from_profile=eq.{U[a]['id']}&to_profile=eq.{U[b]['id']}", U[a]["token"])
            if st == 200 and rows:
                buddy_rows[(a, b)] = rows[0]["id"]
    sessions = [
        (("jordan", "daniel"), "jordan", "daniel", "Algebra + CS midterm prep",
         "Both pass midterms with a weekly plan", 3, 60),
        (("ethan", "noah"), "ethan", "noah", "Genetics / econ quiz trade",
         "Quiz each other every Sunday", 5, 45),
        (("zoe", "priya"), "zoe", "priya", "A&P flashcards",
         "Finish unit 4 diagrams", 2, 45),
        (("sofia", "liam"), "sofia", "liam", "Capstone scoping",
         "One-page scope draft", 7, 60),
    ]
    for pair, proposer, partner, topic, goal, days, mins in sessions:
        if pair not in buddy_rows:
            continue
        r = insert(U[proposer], "study_sessions", {
            "request_id": buddy_rows[pair], "proposer_id": U[proposer]["id"],
            "partner_id": U[partner]["id"], "topic": topic,
            "shared_goal": goal,
            "starts_at": (today + timedelta(days=days)).isoformat() + "T17:00:00Z",
            "minutes": mins}, "study_sessions")
        if r:
            patch(U[partner], "study_sessions", r["id"],
                  {"status": "accepted"}, "study_sessions_accepted")

    # ---- tutor session requests -> completed -> ratings ----
    bookings = [] if already else [
        ("jordan", "marcus", "Mathematics", 2500,
         "Calculus limits are confusing me — can we start there?", 5,
         "Marcus made limits finally click. Patient, clear, lots of practice."),
        ("daniel", "marcus", "Mathematics", 2500,
         "Need derivatives review before my finance exam.", 5,
         "Connected calculus to finance examples. Exactly what I needed."),
        ("zoe", "priya", "Biology", 2000,
         "Cell respiration diagrams, please.", 5,
         "Diagrams first really works. I can draw the whole pathway now."),
        ("jordan", "sofia", "Computer Science", 2800,
         "Recursion tracing help for CS homework concepts.", 4,
         "Great debugging partner. We traced three problems together."),
        ("maya", "aisha", "English", 1800,
         "Main essay draft feedback before deadlines.", 5,
         "Kind and honest. My essay sounds like me, only clearer."),
        ("ethan", "priya", "Chemistry", 2200,
         "Equilibrium problems before the midterm.", 5,
         "Equilibrium finally makes sense. Bringing my orgo questions next."),
    ]
    for student, tutor, subj, rate, msg, stars, review in bookings:
        lid = tutor_rows.get((tutor, subj))
        r = insert(U[student], "session_requests", {
            "student_id": U[student]["id"], "tutor_id": U[tutor]["id"],
            "listing_id": lid, "subject": subj, "message": msg,
            "proposed_time": (today - timedelta(days=2)).isoformat() + "T18:00:00Z",
            "duration_min": 60, "rate_cents": rate, "status": "requested"},
            "session_requests")
        if not r:
            continue
        patch(U[tutor], "session_requests", r["id"], {"status": "accepted"},
              "session_accepted")
        patch(U[tutor], "session_requests", r["id"], {"status": "completed"},
              "session_completed")
        insert(U[student], "session_ratings", {
            "session_id": r["id"], "student_id": U[student]["id"],
            "tutor_id": U[tutor]["id"], "stars": stars, "review": review},
            "session_ratings")
    # One upcoming booking, still requested.
    if not already:
        insert(U["noah"], "session_requests", {
            "student_id": U["noah"]["id"], "tutor_id": U["grace"]["id"],
        "listing_id": tutor_rows.get(("grace", "Statistics")),
        "subject": "Statistics", "message": "Econometrics basics next week?",
        "proposed_time": (today + timedelta(days=4)).isoformat() + "T16:00:00Z",
        "duration_min": 60, "rate_cents": 2000, "status": "requested"},
        "session_requests")

    # ---- marketplace requests -> completed -> ratings (earnings ledger) ----
    purchases = [] if already else [
        ("jordan", "My CHEM 1211 notes, organized by chapter", 5,
         "Notes are beautifully organized. Worth every cent."),
        ("daniel", "Calculus II integration practice pack", 5,
         "Sorted by technique — perfect for final prep."),
        ("maya", "College essay draft feedback (48h)", 5,
         "Fast, kind, specific feedback. Essay is stronger now."),
        ("noah", "Resume review for first internships", 4,
         "Honest notes, my bullet points finally show impact."),
        ("ethan", "Anatomy flashcards + lab kit supplies", 5,
         "Flashcards are excellent quality. Pickup was easy."),
    ]
    for buyer, title, stars, review in purchases:
        if title not in listing_rows:
            continue
        lid, seller, price = listing_rows[title]
        r = insert(U[buyer], "marketplace_requests", {
            "listing_id": lid, "buyer_id": U[buyer]["id"],
            "seller_id": U[seller]["id"], "listing_title": title,
            "message": "Hi! I would love this — when works for you?",
            "price_cents": price, "status": "requested"},
            "marketplace_requests")
        if not r:
            continue
        patch(U[seller], "marketplace_requests", r["id"],
              {"status": "accepted"}, "marketplace_accepted")
        patch(U[seller], "marketplace_requests", r["id"],
              {"status": "completed"}, "marketplace_completed")
        insert(U[buyer], "marketplace_ratings", {
            "request_id": r["id"], "buyer_id": U[buyer]["id"],
            "seller_id": U[seller]["id"], "stars": stars, "review": review},
            "marketplace_ratings")
    # Favorites
    for buyer, title in ([] if already else [("jordan", "Calculus I exam pack — 4 sessions"),
                         ("maya", "CS 1301 final study guide + practice set"),
                         ("zoe", "My CHEM 1211 notes, organized by chapter")]):
        if title in listing_rows:
            insert(U[buyer], "marketplace_favorites", {
                "user_id": U[buyer]["id"],
                "listing_id": listing_rows[title][0]}, "favorites")

    # ---- applications (Maya + Jordan transfer curiosity) ----
    apps = [] if already else [
        ("maya", "Georgia State University", 21, "regular", "in_progress", 7500),
        ("maya", "Kennesaw State University", 35, "rolling", "in_progress", 4000),
        ("maya", "University of Georgia", 14, "regular", "planning", 8000),
        ("maya", "Georgia Institute of Technology", 28, "regular", "planning", 8500),
    ]
    for key, college, days, rnd, status, fee in apps:
        r = insert(U[key], "applications", {
            "profile_id": U[key]["id"], "college_name": college,
            "deadline": (today + timedelta(days=days)).isoformat(),
            "round": rnd, "status": status, "fee_cents": fee,
            "notes": "Demo application tracked in ClassCircle."}, "applications")
        if r:
            for kind, title, st2 in [
                    ("essay", "Main essay draft", "drafting"),
                    ("transcript", "Transcript request", "ready"),
                    ("recommendation", "Teacher recommendation", "todo")]:
                insert(U[key], "application_components", {
                    "application_id": r["id"], "profile_id": U[key]["id"],
                    "kind": kind, "title": title, "status": st2,
                    "due_date": (today + timedelta(days=max(days - 7, 1))).isoformat()},
                    "application_components")

    # ---- past questions (own work, rights attested; owner approves) ----
    questions = [] if already else [
        ("marcus", "Mathematics", "MATH 2211", "Limits practice set with solutions",
         "Evaluate lim x->2 (x^2-4)/(x-2) and explain each step.",
         "Factor: (x-2)(x+2)/(x-2) = x+2, so the limit is 4."),
        ("priya", "Chemistry", "CHEM 1211", "Stoichiometry warm-up",
         "How many moles of water form from 2 mol H2 + 1 mol O2?",
         "2 mol water — the equation balances as 2H2 + O2 -> 2H2O."),
        ("sofia", "Computer Science", "CS 1301", "Recursion tracing practice",
         "What does f(3) return if f(n)=1 for n<=1 else n*f(n-1)?",
         "f(3)=3*2*1=6."),
        ("ethan", "Biology", "BIOL 1107", "Cell respiration check",
         "Which stage produces the most ATP, and where does it happen?",
         "Oxidative phosphorylation, on the inner mitochondrial membrane."),
    ]
    for key, subj, course, title, body, answer in questions:
        insert(U[key], "past_questions", {
            "contributor_id": U[key]["id"], "subject": subj, "course": course,
            "exam_type": "practice", "year": today.year, "title": title,
            "body": body, "answer": answer, "rights_attested": True,
            }, "past_questions")

    # ---- kudos + streak check-ins + semester/exam plans ----
    kudos = [] if already else [("grace", "jordan", "Asked great questions in the first-gen circle"),
             ("daniel", "marcus", "Calculus session made derivatives click"),
             ("maya", "aisha", "Essay feedback was kind and specific"),
             ("priya", "zoe", "Flashcard trade partner of the semester"),
             ("sofia", "liam", "Capstone advice saved my scope")]
    for a, b, msg in kudos:
        insert(U[a], "kudos", {"from_id": U[a]["id"], "to_id": U[b]["id"],
                               "context": "demo community", "message": msg},
               "kudos")
    for key in ([] if already else ["jordan", "priya", "maya", "daniel", "zoe"]):
        for d in range(5):
            insert(U[key], "study_checkins", {
                "profile_id": U[key]["id"],
                "day": (today - timedelta(days=d)).isoformat(),
                "minutes": 35 + d * 5}, "study_checkins")
    if not already:
        insert(U["jordan"], "semester_plans", {
        "profile_id": U["jordan"]["id"], "term_label": "Spring 2027",
        "courses": [{"code": "CS 1302", "title": "Principles of Computer Science II"},
                    {"code": "MATH 2211", "title": "Calculus I"}],
        "milestones": [{"title": "Midterms", "when": "March"}],
            "credits_target": 15, "gpa_goal": 3.5}, "semester_plans")
        insert(U["ethan"], "exam_plans", {
        "profile_id": U["ethan"]["id"], "subject": "Genetics",
        "exam_date": (today + timedelta(days=12)).isoformat(),
            "confidence": 3, "plan": {"daily_minutes": 45}}, "exam_plans")

    print(json.dumps({"counts": counts, "failures": failures}, indent=2))
    return 0 if not failures else 2

if __name__ == "__main__":
    sys.exit(main())
