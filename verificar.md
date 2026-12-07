# verificar.md — Verificación del repositorio

> Última verificación: **2026-12-06** tras corregir P4–P12 y P16 (fusionado en `main` como `baae4f6`). CI en GitHub verificada el 2026-12-07.
> Primera auditoría: 2026-12-03 sobre `954f812`.
> Cada afirmación se respalda con rutas reales y con ejecución real: `docker compose`, `curl`, `pytest`, `vitest`, `eslint` y `vite build`. Se ha seguido la skill [verify-project](./.agents/skills/verify-project/SKILL.md).
>
> Nota: `frontend/.env.example` y `frontend/package-lock.json` están **restringidos por la política de exclusión de contenido** de la organización y no se han leído ni modificado. Lo que dependa de ellos se marca como ❓. `frontend/src/assets/hero.png`, también restringido, lo eliminó el propietario del repo en `4e80365` (ver X29).

---

## 0. Resultado de la última ejecución (2026-12-06)

| Comando | Resultado |
|---|---|
| `docker compose up --build -V -d` | ambos contenedores `Up`; el backend queda `healthy` (healthcheck) antes de arrancar el frontend |
| `docker compose exec -T backend python -m pytest -q` | **48 passed, 0 warnings** (las `DeprecationWarning` nuevas hacen fallar la suite; ver [pyproject.toml](./backend/pyproject.toml)) |
| `docker compose exec -T frontend npm test` | **35 passed** (4 archivos: utils, validación de la API y componentes) |
| `docker compose exec -T -e TZ=America/Bogota frontend npx vitest run` | **35 passed** |
| `docker compose exec -T frontend npm run lint` / `npx tsc -b` (con `strict`) | sin errores |
| `docker compose exec -T frontend npm run build` | OK, **sin avisos**: `index` 20 kB, `react-vendor` 190 kB, `charts-vendor` 354 kB, `vendor` 28 kB |
| `curl :8000/health` / `curl :5173/health` | `200 {"status":"ok"}` en ambos |
| `curl :5173/` | `200`, HTML de Vite |
| `GET /api/metrics/facets` | `min_date 2025-12-02`, `max_date 2026-11-27` |
| `openapi.json` / `GET /api/metrics` | 9 rutas (parámetros `start_date`/`end_date` sin cambios) / 360 movimientos |
| `GET /api/metrics?start_date=2026-05-01&end_date=2026-01-01` (y en `/summary`) | `422`, `msg: "start_date must be on or before end_date"` |
| `curl -H "Origin: http://evil.example" :8000/health` | sin cabeceras `access-control-*`; con `Origin: http://localhost:5173` → `access-control-allow-origin` sin credenciales |
| `docker compose -f docker-compose{,.prod}.yml config -q` | OK (igual que el job `docker` de la CI) |
| `docker compose -f docker-compose.prod.yml up --build -d` | backend `healthy`; en `:8080`, `/`, `/health`, `/api/metrics/facets` y rutas SPA (`/dashboard/x`) devuelven `200`; la imagen de producción no incluye `debugpy` ni `pytest`; nginx sirve los 5 chunks JS y la CSS con `200` |

---

## 1. Instrucciones de Ejecución

### 1.1 Requisitos

| Herramienta | Versión usada por el proyecto | Fuente |
|---|---|---|
| Docker + Docker Compose | — | [docker-compose.yml](./docker-compose.yml), [docker-compose.prod.yml](./docker-compose.prod.yml) |
| Python (contenedor) | `python:3.13-slim` | [backend/Dockerfile](./backend/Dockerfile) |
| Node (contenedor) | `node:24-alpine` | [frontend/Dockerfile](./frontend/Dockerfile) |
| nginx (solo producción) | `nginx:1.29-alpine` | [frontend/Dockerfile](./frontend/Dockerfile) |

### 1.2 Desarrollo (método por defecto)

```bash
docker compose up --build -d     # segundo plano
docker compose up --build -V -d  # tras añadir dependencias npm (renueva el volumen /app/node_modules)
docker compose ps
docker compose down
```

| Servicio | Puerto host → contenedor | Comando real | Origen |
|---|---|---|---|
| `backend` (target `dev`) | `8000:8000` (API), `5678:5678` (debugpy) | `python -m debugpy --listen 0.0.0.0:5678 -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload` | [backend/Dockerfile](./backend/Dockerfile) |
| `frontend` (target `dev`) | `5173:5173` | `npm run dev -- --host 0.0.0.0 --port 5173` | [frontend/Dockerfile](./frontend/Dockerfile) |

