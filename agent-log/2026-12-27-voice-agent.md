# Voice agent
2026-12-27 · `feat/voice-agent` · no PR yet (this GitHub account can only read the repository)

**Asked:** a voice agent from OpenAI, a cheap one, following the recommendations. The user adds the key.

**Done:** `backend/app/voice.py` opens an OpenAI Realtime call; `frontend/src/voice.ts` holds the conversation in the planner. The agent changes the wardrobe through the buttons' own actions. The carpenter reads the transcript and a summary in the request. Privacy text updated.

**Agents**
- `security-review` was given an empty diff again, so the main agent read `git diff --cached` against its checklist: no high or medium findings. No separate reviewer ran.

**Decisions**
- User: OpenAI, cheap, small project.
- Agent: `gpt-realtime-2.1-mini`, a third of the full model's audio price. Transcription by `gpt-transcribe`; the older cheap models close in February 2027.
- Agent: the browser sends its offer through our server, not with a temporary key. That gives the server the call id, so it can end a call after 8 minutes even if the page does not.
- Agent: 5 calls a day for a customer, 30 for the site, counted in the database so a restart does not reset them.
- Agent: no key, no button. The site works as before.
- Agent: the agent cannot submit the request. The customer checks the summary page and sends.

**Went wrong**
- psycopg's binary build was blocked by Windows on this computer. `PSYCOPG_IMPL=python` with a libpq on the PATH works.

**Checked:** 56 backend tests; 9 browser tests, with OpenAI played by the page.

**Open**
- **No real call was made: there was no key.** Hebrew quality, spoken sizes (PRD stage 0: 95% of 50 sentences), delay and real cost are unknown.
- The `conversations` table for `prod`, in a second migration, before this reaches `main`. The dev migration was not pushed to any cloud database.
- From DESIGN.md section 9, not built: the drawn character and clicking a size in a bubble to correct it.
- What counts as a big project for handing over to a person is still the carpenter's rule at submit, not the agent's.
