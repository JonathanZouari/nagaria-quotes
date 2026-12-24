# Night lighting
2026-12-24 · `feat/night-lighting` · PR into `dev`

**Asked:** a "light" switch in the planner: warm LED strips under the shelves, a dimmed room, light that comes on as the doors open. Done means: it works, no FPS drop on an ordinary laptop, no animation under prefers-reduced-motion. First a visual questionnaire, then a PRD in HTML, then the code.

**Done:** the questionnaire (`intake/lighting/`), the PRD (`docs/prd/night-lighting.html`), the switch with a three-step room slider, doors that swing on their hinges, light in the gaps when shut.

**Agents**
- `security-review` skill: it was handed an empty diff, so the main agent read `git diff --cached` itself, without separate reviewers. No findings: no customer text reaches the page, no new requests, no secrets.

**Decisions**
- User: front edge, also under the top board, 2700K, all doors together, light in the gaps, in step with the doors, switch above the wardrobe, picture only. For the room they asked for a slider instead of one level.
- User approved the PRD, in which sliding doors keep fading: an open sliding door always covers part of the inside. The questionnaire page still says they will slide.
- Agent: no real lamps. The glow is worked out once per wardrobe as brightness at grid points and added in one draw.
- Agent: swinging is switched on only by the planner (`swing`). The carpenter's screen also opens with `doors: 0` and must not change.
- Agent: only the two end doors open past a right angle, because neighbours share a hinge line. A door between the camera and the shelves turns to glass.

**Went wrong**
- A comment added at the end of a line swallowed the code after it, and clicks on cells stopped working. The new test caught it.
- Clicks on cells were already wrong before this: outlines count as hit from a metre away, so the middle of the wardrobe picked cell 3. Fixed, only solid parts are asked now.
- Door speed was counted in frames, so a slow computer opened doors slowly. Doors and light now go by the clock.
- Light in some gaps vanished: see-through doors were drawn over it. Fixed with `renderOrder`.

**Checked:** 50 backend tests, build, 11 browser tests (4 new). axe-core on the planner in five states: clean; it is not a dependency here. FPS on an i5-9300H laptop with Intel UHD 630: 60 turning and opening doors, light on or off, also at 600 cm with 8 cells. Without the screen's limit the light costs about 10 to 14 percent, with 73 to 90 left.
- This computer has no Docker or Node. The tests ran on a temporary Postgres 17 with the same migrations, and on the Node that comes with Playwright for Python.
- Running several browser test files at once can time out on software drawing. Run them again alone before believing a failure.

**Open**
- The toolbar covers the top edge of the wardrobe on low screens; the slider adds to it.
- Not tried with a real screen reader.
