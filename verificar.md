# verificar.md — Verificación del repositorio

> Inspección realizada el 2026-12-03 sobre el commit `954f812` (rama `main`).
> Cada afirmación se respalda con rutas reales del repositorio y, cuando fue posible, con ejecución real (`docker compose`, `curl`, `pytest`, `vitest`, `eslint`, `vite build`).
>
> Nota: `frontend/.env.example` está **restringido por la política de exclusión de contenido** de la organización y no se ha leído. Todo lo que dependa de su contenido se marca como ❓.

---

## 1. Instrucciones de Ejecución

### 1.1 Requisitos

| Herramienta | Versión usada por el proyecto | Fuente |
|---|---|---|
| Docker + Docker Compose | — | [docker-compose.yml](./docker-compose.yml) |
| Python (contenedor) | `python:3.13-slim` | [backend/Dockerfile](./backend/Dockerfile) |
| Node (contenedor) | `node:24-alpine` | [frontend/Dockerfile](./frontend/Dockerfile) |

### 1.2 Levantar todo el stack (método oficial)

```bash
docker compose up --build        # primer plano
# o
docker compose up --build -d     # segundo plano
docker compose ps                # comprobar estado
docker compose down              # parar
```

Servicios definidos en [docker-compose.yml](./docker-compose.yml):

| Servicio | Puerto host → contenedor | Comando real | Origen |
|---|---|---|---|
| `backend` | `8000:8000` (API) | `python -m debugpy --listen 0.0.0.0:5678 -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload` | [backend/Dockerfile](./backend/Dockerfile) |
| `backend` | `5678:5678` (debugpy) | idem (no usa `--wait-for-client`, arranca sin esperar al depurador) | [backend/Dockerfile](./backend/Dockerfile) |
| `frontend` | `5173:5173` | `npm run dev -- --host 0.0.0.0 --port 5173` → `vite` | [frontend/Dockerfile](./frontend/Dockerfile), [frontend/package.json](./frontend/package.json) |

Ambos servicios montan su código como volumen (`./backend:/app`, `./frontend:/app` + volumen anónimo `/app/node_modules`), por lo que hay *hot reload* (uvicorn `--reload` y Vite HMR). `frontend` declara `depends_on: backend` (solo orden de arranque, sin healthcheck).

### 1.3 URLs reales y verificación rápida

| URL | Qué devuelve | Resultado observado |
|---|---|---|
| http://localhost:5173 | SPA React (dashboard) | `200`, HTML de Vite |
| http://localhost:5173/api/metrics | Proxy de Vite → `http://backend:8000/api/metrics` ([frontend/vite.config.ts](./frontend/vite.config.ts)) | `200`, JSON |
| http://localhost:8000/health | `{"status":"ok"}` | `200` |
| http://localhost:8000/docs | Swagger UI (FastAPI) | `200` |
| http://localhost:8000/openapi.json | Esquema OpenAPI, título `Financial Metrics API` | `200` |

```bash
curl -s http://localhost:8000/health                      # {"status":"ok"}
curl -s http://localhost:8000/api/metrics | head -c 200   # lista de movimientos
curl -s http://localhost:5173/api/metrics | head -c 200   # mismo JSON vía proxy Vite
```

### 1.4 Endpoints del backend ([backend/app/routes.py](./backend/app/routes.py))

| Método y ruta | Parámetros query | Respuesta |
|---|---|---|
| `GET /health` | — | `{"status": "ok"}` |
| `GET /api/metrics` | `start_date`, `end_date`, `category`, `operation_type` (opcionales) | `list[FinancialMovement]` |
| `GET /api/metrics/facets` | — | `MetricsFacets` (tipos, categorías, `min_date`, `max_date`) |
| `GET /api/metrics/summary` | `group_by` (`day`/`week`/`month`, def. `month`), fechas, `category`, `operation_type`, `business_type` | `list[MetricsSummaryItem]` (`period`, `income`, `outcome`, `net`) |
| `GET /api/metrics/categories/top` | `operation_type` (def. `outcome`), `limit` (1–20, def. 5), fechas, `business_type` | `list[TopCategoryItem]` |
| `GET /api/metrics/comparison` | **`start_date`, `end_date` obligatorios**, `business_type` | `MetricsComparison` (sin fechas → `422`) |
| `GET /api/metrics/alerts` | `threshold` (≥0, def. `0.3`), `group_by`, fechas, `business_type` | `list[MetricsAlert]` |
| `GET /api/metrics/b2b` | igual que `/api/metrics` | solo `business_type == "B2B"` |
| `GET /api/metrics/b2c` | igual que `/api/metrics` | solo `business_type == "B2C"` |

