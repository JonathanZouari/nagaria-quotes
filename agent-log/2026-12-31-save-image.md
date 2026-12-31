# Save a picture of the wardrobe
2026-12-31 · `feat/save-image`

**Asked:** a button "שמירת תמונה" that saves the finished wardrobe in high quality, on a clean background, with its sizes and price, and downloads it by itself.
**Done:** `frontend/src/picture.ts` draws the 3D view once at a large size on a canvas, adds the size lines, the price range and the facts, and downloads a PNG. The button is in the planner and in the summary.
**Agents:** no subagents. The security review of the staged diff was done inline: no findings.
**Decisions (the agent's, for the owner to change):** the picture shows the wardrobe as it stands on the screen (angle, doors, clothes, light), so the customer chooses the look. It carries the price range with the "final after measuring" note, never a name, phone or address, because pictures get passed on. The size lines moved to `sizeLines`, shared by the screen and the picture.
**Went wrong:**
- The router caught the click on the download link, because a `blob:` address has the site's own origin. Nothing downloaded and there was no error. Links with `download` are now left alone.
- By day the stage has no background of its own, so the first picture was transparent.
- Vite allows one preview server per project. Test parts that run side by side need `--bypass-lock`.

**Checked:** 80 backend tests (97% coverage), 9 unit tests, build, 21 browser tests (one more runs only with `SHOTS`). By eye: day, night light seen from the front, high contrast on a phone width.
**Open:** the final quote page has no button, since it was not asked for. Not tried on a real iPhone or in Safari or Firefox.
