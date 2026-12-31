# Voice agent
2026-12-31 · `feat/voice-agent` · PR into `dev`

**Asked:** commit the voice agent that was waiting uncommitted on this computer, and merge it into `dev`.

**Done:** `backend/app/voice.py` opens an OpenAI Realtime call and ends it after 10 minutes; `frontend/src/voice.ts` holds the conversation in the planner and the summary. The agent changes a wardrobe only through `run_tool`, which ends in `apply_action`. The owner sees the transcripts. The questionnaire is in `intake/voice/`.

**Agents**
- The code was written in an earlier session that left no entry, so its reasons are known only from the code and its comments.
- `security-review` was given an empty diff again, so `security-reviewer` read `git diff --cached`: no high or medium findings.

**Decisions**
- User: this version goes into `dev`. PR 11 is another implementation of the same feature, with its own table (`conversations`).

**Checked:** 73 backend tests (97% coverage), frontend build, 12 browser tests (5 new) on the local app, with OpenAI played by a stand-in.

**Open**
- No real call was held in this session. PR 11 found that tests with a pretend OpenAI miss real mistakes, such as sizes in the wrong unit.
- PRD stage 0, the trial in Hebrew, is a condition for production.
- Before merging into `main`: a second migration that creates `voice_calls` in `prod`. The owner's request page reads that table even when no key is set.
- `OPENAI_API_KEY` in Railway. Without it the agent is not shown.
