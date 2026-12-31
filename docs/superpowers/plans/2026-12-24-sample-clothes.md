# Sample Clothes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Real-size low-poly shirts on hangers on every rod and folded towels on the shelves in the planner's 3D view, with a remembered show/hide button.

**Architecture:** A pure layout function turns the backend's `geometry` (mm) into item positions per cell. A second function in the same module builds the Three.js meshes from that layout. `view3d.js` adds the group when asked. `ui.ts` holds the on/off state and the screen-reader text, and only the planner passes `true`.

**Tech Stack:** TypeScript + plain JS modules, Vite, Three.js 0.188 (already installed), Playwright, Node's built-in test runner (no new dependency).

**Spec:** `docs/superpowers/specs/2026-12-24-sample-clothes-prd.html`

## Global Constraints

- Lengths from `geometry` are mm. `view3d.js` works in metres (`m = v / 1000`).
- Shirt: length 750, width 450 (across the depth), thickness 35, top 30 below the rod's centre. Never scaled.
- Shirt count per cell: `floor((sectionWidth − 80) / 80) + 1`, 80 apart, centred.
- Towel: 320 × 300 × 50 (width 220 when `sectionWidth < 360`). Depth `min(300, innerDepth − 40)`. Stacks per surface `max(1, floor((sectionWidth − 40) / 360))`, evenly spaced. Towels per stack `min(4, floor((free − 60) / 50))`, none if below 1.
- Palette, in order: `#e9e4d6 #55663a #8a9a86 #b0683f #38424a #cdbf9f`. Shirt `i` takes `PALETTE[i % 6]`; towel `k` of stack `j` on surface `s` takes `PALETTE[(j*2 + k + s*3) % 6]`.
- Button text: `הסתרת בגדים` when shown, `הצגת בגדים` when hidden. No `aria-pressed`.
- Memory: `localStorage['nagaria-clothes']`: `'0'` means hidden, anything else or missing means shown. Every access sits in try/catch.
- Screen-reader sentence when shown: ` בארון מוצגים בגדים לדוגמה בגודל אמיתי, כדי להמחיש את הגודל.`
- Clothes only on the planner (`plan()` in `customer.ts`). Not in the design, not through `apply_action`, no backend change.
- Budget: clothes in a 6 m wardrobe with 10 cells stay at or below 10,000 triangles.

## Review Focus

1. A design change redraws the model through `draw(P)`, which passes no clothes flag: a hidden choice must stay hidden after a redraw. (Task 3 e2e: change the width after hiding.)
2. `localStorage` throws in some private windows: the button must still toggle for the session. (Task 3: the try/catch in `clothesPref` and `setClothes`. There is no automated test, and the review checks it by reading.)
3. A cell with a rod and drawers but no shelves: nothing on the drawers, and nothing under the clothes. (Task 1 test.)
4. Shallow wardrobes, with `innerDepth` 300: the shirt stays 450 wide. (Task 1 test.)
5. The narrowest cell (250) and a very wide one (3000): counts 3 and 37, and every item inside the cell. (Task 1 test.)

---

### Task 1: Layout rules

**Files:**
- Create: `frontend/src/clothes.js`
- Create: `frontend/test/clothes.test.js`
- Modify: `frontend/package.json` (script `"test": "node --test test/"`)

**Interfaces:**
- Produces: `export const PALETTE: string[]`, `export const SHIRT = { length: 750, width: 450, thick: 35, drop: 30 }`, `export const TOWEL = { w: 320, narrowW: 220, d: 300, h: 50, max: 4, every: 360 }`.
- Produces: `export function clothesLayout(G): { shirts: { x: number, top: number, color: string }[], stacks: { x: number, y: number, w: number, d: number, count: number, colors: string[] }[] }[]`, one entry per section. `x` is mm from the cell's centre. `top` and `y` are mm up from the section's inner floor (the same zero as `rodAt`). `G` is the `geometry` object (`sectionWidth`, `innerHeight`, `innerDepth`, `shelfBoard`, `sections[].rodAt | shelvesAt | drawersAt`).

