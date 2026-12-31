# Reach Check Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [x]`) syntax.

**Goal:** One or two people enter their height in the planner; figures raise a hand beside the wardrobe, and shelves and rods out of reach are marked.

**Architecture:** `reach.js` is pure: backend geometry and heights in, results and Hebrew sentences out. `reachView.ts` holds the fields, the state (closure memory only) and an SVG layer over the 3D picture, drawn through the same `project` as the size lines. `view3d.js` only makes room for the figures.

**Tech Stack:** what is installed: TypeScript, Vite, Three.js, `node --test`, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-31-reach-height-prd.html`

## Global Constraints

- Geometry is in mm. Hand = height × 1.2. Shelf top from the floor = `board + shelvesAt + shelfBoard`; reached when hand ≥ top + 50. Rod = `board + rodAt`; reached when hand ≥ rod. With two people the shorter decides.
- Heights 140 to 210 cm, whole; step 1, with Shift 10; an empty field starts at 165.
- The height never reaches a request, the voice agent, the URL or browser storage. Leaving the planner clears it.
- A mark is colour, diagonal stripes and the words `גבוה מדי`. Every result contains `הערכה`.
- No change in the backend, the design, the price or the voice agent.

## Review Focus

1. The planner's `change` handler sends any unknown field to the server as `patch: {[id]: …}`: the height fields must be handled first. (Task 2: no request holds 163.)
2. A design change is announced; the reach result must join that sentence, not replace it. (Task 2)
3. Doors closed by choosing a tone hide the marks, and the text stays. (Task 2)
4. One of two heights invalid: the check uses the valid one. (Task 2)
5. The toolbar at 1440 × 860 with light and reach open must not cover the marks. (Task 2)

### Task 1: the calculation

**Files:** create `frontend/src/reach.js`, `frontend/test/reach.test.js`

**Produces:** `REACH`; `reachCheck(G, heights: mm[]) → { hands, shelves: [{cell, n, y}], rods: [{cell, y}] }` (`y` in mm from the floor, `cell` from 0, `n` from 1 at the bottom); `reachWords(G, heights) → { seen, said }`.

- [x] Failing tests: both tables of the PRD, two people, thick shelves, no shelves or rods, every sentence
- [x] `node --test test/reach.test.js` fails, implement, passes

### Task 2: the planner

**Files:** create `frontend/src/reachView.ts`, `frontend/e2e/reach.spec.ts`; modify `customer.ts` (button, handlers, announcement), `view3d.js` (`aside`), `style.css`

**Produces:** `mountReach(opts) → { click, change, draw, refresh, said }`; `view.aside({ right, top, inset } | null)` in metres above the floor and beyond the right side, and `inset()` in px.

- [x] Failing browser tests: marks, second person, doors, errors, keyboard, privacy, toolbar
- [x] Implement, pass, look at screenshots by day, by night and in walnut

### Task 3: finish

- [x] `DESIGN.md` 8.2, README, CONTRIBUTING and CI get a third part, `reach`: one server accepts 10 new requests an hour
- [x] All suites, security review, agent log, PR into `dev`
