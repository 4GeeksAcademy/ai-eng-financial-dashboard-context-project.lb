# Financial Metrics Dashboard

<!-- hide -->

By [@marcogonzalo](https://github.com/marcogonzalo) and [other contributors](https://github.com/4GeeksAcademy/ai-eng-financial-dashboard-context-project/graphs/contributors) at [4Geeks Academy](https://4geeksacademy.com/)

[![build by developers](https://img.shields.io/badge/build_by-Developers-blue)](https://4geeks.com)
[![4Geeks Academy](https://img.shields.io/twitter/follow/4geeksacademy?style=social&logo=x)](https://x.com/4geeksacademy)

_Estas instrucciones están [disponibles en español](./README.es.md)._

**Before you start**: 📗 [Read the instructions](https://4geeks.com/lesson/how-to-start-a-project) on how to start a coding project.

<!-- endhide -->

---

_Financial metrics dashboard with a React + TypeScript frontend and a FastAPI backend._

## Recommended steps

1. Fork this repository to your account.
2. Open your fork in GitHub Codespaces or clone it and run it in your local environment.
3. Run your AI agent to inspect both frontend and backend.
4. Document the proposed rules and memory bank in your fork.
5. Refine and validate the rules until they fit the project's real workflow.

## Expected agents directory structure

```text
./.agents
└─ /rules
   └─ <rule-name>.md
└─ /skills
   └─ /<skill-name>
      └─ /SKILL.md
```

## How to run locally

```bash
docker compose up --build
```

The frontend uses the Vite proxy for `/api` and `/health` by default, so no extra environment variables are required with Docker Compose or Codespaces.
The proxy target is read from `API_PROXY_TARGET`: Docker Compose sets it to `http://backend:8000`, and when you run `npm run dev` directly on your machine it falls back to `http://localhost:8000`.
If you need the browser to call a different backend origin directly (bypassing the proxy), copy `frontend/.env.example` to `.env` and set `VITE_API_BASE_URL`. The backend then has to allow that frontend origin: set `CORS_ALLOW_ORIGINS` on the backend to a comma-separated list of origins (default: `http://localhost:5173,http://127.0.0.1:5173`).

- Frontend: http://localhost:5173
- Backend: http://localhost:8000 (health check: http://localhost:8000/health, also reachable through the proxy at http://localhost:5173/health)
- API documentation: http://localhost:8000/docs
- Python debugger (debugpy): `localhost:5678` — attach from VS Code with a "Python: Remote Attach" configuration (the backend does not wait for the debugger to start)

Backend Python dependencies are pinned: runtime packages in `backend/requirements.txt` and development/test tools (`debugpy`, `pytest`, `pytest-cov`, `httpx2`) in `backend/requirements-dev.txt`, which only the development image installs.

### Production-like stack

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

- App: http://localhost:8080. nginx serves the built frontend and proxies `/api` and `/health` to the backend.
- The backend runs plain `uvicorn` (no debugger, no `--reload`, no dev dependencies) and is not published on the host.

### API endpoints and frontend usage

The dashboard UI gets all its figures from backend aggregations (no business calculations in the browser):

| UI element | Endpoint |
|---|---|
| Period label and the All / B2B / B2C segment selector | `GET /api/metrics/facets` |
| KPI cards and both monthly charts | `GET /api/metrics/summary?group_by=month` |
| "Latest Period vs. Previous" card (latest month vs. previous period of equal length) | `GET /api/metrics/comparison` |
| "Top Outcome Categories" card | `GET /api/metrics/categories/top?operation_type=outcome&limit=5` |
| "Outcome Alerts" card (threshold 30%) | `GET /api/metrics/alerts?group_by=month&threshold=0.3` |

The segment selector adds `business_type=B2B|B2C` to the last four requests. That is why the UI does not call `/api/metrics/b2b` or `/api/metrics/b2c` (equivalent to filtering by `business_type`), nor the raw movements list `/api/metrics`; they remain available for API clients. Explore them at `/docs`.

Invalid query parameters return `422`, including a date range where `start_date` is after `end_date`.

---

This and many other projects are built by students as part of the [Career Programs](https://4geeksacademy.com/compare-programs) at [4Geeks Academy](https://4geeksacademy.com). By [@marcogonzalo](https://github.com/marcogonzalo) and [other contributors](https://github.com/4GeeksAcademy/ai-eng-financial-dashboard-context-project/graphs/contributors). Find out more about [AI Engineering](https://4geeksacademy.com/en/coding-bootcamps/ai-engineering), [Data Science & Machine Learning](https://4geeksacademy.com/en/coding-bootcamps/data-science-ml), [Cybersecurity](https://4geeksacademy.com/en/coding-bootcamps/cybersecurity) and [Full-Stack Software Developer with AI](https://4geeksacademy.com/en/coding-bootcamps/full-stack-developer).
