# הנגרייה: תכנון ארון והצעת מחיר

The customer plans a wardrobe in 3D and sees a price range; the carpenter checks, edits and approves the quote.
Product: `PRD.md`. Design: `DESIGN.md`. `mockup/` and `intake/` are the earlier clickable mockup and questionnaires.

```
backend/    Python: FastAPI + Postgres. All sizes, rules and prices are decided here.
frontend/   HTML, CSS, TypeScript + Three.js, built by Vite and served by Caddy. Caddy passes /api to the backend.
supabase/   The migration that splits one Supabase project into two closed areas, dev and prod.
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
| backend | `DATABASE_URL`, `OWNER_PASSWORD` (login to `/admin`), `SESSION_SECRET`, `PORT` |
| frontend | `BACKEND_URL` (private address of the backend), `PORT` |

## Run locally

```bash
docker run -d --name nagaria-db -e POSTGRES_PASSWORD=postgres -p 127.0.0.1:55432:5432 postgres:17-alpine

cd backend                       # fill .env from .env.example first
uv venv && uv pip install -r requirements-dev.txt
.venv/Scripts/python -m uvicorn app.main:app --port 8010 --env-file .env

cd frontend
npm install && BACKEND_URL=http://localhost:8010 npm run dev -- --port 5180   # http://localhost:5180
```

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

## Good to know

- The starting prices are an invented estimate. The carpenter must go over them in `/admin/settings` before a real quote.
- The tables are created from `backend/schema.sql` when the backend starts. It only adds what is missing; changing an existing column needs a migration.
