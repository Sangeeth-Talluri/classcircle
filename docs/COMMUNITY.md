# People & Community extras — v1.21.0

Pillar 4 (docs/VISION.md) at `#/community` (Circle door +
sidebar, every persona). Five tabs, one healthy-community rule
set. Belonging and safety are never paywalled.

## Class activity feed

A read model, not a new table: member circle posts (posts,
questions, resources, wins), open help requests, new marketplace
listings, upcoming events and recent Q&A, merged newest-first
with relevance to your circles, college and subjects
(`buildActivityFeed` in logic.js). Filters: All / Posts & wins /
Questions / Resources / Help board / Events / New listings.
Bounded pagination (20/page, Older/Newer). Each source keeps its
own RLS — the feed can never show a post from a circle you are
not in. Blocked authors never appear; content auto-hides at 3
distinct reports (posts, help, listings, events, Q&A — help
reports shipped in this release). Report and Block author are on
every feed card.

## Campus events board

Create/browse study sessions, workshops, club, career and social
events scoped to your college, one of your circles, or the whole
community. RSVP (going/interested/cancelled) with capacity as a
database fact — a trigger locks the event row and refuses RSVPs
beyond capacity; `rsvp_count` is trigger-maintained. Attendee
lists are not public: you see your own RSVPs, the creator sees
theirs, everyone else sees the count.

Safety: locations are public-place labels ("Library, main
floor") or an https online link only — there is no private/home
location kind. A minor needs guardian consent on record to
create or RSVP, and a minor-created event may carry only a
coarse public location (no room numbers or street addresses,
trigger-enforced). Report + auto-hide at 3. Blocked creators'
events cannot be RSVPed.

## Peer mentorship matching

Structured senior-to-junior matching: same college first, then
same major, shared subjects and goal topics, with reasons shown
— never a hidden person score. Mentors must be verified,
non-minor students (database gate). A mentee request carries a
goal and focus area; nothing opens until the mentor accepts
(only the mentor can accept/decline; either side can end;
capacity counts accepted mentees). Inside an accepted
mentorship, the pair shares goals and weekly check-ins, visible
only to the pair, moderation-flagged text refused. Blocks and
the minors gate (guardian consent for a minor mentee) apply to
every request — no unsolicited adult-to-minor contact can start
here.

## Find someone studying now

Opt-in presence by subject/course ("Studying Calculus
(MATH 1113) now, for about an hour"), default off, time-boxed
to 4 hours, coarse bucket only — no location column exists, no
exact start is exposed. Optional study-room link (join the
circle room) and session proposals that the recipient accepts
or declines. Proposals reuse the contact rules: recipient must
be studying now, no block either way, minors gate in both
directions (guardian consent + verified counterpart). A minor's
presence is visible only to verified students and only with
guardian consent — never publicly. Turning presence off hides
the row immediately.

## Subject Q&A

Ask by subject/course, answer with the method, asker marks the
accepted answer (question becomes solved; accepted answer sorts
first). Helpful votes rate an answer, never a person — one per
student per answer, never on your own. Search across title,
body, subject and course; subject filter. Report + auto-hide at
3 for questions and answers; blocks stop answers; minors need
guardian consent to ask or answer. Completed assignments and
exam answers do not belong — the UI says so and moderation
applies.

## Scale & honest limits

Migration 21: 13 tables, RLS on, no anon grants, column grants
(moderation counters and safety flags are never
client-writable), indexes on college/circle/subject + time
orderings, bounded lists everywhere (<=100/page), no realtime.
Still missing, named in VISION: subject communities at scale
and group messaging. Demo seed
(`tools/seed-community-demo.sql`): badged demo members host
events, Grace mentors Jordan with goals/check-ins, Jordan and
Daniel are studying now (presence expires in 2 hours — re-run
the seed to refresh), and a solved calculus Q&A.
