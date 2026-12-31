# Reach check
2026-12-31 · `feat/reach-height` · PR into `dev`

**Asked:** type a person's height, see a figure raise a hand beside the wardrobe, and have the shelves out of reach marked. The calculation is a separate tested function, it is called an estimate, the mark is more than a colour, and the height is not kept on the server.

**Done:** `frontend/src/reach.js` calculates and writes the sentences, `reachView.ts` holds the fields and draws over the 3D picture, and `view3d.js` makes room for the people (`aside`). Questionnaire in `intake/reach/`, PRD in `docs/superpowers/specs/`. No backend change.

**Agents**
- `security-review` got an empty diff again, because nothing was committed yet. The same review was done on `git diff --cached` in the main session, without a separate agent: no high or medium findings.

**Decisions**
- User, in 20 questions: one or two people, the shorter decides; doors are hidden when the check is turned on; adults only, 140 to 210 cm; the summary, the quote and the voice agent do not mention it.
- User, with the PRD: the heights are cleared when the planner is left.
- Hand = height × 1.2, from the NC State tables of standing grip reach (1.19 to 1.25). A shelf also needs 5 cm above it.
- The figures and marks are SVG over the picture, like the size lines: clothes and night light cannot hide them.

**Went wrong**
- `errors.ts` removes any element called `<field id>-error` when the customer types. The height message disappeared for good, so its id ends in `-wrong`.
- The planner sends every field it does not know to the server as a design change. The height fields are handled before that. With that line removed, the privacy test fails, as it should.
- Vite allows one preview for each project folder, so parallel test parts each need their own copy of `dist`.

- On a phone the toolbar covered the marks, and a rod's stripes covered the words. Both were seen only in screenshots; both now have a check.
- With other browser tests running beside them, two older tests ran out of time: opening the planner in `access`, and the whole of `flow`. Alone, that part passed 12 of 12.
- Playwright's `fill` on a size right after retyping another size unchanged sent 100600 instead of 100, because the panel is redrawn on focus. Real key presses send 100. It happens without this feature too, so only the test was changed.

**Checked:** 80 backend tests (97% coverage), frontend build, 16 unit tests (7 new), 24 browser tests (4 new) on the local app, by parts. Part one and the reach part ran on the final build; so did part two, alone. Screenshots looked at: day, evening, night, high contrast, walnut, 6 metres wide, and a phone-sized window.

**Open**
- Not tried with a real screen reader, on a real phone, or by real people of different heights.
- On a phone, narrow cells side by side share one "גבוה מדי" label. Each shelf and rod still has its own stripes.
