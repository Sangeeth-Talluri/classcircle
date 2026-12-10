# ClassCircle 100-User Campus Pilot Playbook

Goal: **100 test users from one college**, activated and giving feedback,
before any wider launch or charging.

## The offer to students

"ClassCircle at [Your College]" — study buddies in your actual classes,
tutors from your own campus (who keep 90%), application/exam deadlines
under control. Free, no ads, founding-member status for the first 100.

Shareable links:

- Pilot landing: `https://classcircle-ten.vercel.app/#/pilot`
  (short enough for posters + QR codes; point a QR generator at it)
- Personal invite: every member's dashboard/profile has a copyable
  invite link (`#/join/<code>`); signups through it are counted on
  their dashboard ("N friends joined from your link").

## Recruiting (week 0–1)

1. **Class groups first.** Pick 3–5 large lecture classes (intro bio,
   calculus, psych). Ask the group-chat admin / a friendly TA to post
   the pilot link with one line: "study-buddy matching for our class."
2. **Dorms & clubs.** RA / club presidents: poster with QR to `#/pilot`
   in common areas (with permission). Clubs with tutoring culture
   (pre-med, engineering societies) seed the tutor side.
3. **Seed tutors before students.** Recruit 10–15 tutors first
   (honor societies, TAs, strong juniors/seniors). An empty tutor page
   kills activation; a seeded one sells the product.
4. **Invite mechanics do the rest.** Every signup gets an invite link;
   nudge "bring your study group" on the dashboard. Target: ≥30% of
   signups arrive via invite links by week 2.

## What to watch (owner admin view: `#/admin`)

Signups total and by college, buddy requests, active tutor listings,
session requests, feedback count. Check daily in week 1.

## Success metrics

- **Activation** = profile created + 1 request sent (buddy or session)
  or 1 tutor listing published. Target: ≥40% of signups activate
  within 48 hours.
- **Retention** = week-2 return (any login in days 8–14).
  Target: ≥30% of activated users.
- **Liquidity** = buddy/session requests that get a response.
  Target: ≥50% answered; median first response < 24h.
- **Tutor supply** = ≥10 active listings across ≥5 subjects by day 7.
- **Feedback** = ≥20 items in week 1; every bug acknowledged same day.

## Week-1 rhythm

- Day 1–2: seed tutors, post in class groups, watch signup → onboarding
  drop-off (admin counts + feedback).
- Day 3–4: personally nudge activated-but-quiet users via campus
  channels (not spam): "3 new tutors in calculus joined."
- Day 5–7: read all feedback, ship the top 2 fixes, post a changelog
  note in the class groups ("you asked, we fixed").
- End of week 1: decide — expand to a second college, or fix activation
  first. Do not scale a leaky bucket.

## Feedback loop

Feedback button on every page → `feedback` table (owner reads in the
Supabase dashboard). Categories: bug / idea / praise / other.
Reply personally to the first 20 — pilot users who feel heard recruit
the next 100.

## Guardrails during pilot

- Minors: private profiles, guardian-consent gate, no open messaging —
  unchanged at any scale.
- No payments until Stripe Connect + Vercel Pro + verification are in
  place (see DEPLOY.md). Earnings shown are tracked, not paid.
- Supabase free tier pauses after ~1 week idle — daily pilot traffic
  prevents it; see keep-alive note in DEPLOY.md.
