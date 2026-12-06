# Progress

> Última verificación: 2026-12-06 en la rama `fix/remaining-verification-gaps` (sobre `main` en `0693dd6`), ejecutando los comandos dentro de `docker compose`. El detalle de cada comprobación está en [verificar.md](../verificar.md).

## Estado actual
Aplicación funcional en desarrollo (`docker-compose.yml`) y con un stack tipo producción (`docker-compose.prod.yml`, nginx en `:8080`). El dashboard consume las agregaciones del backend y filtra por segmento B2B/B2C. Existen la auditoría ([verificar.md](../verificar.md)), el análisis ([hallazgos.md](../hallazgos.md)), 6 reglas en [.agents/rules/](../.agents/rules), 3 skills en [.agents/skills/](../.agents/skills), CI en [ci.yml](../.github/workflows/ci.yml) y este *memory bank*.

## Qué funciona (comprobado)
| Comprobación | Resultado |
|---|---|
| `docker compose up --build -d` | backend `healthy`, frontend `Up` |
| `pytest -q` (backend) | **48 passed, 0 warnings** |
| `npm test` (Vitest), también con `TZ=America/Bogota` | **35 passed** (utils, validación de la API y componentes) |
| `npm run lint` / `tsc -b` con `strict` | sin errores |
| `npm run build` | OK, sin avisos; el chunk mayor es `charts-vendor`, de 354 kB |
| `curl :8000/health` y `curl :5173/health` | `{"status":"ok"}` |
| Rango de fechas invertido en cualquier endpoint | `422` |
| `Origin` no permitido | sin cabeceras CORS |
| `docker compose -f docker-compose.prod.yml up --build -d` | `:8080` → `200` en `/`, `/health`, `/api/...`, rutas SPA y todos los chunks |

Corregido (ver tabla ❌ de [verificar.md](../verificar.md), X1–X27):
- Infraestructura: stack de producción con nginx, versiones fijadas, `npm ci`, `healthcheck` y CI de GitHub Actions (**D1, D2, D7, A7**).
- Backend: `random.Random` local (**A2**), rango invertido → `422` (**E5**), facets vacías → `null` (**E6**), CORS desde `CORS_ALLOW_ORIGINS` sin credenciales, `500` uniforme con logging.
- Tests backend: fechas relativas (**T1**), valores exactos en alertas (**T3**), casos `422` (**T5**), `httpx2` y `DeprecationWarning` como error.
- Frontend: validación de respuestas (**E2**), alerta de error con `Retry` (**E4**), `strict` (**D5**), chunks de dependencias < 500 kB, tests de componentes sin DOM (**T6**).

## Deuda técnica
IDs de [hallazgos.md](../hallazgos.md).

**Backend**
- **A1** `routes.py` concentra modelos, datos, lógica y endpoints (431 líneas).
- **A2** (resto) Los datos se siguen regenerando en cada endpoint (`generate_mock_movements(seed=42)` repetido), sin `Depends`.
- **A4** Filtro `business_type` copiado en 4 endpoints.

**Frontend**
- **A9** Gráficos con skeleton, tooltip y *empty state* duplicados.
- **D4** Estilo de comillas y punto y coma mezclado (sin Prettier).
- `src/assets/hero.png` sin uso (restringido por la política de exclusión; no se puede tocar).

**Testing**
- Sin tests de efectos ni del flujo de `App.tsx`: harían falta jsdom y testing-library, y `package-lock.json` está restringido.
- Sin umbrales de cobertura (testing §8).

**Sin verificar**
- Reintento y carga de chunks en un navegador real (no hay navegador headless disponible).
- Primera ejecución de la CI en GitHub.

## Prioridades inmediatas
1. Subir `fix/remaining-verification-gaps` y comprobar que la CI pasa en GitHub.
2. Probar a mano en el navegador: parar el backend → alerta → arrancarlo → `Retry`.
3. **A4/A2**: un único filtro por `business_type` y datos por `Depends`.
4. **A1**: dividir `routes.py` en `models`, `services` y `routes` (regla backend-conventions §1).
5. **A9**: extraer `ChartCard`, `ChartSkeleton` y `ChartTooltip`.
6. Prettier (**D4**) y umbrales de cobertura.
