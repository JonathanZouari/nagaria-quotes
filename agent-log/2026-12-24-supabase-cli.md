# Database through the Supabase CLI
2026-12-24 · `chore/supabase-cli` · PR into `dev`

**Asked:** arrange the database so that it works with the Supabase CLI.

**Done:** the tables moved from `backend/schema.sql`, which the backend ran at every start, into a migration. The local database now comes from `supabase db start` instead of a separate Docker container.

**Agents**
- `security-reviewer`, on the staged changes: no high or medium findings.

**Decisions**
- Agent: still one cloud project with two areas. The price is one shared migration history, so a change is written for `dev` first and for `prod` in a second migration (README, "Changing the database").
- Agent: locally the backend and the tests sign in as `nagaria_dev`, like in the cloud, so a missing permission shows up here first.
- Agent: only Postgres runs locally. The app uses no other Supabase service, and the default ports belong to other projects on this computer.
- Agent: the comment in the first migration still mentions `schema.sql`. It was already pushed, so it was not edited.

**Went wrong**
- One seed test assumed the local area was not called `dev`.

**Checked:** pushed to the cloud: definitions and row counts were the same before and after. Local and cloud definitions compared (columns, constraints, indexes, owners, permissions): identical. Running the migration on existing tables changes nothing. 50 backend tests, 7 browser tests.

**Open**
- CLI 3 is out (installed: 2.118). It targets the local database unless told otherwise, so the commands in the README name their target.
