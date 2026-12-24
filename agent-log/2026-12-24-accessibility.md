# Accessibility
2026-12-24 · `feat/accessibility` · PR into `dev`

**Asked:** add accessibility following the Kol Zchut page, after specifying it together in a multiple-choice questionnaire.

**Done:** the questionnaire (`intake/accessibility/`), then everything in DESIGN.md section 13: menu with three adjustments, statement page, spoken changes, wardrobe description, form mistakes, stop button, focus ring.

**Agents**
- `code-reviewer`, on the uncommitted change: 9 real bugs, all fixed. The worst: the skip link put `#app` in the address, and the router then ignored a successful login.
- `security-review` was handed the previous branch's commits, not this change, so `security-reviewer` read `git diff --cached` instead: no high or medium findings.

**Decisions**
- User: all 15 answers, which matched the recommendations. The answers came pasted in chat.
- Agent: no ready-made accessibility widget. The site itself is accessible and the menu only adds to it.
- Agent: "call me and we will plan together" uses the existing create and call requests, so the backend did not change.
- Agent: the statement says plainly that no expert has checked the site yet.

**Went wrong**
- The planner's hidden heading became visible while focused and shifted the page, so the first click after arriving missed. The browser test looked flaky; repeating the exact route (home, then planner) showed it every time. Never let a `.sr` element change layout on focus.
- The browser tests hit the limit of 10 new requests an hour. Restart the local backend between runs; do not raise the limit.

**Checked:** 50 backend tests, frontend build, 7 browser tests (5 new) on the local app. axe-core on 17 screens, normal and high contrast: clean. It was run from another project's copy and is not a dependency here.

**Open**
- The carpenter's name, phone and email for accessibility enquiries, in `frontend/src/statement.ts`. The statement is incomplete without them. Waits for the user.
- A check by an accessibility expert and with a real screen reader. Neither was done.
