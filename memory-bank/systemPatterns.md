# System Patterns

> Fuente: código del repositorio. Última verificación: 2026-12-06.

## Arquitectura general
SPA React servida por el dev server de Vite, que hace de proxy hacia una API FastAPI sin estado. No hay base de datos: el backend genera los datos y los agrega en cada petición.

```
Navegador ──► :5173  Vite dev server (contenedor frontend)
                │  /api/*  y /health  ──proxy──►  API_PROXY_TARGET
                ▼
              :8000  uvicorn + FastAPI (contenedor backend)
                │  generate_mock_movements(seed=42) → filtros → agregación → JSON
```

## Backend — [backend/app/](../backend/app)
| Archivo | Responsabilidad |
|---|---|
| [main.py](../backend/app/main.py) | Crea `FastAPI(title="Financial Metrics API")`, configura `CORSMiddleware` desde `CORS_ALLOW_ORIGINS` (sin credenciales, solo `GET`), incluye el `router` y registra `handle_unexpected_error` (`500` uniforme + `logger.exception`). |
| [routes.py](../backend/app/routes.py) (431 líneas) | **Todo lo demás en un único módulo**: tipos `Literal`, modelos Pydantic, generador de datos mock, filtros, agregaciones y los 9 endpoints. |

Patrones observados en `routes.py`:
- **Tipos cerrados con `Literal`**: `OperationType`, `Category`, `BusinessType`, `GroupBy`. FastAPI devuelve `422` si llega un valor fuera de la lista.
- **Modelos de respuesta Pydantic** con sufijo semántico: `FinancialMovement`, `MetricsFacets`, `MetricsSummaryItem`, `TopCategoryItem`, `MetricsComparison`, `MetricsAlert`.
- **Funciones puras de agregación** con nombre verbo + objeto: `filter_movements`, `summarize_movements` (por día / semana ISO / mes), `build_top_categories`, `calculate_net_value`, `detect_outcome_alerts`, `build_metrics_facets`.
- **Cada endpoint regenera los datos** con `generate_mock_movements(seed=42)`, que usa un `random.Random` local (no toca el estado global).
- **Rangos de fechas por dependencia**: `Depends(get_date_range)` (opcional) o `Depends(get_required_date_range)` (`/comparison`). Un rango invertido → `422`.
- **Filtro `business_type` repetido** dentro de 4 endpoints (`summary`, `categories/top`, `comparison`, `alerts`) en lugar de estar en `filter_movements`. `/b2b` y `/b2c` son endpoints que solo fijan ese filtro.
- **`None` para métricas no calculables**: `MetricsComparison.delta_pct` vale `None` si `previous_net == 0`.

### Endpoints
| Ruta | Lógica |
|---|---|
| `GET /health` | `{"status": "ok"}` |
| `GET /api/metrics` | `filter_movements` por fechas, `category`, `operation_type` |
| `GET /api/metrics/facets` | Valores distintos de tipos y categorías + `min_date`/`max_date` (`null` si no hay movimientos) |
| `GET /api/metrics/summary` | `summarize_movements` por `group_by` |
| `GET /api/metrics/categories/top` | `build_top_categories` (`limit` 1–20) |
| `GET /api/metrics/comparison` | Neto de `[start_date, end_date]` frente al periodo previo de igual duración; fechas obligatorias |
| `GET /api/metrics/alerts` | `detect_outcome_alerts`: gasto del periodo > media de los periodos previos × (1 + `threshold`) |
| `GET /api/metrics/b2b`, `/b2c` | Como `/api/metrics`, fijando `business_type` |

## Frontend — [frontend/src/](../frontend/src)
```text
main.tsx           → <StrictMode><App/></StrictMode>
App.tsx            → estado (segment, facets, result) y composición
lib/
  metrics-api.ts     único punto de fetch (getJson + fetch* por endpoint)
  dashboard-data.ts  loadDashboardData: orquesta 4 peticiones en paralelo
  financial-utils.ts funciones puras (computeKPIs, computeMonthlyData, formatters)
  financial-types.ts tipos espejo de los modelos Pydantic + modelos de UI
components/
  dashboard/         presentacionales, reciben datos por props
  ui/                primitivas shadcn (card, skeleton)
```

Patrones:
- **Contenedor + presentacionales**: solo `App.tsx` tiene estado y lanza peticiones; los componentes de `components/dashboard/` no hacen `fetch`.
- **Capa API única**: `getJson` en [metrics-api.ts](../frontend/src/lib/metrics-api.ts) construye la query (omite `undefined`), antepone `VITE_API_BASE_URL`, lanza `Error` si `!response.ok` y devuelve `response.json() as T` **sin validar**.
- **Cancelación**: ambos `useEffect` de `App.tsx` crean un `AbortController` y lo abortan en la limpieza; `isAbortError` filtra esas cancelaciones en el `catch`.
- **Estado derivado**: `loading`, `data` y `error` se calculan en el render a partir de `result.segment` para no mostrar datos de otro segmento.
- **Componente base compartido**: [insight-card.tsx](../frontend/src/components/dashboard/insight-card.tsx) centraliza título, skeleton y vacío de las tres tarjetas de insights. Los dos gráficos aún duplican skeleton, tooltip y *empty state*.
- **Fechas como strings**: `"YYYY-MM"` y `"YYYY-MM-DD"` se formatean sin `new Date()` para evitar desfases de zona horaria.
- **Naming**: archivos `kebab-case`, componentes `PascalCase` con named export, props `interface <Componente>Props`, acrónimos en mayúsculas (`KPICard`), campos del wire en `snake_case` y modelos de UI en `camelCase`.

## Conexión frontend ↔ backend
1. `App.tsx` monta y llama a `fetchMetricsFacets()` → `GET /api/metrics/facets`.
2. Con `facets` disponible y el segmento elegido, `loadDashboardData(facets, segment, signal)` lanza en paralelo (`Promise.all`):
   - `GET /api/metrics/summary?group_by=month[&business_type]`
   - `GET /api/metrics/categories/top?operation_type=outcome&limit=5[&business_type]`
   - `GET /api/metrics/alerts?group_by=month&threshold=0.3[&business_type]`
   - `GET /api/metrics/comparison?start_date&end_date[&business_type]`, con el rango calculado por `getLatestMonthRange(facets.max_date)`.
3. El resumen mensual se transforma a modelos de UI con `computeKPIs` y `computeMonthlyData`; el resto se pasa tal cual a las tarjetas.
4. Las URLs son relativas (`/api/...`), así que el proxy de Vite ([vite.config.ts](../frontend/vite.config.ts)) las reenvía a `API_PROXY_TARGET`. Si se define `VITE_API_BASE_URL`, el navegador llama directamente a ese origen (CORS abierto en `main.py`).

## Contrato
Los tipos están **duplicados a mano**: modelos Pydantic en `routes.py` ↔ [financial-types.ts](../frontend/src/lib/financial-types.ts). JSON en `snake_case`, fechas como strings ISO y `null` para métricas no calculables. No hay generación desde `/openapi.json` ni validación en tiempo de ejecución.

## Reglas relacionadas
Convenciones detalladas en [.agents/rules/](../.agents/rules): `backend-conventions`, `frontend-structure`, `api-contract`, `testing`, `dev-environment`, `git-workflow`.
