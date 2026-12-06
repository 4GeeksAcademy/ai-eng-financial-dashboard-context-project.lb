# Tech Context

> Fuente: manifiestos, Dockerfiles y configuración del repositorio. Última verificación: 2026-12-06.

## Stack

| Capa | Tecnología | Evidencia |
|---|---|---|
| Backend | Python 3.13, FastAPI, Pydantic, uvicorn | [backend/Dockerfile](../backend/Dockerfile) (`python:3.13-slim`), [requirements.txt](../backend/requirements.txt) |
| Frontend | React 19, TypeScript ~6.0, Vite 8 | [package.json](../frontend/package.json) |
| Estilos | Tailwind CSS 4 (`@tailwindcss/vite`), componentes estilo shadcn/ui | [components.json](../frontend/components.json), [index.css](../frontend/src/index.css) |
| Gráficos | Recharts 3 | `package.json` |
| Tests | pytest + httpx2 (`TestClient`) en backend; configuración en [pyproject.toml](../backend/pyproject.toml), donde las `DeprecationWarning` nuevas hacen fallar la suite; Vitest 4 en frontend | [requirements-dev.txt](../backend/requirements-dev.txt), `package.json` |
| Lint | ESLint 9 + typescript-eslint + react-hooks (solo frontend) | [eslint.config.js](../frontend/eslint.config.js) |
| CI | GitHub Actions: jobs `backend` (pytest), `frontend` (lint, Vitest en UTC y `America/Bogota`, build) y `docker` (compose config + build de producción) | [ci.yml](../.github/workflows/ci.yml) |
| Contenedores | Docker + Docker Compose (desarrollo y producción); nginx en producción | [docker-compose.yml](../docker-compose.yml), [docker-compose.prod.yml](../docker-compose.prod.yml) |

## Dependencias clave

**Backend** — versiones fijadas y separadas:
- Runtime, en [requirements.txt](../backend/requirements.txt): `fastapi==0.165.0`, `uvicorn[standard]==0.55.0`.
- Desarrollo, en [requirements-dev.txt](../backend/requirements-dev.txt) (incluye `-r requirements.txt`): `debugpy`, `httpx2`, `pytest`, `pytest-cov`. Solo lo instala el target `dev` del Dockerfile.

**Frontend** — [package.json](../frontend/package.json):
- Runtime: `react`, `react-dom`, `recharts`, `lucide-react` (iconos), `class-variance-authority`, `clsx`, `tailwind-merge` (helper `cn()` en [utils.ts](../frontend/src/lib/utils.ts)).
- Dev: `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `@vitest/coverage-v8`, `eslint`, `tailwindcss`.
- Scripts: `dev`, `build` (`tsc -b && vite build`), `lint`, `preview`, `test`, `test:watch`, `test:coverage`.
- Build: [vite.config.ts](../frontend/vite.config.ts) separa las dependencias en `react-vendor` (~190 kB), `charts-vendor` (Recharts y d3, ~354 kB) y `vendor`, con el código de la app en `index` (~20 kB). Ningún chunk supera 500 kB y un cambio en la app no invalida la caché de las dependencias. Si se añade una dependencia grande, se le asigna un grupo en `codeSplitting.groups`.

## Base de datos
**No hay.** Los datos se generan en memoria en cada petición (`generate_mock_movements(seed=42)` en [routes.py](../backend/app/routes.py)). No hay ORM, driver ni servicio de BD en `requirements.txt` ni en `docker-compose.yml`.

## Docker
Ambos Dockerfiles son multi-stage, con targets `dev` y `prod`.

**Desarrollo** — [docker-compose.yml](../docker-compose.yml):

| Servicio | Imagen base | Puertos | Comando | Volúmenes |
|---|---|---|---|---|
| `backend` (`dev`) | `python:3.13-slim` | `8000` (API), `5678` (debugpy) | `python -m debugpy --listen 0.0.0.0:5678 -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload` | `./backend:/app` |
| `frontend` (`dev`) | `node:24-alpine` | `5173` | `npm run dev -- --host 0.0.0.0 --port 5173` | `./frontend:/app`, `/app/node_modules` (anónimo) |

- `backend` tiene `healthcheck` (`urllib` → `/health`), y `frontend` espera a `service_healthy`.
- `frontend` recibe `API_PROXY_TARGET=http://backend:8000`. La imagen instala con `npm ci`.

**Producción** — [docker-compose.prod.yml](../docker-compose.prod.yml):

| Servicio | Imagen base | Puertos | Comando |
|---|---|---|---|
| `backend` (`prod`) | `python:3.13-slim` | `expose: 8000` (no publicado en el host) | `uvicorn app.main:app --host 0.0.0.0 --port 8000` |
| `frontend` (`prod`) | `nginx:1.29-alpine` | `8080:80` | sirve `dist/` y hace proxy de `/api/` y `/health` ([default.conf.template](../frontend/nginx/default.conf.template)) |

Comandos:
```bash
docker compose up --build -d                              # desarrollo
docker compose -f docker-compose.prod.yml up --build -d   # producción (http://localhost:8080)
docker compose down
docker compose exec backend  python -m pytest -q
docker compose exec frontend npm test        # también: npm run lint, npm run build
```

## Configuración y variables de entorno
| Variable | Dónde se lee | Valor por defecto |
|---|---|---|
| `API_PROXY_TARGET` | [vite.config.ts](../frontend/vite.config.ts) (proxy de `/api` y `/health`) | `http://localhost:8000`; Compose: `http://backend:8000` |
| `VITE_API_BASE_URL` | [metrics-api.ts](../frontend/src/lib/metrics-api.ts) | `""` (usa el proxy) |
| `CORS_ALLOW_ORIGINS` | [main.py](../backend/app/main.py) | `http://localhost:5173,http://127.0.0.1:5173` |

- CORS en [main.py](../backend/app/main.py): orígenes de `CORS_ALLOW_ORIGINS`, `allow_credentials=False`, solo `GET`. Errores no previstos → `500` `{"detail", "code"}` y traza en el logger `app`.
- Alias `@` → `src` en `vite.config.ts` y [tsconfig.app.json](../frontend/tsconfig.app.json). `verbatimModuleSyntax: true` y `strict: true`.
- `frontend/.env.example` y `frontend/package-lock.json` están restringidos por la política de exclusión de contenido y no se han leído.

## URLs locales
| URL | Contenido |
|---|---|
| http://localhost:5173 | Dashboard |
| http://localhost:8000/health y http://localhost:5173/health | `{"status":"ok"}` |
| http://localhost:8000/docs | Swagger (`Financial Metrics API`) |
| `localhost:5678` | debugpy (attach remoto, no espera al cliente) |
| http://localhost:8080 | Stack de producción (nginx) |
