# A wardrobe you can touch
2026-12-31 · `feat/touch-wardrobe` · no PR yet

**Asked:** a click on a drawer or one door opens only it, with a short wood sound made in code. Sound is off until turned on, choosing a cell keeps working, and everything also works from the keyboard.
**Done:** `touch.js` holds the rules of what is open, `sounds.js` makes the sound, `view3d.js` moves each part alone, `customer.ts` has the buttons. The questionnaire is in `intake/touch/`.
**Agents:** one agent, no subagents. Skills: test-driven development, security review (result below).
**Decisions:** the user answered 20 questions; the results are in `DESIGN.md` 8.2. The task named `viewer3d.js`; the real file is `view3d.js`. "הצגת הפנים" still hides all sliding doors, because sliding ones always cover something. A click through a glass door works the drawer behind it, and anywhere else closes the door. Choosing a door type or a tone still closes everything, as before.
**Went wrong:**
- `light.spec.ts` clicked the middle of the wardrobe to pick a cell. That spot is an open door that turned to glass, so it now closes; the test clicks twice.
- Vite refuses a second server, dev or preview, for the same project. The tests used the built site behind a small temporary proxy. Its reused connections gave empty answers and three false failures until each request got its own connection.
- Four browser suites at the same time overloaded the computer: five different tests waited past 5 seconds. One after another, all passed. Do not run them in parallel.
**Checked:** backend 80 passed (97% coverage), frontend unit 22 passed, browser 26 passed and 1 skipped (it only saves pictures), on a separate test database. The security skill saw an empty diff before the commit, so the staged diff was read by hand by the same agent: no findings. New HTML holds only numbers and fixed text, and there are no new network calls.
**Open:** the sound was measured to start and not judged by ear by the agent; no real phone was tried. On a phone the toolbar takes three rows and hides the top of the wardrobe. GitHub now runs the browser tests in three parts, because one server accepts 10 new requests an hour.
