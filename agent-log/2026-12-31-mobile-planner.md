# The planner on a phone
2026-12-31 · `feat/mobile-planner` · PR #23 into `dev`

**Asked:** the planner at 375px: the wardrobe above, the options as a bottom sheet, the voice agent as a floating button, touch targets of at least 44px. The user calls the agent Noa. First an interactive questionnaire, then the code.

**Done:** `frontend/src/phone.ts` and the phone block at the end of `style.css`. The task text came from another repository (ANagaria, task 12), and the user asked for it here, because this is where the drawn agent is.

**Agents**
- `security-review`, with one reviewing agent, on the staged diff: no vulnerabilities. It found that a call folded away behind a sheet at full height left no sign on the page that the microphone was on. Fixed: the round button stays at every height during a call and says "בשיחה", also to a screen reader; "סגירה" reads "מזעור" during a call; coming back from the summary opens the call again. These fixes were made after the review and were not reviewed again.

**Decisions**
- User: a sheet with three heights, tabs at its top, previous and next with the price exactly between them, the drawn face on the button, the conversation in place of the options, nothing listens before the microphone is pressed, two visible tools and "more" that becomes a fixed "less", only up to 760px, and the sun animation around the talk button.
- User asked for "save" at the top. Every change here is already saved, so there is no such button.
- Agent: the four steps of the other repository became the five sections this panel already has.
- Agent: the gestures (swipe, tap, long press, pinch, double tap). Each also has a button.
- Agent: the name "Noa" is shown only on the phone. The agent's own words (`backend/app/voice.py`) are unchanged, and she introduces herself as the workshop's automatic agent.
- Agent: only the current section is shown, by a `data-tab` attribute on the panel, because `panel()` rebuilds its contents after every answer.

**Went wrong**
- After a long press, lifting the finger pressed the button that had just appeared under it. The new test caught it; a press now counts only after the finger has left.
- A window made narrow during a call hid the call behind the button. It now opens. A connection lost while she is folded away is told in a toast.
- `voice.spec.ts` cut the call before the browser had reported the narrow window. The test now waits for the call to show.
- `light.spec.ts` ("the light follows the doors") failed once while two test runs shared the computer, and passed twice alone. It compares brightness between moments, so do not run it beside other work.
- A tap on a cell waits 0.3 seconds on touch, to leave room for a double tap.

**Checked**
- Browser tests, all passing on the final code: 6 new in `phone.spec.ts` and one in `voice.spec.ts`, and all the existing files. `access.spec.ts` changed in one line: at 360 "next" walks through the tabs.
- axe-core at 375 in eight states, high contrast included: clean. It is not a dependency here.
- This computer has no Docker or Node: Postgres 17 from a zip, with the same migrations, and the Node inside Playwright for Python.
- Backend: 79 of 80 pass. `test_odd_input_is_refused_without_a_crash` failed here before any change too, on its cookie line, on Python 3.14.

**Open**
- Not tried on a real phone, with an on-screen keyboard, or with a real screen reader.
- No real call was held; OpenAI is played by a stand-in.
- `PRD.md` still says that a phone design is out of scope, and question 7 there (what a customer sees on a phone) is the owner's to answer.
