# Tutors & Mentors — complete (v1.22.0, pillar 5)

One place to find help and to teach: directory, real open slots,
booking, group sessions, verified credentials, honest pricing.
Peer mentorship matching shipped in v1.21 (docs/COMMUNITY.md);
Ask a Senior lives on the same surface.

## Availability calendar

Tutors set weekly windows (weekday + from/to, timezone label) on
Teach & earn (`#/earn`) and exception days: **unavailable**
(all day or part-day) or **extra hours**. Students see the next
14 days of open slots on each tutor card ("Next open slot") and
in the booking dialog. Slots are computed by `openSlots` in
logic.js: weekly windows minus unavailable exceptions, plus
extra hours, minus overlapping requested/confirmed bookings,
stepped by the chosen session length (30/60/90). Overlapping
weekly windows for one tutor are refused by a database trigger.
A tutor with no windows can still receive a preferred-time
request — the UI says so plainly.

## Booking flow

Pick a slot → request (subject, message, optional bundle pack) →
tutor confirms or declines. Confirming a slot booking requires a
real meeting place: the tutor pastes their own **https meeting
link** (ClassCircle has no built-in video and never fakes one)
or names a **campus public place** ("Library, main floor").
Confirming declines other pending requests for an overlapping
time, and the database refuses double-booked confirmed sessions.

Cancel/reschedule rules (UI and DB guard trigger agree):
either party can cancel a requested/confirmed session;
cancelling a confirmed session inside 2 hours is recorded as a
late cancel. Rescheduling needs 12 hours notice, at most twice;
a student moving a confirmed session sends it back to
"requested" for the tutor to reconfirm. Only the tutor marks a
session completed, and not before it starts. Reminders for
upcoming sessions, group sessions and unrated completed
sessions appear in the in-app reminder center (Focus) — nothing
is emailed or pushed yet, and the UI says so.

## Group tutoring

A tutor creates a group session (subject, topic, start,
duration, 2–30 seats, price per seat, meeting link or campus
place). Students reserve seats; **capacity is enforced in the
database** under a row lock, `seats_taken` is
trigger-maintained, and each join snapshots the seat price into
the ledger. The meeting link is shown to seat holders and the
tutor; everyone else sees that it is shared on reserving.

## Session history

My sessions (on `#/tutors` and `#/earn`) splits upcoming and
history for both student and tutor: status, place/link, cancel
and reschedule actions, tutor/student notes after completion,
and a rating prompt for the student. Ratings still come only
from completed sessions, exactly once.

## Credential verification

Tutors submit qualification + institution (+ subject area,
optional supporting document) on Teach & earn. Documents go to
the **private `tutor-credentials` storage bucket** under the
tutor's own folder (10 MB, PDF/image/text/Word); only the tutor
and the owner reviewer can open them, via 5-minute signed
links. The owner review queue is in Pilot admin (`#/admin`):
approve or reject with a note. The **Verified credentials**
badge is trigger-maintained from an approved row — clients
cannot write it, and resubmitting sends a tutor back to review.
Everyone else is labeled honestly: "Credentials not verified
yet" (or, for the tutor themselves, review pending / not
approved yet). The old blanket "Verification pending" label is
gone.

## Pricing, packages, ledger honesty

Tutors set an hourly rate and optional bundle packs (2–20
sessions); cards show the per-session price and saving.
Published commission: **10% Free / 5% Pro** (tutors keep 90% /
95%), shown next to every price. The earnings ledger combines
completed 1:1 sessions and completed group seats, with booked
value pending. **No money moves today** — amounts are tracked
until Stripe Connect payments launch, and booking never asks
for a card. Nobody can buy a better rating or ranking.

## Safety rules (database-enforced)

- **Minors cannot tutor**: creating listings, availability,
  packages, group sessions or a verification submission, and
  being booked, all require a non-minor profile.
- A minor student booking a session or a group seat needs
  guardian consent on record (same gate as buddy requests).
- Meeting links are https only; campus labels are public-place
  labels, moderation-checked, no contact details.
- No anon access to availability, bookings, groups, packages or
  verifications. The only new public fact is the boolean
  verified badge on tutor listings.
- Demo members are badged everywhere, including the approved
  demo credential — it demonstrates the badge, it is not a real
  person's qualification.

## Still missing (named, not faked)

Payments live (Stripe Connect + Vercel Pro gates), built-in
video (tutor link today), background checks, and email/push
reminder delivery.