Valores inválidos en parámetros `Literal` devuelven `422` (verificado con `?category=foo`).

### 1.5 Tests, lint y build (ejecutados dentro de los contenedores)

```bash
docker compose exec backend  python -m pytest -q   # 15 passed, 1 warning (deprecación httpx/starlette)
docker compose exec frontend npm test              # vitest: 5 passed
docker compose exec frontend npm run lint          # eslint: sin errores
docker compose exec frontend npm run build         # tsc -b && vite build: OK (aviso chunk > 500 kB)
```

Scripts disponibles en [frontend/package.json](./frontend/package.json): `dev`, `build`, `lint`, `preview`, `test`, `test:watch`, `test:coverage`.
Dependencias de test del backend en [backend/requirements.txt](./backend/requirements.txt): `pytest`, `pytest-cov`, `httpx`. El `sys.path` para tests se ajusta en [backend/tests/conftest.py](./backend/tests/conftest.py).

### 1.6 Ejecución sin Docker (deducida del código, no documentada)

```bash
# Backend
cd backend && pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# Frontend
cd frontend && npm install && npm run dev
```

⚠️ El proxy de Vite apunta a `http://backend:8000`, un hostname que **solo existe dentro de la red de Docker Compose**. Fuera de Docker hay que definir `VITE_API_BASE_URL` (p. ej. `http://localhost:8000`) — lo lee [frontend/src/App.tsx](./frontend/src/App.tsx) — o cambiar el `target` del proxy.

---

## 2. Resumen del Proyecto

**Qué es:** un dashboard de métricas financieras (ingresos, gastos, beneficio y margen) con frontend React + TypeScript y backend FastAPI. Los datos son **sintéticos y se generan en memoria**: no hay base de datos ni persistencia.

### 2.1 Backend — `backend/`

- [backend/app/main.py](./backend/app/main.py): crea `FastAPI(title="Financial Metrics API")`, añade `CORSMiddleware` totalmente abierto (`allow_origins=["*"]`, `allow_credentials=True`) e incluye el `router`.
- [backend/app/routes.py](./backend/app/routes.py): modelos Pydantic (`FinancialMovement`, `MetricsFacets`, `MetricsSummaryItem`, `TopCategoryItem`, `MetricsComparison`, `MetricsAlert`), lógica de negocio y los 9 endpoints.
  - `generate_mock_movements(seed=42)`: 12 meses × 30 movimientos = **360 movimientos**, días 1–28. Cada petición regenera los datos con la semilla 42 (deterministas dentro de un mismo mes).
  - `_year_for_month`: los meses anteriores al mes actual usan el año en curso; el mes actual y los siguientes usan el año anterior ⇒ ventana **móvil de los últimos 12 meses** (verificado: `2025-12-02` → `2026-11-27`).
  - Ingresos: categoría `sales` (90 %) u `others`, importe 800–12 000. Gastos: `suppliers`/`operational`/`administrative`/`others`, importe 500–9 000. `B2B` 55 % / `B2C` 45 %.
  - Agregaciones: `summarize_movements` (día / semana ISO / mes), `build_top_categories`, `calculate_net_value`, `detect_outcome_alerts` (gasto del periodo > media histórica previa × (1 + `threshold`)).
- [backend/app/\_\_init\_\_.py](./backend/app/__init__.py): marca el paquete.
- [backend/tests/test_routes.py](./backend/tests/test_routes.py): 15 tests con `TestClient`.

### 2.2 Frontend — `frontend/`

- Entrada: [frontend/index.html](./frontend/index.html) → [frontend/src/main.tsx](./frontend/src/main.tsx) → [frontend/src/App.tsx](./frontend/src/App.tsx).
- [frontend/src/App.tsx](./frontend/src/App.tsx): en `useEffect` hace `fetch(`${VITE_API_BASE_URL ?? ""}/api/metrics`)` (por defecto ruta relativa → proxy de Vite), calcula KPIs y serie mensual **en el cliente** y renderiza:
  - [dashboard-header.tsx](./frontend/src/components/dashboard/dashboard-header.tsx) (título y etiqueta de periodo fija).
  - [kpi-row.tsx](./frontend/src/components/dashboard/kpi-row.tsx) → 4 × [kpi-card.tsx](./frontend/src/components/dashboard/kpi-card.tsx): Total Income, Total Outcome, Profit, Profit Margin.
  - [income-outcome-chart.tsx](./frontend/src/components/dashboard/income-outcome-chart.tsx) y [profit-percent-chart.tsx](./frontend/src/components/dashboard/profit-percent-chart.tsx) (Recharts `LineChart`).
  - Estados de carga con [skeleton.tsx](./frontend/src/components/ui/skeleton.tsx) y mensaje de error en español si falla el fetch.
