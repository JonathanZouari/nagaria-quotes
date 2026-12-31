# A carpenter beside the wardrobe
2026-12-31 · `feat/avatar`, on top of `feat/voice-focus` · no PR yet, the user wants to try it first

**Asked:** a computer person at the top left who talks with voice and hand movements, and points at the parts the way the picture already follows the conversation. Specified in 20 questions with a live figure (`intake/avatar/`).
**Done:** `carpenter.js` is the figure: simple shapes, arms with two bones, moves chosen by what the conversation is doing. `figure.ts` decides where it stands and shows its words above the wardrobe. The wardrobe's camera has a `room` for both. The agent is now a man, Noam, with the voice `cedar`.
**Agents:** one agent, no subagents. The security review was the agent reading its own staged diff.
**Decisions:** the user chose all 20 answers, then corrected number 19 to a man's voice and asked that his words never cover the wardrobe. The agent chose the name Noam, the voice `cedar`, a canvas of its own (so his moves do not redraw the wardrobe), and keeping the customer's last words in the conversation.
**Changed after the first try:** the user wants Noa to stay the voice agent as before, and Noam to be the figure on the screen. She has her name, voice (`marin`) and face again; he only shows, and his mouth and the sound meter are gone. The first version, where he spoke, is commit 4606f9d.
**Went wrong:**
- On a right-to-left page a wide canvas grows to the left, off the screen. Its container is left-to-right.
- A canvas that is in the flow stretches its container a little on every resize. It is positioned absolutely.
- With the camera close, the top of the wardrobe went under his words. The view now moves down until it clears them.
- With the whole conversation open, the height kept for his words left almost nothing for the wardrobe. His words then stay only in the conversation. An existing test found it.
- The lighting tests measured the middle of the stage, where the wardrobe no longer is. They now measure the wardrobe itself. They also showed that with motion off he was still drawn for seconds; fixed.
- Two test runs at once shared one server and failed on its limit of 10 requests an hour. The new tests are a third part of the suite.
- The clock of the figure could pass its short redraw time in one slow step, so with motion off he sometimes did not move at all. Every change is now drawn at least twice.
**Checked:** 81 backend tests (97% coverage), 40 unit tests, frontend build, 26 browser tests (3 new, one more runs only with `SHOTS`) with OpenAI played by a stand-in. One short real call, in writing, before the change back to Noa: the voice was `cedar`, he said his name, added a drawer, knocked and pointed at the parts he named, and the mouth followed the measured sound. By eye: waving, writing, thinking, pointing, a width, 1024 and 390 wide.
**Open:** nobody has judged the voice and the timing by ear. Speed on a weak computer was not measured.
