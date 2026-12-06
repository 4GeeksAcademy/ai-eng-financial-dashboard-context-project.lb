# Regla: Contrato API ↔ frontend

## Nombre
`api-contract`

## Alcance
- Modelos Pydantic de [routes.py](../../backend/app/routes.py) (o del futuro `models.py`).
- [financial-types.ts](../../frontend/src/lib/financial-types.ts) y cualquier código del frontend que haga `fetch` a `/api/*`.
- Proxy de Vite en [vite.config.ts](../../frontend/vite.config.ts).

## Justificación
- Los tipos `FinancialMovement`, `OperationType`, `Category` y `BusinessType` están duplicados a mano en Python y en TypeScript, sin ningún mecanismo que detecte divergencias (**A5**).
- `getJson` en [metrics-api.ts](../../frontend/src/lib/metrics-api.ts) hacía un cast del JSON sin validarlo (**E2**; corregido con [api-validation.ts](../../frontend/src/lib/api-validation.ts)).
- El frontend solo consumía `GET /api/metrics` y 7 endpoints no tenían consumidor (**A3**, desajuste X5 de [verificar.md](../../verificar.md)). Corregido: ahora usa `facets`, `summary`, `categories/top`, `comparison` y `alerts`.

## Guía

### 1. Una sola fuente de verdad para los tipos
Cuando se modifique un modelo Pydantic, en el **mismo commit** se actualiza su espejo en `financial-types.ts`:

| Pydantic ([routes.py](../../backend/app/routes.py)) | TypeScript ([financial-types.ts](../../frontend/src/lib/financial-types.ts)) |
|---|---|
| `OperationType = Literal["income", "outcome"]` | `type OperationType = 'income' \| 'outcome'` |
| `Category = Literal["suppliers", "sales", ...]` | `type Category = 'suppliers' \| 'sales' \| ...` |
| `create_date: date` | `create_date: string // ISO date` |
| `amount: float` | `amount: number` |

Objetivo a medio plazo: generar los tipos desde `/openapi.json` (`openapi-typescript`) y eliminar la copia manual.

### 2. Validar en la frontera
```ts
// ❌ versión anterior de getJson — confiaba ciegamente en el payload
return (await response.json()) as T;
```

```ts
// ✅ actual: cada fetch* pasa un parser de api-validation.ts y getJson lo aplica
const payload: unknown = await response.json();
return parse(payload, path);   // lanza ApiContractError con la ruta exacta: "/api/metrics/facets.business_types[1]"
```

- Los parsers ([api-validation.ts](../../frontend/src/lib/api-validation.ts)) están escritos a mano (`object`, `arrayOf`, `oneOf`, `nullable`, `isoDate`) porque `package-lock.json` está restringido y no se pueden añadir dependencias como zod.
- Al cambiar un modelo Pydantic se actualizan en el mismo commit su tipo TS **y** su parser. Los `oneOf` se construyen desde un `Record<Union, true>`, así que TypeScript falla si falta un miembro de la unión.
- Los campos desconocidos se descartan; los que faltan o tienen otro tipo hacen fallar la petición, que la UI muestra como error con reintento.

### 3. Formato del wire
- Los campos JSON se mantienen en `snake_case` (`create_date`, `operation_type`, `business_type`), como los produce FastAPI.
- Las fechas son strings `YYYY-MM-DD`; en el frontend se manejan como strings (ver regla 4 de [frontend-structure.md](./frontend-structure.md)).
- Las métricas no calculables son `null` (p. ej. `MetricsComparison.delta_pct`).

### 4. Rutas y proxy
- Todos los endpoints de datos cuelgan de `/api/...`. `GET /health` queda fuera de `/api` por convención.
- El proxy de Vite reenvía `/api` y `/health` al destino `API_PROXY_TARGET` (Docker Compose: `http://backend:8000`; sin Docker: `http://localhost:8000`).
- Todas las peticiones pasan por `getJson` de [metrics-api.ts](../../frontend/src/lib/metrics-api.ts), que antepone `API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ""` (vacío = usar el proxy), omite los parámetros `undefined` y propaga el `AbortSignal`.
- Los filtros se pasan como query params del endpoint general (`?business_type=B2B`), no llamando a endpoints específicos como `/api/metrics/b2b`.

### 5. Endpoints nuevos o no consumidos
- Antes de crear un endpoint nuevo, comprobar si un parámetro de un endpoint existente lo cubre.
- La tabla "API endpoints and frontend usage" de [README.md](../../README.md) y [README.es.md](../../README.es.md) relaciona cada elemento de la UI con su endpoint; se actualiza en el mismo commit que añada, quite o cambie una petición.
- Los endpoints que la UI no usa (hoy `/api/metrics`, `/b2b`, `/b2c`) se mencionan explícitamente en esa sección.
