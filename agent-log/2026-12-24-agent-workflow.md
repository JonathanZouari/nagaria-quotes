# Working rules and this log
2026-12-24 · `docs/agent-workflow` · PR into `dev`

**Asked:** a CLAUDE.md with a fixed process (a branch per feature; e2e with regression, security review, commit, PR, merge to `dev`) and a folder that records the agents' work as a second memory.

**Done:** `CLAUDE.md`, `agent-log/`, the status page in `docs/status/`, and local run instructions that work (`python-dotenv` was missing from the development tools).

**Agents**
- `security-review` skill: received an empty diff, because nothing was committed yet. The rule in `CLAUDE.md` now covers this.
- `security-reviewer`, on the staged changes: no high or medium findings. It noticed that this entry was still missing. It did not review this entry or the line added to `CLAUDE.md` afterwards.

**Decisions**
- User: the process and its order.
- Agent: `main` is merged only when the user asks, because it is production. One log file per branch, so entries do not conflict.

**Went wrong:** the first local run failed on the missing package.

**Checked:** 48 backend tests, frontend build, 2 browser tests on the local app.

**Open:** nothing forces these rules; they depend on the agent reading `CLAUDE.md`. GitHub does not block a direct push to `dev` or `main`.
