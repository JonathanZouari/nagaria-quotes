# Three features in one branch
2026-12-31 · `feat/all-features`

**Asked:** put the shelf cat, the saved picture and the first-person view into one branch and run it.
**Done:** merged `feat/shelf-cat`, `feat/save-image` and `feat/first-person`, in that order, on top of `dev`. The three branches themselves did not change.
**Agents:** no subagents.
**Decisions (the agent's, for the owner to change):** a picture saved from the first-person view still shows the whole wardrobe from outside, because the size lines only make sense there.
**Went wrong:** the same five files conflicted each time. In `view3d.js`, `mode.after` must run only in the loop and not in `render()`, or saving a picture moves the size lines on the screen.
**Checked:** 80 backend tests (97% coverage), 20 unit tests, build, 23 browser tests (one more runs only with `SHOTS`). With three parts running side by side on one computer, `planning by voice` timed out once. It then passed 4 of 4 alone and once more with its whole part. The workflow gives each part its own machine.
**Open:** three pull requests for the same work are open (18, 22, 27). If this branch is merged instead, close them.
