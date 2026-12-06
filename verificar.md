# verificar.md — Verificación del repositorio

> Última verificación: **2026-12-06** sobre el commit `113ddae` (rama `main`) **más los cambios** que después se commitearon en la rama `chore/verification-fixes` (Dockerfiles multi-stage, `docker-compose.prod.yml`, `frontend/nginx/`, `requirements-dev.txt`, `random.Random` local, tests nuevos y `.agents/skills/`).
> Primera auditoría: 2026-12-03 sobre `954f812`.
> Cada afirmación se respalda con rutas reales y con ejecución real: `docker compose`, `curl`, `pytest`, `vitest`, `eslint` y `vite build`. Se ha seguido la skill [verify-project](./.agents/skills/verify-project/SKILL.md).
>
> Nota: `frontend/.env.example` y `frontend/src/assets/hero.png` están **restringidos por la política de exclusión de contenido** de la organización y no se han leído ni modificado. Lo que dependa de ellos se marca como ❓.

---

## 0. Resultado de la última ejecución (2026-12-06)

| Comando | Resultado |
|---|---|
| `docker compose up --build -V -d` | ambos contenedores `Up`; el backend queda `healthy` (healthcheck) antes de arrancar el frontend |
| `docker compose exec -T backend python -m pytest -q` | **42 passed** (17 antes de corregir P1–P3), 2 warnings: `httpx` deprecado en `starlette.testclient` (recomienda `httpx2`) y `opentelemetry._logs` deprecado (desde `fastapi/telemetry`) |
| `docker compose exec -T frontend npm test` | **10 passed** (1 archivo: `financial-utils.test.ts`) |
| `docker compose exec -T -e TZ=America/Bogota frontend npx vitest run` | **10 passed** |
| `docker compose exec -T frontend npm run lint` | sin errores |
| `docker compose exec -T frontend npm run build` | OK; aviso: chunk JS de **590,33 kB** (gzip 176,87 kB), por encima de 500 kB |
| `curl :8000/health` / `curl :5173/health` | `200 {"status":"ok"}` en ambos |
| `curl :5173/` | `200`, HTML de Vite |
| `GET /api/metrics/facets` | `min_date 2025-12-02`, `max_date 2026-11-27` |
| `openapi.json` / `GET /api/metrics` | 9 rutas (parámetros `start_date`/`end_date` sin cambios) / 360 movimientos |
| `GET /api/metrics?start_date=2026-05-01&end_date=2026-01-01` (y en `/summary`) | `422`, `msg: "start_date must be on or before end_date"` |
| `docker compose -f docker-compose.prod.yml up --build -d` | backend `healthy`; en `:8080`, `/`, `/health`, `/api/metrics/facets` y rutas SPA (`/dashboard/x`) devuelven `200`; la imagen de producción no incluye `debugpy` ni `pytest` |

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

Dependencias Python con versión fijada: runtime en [requirements.txt](./backend/requirements.txt) (`fastapi`, `uvicorn[standard]`); desarrollo en [requirements-dev.txt](./backend/requirements-dev.txt) (`debugpy`, `httpx`, `pytest`, `pytest-cov`), que solo se instala en el target `dev`. El frontend instala con `npm ci`.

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

- [main.py](./backend/app/main.py): `FastAPI(title="Financial Metrics API")`, `CORSMiddleware` (`allow_origins=["*"]`, `allow_credentials=True`) y el `router`.
- [routes.py](./backend/app/routes.py): modelos Pydantic, lógica de negocio y los 9 endpoints.
  - `generate_mock_movements(seed=42, today=None)`: 12 × 30 = **360 movimientos**. Usa un `random.Random(seed)` **local**, que no altera el estado global de `random`. Admite inyectar `today` para tests.
  - `_year_for_month`: ventana **móvil de 12 meses** que termina antes del mes actual.
  - Agregaciones: `summarize_movements`, `build_top_categories`, `calculate_net_value`, `detect_outcome_alerts`.
- [tests/test_routes.py](./backend/tests/test_routes.py): 42 tests (incluidos parametrizados de `422`).

### 2.2 Frontend — `frontend/`

