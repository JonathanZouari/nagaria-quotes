# A carpenter beside the wardrobe
2026-12-31 · `feat/avatar`, on top of `feat/voice-focus` · no PR yet, the user wants to try it first

**Asked:** a computer person at the top left who talks with voice and hand movements, and points at the parts the way the picture already follows the conversation. Specified in 20 questions with a live figure (`intake/avatar/`).
**Done:** `carpenter.js` is the figure: simple shapes, arms with two bones, moves chosen by what the conversation is doing. `figure.ts` decides where it stands and shows its words above the wardrobe. The wardrobe's camera has a `room` for both. The agent is now a man, Noam, with the voice `cedar`.
**Agents:** one agent, no subagents. The security review was the agent reading its own staged diff.
**Decisions:** the user chose all 20 answers, then corrected number 19 to a man's voice and asked that his words never cover the wardrobe. The agent chose the name Noam, the voice `cedar`, a canvas of its own (so his moves do not redraw the wardrobe), and keeping the customer's last words in the conversation.
**Changed after the first try:** the user wants Noa to stay the voice agent as before, and Noam to be the figure on the screen. She has her name, voice (`marin`) and face again; he only shows, and his mouth and the sound meter are gone. The first version, where he spoke, is commit 4606f9d.
**Then:** the user wants to choose whom to talk with. Two buttons start the call; `POST /voice` takes `agent`, `noa` or `noam`, and nothing else. The server keeps one prompt with both grammars in it (`<for Noa|for Noam>`), so the rules cannot drift apart. His mouth moves only when he is the one speaking.
**Went wrong:**
- On a right-to-left page a wide canvas grows to the left, off the screen. Its container is left-to-right.
- A canvas that is in the flow stretches its container a little on every resize. It is positioned absolutely.
- With the camera close, the top of the wardrobe went under his words. The view now moves down until it clears them.
- With the whole conversation open, the height kept for his words left almost nothing for the wardrobe. His words then stay only in the conversation. An existing test found it.
- The lighting tests measured the middle of the stage, where the wardrobe no longer is. They now measure the wardrobe itself. They also showed that with motion off he was still drawn for seconds; fixed.
- Two test runs at once shared one server and failed on its limit of 10 requests an hour. The new tests are a third part of the suite.
- The clock of the figure could pass its short redraw time in one slow step, so with motion off he sometimes did not move at all. Every change is now drawn at least twice.
- With motion off his head still turned to the part and back, though only the arm should move. Fixed. The test for it also compared the light beside him, whose edges differ by a few pixels in every picture, so it failed for that too. It now compares only him, and fails on the old code.
- The lighting test counted the one drawing that stopping the motion makes. It now waits for it first.
**Checked:** 82 backend tests (97% coverage), 40 unit tests, frontend build, 27 browser tests (4 new, one more runs only with `SHOTS`) with OpenAI played by a stand-in. One short real call, in writing, before the change back to Noa: the voice was `cedar`, he said his name, added a drawer, knocked and pointed at the parts he named, and the mouth followed the measured sound. After the choice was added, one short real call in writing with each: each said its own name and pointed at the drawers. By eye: waving, writing, thinking, pointing, a width, 1024 and 390 wide.
The two corrected test files were run again after the full run; the app's code did not change in between.
**Open:** nobody has judged the voice and the timing by ear. Speed on a weak computer was not measured.
