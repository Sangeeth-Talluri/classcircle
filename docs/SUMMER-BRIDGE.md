# Summer Bridge (v1.35.0)

Route: `#/summer-bridge`, under the Explore door (behind the
curated disclosure). Ask Class Circle routes "summer bridge /
deposited / move-in / melt" questions here.

A student who has deposited enters the college name, the start
date or weeks left, three flags (first in family to go to
college, international student, living at home), and where
financial aid stands. Pure logic (`summerBridgePlan` in
`assets/js/logic.js`) returns one phased checklist:

- **Now** — student portal and college email, aid verification
  (worded for not started / unsure / pending / verified), holds;
  plus visa and arrival documents for international students and
  the first-generation support office for first-gen students.
- **Next** — housing and meal plan (or commute and meal decision
  when living at home), orientation sign-up, placement and
  advising, health and immunization records, final transcript.
- **Before move-in** (Before classes start when living at home)
  — first bill and payment path, move-in slot (or a trial
  commute), student ID card, and a pre-arrival hello in a circle
  the student already belongs to.
- **First week** — walk to classrooms, advisor hello, one
  existing circle or buddy match, recheck holds and billing,
  sleep and study routine.

Every item says why it matters and what done looks like. The
nudge changes with weeks-to-start: early (8+ weeks) one item a
week; steady (4–7) about two a week; close (1–3) holds, aid, and
billing first; starting now leads with the first-week list.

Honesty and safety: no model, no guarantee (the sheet says so —
the college's portal and letters are the source of truth for
deadlines, amounts, and requirements), nothing invented about
the named college, nothing sent anywhere. Belonging steps link
only to the existing buddies and circles surfaces with their
mutual-accept and minors gates unchanged — this page adds no
new contact surface, and roommate steps belong to the college's
own housing portal. Saved plans live only on the student's
device (`cc-summer-bridge-plans`, bounded to 20) and can be
deleted on the page.

Scale: no backend, no queries — the 100k test is trivially
passed.
