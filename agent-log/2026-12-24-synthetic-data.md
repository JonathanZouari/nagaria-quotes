# Synthetic data
2026-12-24 · `feat/synthetic-data` · PR into `dev`

**Asked:** build the database in Supabase and add synthetic data.

**Done:** the tables already existed in both environments, so only data was missing. `backend/seed.py` adds 24 invented requests in every status.

**Agents**
- `security-reviewer`, on the staged changes: no high or medium findings. It noted that a visitor to the development site who types a `0500000` number loses that request on a re-run.

**Decisions**
- Agent: development only. On production the carpenter would see invented customers among real ones, so the script refuses to run there.
- Agent: rows are made through the app's own functions, so prices and rules cannot drift from the site. Only the dates are moved back afterwards.
- Agent: invented customers are recognised by the phone prefix `0500000`; a real number with it would be deleted on a re-run.

**Went wrong**
- `DEV_DB` and `PROD_DB` in `.secrets/supabase.env` are passwords, not addresses. Passing one to `psycopg.connect` prints it in the error. Use `railway run` instead, which supplies `DATABASE_URL` without showing it.
- `railway run` on Windows does not accept a program path with forward slashes: `'.venv\Scripts\python'` works in Git Bash.

**Checked:** 50 backend tests, frontend build, 2 browser tests on the local app. Then run for real: 24 rows added on development and visible in its owner area; production refused and is still empty.

**Open:** changing the development database password, which was shown in the session output by the mistake above. Waits for the user.
