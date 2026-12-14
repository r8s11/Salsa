# Positioning copy experiment: one use case, three promises

Standalone landing-copy variants for the homepage use case ("find a night to attend this week"), all pointing at the same destination (the site's own city calendar, `/calendar`). Preview only: the homepage copy is not changed here. Facts behind each claim come from `PRODUCT.md` and the shipped features.

## The use case and the facts available

A visitor wants one night this week and needs to trust what they see. Grounded facts: approved listings only, events grouped by city, a selected city remembered on the device, price shown only as recorded (never guessed), and a calendar with week/list/card views.

## Three variants (distinct promises, same destination)

| # | Promise | Full copy | Why it is grounded |
| --- | --- | --- | --- |
| A | Honest listings | "Salsa and bachata nights in your city, each one checked before it is listed. See the calendar." | Community submissions are reviewed before publication (`PRODUCT.md`). |
| B | Everything in one place | "Socials, classes and live music across the city in one calendar, with the price shown only when the host states it. See the calendar." | Multi-type listings and the recorded-price rule (session 359). |
| C | Your city, remembered | "Pick your city once. Your salsa and bachata nights come back to you next visit. See the calendar." | The explicit city choice is stored on-device (session 357). |

Each stops at "See the calendar" with the same link. None says "best", "#1", "most" or names a ranking: there is no measured superiority to claim.

## Preview

A static HTML preview of the three variants, each with its identical destination link, is at `docs/operations/positioning-copy-preview.html`. It is a preview only, not wired to the app, and it reads no data.

## Comprehension test plan

- Ask consenting visitors (not the team) to read one variant each in balanced order and answer, without coaching: (1) what would you find if you clicked? (2) does it promise anything about the nights themselves (price, quality, availability)? (3) would you trust it more or less than the other two you saw?
- Record themes and a denominator per variant; never store names, emails or handles.
- Success signal: the visitor can say what the link leads to and does not believe prices or availability are guaranteed.
- Guardrail: a variant that makes anyone expect a price or a guaranteed night is retired.
- Small sample, so a result is a direction for the next test, not proof.
