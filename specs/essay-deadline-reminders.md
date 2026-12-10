---
id: essay-deadline-reminders
title: Essay and deadline reminders via calendar export
areas: [tracker, exams]
acceptance: "Tracker and exam planner can export an .ics calendar file with deadline events and 7-day/2-day reminders; export works offline; tests validate ICS structure and dates."
---

# Essay and deadline reminders via calendar export

## What the change does
Deadline anxiety is the top admissions stressor. Without accounts or push
infrastructure, generate a standards-based .ics file students import into
the calendar they already use, with reminder alarms at 7 days and 2 days.

## How we will know it works
ICS output parses in tests (event count, dates, alarms); download works
from file:// and Pages.
