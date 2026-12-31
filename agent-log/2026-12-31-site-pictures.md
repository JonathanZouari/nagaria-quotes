# Pictures on the site
2026-12-31 · `claude/project-thread-czg2to` · PR into `dev`

**Asked:** "I want to add more pictures on the site."

**Done:** the site had no picture files, only live 3D and flat drawings. `frontend/scripts/pictures.mjs` draws every catalog model with the site's own `view3d.js`, on a wall and a floor: open, closed and at night, 15 files, 240 KB together. The home page shows four of them in a new section, "רעיונות לארון שלכם". Each catalog card shows its model with a button for each picture. The comparison table keeps the flat drawings, because they share one scale.

**Agents**
- Main agent only. The `security-review` skill saw an empty diff, so the agent read `git diff --cached` with its instructions, without a subagent: no findings. Model names are escaped, picture addresses are fixed at build time, and nothing new comes from a customer.

**Decisions**
- Agent: the pictures are renderings, and the page says so, because there are no photographs of real work yet. It also says that clothes and lighting are not in the price.
- Agent: files, not live 3D in every card. There is one WebGL canvas for the whole site, and pictures load only when they are near the screen.
- Agent: a model without pictures falls back to its flat drawing, and the browser test fails until the script is run.

**Went wrong**
- The floor in `view3d.js` goes on behind the wall, so the shadow fell on the wall. The script removes it there.
- At the largest text size the catalog was wider than a 360 px screen, from before this change. Fixed in `.models`.
- Without Docker, a plain Postgres with the migrations works, but it must be created as UTF-8: otherwise text comes back as bytes and requests cannot be submitted.
- Vite refuses a second `preview` of the same folder too. Run it from a copy of the folder, or pass `--bypass-lock`.

**Checked:** 80 backend tests (97% coverage), the unit tests, the build, 22 browser tests (2 new; one more runs only with `SHOTS`). By eye: both pages at 1440 and 360, before the last change to two captions.

**Open**
- Photographs of real work, a logo and the shop's name. Photographs should replace the renderings on the home page.
- The README screenshots do not show the pictures yet.
