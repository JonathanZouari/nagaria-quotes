# First version, from questionnaire to production
2026-12-24 · before the branch rule, committed straight to `dev` and `main` · no PR

**Asked:** an app for a carpentry shop with too many quote requests, with a voice agent later. Then a design, a mockup, and a move to Python, GitHub, Railway and Supabase with two folders, two environments and two services in each.

**Done:** PRD, design spec, clickable mockup, FastAPI backend, TypeScript frontend, both environments live, status page (`docs/status/`).

**Agents**
- Main agent: wrote everything. An earlier Next.js version of the rules and pricing was replaced by Python.
- `security-reviewer` (read-only, whole app), before production. Fixed:
  - an old price could be sent for a wardrobe the customer had since changed;
  - owner edits could land on another customer after a fast switch;
  - the planner froze after a quick click on a removed section;
  - customer edits were lost in four situations;
  - no limit on request size; empty VAT became 0%; odd input returned 500; a missing asset was cached for a year.
  - Its open question, whether a faked `X-Real-IP` beats the login limit, was tested on the development site: it does not.

**Decisions**
- User: wardrobes only; desktop first; Python + HTML/CSS/JS/TS; a new repository. The similar `ANagaria` repository must stay untouched.
- Agent: one Supabase project with two closed schemas, because one free slot was left. Backend has no public address; Caddy passes `/api` to it. Rules live only in Python, so the browser cannot disagree with the price.
- All starting prices are an invented estimate.

**Went wrong**
- `supabase migration new` waits for keyboard input: add `</dev/null`.
- `C:\Users\User` is linked to another Railway project, so an unlinked folder silently targets it. Check `railway status` before any write.
- Setting a Railway region adds to the default one, and the plan allows a single region: set `us-west2` to null.
- Two 3D pages at once crashed headless Chrome: e2e runs with one worker.
- Ports 5173 and 8000 belong to `ANagaria` on this computer: use 5180 and 8010.

**Checked:** 48 backend tests; the full browser flow locally and on development. On production only loading, login and that it is empty.

**Open:** voice agent, PDF, owner editing of the wardrobe, realistic wood (Blender not approved yet), backups, real phones, slow computers.
