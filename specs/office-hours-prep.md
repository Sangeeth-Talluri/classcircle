---
id: office-hours-prep
title: Office-Hours Prep — the script nobody taught you
areas: [learn, office-hours]
acceptance:
  - Pure logic builds a prep sheet for six purposes (stuck, grade, plan, research, letter, introduce): opener, questions, what to bring, etiquette, checklist, follow-up thank-you
  - One calm page at #/office-hours under the Learn door; Ask routes office-hours questions there
  - Saved sheets stay on the device only, bounded to 20; nothing is sent to any teacher
  - Full test suite passes
---

# Office-Hours Prep

## What
A student picks why they are going to office hours, adds the course
or teacher and where they are stuck, and gets a concrete prep
sheet: words to open with, questions worth asking, what to bring,
etiquette, a before-you-knock checklist, and a same-day thank-you.

## Why
Office hours are relationship-gated and opaque to first-generation
students: nobody teaches the script, so the students who most need
help skip the room. A ready script lowers the first-visit barrier
without faking anything — the student still does the talking.

## How we know
Logic tests cover every purpose, unknown-purpose fallback, input
caps, validation, door/nav/Ask routing; the full suite passes and
the live page serves the new version.

## Scale note (100k test)
No backend, no queries, no realtime: pure client logic plus a
bounded local list (max 20 sheets on the student's own device).
Nothing to paginate, index, or leak; minors safety is untouched —
no contact feature, no stranger messaging, no data leaves the
device.
