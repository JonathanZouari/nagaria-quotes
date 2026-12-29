# הנגרייה: תכנון ארון והצעת מחיר

The customer plans a wardrobe in 3D and sees a price range; the carpenter checks, edits and approves the quote.
Product: `PRD.md`. Design: `DESIGN.md`. `mockup/` and `intake/` are the earlier clickable mockup and questionnaires.

```
backend/    Python: FastAPI + Postgres. All sizes, rules and prices are decided here.
frontend/   HTML, CSS, TypeScript + Three.js, built by Vite and served by Caddy. Caddy passes /api to the backend.
supabase/   The database: migrations and the settings of the local copy, for the Supabase CLI.
```

## Environments

| Railway environment | GitHub branch | Database area |
|---|---|---|
| `development` | `dev` | schema `dev`, role `nagaria_dev` |
| `production` | `main` | schema `prod`, role `nagaria_prod` |

Each has two services, `backend` and `frontend`. Only the frontend has a public address.
Work on `dev`, check it on the development site, then merge into `main`.

| Service | Variables |
|---|---|
| backend | `DATABASE_URL`, `OWNER_PASSWORD` (login to `/admin`), `SESSION_SECRET`, `PORT`, `OPENAI_API_KEY` (Noa and the voice agent; without it both are hidden) |
| frontend | `BACKEND_URL` (private address of the backend), `PORT` |

## Run locally

```bash
supabase db start                # Postgres on port 55422, built from supabase/migrations. Needs Docker

cd backend                       # fill .env from .env.example first
uv venv && uv pip install -r requirements-dev.txt
.venv/Scripts/python -m uvicorn app.main:app --port 8010 --env-file .env

cd frontend
npm install && BACKEND_URL=http://localhost:8010 npm run dev -- --port 5180   # http://localhost:5180
```

`NOA_FAKE=1` in `backend/.env` gives Noa canned answers without a key. The browser tests need it or a real key. It is ignored on Railway.

## Changing the database

The tables are defined only in `supabase/migrations`. The backend no longer creates them.

```bash
supabase migration new <name> </dev/null    # then write the SQL in the new file
supabase db reset --local                   # rebuilds the local database from all migrations, and empties it
supabase db push --linked --dry-run         # shows what would run in the cloud
supabase db push --linked                   # runs it
```

- **Both areas share one cloud database, so a push reaches every migration in the folder.** Write a change for `dev.` first.
  When it works on the development site, add a second migration with the same change for `prod.`, and push it before merging into `main`.
- Push before the code that needs the change is deployed. Add columns; do not rename or remove one the running code still uses.
- End a new table with `alter table <area>.<table> owner to nagaria_<area>`, or the backend cannot use it.
- Never edit a migration that was already pushed. Write a new one.
- A new computer needs `supabase login` and `supabase link --project-ref <ref>` once.

## Invented customers for the development site

```bash
cd backend && railway run --service backend --environment development '.venv\Scripts\python' seed.py
```

Adds 24 requests in every status, priced by the real rules. Running it again replaces only its own rows (phones starting with `0500000`).
Their links change each time. It refuses to run on production.

## Tests

```bash
cd backend && .venv/Scripts/python -m pytest -q --cov=app          # empties the local tables
cd frontend && BASE_URL=http://localhost:5180 OWNER_PASSWORD=... npm run e2e   # adds a request: never against production
```

## Voice agent

The browser talks to OpenAI directly; `backend/app/voice.py` opens the call, holds the key, and ends the call after 8 minutes.
Limits: 5 calls a day for a customer and 30 for the whole site (`projects.py`). Set a spending limit in the OpenAI account as well.
The automatic tests never call OpenAI. After changing the model or the instructions, have a real conversation in Hebrew.
Push the two `voice_conversations` migrations to the cloud database before deploying this code.

## Good to know

- The starting prices are an invented estimate. The carpenter must go over them in `/admin/settings` before a real quote.
