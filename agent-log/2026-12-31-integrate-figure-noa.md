# Figure, voice commands, cat and Noa into dev
2026-12-31 · `integrate/figure-commands-noa` · PR into `dev`

**Asked:** merge every worktree into `dev`, remove the worktrees, open a PR.

**Done:** merged `feat/woman-figure` (holds `feat/voice-commands` and the cat) and `feat/noa`. `feat/noa-on-voice` recorded with `-s ours`: its Noa files match what `feat/noa` brought, and its voice agent is older than the one in `dev`.

**Agents:** security review done inline on the server diff and `chat.ts`: no findings.

**Went wrong**
- With Noa on, a new customer sees her screen first, so planner tests need `#noa-skip`.
- A Playwright filter `cat` matches the folder name `nagaria-cat`; the CI list uses `cat.spec`.

**Checked:** build, 20 unit tests, browser tests in three parts with `NOA_FAKE=1` (25 passed, 1 skipped). Backend: 100 passed, `test_odd_input_is_refused_without_a_crash` failed, as it did before on a clean `dev`.

**Open:** push the `photos` migration before this reaches the development site; `prod` needs its own before `main`. Noa never run against OpenAI.