Ambos servicios montan su código como volumen, así que hay *hot reload*. El `backend` tiene un `healthcheck` (`urllib` → `/health`), y `frontend` espera a que esté sano (`depends_on: condition: service_healthy`).

### 1.3 Producción (`docker-compose.prod.yml`)

```bash
docker compose -f docker-compose.prod.yml up --build -d   # http://localhost:8080
docker compose -f docker-compose.prod.yml down
```

| Servicio | Puerto | Qué ejecuta |
|---|---|---|
| `backend` (target `prod`) | solo `expose: 8000`, no se publica en el host | `uvicorn app.main:app --host 0.0.0.0 --port 8000`, sin `debugpy` ni `--reload`; solo dependencias de runtime |
| `frontend` (target `prod`) | `8080:80` | nginx sirve el `dist/` de `vite build` y hace proxy de `/api/` y `/health` a `API_PROXY_TARGET`, con *fallback* SPA a `index.html` ([default.conf.template](./frontend/nginx/default.conf.template)) |

### 1.4 URLs reales (desarrollo)

| URL | Qué devuelve | Resultado observado |
|---|---|---|
| http://localhost:5173 | SPA React (dashboard) | `200` |
| http://localhost:5173/api/... | Proxy de Vite → `API_PROXY_TARGET` (`http://backend:8000` en Compose) | `200`, JSON |
| http://localhost:5173/health | Proxy de Vite → `/health` | `200`, `{"status":"ok"}` |
| http://localhost:8000/health | `{"status":"ok"}` | `200` |
| http://localhost:8000/docs | Swagger UI | `200` |

### 1.5 Endpoints del backend ([backend/app/routes.py](./backend/app/routes.py))

| Método y ruta | Parámetros query | Respuesta |
|---|---|---|
| `GET /health` | — | `{"status": "ok"}` |
| `GET /api/metrics` | `start_date`, `end_date`, `category`, `operation_type` (opcionales) | `list[FinancialMovement]` |
| `GET /api/metrics/facets` | — | `MetricsFacets` (`min_date`/`max_date` son `null` si no hay movimientos) |
| `GET /api/metrics/summary` | `group_by` (`day`/`week`/`month`, def. `month`), fechas, `category`, `operation_type`, `business_type` | `list[MetricsSummaryItem]` |
| `GET /api/metrics/categories/top` | `operation_type` (def. `outcome`), `limit` (1–20, def. 5), fechas, `business_type` | `list[TopCategoryItem]` |
| `GET /api/metrics/comparison` | **`start_date`, `end_date` obligatorios**, `business_type` | `MetricsComparison` |
| `GET /api/metrics/alerts` | `threshold` (≥0, def. `0.3`), `group_by`, fechas, `business_type` | `list[MetricsAlert]` |
| `GET /api/metrics/b2b` · `/b2c` | igual que `/api/metrics` | filtrado por `business_type` |

Devuelven `422`: `?category=foo`, `limit=21`, `threshold=-1`, `/comparison` sin fechas y cualquier rango con `start_date > end_date` (dependencias `get_date_range` / `get_required_date_range`). Todos tienen test.

### 1.6 Tests, lint y build

```bash
docker compose exec -T backend  python -m pytest -q
docker compose exec -T frontend npm test
docker compose exec -T -e TZ=America/Bogota frontend npx vitest run
docker compose exec -T frontend npm run lint
docker compose exec -T frontend npm run build
```

Dependencias Python con versión fijada: runtime en [requirements.txt](./backend/requirements.txt) (`fastapi`, `uvicorn[standard]`); desarrollo en [requirements-dev.txt](./backend/requirements-dev.txt) (`debugpy`, `httpx2`, `pytest`, `pytest-cov`), que solo se instala en el target `dev`. El frontend instala con `npm ci`.

CI: [ci.yml](./.github/workflows/ci.yml) ejecuta en cada push a `main` y en cada PR pytest, lint, Vitest (UTC y `America/Bogota`), build, `compose config` y el build de las imágenes de producción.

### 1.7 Ejecución sin Docker

```bash
cd backend && pip install -r requirements-dev.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

cd frontend && npm ci && npm run dev   # proxy por defecto → http://localhost:8000
```