- [frontend/src/lib/financial-utils.ts](./frontend/src/lib/financial-utils.ts): `computeKPIs`, `computeMonthlyData`, `formatCurrency` (USD sin decimales), `formatPercent`. Probado en [financial-utils.test.ts](./frontend/src/lib/financial-utils.test.ts).
- [frontend/src/lib/financial-types.ts](./frontend/src/lib/financial-types.ts): tipos TS que replican el modelo `FinancialMovement` del backend.
- UI: componentes estilo shadcn/ui ([components.json](./frontend/components.json), [card.tsx](./frontend/src/components/ui/card.tsx)), Tailwind CSS v4 vía `@tailwindcss/vite` y variables de tema en [index.css](./frontend/src/index.css). Modo oscuro forzado con `className="dark"` en `App.tsx`.
- Alias `@` → `src` en [vite.config.ts](./frontend/vite.config.ts) y [tsconfig.app.json](./frontend/tsconfig.app.json).

### 2.3 Flujo de datos

```
Navegador ──► :5173 (Vite dev server, contenedor frontend)
                 │  GET /api/metrics  (proxy "/api" → http://backend:8000)
                 ▼
              :8000 (uvicorn + FastAPI, contenedor backend)
                 │  generate_mock_movements(seed=42) → filtros → JSON
                 ▼
App.tsx ─► computeKPIs / computeMonthlyData ─► KPIRow + 2 gráficos
```

Solo `GET /api/metrics` es consumido por la UI; los otros 8 endpoints existen pero el frontend no los usa.

---

## 3. Tabla / Rastro de Verificación

### ✅ Verificado

| # | Afirmación | Evidencia |
|---|---|---|
| V1 | El stack se levanta con `docker compose up --build` | [docker-compose.yml](./docker-compose.yml); ejecutado, ambos contenedores `Up` |
| V2 | Frontend en `:5173`, backend en `:8000`, docs en `:8000/docs` | Dockerfiles + compose; `curl` → `200` |
| V3 | El backend expone también `:5678` para debugpy | [backend/Dockerfile](./backend/Dockerfile), compose; puerto abierto verificado |
| V4 | Vite proxifica `/api` hacia `http://backend:8000` | [frontend/vite.config.ts](./frontend/vite.config.ts); `curl :5173/api/metrics` → JSON |
| V5 | El frontend usa `VITE_API_BASE_URL` con fallback a `""` | [frontend/src/App.tsx](./frontend/src/App.tsx) |
| V6 | Backend FastAPI con 9 rutas GET | [backend/app/routes.py](./backend/app/routes.py); `openapi.json` lista las 9 |
| V7 | CORS abierto a cualquier origen con credenciales | [backend/app/main.py](./backend/app/main.py) |
| V8 | Datos mock deterministas (semilla 42), 360 registros ordenados | `routes.py`; test `test_generate_mock_movements_returns_full_year_sorted_data`; `curl` → 360 |
| V9 | Sin base de datos ni persistencia | No hay dependencias de BD en [requirements.txt](./backend/requirements.txt) ni código de acceso a datos |
| V10 | `/api/metrics/comparison` exige `start_date` y `end_date` | `Query(...)` en `routes.py`; sin params → `422` |
| V11 | Parámetros `Literal` inválidos → `422` | `?category=foo` → `422` |
| V12 | Tests backend pasan (15) | `pytest -q` en contenedor |
| V13 | Tests frontend pasan (5, Vitest) | `npm test` en contenedor |
| V14 | Lint y build del frontend funcionan | `npm run lint` sin errores; `npm run build` OK |
| V15 | Frontend React 19 + TS + Vite 8 + Tailwind 4 + Recharts 3 | [frontend/package.json](./frontend/package.json) |
| V16 | Hot reload en ambos servicios | volúmenes en compose, `--reload` en uvicorn, Vite dev |
| V17 | KPIs y serie mensual se calculan en el cliente | `computeKPIs` / `computeMonthlyData` en [financial-utils.ts](./frontend/src/lib/financial-utils.ts) |
| V18 | Tipos TS del frontend coinciden con el modelo Pydantic | [financial-types.ts](./frontend/src/lib/financial-types.ts) vs `FinancialMovement` en `routes.py` |

