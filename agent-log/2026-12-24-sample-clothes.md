# Sample clothes
2026-12-24 · `feat/sample-clothes` · PR into `dev`

**Asked:** sample clothes in the 3D wardrobe, shirts on hangers on the rod and folded towels on the shelves, to show scale, with a show/hide button. Done when the low-poly geometry adapts to the cell width. Specified together first in a 10-question questionnaire, then a PRD.

**Done:** the questionnaire (`intake/clothes/`), the PRD (`docs/superpowers/specs/2026-12-24-sample-clothes-prd.html`), the plan (`docs/superpowers/plans/2026-12-24-sample-clothes.md`) and a live build timeline (`docs/status/sample-clothes.html`). In the code: `frontend/src/clothes.js` (layout rules and low-poly meshes), the 3D view uses it in place of the old six boxes per rod, and the planner gets a "הסתרת בגדים" / "הצגת בגדים" button remembered in `localStorage['nagaria-clothes']`. DESIGN.md §8.2 describes it.

**Agents**
- Skills: brainstorming (the questionnaire and PRD), writing-plans, executing-plans with TDD, inline with no subagents.
- `security-review`, run inline on `git diff --cached`: no findings. The product code builds no HTML from data, `intake/` is not in the site image, and the staged diff has no secrets.
- Final review of the whole branch: a self-review against the plan's Review Focus, with no subagent. No serious findings. Two cosmetic notes: towels sit centred in depth, and a cell full of shelves looks busy.

**Decisions**
- User: all 10 answers matched the recommendations: shirts on hangers, folded towels, fixed 8 cm spacing, real size, low-poly silhouette, quiet colours, a button whose text changes, shown by default and remembered.
- User, after approving the PRD: clothes on the planner only. The summary, waiting and quote screens show closed doors, so clothes there would be invisible or poke through. Before this change every customer screen and the owner's screen drew boxes as clothes.
- Agent: sizes are display only, in the frontend, and touch no carpentry rule or price: shirt 75 × 45 × 3.5 cm, towel 32 × 30 × 5 cm (22 cm wide in a cell under 36 cm), at most 4 per stack. The shelf right under the hanging clothes stays empty, and nothing goes on drawers.
- Agent: the arrow-key sentence for screen readers now depends on the hero mode, not on the clothes flag, which had served both.

**Went wrong**
- `node --test test/` fails on Node 24 because it takes globs, not a folder. The script is `node --test test/*.test.js`.
- No Docker on this machine, so `supabase db start` cannot run. The browser tests first ran against a stand-in: the real FastAPI app with only storage in memory, not committed. Then, as the user chose, against portable PostgreSQL 17.8 from the official zip on port 55422, with the two migrations applied by hand. The first unzip missed `share/timezonesets`, so `initdb` failed until the whole `share` folder was unpacked.
- `backend/.env` was written locally with random local-only values, and it is ignored by git.

**Checked**
- `npm test`: 9 of 9, including the counts 3/5/10/15/37 for cells of 25/40/80/120/300 cm and the budget: a 6 m wardrobe with 10 cells draws 70 shirts and 80 towels in 9,560 triangles (limit 10,000).
- `npm run build`: passes.
- e2e `clothes.spec.ts` against the stand-in: it failed first because the button was missing, then passed. Screenshots at 150, 240 and 400 cm checked by eye.
- The full suites on the real local app: backend `pytest` 50 passed at 97% coverage, `npm run build` passes, and e2e 8 passed with 1 skipped (the pictures test runs only with `SHOTS`).

**Open**
- Docker is still not installed here. The next agent on this machine can reuse the portable Postgres approach above.
- The towels' depth position and the look of a cell full of shelves were not changed.
