---
id: money-companion
title: Money Companion — a calm, local-only semester money planner
areas: [learn, money-companion, money]
acceptance:
  - Pure logic turns student-typed numbers (monthly job/family income, per-term aid refund, fixed costs, variable categories, months/weeks left, current savings) into a weekly safe-to-spend number, monthly surplus or deficit, and an end-of-term projection
  - Emergency cushion progress toward a $500 starter goal with honest, no-shame framing and months-to-goal at the current surplus
  - Optional meal-plan vs groceries comparison computed only from the student's own entered costs
  - Optional loan payoff estimate (months, total interest) from the student's own balance, rate, and payment, including the payment-too-low case where the balance never falls; labelled an estimate, not financial advice
  - Deficit warnings carry concrete levers (cut variable spending by the deficit amount, largest category first) — never moralizing, never product recommendations, no affiliate anything, no charges
  - Basic-needs help is generic guidance and questions to ask (campus food pantry, emergency grant, financial aid office) — no invented campus-specific resources and no fake directory
  - "One calm page at #/money-companion under the Learn door behind the curated disclosure; Ask routes money / budget / meal plan / loan questions there"
  - Saved plans stay on the device only, bounded to 20, deletable; no backend, no payments, no contact surface, minors safety untouched
  - Full test suite passes
---

# Money Companion

## What the change does

A student enters money in (monthly job and family support, an
optional per-term aid refund spread over the months left),
fixed costs (rent, phone, transport, subscriptions), variable
spending categories (groceries, eating out, fun, other), how
many months and weeks are left in the term, and current
savings. Pure logic (`moneyCompanionPlan` in
`assets/js/logic.js`) returns a weekly safe-to-spend number
for flexible spending, the monthly surplus or deficit, an
end-of-term projection, emergency-cushion progress toward a
$500 starter goal, and — only when the student enters them —
a meal-plan vs groceries comparison and a loan payoff
estimate, both from the student's own numbers. A basic-needs
section gives generic guidance and questions to ask at the
campus food pantry, emergency-grant desk, and financial aid
office.

## Why

Money is the quiet stress under student life: aid refunds
arrive once a term, rent is monthly, and small weekly
overspends compound into an empty account before finals. One
calm sheet that turns the student's own numbers into a weekly
number they can actually hold in their head — with honest
warnings and concrete levers, never shame and never a product
pitch — protects both the budget and the student.

## How we will know it works

Logic tests cover weekly safe-to-spend math, surplus and
deficit months with concrete cut levers, end-of-term
projection and savings-runway when spending beats income,
cushion progress (below, at, and above the $500 starter goal,
months-to-goal), meal-plan comparison both ways and tied,
loan amortization (zero interest, with interest, and the
payment-too-low never-pays-off case), per-field validation
and bounds, basic-needs guidance with no invented resources,
honest-note wording (estimate, not financial advice, no
products recommended), door/nav/Ask routing without stealing
neighbour questions (scholarships and aid comparison stay
where they were), and the local-only saved list bounded to
20. The full suite passes and the live page serves the new
version.

## What it must not break

No fake functionality and no invented data: every number is
the student's own, and the basic-needs section is guidance
plus questions to ask — ClassCircle has no verified campus
resource directory, so none is claimed. No product
recommendations, no affiliate links, no pay-to-rank, no
charges, no moralizing language about spending. Loan and
projection figures are labelled estimates from entered
numbers, not financial advice. No backend writes, no new
contact surface, minors safety untouched, safety and
belonging never paywalled, decluttered design (one calm page
behind the Learn door disclosure).

## Scale note (100k test)

No backend, no queries, no realtime: pure client logic plus a
bounded local list (max 20 plans on the student's own device).
No new table, index, or policy; nothing to paginate, cache, or
leak. Minors safety is untouched — no contact feature, no
stranger messaging, no data leaves the device. At 100,000
users this feature costs exactly what it costs for one.
