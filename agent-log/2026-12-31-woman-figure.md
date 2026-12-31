# A woman beside the wardrobe, showing what is out of reach
2026-12-31 · `feat/woman-figure`, from `dev` · no PR yet

**Asked:** a woman 1.70 m tall in front of the wardrobe, to scale, raising a hand, so the customer sees how reachable the top shelves are. The user answered a 10-question form and approved the description.

**Done:** `frontend/src/figure.js` (reach = height × 1.2, plus 5 cm to use a shelf; flat silhouette), striped "גבוה מדי" bands in the planner's SVG overlay, a show/hide button, and a bar under the picture with "להרים יד" and a height of 140-210 cm. The height stays in memory only.

**Agents:** security review done inline on `git diff --cached`: no findings.

**Decisions**
- User: built apart from PR #19 ("הישג יד", the same purpose). Both change `view3d.js` and `customer.ts`, so only one can be merged as it is.
- Agent: she is shown with the wardrobe open; hiding her gives the doors back as they were.

**Went wrong:** the height box first sat on the picture and hid the marks, and most of the wardrobe on a phone. Moved below the picture.

**Checked:** `npm test` (12), build, browser tests in both parts (21 passed, 1 skipped). Backend: 79 passed, 1 failed (`test_odd_input_is_refused_without_a_crash`, 200 instead of 401). `backend/` is unchanged from `dev`; the cause was not looked into, and packages were installed by `uv run`, not from a kept venv.

**Open:** not tried with a real screen reader or phone. On a narrow phone the buttons over the picture cover its top. No PR.
