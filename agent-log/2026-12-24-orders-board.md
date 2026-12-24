# Board of requests by status (task 15)
2026-12-24 · `feat/orders-kanban` · PR into `dev` (not opened yet)

**Asked:** a kanban board for the owner: a column per status with a count, filter by date, to see what is stuck.

**Done:** `/admin/board` (`frontend/src/board.ts`), a `status_since` column stamped by a database trigger, two fields in the owner listing, and tests.

**Agents**
- Main agent: wrote everything, tests first.
- `security-review` skill: its built-in diff showed the previously merged PR, not the staged changes. A subagent reviewed `git diff --cached`: no high or medium findings. It did not review this entry.

**Decisions**
- User: all six statuses; filter by the date the request was opened; card shows name and time in status; drag between columns; stuck after waiting 1 day, changes 1, sent 3, draft 7; old rows show an estimate.
- User: dropping on "sent" opens the request, so a price is never approved by a drag.
- Agent: only the moves the request screen already allows. A trigger rather than editing every update.
- The task named `frontend/js/admin.js`, which does not exist.

**Went wrong**
- No Docker on this computer: ran plain PostgreSQL 19 with the same migrations (the cloud runs 17).
- Antivirus TLS scanning broke `uv`: unset `SSL_CERT_FILE` and pass `--system-certs`.

**Checked:** 51 backend tests, frontend build, 9 browser tests, all against the local database.

**Open**
- **Push the `dev.` migration before merging the PR**, or the development site's request list fails.
- **Add the same migration for `prod.` before merging into `main`.**
- Not tried against a cloud database, on a touch screen or with real drag by hand. The listing still returns at most 500 requests.
