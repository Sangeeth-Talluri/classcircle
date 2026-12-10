# ClassCircle factory rules

- Honesty: no fake functionality, no fake testimonials, sample or
  illustrative content always labeled. Payments are not live — never
  imply money moved.
- Minors safety is never weakened: no schema/policy/contact-flow
  change without the gates in docs/PRODUCT.md.
- Design tokens only for color/spacing/radius/shadow in CSS; both
  light and dark themes must work via tokens.
- Keep app.js string-concatenation style; pure logic in
  assets/js/logic.js; bounded paginated queries (docs/SCALE.md).
- Publishable Supabase key only; never commit secrets.
- Full suite must pass: `python3 -m unittest discover tests` and
  `node --test tests/`.
