# Sample clothes: implementation plan

**Goal:** a show/hide button that hangs shirts, one long coat and folded towels, at real sizes, in the 3D wardrobe.
**Architecture:** `clothes.js` turns the server's `geometry` into a list of items (pure, no Three.js state) and into meshes. `view3d.js` owns when they are visible. `ui.ts` owns the button, the saved choice and the caption, on every screen that calls `mount`.
**Spec:** `docs/superpowers/specs/2026-12-24-sample-clothes-design.md` · **PRD:** `docs/prd/sample-clothes.md`

## Constraints

- No backend, design or price change; the button sends no request.
- Sizes in mm: shirt 750, coat 920, both 550 wide; towel 330 x 250 x 70; 55 between hangers; 70% of the rod.
- An item that does not fit is left out, never scaled or cut.

## Task 1: where everything goes

`frontend/src/clothes.js`: `clothesOf(G) -> { k: 'shirt'|'coat'|'towel', cell, x, y, z, i }[]`, metres, the same axes as `partsOf`.
Tests (`frontend/e2e/clothes.spec.ts`, plain functions, no browser):
- cells of 400 / 763 / 900 mm hold 5 / 9 / 11 hanging items; pitch is always 55 mm
- one coat at most, and none where the free height is under 920 mm
- no shirt where the free height is under 750 mm
- depth 600 hinged sticks out 0, depth 400 sticks out 180, depth 600 sliding sticks out 80; nothing goes through the back
- towels never reach the shelf or the clothes above; some shelves stay empty, most do not
- changing the height does not move the pattern

## Task 2: drawing

`clothesMesh(items) -> THREE.Group` with instanced meshes over shared shapes. `view3d.js`: `update(G, tone, label)`, new `clothes(on)`.
Visible only when on, not on the landing page, and the doors are more than half open. Toggling does not rebuild the wardrobe. A click ignores hidden clothes.

## Task 3: the button

`ui.ts`: `mount` adds `#clothes` and `#clothes-note` to the stage's `.tools`; `setDoors(v)` is the only way to move doors; the choice is kept under `nagaria-clothes`.
Split the keyboard hint in the description from the clothes flag. Remove the `clothes` argument.
Browser tests: empty at first; show, hide, reload; closed doors open; summary, waiting, quote and owner; price, undo and requests untouched; no button on the landing page; blocked storage.

## Task 4: finish

DESIGN.md, both full suites, screenshots, security review, agent log, commit.