---

## 2. Resumen del Proyecto

**Qué es:** un dashboard de métricas financieras (ingresos, gastos, beneficio y margen) con frontend React + TypeScript y backend FastAPI. Los datos son **sintéticos y se generan en memoria**: no hay base de datos.

### 2.1 Backend — `backend/`

- [main.py](./backend/app/main.py): `FastAPI(title="Financial Metrics API")`, `CORSMiddleware` con orígenes de `CORS_ALLOW_ORIGINS` (por defecto `localhost:5173`/`127.0.0.1:5173`, sin credenciales, solo `GET`), el `router` y `handle_unexpected_error` (`500` `{"detail", "code"}` + traza en el logger `app`).
- [routes.py](./backend/app/routes.py): modelos Pydantic, lógica de negocio y los 9 endpoints.
  - `generate_mock_movements(seed=42, today=None)`: 12 × 30 = **360 movimientos**. Usa un `random.Random(seed)` **local**, que no altera el estado global de `random`. Admite inyectar `today` para tests.
  - `_year_for_month`: ventana **móvil de 12 meses** que termina antes del mes actual.
  - Agregaciones: `summarize_movements`, `build_top_categories`, `calculate_net_value`, `detect_outcome_alerts`.
- [tests/test_routes.py](./backend/tests/test_routes.py): 48 tests (parametrizados de `422`, CORS, `500` uniforme y alertas con datos controlados).

### 2.2 Frontend — `frontend/`

- [App.tsx](./frontend/src/App.tsx) carga `/api/metrics/facets` y, según el segmento (All/B2B/B2C), [dashboard-data.ts](./frontend/src/lib/dashboard-data.ts) pide en paralelo `summary`, `categories/top`, `alerts` y `comparison` mediante [metrics-api.ts](./frontend/src/lib/metrics-api.ts), con `AbortController`, y valida cada respuesta con [api-validation.ts](./frontend/src/lib/api-validation.ts). Si algo falla, [load-error-alert.tsx](./frontend/src/components/dashboard/load-error-alert.tsx) muestra el error con botón `Retry`. `VITE_API_BASE_URL` (fallback `""`) se lee en `metrics-api.ts`.
- Componentes en [components/dashboard/](./frontend/src/components/dashboard): cabecera con selector de segmento y periodo derivado de `facets`, 4 KPIs, 2 gráficos Recharts y 3 tarjetas (comparison, top categories, alerts).
- [financial-utils.ts](./frontend/src/lib/financial-utils.ts): `computeKPIs`, `computeMonthlyData`, `formatPeriodLabel` y formateadores. Probado en [financial-utils.test.ts](./frontend/src/lib/financial-utils.test.ts).
- Tests de componentes sin DOM con [react-tree.ts](./frontend/src/test/react-tree.ts) (`react-dom/server`).
- Tailwind CSS v4, componentes estilo shadcn/ui, modo oscuro forzado y TypeScript `strict`.

### 2.3 Flujo de datos

```
Navegador ──► :5173 Vite (dev)  ó  :8080 nginx (prod)
                 │  /api/*, /health  → API_PROXY_TARGET = http://backend:8000
                 ▼
              backend FastAPI → generate_mock_movements(seed=42) → filtros → agregaciones → JSON
```

---

## 3. Tabla / Rastro de Verificación

### ✅ Verificado (2026-12-06)

