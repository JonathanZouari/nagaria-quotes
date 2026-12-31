# Ready for students
2026-12-31 · `chore/student-setup` · PR into `dev`

**Asked:** finish the infrastructure, because students will practise and build features on this project.

**Done:** tests on every pull request (`.github/workflows/test.yml`), a guide in Hebrew (`CONTRIBUTING.md`), the `prod` migration for `voice_calls` and `status_since`, and `dev` as the default branch on GitHub, so that a fork starts from it and a pull request goes to it.

**Agents**
- Main agent only. It read `git diff --cached` for the security review: no findings. The workflow has read-only permission, no secrets, and uses `pull_request`, so code from a fork cannot reach anything.

**Decisions**
- Agent: students work in forks with a local database. Nobody gets access to Railway, Supabase or the passwords.
- Agent: the limit of 10 new requests an hour stays. The browser tests, which now make more, run in two parts instead.

**Went wrong**
- Production's backend had been down since 2026-12-24: at start the Supabase pooler did not find `nagaria_prod`, and the service stopped trying. A redeploy of the same version fixed it. Why the pooler failed then is not known.
- The OpenAI key in `backend/.env` has expired (`expired_secret_key`). It was set in Railway's development environment and removed again, so that no broken button is shown.

**Open**
- A new OpenAI key, from the user. Then one real call.
- `main` was not updated. The PRD makes the trial in Hebrew a condition for the voice agent in production.
