# Standing in front of the wardrobe
2026-12-31 · `feat/first-person`

**Asked:** a button "תצוגת פנים" that shows the planned wardrobe in first person: a person 1.70 m tall, about half a metre away, looking up, down and to the sides.
**Done:** `stand()` in `view3d.js` walks the camera to the person's eyes (`eyeOf`); dragging and the four arrows turn the head. The button is in the planner, Escape leaves. After trying it the owner asked for arrows on the screen and for standing a metre away instead of half a metre; both are done.
**Agents:** no subagents. The security review of the staged diff was done inline: no findings.
**Decisions (the agent's, for the owner to change):** the eyes are at 1.60 m, 10 cm below the top of the head. The person stands at the middle and does not walk. Entering opens the doors. Hinged doors fade here like sliding ones, because the middle doors open right into the viewer's face.
**Went wrong:**
- The camera did not move at first: `pace()` was called after `last = now`, so no time had passed. Work out every pace before that line.
- `hidden` did nothing on buttons, because `button` sets `display`. `button[hidden]` now hides them. This also covers the clothes button in a browser without 3D.
- The new browser test compared pictures and failed at first: the keyboard focus ring shows only after the first key. The test now enters by keyboard. Later it failed on rounding at the edges and on the message that leaves after 8 seconds, so it measures the difference and removes the message first.

**Checked:** 80 backend tests (97% coverage), 11 unit tests, build, 21 browser tests (one more runs only with `SHOTS`). By eye: every direction, night light, closed doors, phone width.
**Open:** in a very wide wardrobe the far cells are seen only from the side, since the person does not walk. Not tried on a real phone.
