# Living demo community (v1.13.0)

Owner critique, Dec 10 2026: features felt like dummy pages. Building
pages does not make a real product — so ClassCircle now ships with a
small, clearly-labeled demo community whose activity runs through the
real tables, real auth and real RLS, plus an end-to-end proof script.

## Who they are

12 demo accounts (`demo+<name>@classcircle.example`, random passwords,
never printed or committed), all adults:

| Persona | College | Role |
|---|---|---|
| Maya Chen | Riverside High School (senior, 18) | applying student |
| Jordan Ellis | Georgia State University | freshman, CS |
| Priya Nair | Georgia State University | sophomore, chemistry/biology tutor |
| Marcus Lee | Georgia State University | junior, calculus tutor |
| Sofia Ramirez | Georgia Tech | sophomore, CS tutor |
| Ethan Brooks | University of Georgia | junior, pre-med |
| Aisha Khan | Kennesaw State University | freshman, writing coach |
| Liam O'Connor | Georgia Tech | senior, seller |
| Grace Kim | Georgia State University | senior, mentor / stats tutor |
| Noah Williams | University of Georgia | sophomore, economics |
| Zoe Carter | Kennesaw State University | junior, nursing |
| Daniel Park | Georgia State University | sophomore, finance |

## What they have done (real rows, real flows)

- 6 tutor listings; 7 session requests, 6 completed with ratings
- 14 marketplace listings across Learn/Services/Stuff/Free; 5 completed
  requests with ratings (earnings-ledger entries); 4 wanted posts,
  2 seller responses; 3 favorites
- 4 circles, 11 memberships, 10 posts (wins/questions/resources)
- 6 help-board asks/offers; 6 accepted buddy pairs with healthy chat
  threads; 4 accepted study sessions
- Maya's 4 applications with essay/transcript/recommendation checklists
- 4 approved past questions (own work, rights attested)
- Kudos, 5-day study streaks, a semester plan and an exam plan
- Academic Hub records for Jordan (college) and Maya (high school):
  assignments/homework + a group project each, weekly timetables,
  grades, attendance marks and syllabus topics
  (`tools/seed-academic-demo.sql`, relative dates, re-runnable)

## Honesty rules

- `profiles.is_demo` is set only by owner/service SQL — no insert or
  update grant for users, so nobody can badge or unbadge themselves.
- The UI shows a **Demo member** badge on buddies, tutors, marketplace
  listings, circle posts, help posts and seller storefronts.
- Demo ratings come from real completed demo sessions and are labeled
  demo; they are never presented as real-student reviews.
- The public tour (`#/tour`) explains the demo community and shows
  live counts from `demo_community_stats()` (aggregate only).
- As real pilot students join, demo members are retired/purged.

## Reproduce / prove

```bash
python3 tools/seed-demo-community.py   # creates accounts + activity
# then flag them (owner SQL):
#   update profiles set is_demo=true where id in
#     (select id from auth.users where email like 'demo+%@classcircle.example');
#   update profiles set verified_student=true where is_demo and role in ('tutor','mentor');
python3 tools/e2e-demo-proof.py        # 15 checks: auth, search, tutor
                                       # flow, listing, circle, chat, RLS
```

The seed script keeps generated passwords only in
`/tmp/classcircle-demo-creds.json` (mode 600) for the proof run.
Delete that file after proving; demo accounts then have unknown
passwords and can only be purged, which is the safe end state.

## Purge (owner)

One statement removes every demo account and, by cascade, all their
profiles, listings, requests, posts, messages and ratings:

```sql
delete from auth.users
where email like 'demo+%@classcircle.example';
```

Verify first with `select count(*) from profiles where is_demo;`
(12 at seed time). Circles created by demo members cascade-delete
with their creator profile; sample circles are unaffected.

## Personas in the demo (v1.14)

The demo community already spans the personas: Maya (HS senior)
sees the Apply journey; Jordan (GSU freshman) and the other
college members do not — no Apply/Colleges in nav, no essay
deadlines on the dashboard. Priya (tutor) and Grace (mentor) lead
with earnings and requests. See docs/PERSONAS.md; locked by
tests/test_v114_personas.mjs with demo-shaped profiles.

## Discovery demo rows (v1.24)

`tools/seed-discovery-demo.sql` gives Maya (HS) and Jordan
(college) saved interest-quiz results and roadmap checklists at
different stages, so `#/discover` can be seen working end to end.

## Books demo rows (v1.25)

`tools/seed-books-demo.sql` gives Maya (HS) and Jordan (college)
shelves (wishlist/reading/done), reading lists, shared original
notes with helpful/save signals and shelf-checked reviews, plus
labeled sample rows and cached Open Library metadata, so
`#/books` can be seen working end to end.

## Career demo rows (v1.26)

`tools/seed-career-demo.sql` gives Liam (college senior) a
public/private portfolio, internship pipeline, mock practice,
LinkedIn progress and certification tracking; Grace (mentor) an
opt-in alumni listing + mentorship offer; Maya (HS senior) one
private exploration portfolio item; plus labeled sample
portfolio/alumni rows, so `#/career` can be seen working end to
end. No demo row is a real job listing or referral.
