---
name: verify-project
description: Run the full verification suite (backend tests, frontend tests, lint, build and smoke checks) for the financial dashboard. Use before finishing any task, before committing, or when asked to check that "everything works".
---

# Skill: verify-project

Verifies that backend and frontend are healthy using the same commands that [testing.md](../../rules/testing.md) and [git-workflow.md](../../rules/git-workflow.md) require.

## When to use
- Before declaring a task done or creating a commit.
- After changing dependencies, Dockerfiles, `docker-compose.yml` or `vite.config.ts`.
- When the user asks to verify that the app works.

## Steps

1. **Start the stack** (from the repo root). If it was already down, remember to stop it at the end.
   ```bash
   docker compose ps                 # is it already running?
   docker compose up --build -d
   ```
   After adding npm dependencies use `docker compose up --build -V -d` (the `/app/node_modules` anonymous volume keeps old packages).

2. **Backend tests**
   ```bash
   docker compose exec -T backend python -m pytest -q
   ```

3. **Frontend tests, lint and build**
   ```bash
   docker compose exec -T frontend npm test
   docker compose exec -T frontend npm run lint
   docker compose exec -T frontend npm run build
   ```

4. **Timezone check** for date logic in the frontend (see testing rule §6):
   ```bash
   docker compose exec -T -e TZ=America/Bogota frontend npx vitest run
   ```

5. **Smoke checks**
   ```bash
   curl -s http://localhost:8000/health                 # {"status":"ok"}
   curl -s http://localhost:5173/health                 # same, through the Vite proxy
   curl -s http://localhost:8000/api/metrics/facets     # min_date / max_date of the rolling window
   curl -s -o /dev/null -w "%{http_code}\n" http://localhost:5173/
   ```

6. **Stop the stack** if it was not running before: `docker compose down`.

## Report
Summarize as a table: command → result (e.g. `pytest -q` → `N passed`). Report warnings too (e.g. chunk size, deprecations) and never claim success for a step that was not run.
