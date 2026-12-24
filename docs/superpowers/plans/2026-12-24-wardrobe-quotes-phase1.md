> **Superseded on 2026-12-24.** The stack changed from Next.js to Python + HTML/CSS/TypeScript. See `README.md`.

# Wardrobe quotes, phase 1: implementation plan

**Goal:** A customer designs a wardrobe from a link, sees a live drawing and a price range, and submits; the owner reviews a costed draft, approves it and sends a link.

**Architecture:** One Next.js app. Pure modules hold the wardrobe rules and the pricing. Every change to a design goes through `applyAction`, so the phase 2 voice agent calls the same function as the buttons.

**Tech stack:** Next.js, TypeScript, zod, Postgres (`pg` when `DATABASE_URL` is set, PGlite in `.data` otherwise), vitest, Playwright.

**Spec:** `PRD.md`, with two decisions from 24.12.2026: wardrobes only; starting prices are invented by Claude and must be replaced by the carpenter.

## Global constraints

- Hebrew, RTL, designed for desktop browsers. Lengths are integer millimetres in code and centimetres on screen.
- Cost, profit and line items never reach the customer's browser.
- A binding price exists only after the owner sends it.
- Sent quotes keep their own lines, margin and VAT.

## Review focus

1. Customer approves from a stale tab after the owner changed the price: refused, page reloads the new price.
2. A price is missing from the price list: no range is shown, and sending is blocked until it is filled.
3. Customer edits after submitting: refused unless the owner or customer reopened it.
4. Contents that do not fit the section height: blocked on the server too, not only on screen.
5. Undo after typing the address: the address stays.

## Tasks

- [ ] **1. Wardrobe engine** `lib/design.ts`, `tests/design.test.ts`: `Design` schema, `applyAction(design, action)`, `geometry(design, rules)`, `findIssues(design, rules)`, `missingFields(design)`. Proves the PRD example (120 cm inside, one divider, two cells of 59.1 cm).
- [ ] **2. Pricing** `lib/pricing.ts`, `tests/pricing.test.ts`: `calcLines(design, rules, prices)`, `totals(lines, marginPct, vatPct)`, `priceRange(total, pct)`.
- [ ] **3. Storage and statuses** `lib/db.ts`, `lib/projects.ts`, `tests/projects.test.ts`: every status change is one guarded UPDATE. Review focus 1 to 4.
- [ ] **4. Owner login** `lib/auth.ts`, `tests/auth.test.ts`: signed, expiring cookie; every admin page and action checks it.
- [ ] **5. Customer screens** `app/page.tsx`, `app/p/[token]`, `components/Drawing.tsx`, `components/Configurator.tsx`.
- [ ] **6. Owner screens** `app/admin/*`, `components/QuoteEditor.tsx`: list, quote, price list, rules, QR.
- [ ] **7. End to end** `e2e/flow.spec.ts`: design, submit, approve, send, customer approval, at 1280 px wide.

## Not in this phase

Voice agent, email alerts (need an external service), server-made PDF files (the quote page prints to PDF), Excel import (there is no file to import).
