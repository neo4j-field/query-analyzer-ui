# CLAUDE.md

Web app for analyzing Neo4j query logs. It reads the SQLite files produced by the
[Neo4jqueryprocessor](https://github.com/ravi-anthapu/Neo4jqueryprocessor) tool and shows
dashboards and charts (query counts, estimated time, page hits, page faults, percentiles).

## Layout

- `flask/` — Python 3.11 Flask backend (`app.py`, `queries_flask.py`, `models.py`, `util.py`).
- `ui/` — TypeScript React frontend (Vite, MUI, chart.js, MUI X Charts/DataGrid).
  - `ui/src/components/` — `dashboard`, `performanceOverview`, `percentilesDashboard`, `parts`.
  - `ui/src/util/` — `constants.ts`, `helpers.ts`.
- `databases/` — SQLite log files to analyze. Git-ignored. Flask reads `.db`, `.sqlite`, `.sqlite3` files here.
- `compose.yaml` — Docker Compose for both services (Flask on 8000, UI on 5173).
- `scripts/`, `assets/`, `databases-old/` — helpers, README images, old data.

## Backend (`flask/`)

- Setup: `python -m venv .venv && source .venv/bin/activate && python -m pip install -r requirements.txt`
- Env: copy `.env.template` to `.env` (`DATABASE_DIRNAME`, optional `OPENAI_API_KEY`).
- Run: `./start.sh` (same as `python -m flask --app app run --port=8000`).
- `app.py` exits at startup if the database directory does not exist.
- Each SQLite file becomes a SQLAlchemy bind keyed by file name.
- Routes: `/apimetadata/dblist`, `/read-sqlite/<endpoint>`, `/read-sqlite/getquerytext/<query_id>`, `/openai/percentile` (POST).
- SQL lives in `queries_flask.py`. The OpenAI feature is optional and is off if the client cannot connect.

## Frontend (`ui/`)

- Setup: copy `.env.template` to `.env` (`VITE_API_URI`, `VITE_MUI_PALETTE_MODE`, `VITE_ENABLE_GENAI`).
- Run: `npm install && npm run dev` (dev server). `npm run serve` uses port 5173 on all hosts.
- Check: `npm run tsc` (types), `npm run lint` (ESLint, zero warnings allowed), `npm run build`.
- Style: Prettier through `prettier-config-nick`, enforced by ESLint.

## Docker

`docker compose build && docker compose up -d`, then open http://localhost:5173/. Both `ui/.env` and
`flask/.env` must exist first because the Dockerfiles copy them.

## Notes

- Node version: current LTS (Node 26). See `ui/Dockerfile` and `ui/.nvmrc`.
- No automated tests and no CI exist yet (`flask/tests/` is empty).
- Do not commit `.env`, `databases/`, `flask/instance/`, or `.venv/`.
