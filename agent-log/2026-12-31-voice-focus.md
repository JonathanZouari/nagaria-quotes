# The picture follows the conversation
2026-12-31 · `feat/voice-focus` · PR into `dev`

**Asked:** when the agent, Noa, talks about a part of the wardrobe, that part lights up in 3D and the camera comes closer, so that the conversation and the model feel like one thing. First a questionnaire of 20 questions, then the change, on a branch.

**Done:** the questionnaire (`intake/focus/`, opens from disk and plays every answer), `frontend/src/mentions.ts` (from her words to parts of the wardrobe), pointing in `view3d.js` (frame, camera, doors and clothes of one cell, shadows of new parts), and the link between them in `voice.ts` and `customer.ts`. DESIGN.md 9.1 lists the behaviour.

**Agents**
- Main agent only. `security-review` was given an empty diff again, so the main agent read `git diff --cached` itself, without a separate reviewer: no findings. Words that become buttons can only be Hebrew letters matched by the pattern, everything else is escaped, and there is no new route.

**Decisions**
- User: all 20 answers. In 9 they differ from the recommendation, among them: a blue frame instead of a glow, no label, exactly on the word.
- User: the agent is called Noa. She still says she is automatic.
- Agent: the parts are found in her transcript, not through a new tool. A tool would add a round trip before every sentence, and the same finding makes the words clickable.
- Agent: OpenAI sends no time for each word. The place in the sentence is worked out from the pace of speech, which starts at 12 letters a second and is learnt from every sentence heard to its end.
- Agent: "no label" (15) and "light and label" without motion (20) disagree only on paper: the label is shown only when motion is off.
- Agent: the frame has a white edge, because blue on walnut is hard to see.
- Agent: pointing by click works only during a conversation. Without one, a click chooses a cell as before.

**Went wrong**
- "On the word" cannot be judged from text events: they arrive before the sound. Do not light a part when its word arrives.
- The first real call showed what the stand-in did not: the text comes in pieces, so "the shelves" lit the wrong cell for a tenth of a second before "in cell 2" arrived. A cue now waits for the end of its sentence or 24 letters.
- 22 backend tests failed because the local database was from before the voice agent. `supabase migration up --local` fixed it; `supabase db start` does not apply new migrations to an existing database.
- The stage shrinks as the conversation grows, so lengths in pixels change with no camera move. The test measures relative to the stage.

**Checked:** 81 backend tests (97% coverage), 40 unit tests, frontend build, 23 browser tests (3 new, one more runs only with `SHOTS`), all on the local app with OpenAI played by a stand-in. By eye: drawers, two parts, closed doors, a size, the rod, and without motion.

**Open**
- One real call was held, in writing and without listening: she said her name, added a drawer, named the cells, and the picture followed. Three sentences were spoken at 10 to 13 letters a second. Nobody has yet judged by ear whether the frame comes on the word.
- A cell is chosen by click only with a mouse or touch. From the keyboard the words in the conversation do the same.
- Not tried with a real screen reader, and FPS was not measured on an ordinary laptop.
