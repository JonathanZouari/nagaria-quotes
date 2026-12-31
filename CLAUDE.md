# הנגרייה: working rules

Product: `PRD.md`. Design: `DESIGN.md`. Setup, environments and variables: `README.md`.
Reply to the user in plain Hebrew.

## 1. Every new feature gets its own branch

Start from an up-to-date `dev`. Never work directly on `dev` or `main`.

```bash
git checkout dev && git pull && git checkout -b feat/<short-name>     # or fix/, docs/, chore/
```

## 2. After writing the code, in this order

1. **Test: end to end, including regression.** Run both full suites, not only the new test. A new feature adds its own e2e test; a bug fix adds a test that fails without the fix.
   ```bash
   cd backend  && .venv/Scripts/python -m pytest -q --cov=app
   cd frontend && npm run build && BASE_URL=http://localhost:5180 OWNER_PASSWORD=<from backend/.env> npm run e2e
   ```
   Run the e2e suite in three parts (README, "Tests"); one server accepts 10 new requests an hour.
   The e2e run needs the app running locally on this branch's code. Never run it against production: it adds requests.
2. **Security review.** Run the `security-review` skill on the branch. Fix what it finds, then repeat step 1.
   Before the commit the skill sees an empty diff, because it compares commits. Stage the changes and have it review `git diff --cached`. An empty diff is not a passed review.
3. **Commit.** `<type>: <description>`, with the log entry from section 3 in the same commit.
4. **Open a PR into `dev`** with `gh pr create --base dev`: what changed, how it was tested, what the security review found.
5. **Merge into `dev`.** Only when steps 1 and 2 are clean and the checks on the PR are green. From a fork, stop at the PR: the owner merges. Then check that the development site deployed and works.

If a step fails or cannot run, stop there and tell the user. Do not skip it.
`main` is production: merge `dev` into it only when the user asks.

## 3. Agent log: the second memory

`agent-log/` records how the agents work, so the next one does not start from zero.

- **Before starting:** read `agent-log/README.md` and the entries that touch the same area.
- **Before committing:** add an entry in the format given there. Subagents' findings go into the same entry.
- Never write passwords, keys, database addresses or customers' details in it.

## Do not break

- Sizes, carpentry rules and prices are decided only in `backend/app`. Neither the frontend nor an AI model calculates them.
- Every design change goes through `apply_action`. The voice agent will use the same actions.
- The customer never receives cost, profit or price lines (`customer_view`).
- Changing a design clears its old price.
- Secrets stay in `.secrets/`, `backend/.env` and Railway, never in git or in chat.
