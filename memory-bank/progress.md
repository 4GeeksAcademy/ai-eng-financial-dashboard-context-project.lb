# Progress

> Última verificación: 2026-12-06 en la rama `chore/verification-fixes` (5 commits sobre `113ddae`, pendiente de PR a `main`), ejecutando los comandos dentro de `docker compose`. El detalle de cada comprobación está en [verificar.md](../verificar.md).

## Estado actual
Aplicación funcional en desarrollo (`docker-compose.yml`) y con un stack tipo producción (`docker-compose.prod.yml`, nginx en `:8080`). El dashboard consume las agregaciones del backend y filtra por segmento B2B/B2C. Existen la auditoría ([verificar.md](../verificar.md)), el análisis ([hallazgos.md](../hallazgos.md)), 6 reglas en [.agents/rules/](../.agents/rules), 3 skills en [.agents/skills/](../.agents/skills) y este *memory bank*.

## Qué funciona (comprobado)
| Comprobación | Resultado |
|---|---|
| `docker compose up --build -d` | backend `healthy`, frontend `Up` |
| `pytest -q` (backend) | **42 passed**, 2 warnings (deprecación de `httpx` en `starlette.testclient` y de `opentelemetry._logs`) |
| `npm test` (Vitest), también con `TZ=America/Bogota` | **10 passed** |
| `npm run lint` | sin errores |
| `npm run build` | OK, con aviso de chunk de **590 kB** (> 500 kB) |
| `curl :8000/health` y `curl :5173/health` | `{"status":"ok"}` |
| `GET /api/metrics/facets` | `min_date 2025-12-02`, `max_date 2026-11-27` |
| Rango de fechas invertido en cualquier endpoint | `422` con `msg: "start_date must be on or before end_date"` |
| `docker compose -f docker-compose.prod.yml up --build -d` | `:8080` → `200` en `/`, `/health`, `/api/...` y rutas SPA |

Corregido recientemente (ver tabla ❌ de [verificar.md](../verificar.md)):
- La cabecera muestra el periodo real (antes estaba fija en `2024 - Full Year`).
- La UI consume `facets`, `summary`, `comparison`, `categories/top` y `alerts`.
- Proxy configurable con `API_PROXY_TARGET`, que también reenvía `/health`.
- **A2** Generador `random.Random` local, con `today` inyectable.
- **E5** Rangos de fechas invertidos → `422`, con las dependencias `get_date_range` y `get_required_date_range` en `routes.py`.
- **E6** `build_metrics_facets([])` devuelve listas vacías y `min_date`/`max_date` a `null`. El tipo TS es `string | null`, y el frontend muestra `—` como periodo y el mensaje de error si no hay fechas.
- **T1** El test de `comparison` usa el último mes de datos y comprueba valores.
- **T5** Tests de `422`: rango invertido en los 7 endpoints con fechas, `Literal` inválidos, `limit` 0/21, `threshold` −1, fecha mal formada y `/comparison` sin fechas.
- **D2/D7** Versiones Python fijadas (`requirements.txt` + `requirements-dev.txt`), `npm ci` y `healthcheck`.
- **A7** Targets `prod` sin `debugpy` ni `--reload`, y stack de producción con nginx.

## Deuda técnica
IDs de [hallazgos.md](../hallazgos.md).

**Backend**
- **A1** `routes.py` concentra modelos, datos, lógica y endpoints (431 líneas).
- **A2** (resto) Los datos se siguen regenerando en cada endpoint (`generate_mock_movements(seed=42)` repetido), sin `Depends`.
- **A4** Filtro `business_type` copiado en 4 endpoints.
- **E6** (resto) Sin *exception handler* uniforme ni logging en `main.py`.
- CORS `allow_origins=["*"]` + `allow_credentials=True`: refleja cualquier `Origin` con credenciales (comprobado).

**Frontend**
- **E2** `getJson` devuelve `response.json() as T` sin validar.
- **E4** Error y vacío muestran el mismo texto (`"No data available to display"`); no hay botón de reintento.
- **A9** Gráficos con skeleton, tooltip y *empty state* duplicados.
- **D5** `strict` no declarado en `tsconfig.app.json`; **D4** estilo de comillas y punto y coma mezclado.
- Bundle de 590 kB sin *code splitting*.
- `src/assets/hero.png` sin uso (restringido por la política de exclusión; no se puede tocar).

**Testing**
- **T3** Aserción condicional (`if payload:`) en `test_metrics_alerts_returns_anomaly_candidates`.
- **T6** Sin tests de componentes.
- Avisos de deprecación en pytest (`httpx` → `httpx2`, `opentelemetry._logs`).

**DX / Infra**
- **D1** Sin CI (`.github/` no existe).
- La rama `chore/verification-fixes` está pendiente de *push* y PR a `main`.

## Prioridades inmediatas
1. **Abrir PR** de `chore/verification-fixes` a `main`.
2. **CORS seguro**: orígenes desde una variable de entorno, sin `*` con credenciales.
3. **T3**: test de alertas con *fixture* controlada y aserciones exactas.
4. **CI mínima** (D1) que ejecute pytest, Vitest, lint y build.
5. **Robustez del backend** (A4, E6): filtro único por `business_type` y *exception handler* con logging.
6. **Frontend**: validar respuestas (E2), separar error de vacío con reintento (E4), activar `strict` (D5) y *code splitting*.