### ❌ Incorrecto / Corregido

| # | Supuesto o afirmación inicial | Corrección basada en el código |
|---|---|---|
| X1 | “El dashboard muestra datos del año 2024 completo” (cabecera `2024 - Full Year` en [App.tsx](./frontend/src/App.tsx)) | La etiqueta está **hardcodeada**. El backend genera una ventana móvil de 12 meses relativa a `date.today()` (`_year_for_month`); hoy devuelve `2025-12` → `2026-11`. |
| X2 | “El frontend usa los datos de `mock-data.ts`” | [frontend/src/lib/mock-data.ts](./frontend/src/lib/mock-data.ts) (`mockMovements`, fechas 2024) **no se importa en ningún sitio**. Los datos vienen de `GET /api/metrics`. Igual con [frontend/src/assets/hero.png](./frontend/src/assets/hero.png): sin uso. |
| X3 | “No se necesitan variables de entorno en desarrollo local” (README) | Solo es cierto **dentro de Docker Compose**. El `target` del proxy es `backend:8000`, que no resuelve con `npm run dev` en el host. |
| X4 | “Las reglas, skills y memory bank están en `.agents/rules`, `.agents/skills` y `memory-bank/`” ([AGENTS.md](./AGENTS.md)) | **Ninguno de esos directorios existe** en el repo. El README los presenta como tarea a realizar por el alumno. |
| X5 | “El frontend consume las métricas agregadas del backend (summary, alerts, comparison…)” | Solo consume `/api/metrics`. `facets`, `summary`, `categories/top`, `comparison`, `alerts`, `b2b`, `b2c` no tienen consumidor en `frontend/src`. |
| X6 | “`/health` es accesible desde el puerto del frontend” | El proxy solo cubre `/api`. `http://localhost:5173/health` devuelve el HTML de la SPA, no `{"status":"ok"}`. |
| X7 | “El README documenta todos los puertos” | El puerto `5678` (debugpy) está en compose y Dockerfile pero **no** en el README. |
| X8 | “La app tiene un título descriptivo” | `<title>frontend</title>` en [frontend/index.html](./frontend/index.html). |
| X9 | “La etiqueta de periodo de la cabecera es única” | Hay dos valores distintos: el default `'2024 — Full Year'` (raya) en [dashboard-header.tsx](./frontend/src/components/dashboard/dashboard-header.tsx) y `"2024 - Full Year"` (guion) pasado desde `App.tsx`. |

### ❓ Sin verificar / Ambiguo

| # | Punto | Motivo |
|---|---|---|
| U1 | Contenido de `frontend/.env.example` (nombre/valor de variables) | Archivo restringido por la política de exclusión de contenido; no leído. Solo se confirma que `App.tsx` lee `VITE_API_BASE_URL`. |
| U2 | Agrupación mensual correcta en todas las zonas horarias | `computeMonthlyData` hace `new Date("YYYY-MM-DD")` (UTC) y luego `getMonth()` (hora local). En zonas con offset negativo, un movimiento del día 1 podría caer en el mes anterior. Los tests de Vitest pasaron en el contenedor (UTC). |
| U3 | Validez temporal del test `test_metrics_comparison_returns_delta_fields` | Usa fechas fijas `2025-03-01..31`; con la ventana móvil puede quedar fuera del rango de datos. Pasa porque solo comprueba las claves, no los valores. |
| U4 | Reproducibilidad de builds | [requirements.txt](./backend/requirements.txt) no fija versiones; `npm install` (no `npm ci`) en [frontend/Dockerfile](./frontend/Dockerfile). Ya aparece una deprecación (`httpx` en `starlette.testclient`). |
| U5 | Datos idénticos entre peticiones a lo largo del tiempo | Semilla fija, pero dependen de `date.today()`: cambian al cambiar de mes. Además `random.seed` modifica el estado global del módulo `random`. |
| U6 | Uso previsto de los endpoints sin consumidor (b2b/b2c, alerts, comparison…) | Probados en backend, pero no hay UI ni documentación sobre si están planificados para el frontend. |
| U7 | Comportamiento en producción | No hay configuración de producción (sin servidor estático, sin `vite preview` en compose, sin CI en `.github/`). Solo existe el modo desarrollo. |
| U8 | Tamaño del bundle | `vite build` avisa de un chunk de ~584 kB (> 500 kB); impacto real no medido. |