| # | Afirmación | Evidencia |
|---|---|---|
| V1 | El stack de desarrollo se levanta con `docker compose up --build` | Ejecutado; backend `healthy`, frontend `Up` |
| V2 | Frontend en `:5173`, backend en `:8000`, docs en `:8000/docs` | `curl` → `200` |
| V3 | El backend de desarrollo expone `:5678` para debugpy | [Dockerfile](./backend/Dockerfile) (target `dev`), compose, `docker compose ps` |
| V4 | Vite hace proxy de `/api` y `/health` hacia `API_PROXY_TARGET` (`http://backend:8000` en Compose, `http://localhost:8000` por defecto) | [vite.config.ts](./frontend/vite.config.ts); `curl :5173/health` → JSON |
| V5 | El frontend usa `VITE_API_BASE_URL` con fallback a `""` | [metrics-api.ts:11](./frontend/src/lib/metrics-api.ts#L11) |
| V6 | 9 rutas GET | `openapi.json` |
| V7 | CORS restringido a `CORS_ALLOW_ORIGINS`, sin credenciales | [main.py](./backend/app/main.py); `curl` con `Origin` ajeno → sin cabeceras CORS; tests |
| V8 | Datos deterministas (semilla 42), 360 registros ordenados, sin alterar el `random` global | tests `..._returns_full_year_sorted_data` y `..._does_not_alter_global_random_state`; `curl` → 360 |
| V9 | Sin base de datos | sin dependencias de BD |
| V10 | Validación de parámetros → `422` (`category=foo`, `limit=21`, `threshold=-1`, `/comparison` sin fechas, rango invertido) | `curl` + tests parametrizados |
| V11 | Tests backend: 48 passed, sin avisos | `pytest -q` |
| V12 | Tests frontend: 35 passed, también con `TZ=America/Bogota` | `vitest run` |
| V13 | Lint, `tsc` estricto y build OK, sin chunks > 500 kB | `eslint .`, `tsc -b && vite build` |
| V14 | KPIs y gráficos se calculan desde `/api/metrics/summary` | [financial-utils.ts](./frontend/src/lib/financial-utils.ts) |
| V15 | Tipos TS alineados con los modelos Pydantic | [financial-types.ts](./frontend/src/lib/financial-types.ts) |
| V16 | Versiones Python fijadas y runtime separado de desarrollo; `npm ci` en Docker | `requirements*.txt`, Dockerfiles |
| V17 | Existe un stack de producción funcional | `docker-compose.prod.yml` ejecutado; `:8080` → `200` en `/`, `/health`, `/api/...` y rutas SPA |
| V18 | `.agents/rules/` (6), `.agents/skills/` (3) y `memory-bank/` (4) existen | estructura que exige [AGENTS.md](./AGENTS.md) |
| V19 | La CI pasa en GitHub | [ci.yml](./.github/workflows/ci.yml); [ejecución 47726461359](https://github.com/4GeeksAcademy/ai-eng-financial-dashboard-context-project.lb/actions/runs/47726461359) sobre `baae4f6`: jobs `backend`, `frontend` y `docker` en `success` |

### ❌ Incorrecto / Corregido (histórico)

| # | Supuesto inicial | Estado |
|---|---|---|
| X1 | Cabecera `2024 - Full Year` | ✅ Calculada con `formatPeriodLabel` a partir de `facets`. |
| X2 | El frontend usa `mock-data.ts`; `hero.png` sin uso | ✅ `mock-data.ts` eliminado y `hero.png` eliminado (ver X29). |
| X3 | No hacen falta variables de entorno fuera de Docker | ✅ `API_PROXY_TARGET` con fallback a `localhost:8000`. |
| X4 | `.agents/rules`, `.agents/skills` y `memory-bank/` existen | ✅ Los tres existen y están versionados. |
| X5 | El frontend consume las agregaciones | ✅ Usa `facets`, `summary`, `comparison`, `categories/top` y `alerts`. |
| X6 | `/health` accesible desde `:5173` | ✅ El proxy de Vite (y el de nginx en producción) lo reenvía. |
| X7 | Puerto `5678` documentado | ✅ |
| X8 | `<title>` descriptivo | ✅ `Financial Metrics Dashboard`. |
| X9 | Etiqueta de periodo duplicada | ✅ Resuelto con X1. |
| X10 | El test de `comparison` usa `2025-03` fuera de la ventana (U3/T1) | ✅ Ahora `test_metrics_comparison_returns_expected_delta_for_latest_month`. |
| X11 | Builds no reproducibles (U4) | ✅ Versiones fijadas, `npm ci` y `healthcheck`. |
| X12 | `random.seed` global (U5) | ✅ `random.Random` local y `today` inyectable. |
| X13 | Sin configuración de producción (U7) | ✅ `docker-compose.prod.yml` con targets `prod` y nginx. |
| X14 | Se acepta un rango de fechas invertido (P1/E5) | ✅ `422` en los 7 endpoints con fechas mediante `Depends(get_date_range)` / `Depends(get_required_date_range)`. |
| X15 | `build_metrics_facets([])` lanza `IndexError` (P2/E6) | ✅ Devuelve listas vacías y `min_date`/`max_date` a `null`. Contrato actualizado en `financial-types.ts` (`string \| null`); el frontend muestra `—` como periodo y el mensaje de error si no hay fechas. |
| X16 | No hay tests de `422` (P3/T5) | ✅ 25 casos parametrizados: rango invertido, rango de un día válido y parámetros inválidos. |
| X17 | Documentación desalineada con la infraestructura (P13) | ✅ README (EN/ES) documentan `docker-compose.prod.yml`, `:8080` y `requirements-dev.txt`; `techContext.md`, `systemPatterns.md`, `progress.md` y las reglas `backend-conventions`/`testing` actualizados. |
| X18 | CORS refleja cualquier origen con credenciales (P4/A7) | ✅ Orígenes de `CORS_ALLOW_ORIGINS`, `allow_credentials=False`, solo `GET`; 3 tests. |
| X19 | Aserción condicional en el test de alertas (P5/T3) | ✅ Tests con valores exactos de `detect_outcome_alerts` y del endpoint con datos sustituidos (`monkeypatch`). |
| X20 | Sin tests de componentes (P6/T6) | ✅ 16 tests sin DOM (`react-dom/server` + `findHostElements`), comprobados con una mutación. Sin jsdom por la restricción del lockfile, así que los efectos y el flujo de `App.tsx` siguen sin test (ver U4). |
| X21 | Bundle > 500 kB (P7/U8) | ✅ `codeSplitting.groups` en `vite.config.ts`: 4 chunks; el mayor, de 354 kB. Grafo de chunks sin ciclos y chunks evaluados en Node. |
| X22 | Sin CI (P8/D1) | ✅ GitHub Actions: jobs `backend`, `frontend` y `docker`. |
| X23 | Deprecaciones en pytest (P9) | ✅ `httpx2==2.18.0`; el aviso de `opentelemetry._logs` (del propio FastAPI) se filtra y cualquier otra `DeprecationWarning` hace fallar la suite. |
| X24 | Error y vacío con el mismo mensaje, sin reintento (P10/E4) | ✅ `LoadErrorAlert` con `Retry`; con error se ocultan las secciones de datos. |
| X25 | Respuestas sin validar (P11/E2) | ✅ Parsers de [api-validation.ts](./frontend/src/lib/api-validation.ts) en `getJson`; `ApiContractError` indica la ruta exacta. |
| X26 | `strict` no declarado (P12/D5) | ✅ `"strict": true` en `tsconfig.app.json` y `tsconfig.node.json` (el código ya cumplía). |
| X27 | Sin *exception handler* ni logging (P16/E6) | ✅ `handle_unexpected_error`: `500` `{"detail": "Internal server error", "code": "internal_error"}` y `logger.exception`. |
| X28 | Primera ejecución de la CI sin verificar (antes U5) | ✅ El push de `baae4f6` aceptó `.github/workflows/ci.yml` y la ejecución terminó en `success` en los tres jobs (ver V19). |
| X29 | `hero.png` sin uso (P15) | ✅ Sin referencias (único archivo de `src/assets/`; ningún archivo del frontend menciona `hero` ni `assets/`). Como está restringido por la política de exclusión, lo eliminó el propietario del repo (`git rm`, commit `4e80365`). Después pasan los 35 tests, el lint y el build. |

### ⚠️ Desajustes pendientes (comprobados el 2026-12-07)

Ninguno: P1–P16 están corregidos (ver X14–X29). Solo queda sin verificar U4 (prueba en el navegador).

### ❓ Sin verificar / Ambiguo

| # | Punto | Motivo |
|---|---|---|
| U1 | Contenido de `frontend/.env.example` | Restringido por la política de exclusión de contenido; no leído. |
| U2 | Estabilidad de los datos en el tiempo | Dependen de `date.today()`: la ventana cambia cada mes (por diseño). Los tests pueden fijar `today`, pero los de endpoint siguen usando la fecha real. |
| U3 | Comportamiento de producción bajo carga, HTTPS y cabeceras de seguridad | El stack de producción arranca y sirve, pero nginx no define TLS ni cabeceras de seguridad, y no se ha medido rendimiento. |
| U4 | Comportamiento en el navegador del reintento y de los chunks | No hay navegador headless disponible (no se autorizó instalar Playwright). Lo verificado: la lógica de `retry` por revisión de código, el `onClick` del botón por test, y los chunks con grafo sin ciclos, evaluación en Node y `200` en nginx. Falta una prueba manual en el navegador: parar el backend, ver la alerta, arrancarlo y pulsar `Retry`. |
