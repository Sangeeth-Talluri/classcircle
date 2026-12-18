# Money Companion (v1.38.0)

Route: `#/money-companion`, under the Learn door (behind the
curated disclosure). Ask Class Circle routes "budget / meal
plan / student loan / safe to spend" questions here.

A student enters money in (monthly job and family support, an
optional per-term aid refund spread over the months left),
fixed costs (rent, phone, transport, subscriptions), variable
spending categories (groceries, eating out, fun, other), how
many months and weeks are left in the term, and current
savings. Pure logic (`moneyCompanionPlan` in
`assets/js/logic.js`) returns:

- **Weekly safe-to-spend** — what is left for flexible
  spending each week after fixed costs, beside what the
  current plan actually spends and the leftover or overshoot.
- **The month, plainly** — money in, fixed costs, flexible
  spending, and the monthly surplus or deficit.
- **End-of-term projection** — current savings plus the
  monthly pace over the months left; when spending beats
  income, how many months savings cover the shortfall.
- **Emergency cushion** — progress toward a $500 starter
  goal, percent, amount remaining, and months-to-goal at
  the current surplus. Honest framing, no shame: whatever
  is saved now is the start.
- **Meal plan vs groceries** (optional) — term cost of each
  from the student's own entered numbers, with the honest
  note that time, kitchen access, and food actually eaten
  count too.
- **Loan payoff estimate** (optional) — months to clear the
  entered balance at the entered rate and payment, total
  interest, and the payment-too-low case where the payment
  does not cover monthly interest and the balance never
  falls. Standard amortization math, labelled an estimate,
  not financial advice.
- **Basic-needs help** — generic guidance and questions to
  ask about a campus food pantry, emergency grants, and the
  financial aid office. ClassCircle has no verified campus
  resource directory, so none is claimed and no
  campus-specific resources are invented.
- **Warnings with concrete levers** — when spending beats
  income, the exact monthly cut that balances the month,
  the biggest flexible category to start with, or the
  income side of the same line. Never moralizing.

Honesty and safety: every number is the student's own, typed
by them and computed on their device. Nothing recommends a
product, account, or card; there are no affiliate links, no
pay-to-rank, and no charges. No new contact surface, nothing
is sold to anyone, minors safety untouched. Saved plans live
only on the student's device (`cc-money-companion-plans`,
bounded to 20) and can be deleted on the page.

Hand-built release; spec in `specs/money-companion.md` (osf
spec gate validated via `osf validate` + `osf add`, item
registered; no model run).

Scale: no backend, no queries — the 100k test is trivially
passed.
