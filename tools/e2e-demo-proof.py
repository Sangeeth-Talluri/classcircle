#!/usr/bin/env python3
"""End-to-end proof with demo accounts (v1.13.0): real auth, real RLS.
Sign in, search GSU math, request a tutor, accept, complete, rate,
post + remove a listing, join a circle, send a buddy chat message,
and verify anonymous boundaries. Needs /tmp/classcircle-demo-creds.json
from tools/seed-demo-community.py. Prints PASS/FAIL per step."""
import json, os, re, sys, urllib.parse, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = open(os.path.join(ROOT, "assets/js/config.js")).read()
URL = re.search(r'supabaseUrl:\s*"([^"]+)"', cfg).group(1)
KEY = re.search(r'supabaseAnonKey:\s*"([^"]+)"', cfg).group(1)
creds = json.load(open("/tmp/classcircle-demo-creds.json"))
results = []

def call(method, path, token=None, body=None, prefer=None):
    req = urllib.request.Request(URL + path, method=method)
    req.add_header("apikey", KEY)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    if prefer:
        req.add_header("Prefer", prefer)
    try:
        with urllib.request.urlopen(
                req, data=json.dumps(body).encode() if body else None,
                timeout=30) as r:
            raw = r.read().decode()
            return r.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, raw

def check(name, ok, detail=""):
    results.append((name, ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))

def signin(key):
    st, res = call("POST", "/auth/v1/token?grant_type=password",
                   body={"email": creds[key]["email"],
                         "password": creds[key]["password"]})
    assert st == 200, (key, st, res)
    return {"id": res["user"]["id"], "token": res["access_token"]}

jordan, marcus, daniel = signin("jordan"), signin("marcus"), signin("daniel")
check("sign in as demo student/tutor/seller", True)

# Search: GSU math marketplace listings visible to a signed-in student.
q = urllib.parse.quote("*Georgia State*")
st, rows = call("GET", f"/rest/v1/marketplace_listings?select=id,title,subject,college"
                       f"&college=ilike.{q}&subject=eq.Mathematics&active=eq.true",
                jordan["token"])
check("search GSU + Mathematics finds listings", st == 200 and len(rows) >= 2,
      f"{len(rows) if isinstance(rows, list) else rows} listings")

# Tutor flow: request -> accept -> complete -> rate.
st, tutors = call("GET", "/rest/v1/tutor_listings?select=id,subject,profile_id"
                         "&subject=eq.Mathematics&active=eq.true", jordan["token"])
listing = next((t for t in tutors if t["profile_id"] == marcus["id"]), None)
check("demo math tutor listing visible (verified + labeled)", listing is not None)
st, req = call("POST", "/rest/v1/session_requests?select=id", jordan["token"], {
    "student_id": jordan["id"], "tutor_id": marcus["id"],
    "listing_id": listing["id"], "subject": "Mathematics",
    "message": "E2E proof session: derivatives review.",
    "duration_min": 60, "rate_cents": 2500, "status": "requested"},
    "return=representation")
sid = req[0]["id"] if st == 201 else None
check("student requests tutor session", sid is not None, f"HTTP {st}")
for status in ("accepted", "completed"):
    st, _ = call("PATCH", f"/rest/v1/session_requests?id=eq.{sid}",
                 marcus["token"], {"status": status}, "return=minimal")
    check(f"tutor marks session {status}", st in (200, 204))
st, _ = call("POST", "/rest/v1/session_ratings?select=id", jordan["token"], {
    "session_id": sid, "student_id": jordan["id"], "tutor_id": marcus["id"],
    "stars": 5, "review": "E2E proof rating (demo member)."},
    "return=representation")
check("student rates completed session", st == 201)

# Marketplace: post a listing, then remove it (proves write path).
st, lst = call("POST", "/rest/v1/marketplace_listings?select=id", daniel["token"], {
    "seller_id": daniel["id"], "display_name": "Daniel Park",
    "college": "Georgia State University", "subject": "Finance",
    "title": "E2E proof listing (removed after test)",
    "description": "Temporary listing proving the sell flow works.",
    "listing_type": "notes", "price_cents": 500, "format": "online",
    "active": True, "own_work_attested": True, "integrity_attested": True},
    "return=representation")
lid = lst[0]["id"] if st == 201 else None
check("seller posts marketplace listing", lid is not None)
st, _ = call("DELETE", f"/rest/v1/marketplace_listings?id=eq.{lid}",
             daniel["token"])
check("seller removes own listing", st in (200, 204))

# Circle join + buddy chat.
st, circles = call("GET", "/rest/v1/circles?select=id,slug&slug=eq.gsu-first-gen-circle",
                   jordan["token"])
cid = circles[0]["id"]
st, _ = call("POST", "/rest/v1/circle_members", daniel["token"],
             {"circle_id": cid, "profile_id": daniel["id"], "role": "member"},
             "return=minimal")
check("join a circle (already-member also ok)", st in (200, 201, 204, 409))
st, reqs = call("GET", f"/rest/v1/buddy_requests?select=id&from_profile=eq.{jordan['id']}"
                       f"&to_profile=eq.{daniel['id']}&status=eq.accepted",
                jordan["token"])
rid = reqs[0]["id"]
st, _ = call("POST", "/rest/v1/buddy_messages?select=id", jordan["token"], {
    "request_id": rid, "sender_id": jordan["id"],
    "recipient_id": daniel["id"], "kind": "text",
    "body": "E2E proof: healthy buddy chat works. See you Thursday!"},
    "return=representation")
check("accepted buddies can chat", st == 201)
st, msgs = call("GET", f"/rest/v1/buddy_messages?select=id,body&request_id=eq.{rid}",
                daniel["token"])
check("buddy reads the chat thread", st == 200 and len(msgs) >= 4,
      f"{len(msgs) if isinstance(msgs, list) else msgs} messages")

# Demo labeling + anon boundaries.
st, profs = call("GET", "/rest/v1/profiles?select=display_name,is_demo&is_demo=eq.true")
check("anon sees demo flag for badging", st == 200 and len(profs) == 12,
      f"{len(profs) if isinstance(profs, list) else profs} demo profiles")
st, _ = call("GET", "/rest/v1/buddy_messages?select=id")
check("anon cannot read buddy chat", st in (401, 403), f"HTTP {st}")
st, stats = call("POST", "/rest/v1/rpc/demo_community_stats", body={})
check("public demo stats RPC", st == 200 and stats and stats[0]["demo_members"] == 12,
      str(stats[0]) if stats else str(st))

failed = [n for n, ok in results if not ok]
print(f"\n{len(results) - len(failed)}/{len(results)} E2E checks passed")
sys.exit(1 if failed else 0)
