---
id: session-reminders
title: Session and deadline reminders
areas: [sessions, retention, backend]
acceptance: "Accepted sessions and application deadlines produce reminders (in-app first, email when SMTP lands) via scheduled backend job; no reminder sent twice; opt-out respected; minors' reminders follow guardian rules."
---

# Session and deadline reminders

Reminders drive pilot retention. Build on pg_cron + Edge Function or queue table (never a laptop cron), idempotency keys per (user, event, offset).

## Scale note (100k test, docs/SCALE.md)

Queue table indexed by (send_at, status); batch sends; at 100k users ~10-50k reminders/day is one indexed scan per run. Email volume drives SMTP tier.