Surfaces of a section are each shelf's top (`shelvesAt[i] + shelfBoard`), plus the floor (0) when `drawersAt` is empty. A surface's ceiling is the next shelf's bottom above it, or `innerHeight`. With a rod, the highest surface below `rodAt` gets no towels.

- [ ] **Step 1: Write the failing tests** in `frontend/test/clothes.test.js` (`node:test`, `node:assert/strict`), with a helper `cell(width, { rod = true, shelves = [450, 900], drawers = [], depth = 580 } = {})` that returns a one-section `G` with `innerHeight: 2364`, `shelfBoard: 18`, and `rodAt: rod ? 2304 : null`:
  - `shirt count follows the width`: widths 250, 400, 800, 1200, 3000 give 3, 5, 10, 15, 37 shirts.
  - `shirts are 80 apart, centred, inside the cell`: for 800, `x` runs −360 … 360 in steps of 80. For 250 and 3000, every `|x| ≤ width/2 − 17.5`.
  - `towel stacks follow the width`: 250 → 1 stack, `w` 220. 800 → 2. 1200 → 3. 3000 → 8.
  - `towels per stack follow the free height`: shelves at [450, 900], no drawers: the floor has 4 per stack (free 450), the 450 shelf has 4 (free 432), and the 900 shelf, under the clothes, has none.
  - `no towels on drawers or under clothes`: `drawers: [0, 200], shelves: [400]` with a rod gives no stacks at all.
  - `no rod, no shirts`: `rod: false` gives 0 shirts, and the 900 shelf gets towels (free up to 2364, so 4).
  - `real size even when shallow`: `depth: 300` leaves `SHIRT.width` at 450, and the towel `d` is 260.
  - `colours cycle through the palette`: `shirts[7].color === PALETTE[1]` in an 800 cell.
- [ ] **Step 2: Run them and see them fail.** Run `cd frontend && npm test`. Expected: FAIL, `Cannot find module '../src/clothes.js'`.
- [ ] **Step 3: Implement `clothesLayout`** in `frontend/src/clothes.js`, with no import of three.js in the layout part.
- [ ] **Step 4: Run them and see them pass.** Run `cd frontend && npm test`. Expected: all pass.

### Task 2: Low-poly meshes in the 3D view

**Files:**
- Modify: `frontend/src/clothes.js` (add `clothesGroup`)
- Modify: `frontend/src/view3d.js` (`partsOf` returns `cells`, and `build` uses `clothesGroup` in place of the 6 boxes at lines 97–101)
- Test: `frontend/test/clothes.test.js`

**Interfaces:**
- Consumes: `clothesLayout(G)` from Task 1.
- Produces: `partsOf(G)` also returns `cells: { x: number, y0: number, z: number }[]` in metres: the section centre `x` as it computes today, `y0 = −H/2 + b`, and `z = −slide/2 − 0.005`.
- Produces: `export function clothesGroup(G, cells): THREE.Group` in metres, with `group.userData = { shirts: number, towels: number, triangles: number }`.
- Produces: in `build`, the canvas gets `el.dataset.clothes = String(shirts)`, which is `'0'` when clothes are off.

The shirt is the side outline `[[-60,0],[-190,-30],[-225,-220],[-170,-250],[-170,-750],[170,-750],[170,-250],[225,-220],[190,-30],[60,0],[0,-40]]` (mm), an `ExtrudeGeometry` of depth 35 with no bevel and `curveSegments: 1`, rotated so that the thickness runs along the rod. The hanger is a `TorusGeometry` hook (3 radial and 6 tubular segments, an arc of 1.4π) over the rod, plus two sloped shoulder bars, in `#2b2a26`. The towel is a profile that is flat on top and underneath, with a 3-segment rounded front fold, extruded along its width. Build one geometry per kind per build and share it. Materials are `MeshStandardMaterial({ roughness: 0.95, flatShading: true })`, one per palette colour. The working r128 version in `intake/clothes/three-view.js` shows the same shapes.

