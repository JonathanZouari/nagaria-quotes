# Nagaria: wardrobe planner and quotes

A web app for a carpentry shop. The customer plans a wardrobe in 3D and sees a price range; the carpenter checks, edits and approves the quote.
The app itself is in Hebrew, right to left.

[Live site](https://frontend-production-29a55edc.up.railway.app) · [Development site](https://frontend-development-5d27e698.up.railway.app) · [Guide for students and new developers (Hebrew)](CONTRIBUTING.md)

## Screenshots

All customers shown are invented.

**Planner.** Sizes, doors, materials and sections change the 3D wardrobe and the price range right away. The sample clothes are in real size, to show scale. Below is the voice agent, shown only when an OpenAI key is set.

![Planner: a 3D wardrobe with sample clothes, the options panel and the price range](docs/screenshots/planner.png)

**Night lighting.** LED strips under the shelves, in a room as dark as the customer chooses.

![The same wardrobe with warm shelf lighting in a dark room](docs/screenshots/planner-night.png)

| Home page | Comparing catalog models |
|---|---|
| ![Home page with a closed 3D wardrobe](docs/screenshots/home.png) | ![Three catalog models side by side, with the differences highlighted](docs/screenshots/compare.png) |

| Carpenter: requests by status | Carpenter: checking a quote |
|---|---|
| ![Board with a column for each status, stuck requests marked](docs/screenshots/board.png) | ![A request with its drawing and editable price lines](docs/screenshots/quote.png) |

## Structure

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
| backend | `DATABASE_URL`, `OWNER_PASSWORD` (login to `/admin`), `SESSION_SECRET`, `PORT`, and for the voice agent `OPENAI_API_KEY` (empty: the agent is not shown) and `VOICE_MONTHLY_MINUTES` (default 300; one day may use a fifth of it) |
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

One server accepts 10 new requests an hour and the browser tests make more, so run them in two parts and restart the backend between them:
`npm run e2e -- voice clothes board`, then `npm run e2e -- access catalog flow light pictures`.
GitHub runs everything on each pull request (`.github/workflows/test.yml`).

## Pictures of the catalog models

`frontend/src/pictures` holds three pictures of each model, drawn from the site's own 3D. After adding or changing a model in
`backend/app/catalog.py`, or changing how the wardrobe looks, draw them again with the app running locally:

```bash
cd frontend && BASE_URL=http://localhost:5180 npm run pictures      # add `-- <model id>` for one model
```

## Good to know

- The starting prices are an invented estimate. The carpenter must go over them in `/admin/settings` before a real quote.
