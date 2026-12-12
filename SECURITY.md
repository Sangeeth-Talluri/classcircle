# Security policy

ClassCircle serves students, including minors. A security report here
is not just about code — it is about young people's safety and private
records. We treat it that way, and we ask you to report responsibly.

## Reporting a vulnerability

**Do not open a public issue for a security or minors-safety problem.**

Report privately through GitHub's private vulnerability reporting for
this repository: go to the repository's **Security** tab and choose
**"Report a vulnerability"**. That opens a private advisory visible
only to you and the maintainers.

Please include:

- What you found and where (route, file, or endpoint — for example
  `#/buddies`, `api/ai.js`, or a migration in `supabase/migrations/`)
- Steps to reproduce, using your own test accounts only
- What an attacker could reach or do, and who would be affected
- Any suggested fix, if you have one

**Never include real secrets or real student data in a report** — no
API keys, tokens, passwords, private messages, journal entries, or
documents, yours or anyone else's. Describe the shape of the problem,
not the contents it exposed. If you accidentally obtained another
student's private data, stop, do not copy or share it, delete any local
copies, and tell us in the report that it happened.

## Minors safety is the top priority

Reports in these classes jump the queue and are treated as critical:

- Any way for an adult to message, contact, or locate a minor outside
  the mutual-accept, guardian-consent, verified-counterpart gates
- Any bypass of adults-only surfaces (roommate/accommodation discovery)
  by a minor account, or of age/consent checks generally
- Exposure of a minor's profile, location, school, schedule, messages,
  journal, or documents to anyone who should not see them
- Moderation bypasses: content that should be held for review, reported,
  or auto-hidden reaching other students, especially minors

If you believe a student is in immediate danger, contact local
emergency services first. In the US: 988 Suicide and Crisis Lifeline,
or Crisis Text Line (text HOME to 741741).

## What counts as a vulnerability

In scope, among other things:

- Row Level Security bypasses — reading or writing another student's
  private records (journal, documents, grades, messages, applications)
- Authentication or session flaws, including in the Circle AI endpoint
  (`api/ai.js`), which must require a valid Supabase user JWT
- Plan-limit or payment-ledger manipulation (for example, altering
  commission or earnings records)
- Stored or reflected XSS, injection, or unsafe file handling
- Exposure of server-side secrets (`service_role` key, `GEMINI_API_KEY`)
  in the browser, repo, responses, or logs

Out of scope:

- The Supabase anon (publishable) key in `assets/js/config.js` — it is
  public by design; Row Level Security is the protection. Report the
  RLS hole, not the key.
- Labeled demo accounts and demo content ([docs/DEMO.md](docs/DEMO.md))
- Estimates labeled as estimates, or curated data with official links
- Reports requiring a victim's own credentials, device, or physical
  access, unless they also break a minors-safety gate
- Denial of service by volume against free-tier infrastructure;
  rate-limit bypasses on the AI endpoint are in scope

## Rules for testing

- Test only with accounts you created. Never access, modify, or
  download another student's real data to prove a point — a proof with
  your own two accounts is enough.
- Do not degrade the live service for students, and do not test
  against minors' accounts under any circumstances.
- Give us a reasonable chance to fix before disclosing publicly. We
  will credit you in the advisory if you would like.

## What to expect from us

- Acknowledgement of your report through the private advisory thread
- A severity assessment, with minors-safety issues handled first
- A fix prioritized by impact, and a note in the changelog once it ships
  (without details that would endanger students before they update)

There is no bug bounty at this stage — ClassCircle is a pilot-stage,
open-source project — but good-faith reports are genuinely appreciated
and credited.

## Supported versions

Only the current deployed version at
https://classcircle-ten.vercel.app and the `main` branch of this
repository are supported. Please verify a finding against `main` before
reporting.