- [ ] **Step 1: Write the failing test** `budget on the largest wardrobe`: a `G` of 10 sections, each `sectionWidth` 576 with a rod and shelves [450, 900], and `cells` from a simple spread. Expect `clothesGroup(G, cells).userData.shirts === 70` and `.triangles <= 10000`.
- [ ] **Step 2: Run it and see it fail.** Run `cd frontend && npm test`. Expected: FAIL, `clothesGroup is not a function`.
- [ ] **Step 3: Implement `clothesGroup`, `cells` in `partsOf`, and the `build` change.** Count triangles as `index.count / 3`, or `position.count / 3` when there is no index.
- [ ] **Step 4: Run it and see it pass**, then build. Run `cd frontend && npm test && npm run build`. Expected: the tests pass and the build succeeds.

### Task 3: The button, memory and screen-reader text

**Files:**
- Modify: `frontend/src/ui.ts` (`mount`, `draw`, and new `clothesPref`, `setClothes`, `clothesShown`)
- Modify: `frontend/src/customer.ts` (`plan()`: the button and its click)
- Create: `frontend/e2e/clothes.spec.ts`

**Interfaces:**
- Consumes: `view.update(G, tone, clothes, label)`, which is unchanged.
- Produces: `mount(host, mode, d, withClothes = false)`, where the default changes from `true` to `false`, so the owner, summary, waiting and quote screens lose their clothes. `draw(d)` uses the module's current state. `clothesPref(): boolean`, `setClothes(on: boolean, d: Drawn): void` (saves, then redraws), and `clothesShown(): boolean`.
- The arrow-key sentence depends on `!mode.hero`, remembered by `mount`, and no longer on clothes.

- [ ] **Step 1: Write the failing e2e test** `sample clothes hide, show and are remembered` in `frontend/e2e/clothes.spec.ts`. Reach the planner as `flow.spec.ts` does (`/#start`, fill `#name`, `#phone`, check `#ok`, click `#begin .go`). Then expect:
  - `#clothes` has the text `הסתרת בגדים`, `canvas.gl` has `data-clothes` other than `'0'`, and its `aria-label` contains `בגדים לדוגמה`.
  - After a click: the text is `הצגת בגדים`, `data-clothes` is `'0'`, and the label no longer contains `בגדים לדוגמה`.
  - After `[data-step="width:1"]` is clicked: `data-clothes` is still `'0'`.
  - After a reload: the text is still `הצגת בגדים`.
  - After a click and then `#next` (summary): `canvas.gl` has `data-clothes` `'0'`.
  - With `SHOTS` set: planner screenshots at total widths 150, 240 and 400 cm (cells of about 46, 76 and 129 cm).
- [ ] **Step 2: Implement it.** Put `<button type="button" id="clothes"></button>` between `#doors` and `#undo`. Mount with `clothesPref()`. Hide the button when `view` is null. The click calls `setClothes(!clothesShown(), P)` and updates the text.
- [ ] **Step 3: Build.** Run `cd frontend && npm run build`. Expected: passes.
- [ ] **Step 4: Run the e2e test.** Run `BASE_URL=http://localhost:5180 OWNER_PASSWORD=… npm run e2e -- clothes`. Expected: passes. It needs the local app (Docker for `supabase db start`, and `backend/.env`).

### Task 4: Docs, log and the CLAUDE.md finish

**Files:**
- Modify: `DESIGN.md` §8.2 (the stage buttons: add `הסתרת בגדים`, and one line on sample clothes)
- Create: `agent-log/2026-12-24-sample-clothes.md`; Modify: `agent-log/README.md`
- Commit together: `intake/clothes/`, the PRD, this plan, `docs/status/sample-clothes.html`

- [ ] **Step 1:** Update `DESIGN.md`, and write the agent-log entry in the format of `agent-log/README.md`.
- [ ] **Step 2:** Run the full suites from `CLAUDE.md` §2.1: backend pytest, frontend build, all e2e. Expected: all pass.
- [ ] **Step 3:** Stage the changes, and run `security-review` on `git diff --cached`. Fix what it finds and repeat Step 2.
- [ ] **Step 4:** Commit `feat: sample clothes in the planner`, then `gh pr create --base dev`, merge when clean, and check the development site.
