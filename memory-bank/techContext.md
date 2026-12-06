# Tech Context

> Fuente: manifiestos, Dockerfiles y configuración del repositorio. Última verificación: 2026-12-06.

## Stack

| Capa | Tecnología | Evidencia |
|---|---|---|
| Backend | Python 3.13, FastAPI, Pydantic, uvicorn | [backend/Dockerfile](../backend/Dockerfile) (`python:3.13-slim`), [requirements.txt](../backend/requirements.txt) |
| Frontend | React 19, TypeScript ~6.0, Vite 8 | [package.json](../frontend/package.json) |
| Estilos | Tailwind CSS 4 (`@tailwindcss/vite`), componentes estilo shadcn/ui | [components.json](../frontend/components.json), [index.css](../frontend/src/index.css) |
| Gráficos | Recharts 3 | `package.json` |
| Tests | pytest + httpx (`TestClient`) en backend; Vitest 4 en frontend | `requirements.txt`, `package.json` |
| Lint | ESLint 9 + typescript-eslint + react-hooks (solo frontend) | [eslint.config.js](../frontend/eslint.config.js) |
| Contenedores | Docker + Docker Compose | [docker-compose.yml](../docker-compose.yml) |

## Dependencias clave

**Backend** — [requirements.txt](../backend/requirements.txt), **sin versiones fijadas** y runtime y desarrollo mezclados:
`fastapi`, `uvicorn[standard]`, `debugpy`, `pytest`, `pytest-cov`, `httpx`.

**Frontend** — [package.json](../frontend/package.json):
- Runtime: `react`, `react-dom`, `recharts`, `lucide-react` (iconos), `class-variance-authority`, `clsx`, `tailwind-merge` (helper `cn()` en [utils.ts](../frontend/src/lib/utils.ts)).
- Dev: `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `@vitest/coverage-v8`, `eslint`, `tailwindcss`.
- Scripts: `dev`, `build` (`tsc -b && vite build`), `lint`, `preview`, `test`, `test:watch`, `test:coverage`.

## Base de datos
**No hay.** Los datos se generan en memoria en cada petición (`generate_mock_movements(seed=42)` en [routes.py](../backend/app/routes.py)). No hay ORM, driver ni servicio de BD en `requirements.txt` ni en `docker-compose.yml`.

## Docker
[docker-compose.yml](../docker-compose.yml) define dos servicios, ambos en **modo desarrollo** (no existe configuración de producción):

| Servicio | Imagen base | Puertos | Comando | Volúmenes |
|---|---|---|---|---|
| `backend` | `python:3.13-slim` | `8000` (API), `5678` (debugpy) | `python -m debugpy --listen 0.0.0.0:5678 -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload` | `./backend:/app` |
| `frontend` | `node:24-alpine` | `5173` | `npm run dev -- --host 0.0.0.0 --port 5173` | `./frontend:/app`, `/app/node_modules` (anónimo) |

- `frontend` recibe `API_PROXY_TARGET=http://backend:8000` y declara `depends_on: backend`, sin `healthcheck`.
- La imagen del frontend usa `npm install`, no `npm ci`.
- Comandos:
  ```bash
  docker compose up --build -d   # levantar
  docker compose down            # apagar
  docker compose exec backend  python -m pytest -q
  docker compose exec frontend npm test        # también: npm run lint, npm run build
  ```

## Configuración y variables de entorno
| Variable | Dónde se lee | Valor por defecto |
|---|---|---|
| `API_PROXY_TARGET` | [vite.config.ts](../frontend/vite.config.ts) (proxy de `/api` y `/health`) | `http://localhost:8000`; Compose: `http://backend:8000` |
| `VITE_API_BASE_URL` | [metrics-api.ts](../frontend/src/lib/metrics-api.ts) | `""` (usa el proxy) |

- CORS en [main.py](../backend/app/main.py): `allow_origins=["*"]` con `allow_credentials=True`.
- Alias `@` → `src` en `vite.config.ts` y [tsconfig.app.json](../frontend/tsconfig.app.json). `verbatimModuleSyntax: true`; `strict` no está declarado.
- `frontend/.env.example` y `frontend/package-lock.json` están restringidos por la política de exclusión de contenido y no se han leído.

## URLs locales
| URL | Contenido |
|---|---|
| http://localhost:5173 | Dashboard |
| http://localhost:8000/health y http://localhost:5173/health | `{"status":"ok"}` |
| http://localhost:8000/docs | Swagger (`Financial Metrics API`) |
| `localhost:5678` | debugpy (attach remoto, no espera al cliente) |
