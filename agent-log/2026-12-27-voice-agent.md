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
- The first real call failed every change: the state was in millimetres and the tools in centimetres, and all three sizes had the same description, so the model sent 3000 for 300 and put a depth in the width. Tests with a pretend OpenAI cannot show this; hold a real call after changing the instructions or tools.
- The summary came back as a reply to the customer until it was given the transcript as its input.
- psycopg's binary build was blocked by Windows on this computer. `PSYCOPG_IMPL=python` with a libpq on the PATH works.

**Checked:** 56 backend tests; 9 browser tests, with OpenAI played by the page. Five real calls with generated Hebrew speech, about 0.03 to 0.06 dollars a minute-long call: sizes, doors, tone, sections, address, undo, a call request and the summary worked.

**Open**
- The cheap model still makes mistakes: once it removed the rod when asked to remove shelves, and some of its Hebrew is odd. PRD stage 0 (95% of 50 sentences) was not measured. `MODEL` in `voice.py` switches to `gpt-realtime-2.1`, about three times the price. The user chose cheap for now.
- Real people, microphones and noise were not tested.
- The migrations were not pushed to a cloud database, and nothing was deployed.
- From DESIGN.md section 9, not built: the drawn character and clicking a size in a bubble to correct it.