- [App.tsx](./frontend/src/App.tsx) carga `/api/metrics/facets` y, según el segmento (All/B2B/B2C), [dashboard-data.ts](./frontend/src/lib/dashboard-data.ts) pide en paralelo `summary`, `categories/top`, `alerts` y `comparison` mediante [metrics-api.ts](./frontend/src/lib/metrics-api.ts), con `AbortController`. `VITE_API_BASE_URL` (fallback `""`) se lee en `metrics-api.ts`.
- Componentes en [components/dashboard/](./frontend/src/components/dashboard): cabecera con selector de segmento y periodo derivado de `facets`, 4 KPIs, 2 gráficos Recharts y 3 tarjetas (comparison, top categories, alerts).
- [financial-utils.ts](./frontend/src/lib/financial-utils.ts): `computeKPIs`, `computeMonthlyData`, `formatPeriodLabel` y formateadores. Probado en [financial-utils.test.ts](./frontend/src/lib/financial-utils.test.ts).
- Tailwind CSS v4, componentes estilo shadcn/ui y modo oscuro forzado.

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
| V7 | CORS abierto con credenciales | [main.py](./backend/app/main.py); ver **P4** |
| V8 | Datos deterministas (semilla 42), 360 registros ordenados, sin alterar el `random` global | tests `..._returns_full_year_sorted_data` y `..._does_not_alter_global_random_state`; `curl` → 360 |
| V9 | Sin base de datos | sin dependencias de BD |
| V10 | Validación de parámetros → `422` (`category=foo`, `limit=21`, `threshold=-1`, `/comparison` sin fechas, rango invertido) | `curl` + tests parametrizados |
| V11 | Tests backend: 42 passed | `pytest -q` |
| V12 | Tests frontend: 10 passed, también con `TZ=America/Bogota` | `vitest run` |
| V13 | Lint y build OK | `eslint .`, `tsc -b && vite build` |
| V14 | KPIs y gráficos se calculan desde `/api/metrics/summary` | [financial-utils.ts](./frontend/src/lib/financial-utils.ts) |
| V15 | Tipos TS alineados con los modelos Pydantic | [financial-types.ts](./frontend/src/lib/financial-types.ts) |
| V16 | Versiones Python fijadas y runtime separado de desarrollo; `npm ci` en Docker | `requirements*.txt`, Dockerfiles |
| V17 | Existe un stack de producción funcional | `docker-compose.prod.yml` ejecutado; `:8080` → `200` en `/`, `/health`, `/api/...` y rutas SPA |
| V18 | `.agents/rules/` (6), `.agents/skills/` (3) y `memory-bank/` (4) existen | estructura que exige [AGENTS.md](./AGENTS.md) |

### ❌ Incorrecto / Corregido (histórico)

| # | Supuesto inicial | Estado |
|---|---|---|
| X1 | Cabecera `2024 - Full Year` | ✅ Calculada con `formatPeriodLabel` a partir de `facets`. |
| X2 | El frontend usa `mock-data.ts`; `hero.png` sin uso | ✅ `mock-data.ts` eliminado. ⚠️ `hero.png` sigue sin uso (restringido, no se puede tocar). |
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

### ⚠️ Desajustes pendientes (comprobados el 2026-12-06)

P1, P2, P3 y P13 se corrigieron el mismo día (ver X14–X17). P14 (cambios sin commitear) quedó resuelto en la rama `chore/verification-fixes`.

| # | Desajuste | Evidencia de hoy |
|---|---|---|
| P4 | **CORS refleja cualquier origen con credenciales** | `Origin: http://evil.example` → `access-control-allow-origin: http://evil.example` + `access-control-allow-credentials: true`. |
| P5 | **Aserción condicional en el test de alertas** (T3) | `if payload:` en [test_routes.py:227](./backend/tests/test_routes.py#L227). Hoy el endpoint sí devuelve alertas (`2026-03`, `2026-06`…), pero el test no lo exige. |
| P6 | **Sin tests de componentes** (T6) | Un único archivo de test en el frontend: `financial-utils.test.ts`. |
| P7 | **Bundle > 500 kB** (U8) | `index-*.js` de 590,33 kB, sin *code splitting*. |
| P8 | **Sin CI** (D1) | `.github/` no existe. |
| P9 | **Deprecaciones en los tests del backend** | `httpx` con `starlette.testclient` (pide `httpx2`) y `opentelemetry._logs`. Por ahora son avisos, no fallos. |
| P10 | **Error y vacío muestran el mismo mensaje, sin reintento** (E4) | `"No data available to display"` en [insight-card.tsx](./frontend/src/components/dashboard/insight-card.tsx) y en los dos gráficos. |
| P11 | **Respuestas de la API sin validar** (E2) | `return (await response.json()) as T` en [metrics-api.ts:36](./frontend/src/lib/metrics-api.ts#L36). |
| P12 | **`strict` no declarado** (D5) | Ningún `"strict"` en `frontend/tsconfig*.json`. |
| P15 | `hero.png` sin uso | Restringido por la política de exclusión; no se puede eliminar. |
| P16 | **Sin *exception handler* uniforme ni logging** (resto de E6) | `main.py` no registra `exception_handler` ni `logging`; una excepción no prevista llegaría como `500` sin traza registrada. |

### ❓ Sin verificar / Ambiguo

| # | Punto | Motivo |
|---|---|---|
| U1 | Contenido de `frontend/.env.example` | Restringido por la política de exclusión de contenido; no leído. |
| U2 | Estabilidad de los datos en el tiempo | Dependen de `date.today()`: la ventana cambia cada mes (por diseño). Los tests pueden fijar `today`, pero los de endpoint siguen usando la fecha real. |
| U3 | Comportamiento de producción bajo carga, HTTPS y cabeceras de seguridad | El stack de producción arranca y sirve, pero nginx no define TLS ni cabeceras de seguridad, y no se ha medido rendimiento. |
