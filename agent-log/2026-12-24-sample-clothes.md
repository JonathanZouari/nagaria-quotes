# Sample clothes
2026-12-24 · `feat/sample-clothes` · no PR yet

**Asked:** shirts on hangers and folded towels in the wardrobe, to show scale, with a show/hide button. First a spec with 10 questions, then a PRD.

**Done:** `frontend/src/clothes.js` (where each item goes, and its shape), a button and a size caption on every screen with a wardrobe, `docs/prd/sample-clothes.md` with an HTML copy, spec and plan.

**Agents**
- Main agent only: wrote everything. `security-review` was run by it on `git diff --cached`, without a separate reviewer: no findings.

**Decisions**
- User: all 10 answers of the questionnaire and 5 more in the PRD. The wardrobe opens empty, also for the carpenter, who used to see clothes always.
- User: the clothes sizes. The carpenter has not confirmed them.
- Agent: sizes are fixed and live in the frontend, because they are a drawing and not a carpentry rule. An item that does not fit is left out, never shrunk.
- Agent: summary, waiting and quote have no door button, so there the clothes button moves the doors both ways.
- Agent: `setDoors` in `ui.ts` is now the only way to move doors. Calling `view.doors` directly would leave the button text wrong.

**Went wrong**
- The old `clothes` flag also decided whether the description mentions the arrow keys. They are separate now.
- The size caption was specified under the button, where it ran over the wardrobe and could not be read. All tests passed; only the screenshots showed it. It moved to the bottom of the stage, and a test now checks it.
- No Docker on this computer: Postgres 17 ran from the npm package `embedded-postgres`, outside the repository, on port 55422 with the real migrations.

**Checked:** 50 backend tests, frontend build, 15 browser tests (8 new) on the local app. By eye: planner, shallow, sliding with 10 cells, summary, owner, quote, high contrast, phone.

**Open**
- Push and PR: the GitHub account on this computer can only read the repository.
- The carpenter's confirmation of the sizes, and the check with 5 people from the PRD.
- Not measured on a slow computer or a real phone. With the largest text on a phone, the caption covers the foot of the wardrobe.
- `docs/prd/sample-clothes.html` was generated from the Markdown by a script that is not in the repository. A change in one must be made in the other.
