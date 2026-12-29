# Noa on top of the voice agent
2026-12-29 · `feat/noa-on-voice`, from the head of PR 11 · not pushed

**Asked:** merge PR 11 into `dev`, then adapt Noa to it.

**Done:** the staged Noa work (`feat/noa`, left as it was) applied on PR 11. Both sides of every conflict kept. The photos migration renamed to come after the voice ones. `voice.spec.ts` skips Noa's opening screen. `test_odd_input_is_refused_without_a_crash` clears the real session before sending the fake one.

**Agents**
- `security-review`: the skill got an empty diff (wrong folder), so one agent reviewed `git diff --cached origin/dev` here: no high or medium findings. It noted that `main` needs `prod.photos` first.

**Decisions**
- Agent: Noa stays the photo entry, voice stays in the planner. Noa's text chat stays, since the user chose it.

**Went wrong**
- PR 11 was not merged: the GitHub account can only read the repository.

**Checked:** 77 backend tests, frontend build, 11 browser tests with `NOA_FAKE=1`, on a temporary Postgres with all five migrations.

**Open**
- The owner of the repository merges PR 11 first; then this branch.
- `supabase db push` for the voice and photos migrations. The photos table for `prod` is not written yet.
- No real OpenAI call was made for either feature here.
