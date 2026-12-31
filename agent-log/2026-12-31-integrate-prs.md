# Four pull requests into dev
2026-12-31 · `chore/integrate-prs` · PR into `dev`

**Asked:** after the voice agent, merge the open pull requests into `dev`.

**Done:** PRs 6 (board), 10 (catalog), 8 (sample clothes) and 9 (night lighting) merged on one branch, because they conflict with each other and with the voice agent. GitHub marks them as merged once this branch is in `dev`.

**Agents**
- `security-reviewer`, on the combined change, also looking for malicious content because the authors are outside the project: no findings.

**Decisions**
- User: PR 8 and not PR 7. Both add sample clothes, so only one can go in.
- User: PR 11, another voice agent, stays open and is not merged.
- Agent: the clothes of PR 8 glow in the lighting of PR 9, as the simple boxes did there. The hanger metal does not.

**Went wrong**
- The light test failed after the merge although the light was right. The voice panel makes the stage lower, so the measured area was no longer the same part of the wardrobe. With a window as much taller as the panel the ratio is 2.09, as before. The test also hides the clothes, because it measures the wood.
- The same test counted redraws right after clicking a cell, and sometimes caught the one redraw of the click itself. It now waits for it first.
- The drag test passed at first and later failed every time. Requests from earlier runs make the columns taller than the screen, and Playwright's drop misses. The test now shows only its own request.
- Vite refuses a second `dev` server for the same project. For a second copy, use `vite preview` on the build with its own backend, which also gives a second allowance of 10 new requests an hour.

**Checked:** 80 backend tests (97% coverage), 9 unit tests (`npm test`), frontend build, 23 browser tests (one more runs only with `SHOTS`), on the combined code. By eye: the planner with clothes and light together.

**Open**
- Before merging into `main`: `prod` migrations for `voice_calls` and for `status_since` with its trigger.
- On a screen 860 high, the toolbar covers the top edge of the wardrobe when the light is on.
- The carpenter's approval of the 5 catalog models and of the clothes sizes.
- Production's backend was found crashed on 2026-12-31, since before this work: the Supabase pooler answers that `nagaria_prod` is not found, although the role exists. Not touched.
