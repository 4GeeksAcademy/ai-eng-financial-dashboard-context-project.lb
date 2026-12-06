# Progress

> Última verificación: 2026-12-06 sobre el commit `87a1835`, ejecutando los comandos dentro de `docker compose`.

## Estado actual
Aplicación funcional en modo desarrollo. El dashboard consume las agregaciones del backend y filtra por segmento B2B/B2C. Ya existen la auditoría ([verificar.md](../verificar.md)), el análisis ([hallazgos.md](../hallazgos.md)) y 6 reglas en [.agents/rules/](../.agents/rules). Este *memory bank* se acaba de crear; `.agents/skills/` aún no existe.

## Qué funciona (comprobado)
| Comprobación | Resultado |
|---|---|
| `docker compose up --build -d` | ambos contenedores arrancan |
| `pytest -q` (backend) | **15 passed**, 1 warning (deprecación de `httpx` en `starlette.testclient`) |
| `npm test` (Vitest) | **10 passed** |
| `npm run lint` | sin errores |
| `npm run build` | OK, con aviso de chunk de **590 kB** (> 500 kB) |
| `curl :8000/health` y `curl :5173/health` | `{"status":"ok"}` |
| `GET /api/metrics/facets` | `min_date 2025-12-02`, `max_date 2026-11-27` |

Corregido en commits recientes (ver tabla ❌ de [verificar.md](../verificar.md)):
- La cabecera muestra el periodo real (antes estaba fija en `2024 - Full Year`).
- La UI consume `facets`, `summary`, `comparison`, `categories/top` y `alerts`; KPIs y gráficos ya no se calculan desde los movimientos crudos.
- Proxy configurable con `API_PROXY_TARGET`, que también reenvía `/health`.
- Peticiones cancelables con `AbortController`, errores registrados con `console.error`, mensaje de error en inglés.
- `mock-data.ts` eliminado, `<title>` descriptivo y puerto `5678` documentado.

## Deuda técnica
IDs de [hallazgos.md](../hallazgos.md).

**Backend**
- **A1** `routes.py` concentra modelos, datos, lógica y endpoints (391 líneas).
- **A2** `random.seed()` global y datos regenerados en cada endpoint.
- **A4** Filtro `business_type` copiado en 4 endpoints.
- **E5** Rango invertido aceptado: `GET /api/metrics?start_date=2026-05-01&end_date=2026-01-01` → `200 []` (comprobado hoy).
- **E6** `build_metrics_facets([])` lanza `IndexError`; sin *exception handler* ni logging.
- CORS `allow_origins=["*"]` + `allow_credentials=True`.

**Frontend**
- **E2** `getJson` devuelve `response.json() as T` sin validar.
- **E4** Error y vacío muestran el mismo texto (`"No data available to display"`); no hay botón de reintento.
- **A9** Gráficos con skeleton, tooltip y *empty state* duplicados.
- **D5** `strict` no declarado en `tsconfig.app.json`; **D4** estilo de comillas y punto y coma mezclado.
- Bundle de 590 kB sin *code splitting*.
- `src/assets/hero.png` sin uso (restringido por la política de exclusión; no se puede tocar).

**Testing**
- **T1** `test_metrics_comparison_returns_delta_fields` usa `2025-03`, fuera de la ventana de datos, y solo comprueba claves.
- **T3** Aserción condicional (`if payload:`) en `test_metrics_alerts_returns_anomaly_candidates`.
- **T5/T6** Sin tests de `422` ni de componentes.

**DX / Infra**
- **D1** Sin CI (`.github/` no existe).
- **D2/D7** Dependencias Python sin versión; `npm install` en lugar de `npm ci`; sin `healthcheck` en Compose.
- **A7** Solo existe configuración de desarrollo (`debugpy` y `--reload` siempre activos).

## Prioridades inmediatas
1. **Validar rangos de fechas** (E5) con `422` y tests negativos (T5).
2. **Arreglar tests frágiles** (T1, T3): fechas relativas o tiempo congelado, y aserciones sobre valores.
3. **CI mínima** (D1) que ejecute pytest, Vitest, lint y build.
4. **Builds reproducibles** (D2/D7): fijar versiones, `npm ci` y `healthcheck` del backend.
5. **Robustez del backend** (A2, A4, E6): `random.Random` local, filtro único y manejo de lista vacía.
6. **Frontend**: validar respuestas (E2), separar error de vacío con reintento (E4) y activar `strict` (D5).
7. Crear `.agents/skills/` para completar la estructura esperada en [AGENTS.md](../AGENTS.md).
