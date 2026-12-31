# Voice commands without a language model
2026-12-31 · `feat/voice-commands`, on top of `feat/cat` · no PR yet

**Asked:** at least 6 spoken commands with no AI, first as a demo page, then 10 phrasings each, then connected to the planner.

**Done:** `frontend/src/commands.js` (8 commands, fixed phrasings), a "פקודות בקול" button in the planner. Each command presses the existing button and lights it.

**After the user tried it:** nothing happened in Edge (the default browser here); it worked in Chrome. Listening also stopped silently on silence or an error: it now restarts after silence and shows the error code. The user then asked for a button per command in the planner, lit when recognised.

**Agents:** security review inline on the diff: speech reaches the page only through `textContent`; no new requests from our code.

**Decisions**
- Agent: the browser's `SpeechRecognition` for speech to text; rules for the meaning. A sentence with "לא" or "אל" is ignored.
- Agent: listening stops the AI voice agent, and using the agent stops listening.

**Checked:** `npm test`, build, `commands.spec` (recognition replaced by a stand-in) and `cat.spec`. The other browser files were not rerun after this change.

**Open:** the user says it works with a real microphone in Chrome; Edge is not supported in practice. Chrome sends the audio to Google; the privacy text (`PRIVACY` in `home.ts`) does not say so yet, only a toast does.
