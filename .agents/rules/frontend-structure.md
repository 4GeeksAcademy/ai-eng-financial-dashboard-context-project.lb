# Regla: Estructura y convenciones del frontend (React + TypeScript)

## Nombre
`frontend-structure`

## Alcance
- `frontend/src/**/*.{ts,tsx}`
- `frontend/index.html`, `frontend/vite.config.ts`, `frontend/tsconfig*.json`, `frontend/eslint.config.js`

## Justificación
- El frontend recalculaba en el navegador agregaciones que el backend ya ofrece (**A3**, corregido: ahora consume `/api/metrics/summary`).
- El periodo de la cabecera estuvo hardcodeado como `"2024 - Full Year"` mientras los datos eran de `2025-12` a `2026-11` (**A6**, corregido).
- Los dos gráficos duplican tipos, skeleton y *empty state* (**A9**).
- Hay mezcla de idioma (UI en inglés, error en español, **N1**), de casing (**N2**) y de estilo de código (comillas y punto y coma, **D4**).
- `computeMonthlyData` tenía un bug de zona horaria al parsear fechas con `new Date()` (**T2**, comprobado y corregido).

## Guía

### 1. Estructura de carpetas
```text
frontend/src/
├─ App.tsx                    # contenedor: estado (segmento, facets, resultado) y composición
├─ components/
│  ├─ dashboard/              # componentes de dominio (kpi-card, income-outcome-chart, ...)
│  └─ ui/                     # primitivas genéricas estilo shadcn (card, skeleton)
└─ lib/
   ├─ financial-types.ts      # tipos de dominio y de la API
   ├─ metrics-api.ts          # único punto de fetch a /api/* (query params, AbortSignal, errores)
   ├─ api-validation.ts       # parsers en tiempo de ejecución de cada payload (+ test)
   ├─ dashboard-data.ts       # orquesta las peticiones del dashboard y las transforma a modelos de UI
   ├─ financial-utils.ts      # funciones puras (+ financial-utils.test.ts al lado)
   └─ utils.ts                # cn() y helpers genéricos
└─ test/
   └─ react-tree.ts           # helpers de tests de componentes sin DOM (renderHtml, findHostElements)
```

- `components/ui/` no importa nada de `components/dashboard/` ni de `lib/financial-*`.
- Los componentes de `components/dashboard/` son presentacionales: reciben datos por props y **no** hacen `fetch`.
- Todo `fetch` pasa por [metrics-api.ts](../../frontend/src/lib/metrics-api.ts); ningún componente ni `App.tsx` llama a `fetch` directamente.

### 2. Naming de archivos y símbolos
| Elemento | Convención | Ejemplo real |
|---|---|---|
| Archivo | `kebab-case` | `kpi-card.tsx`, `financial-utils.ts` |
| Componente | named export en `PascalCase` | `export function KPICard(...)` |
| Props | `interface <Componente>Props` | `interface KPIRowProps` |
| Acrónimos | en mayúsculas | `KPICard`, `KPIMetrics` |
| Tests | junto al archivo, `*.test.ts(x)` | `financial-utils.test.ts`, `load-error-alert.test.tsx` |
| Tipos del payload de la API | `snake_case` (formato del wire) | `FinancialMovement.create_date` |
| Modelos de UI | `camelCase` | `KPIMetrics.totalIncome` |

### 3. Nada de textos de datos hardcodeados
Cualquier texto que describa los datos (periodo, rango, totales) se deriva de la respuesta de la API.

```tsx
// ❌ versión anterior de App.tsx
<DashboardHeader period="2024 - Full Year" />
```

```tsx
// ✅ actual: App.tsx deriva el periodo de /api/metrics/facets
const period = facets ? formatPeriodLabel(facets.min_date, facets.max_date) : null;
<DashboardHeader period={period} loading={!facets && !facetsFailed} actions={…} />
```

### 4. Fechas `YYYY-MM-DD` sin desfase de zona horaria
```ts
// ❌ versión anterior de computeMonthlyData: parsea en UTC y lee en hora local
const yearMonthKey = toYearMonthKey(new Date(m.create_date));
```

```ts
// ✅ actual: se trabaja sobre el string "YYYY-MM" / "YYYY-MM-DD"
formatMonthYearLabel(item.period);            // "2025-12" → "Dec 2025"
getLatestMonthRange("2026-11-27");            // { start_date: "2026-11-01", end_date: "2026-11-27" }
```

### 5. Lógica de negocio en el backend
Antes de añadir cálculos en `lib/financial-utils.ts`, comprobar si existe un endpoint que los cubra (`/api/metrics/summary`, `/api/metrics/comparison`, ...). El frontend formatea (`formatCurrency`, `formatPercent`) y renderiza; no reimplementa reglas de negocio.

```ts
// ✅ dashboard-data.ts — las cifras salen de /api/metrics/summary, no de los movimientos crudos
const [summary, topCategories, alerts, comparison] = await Promise.all([...]);
return { kpis: computeKPIs(summary), monthlyData: computeMonthlyData(summary), ... };
```

### 6. Estados de carga, error y vacío
Todo componente de datos distingue explícitamente entre `loading`, `error`, `empty` y `ready`. Patrón existente a reutilizar:

```tsx
// ✅ income-outcome-chart.tsx — skeleton mientras carga
if (loading) {
  return (<Card>…<Skeleton className="h-[280px] w-full rounded-lg" /></Card>)
}
```

El error no debe mostrarse como `"No data available to display"`: ese texto es solo para el estado `empty`.

```tsx
// ✅ App.tsx — con error se muestra la alerta con reintento y se ocultan las secciones de datos
{error ? (
  <LoadErrorAlert message={error} onRetry={retry} />
) : (
  <>…KPIRow, gráficos y tarjetas…</>
)}
```

`retry` limpia el error, vuelve a poner el estado de carga e incrementa `attempt`, que es dependencia de los `useEffect` de carga. Solo se repiten las peticiones que fallaron: si `facets` ya se cargó, no se vuelve a pedir.

### 7. Reutilizar en lugar de duplicar
Si dos componentes comparten más de ~10 líneas de JSX o tipos, se extrae un componente común. Ejemplo aplicado: [insight-card.tsx](../../frontend/src/components/dashboard/insight-card.tsx) centraliza título, skeleton y estado vacío de las tarjetas de comparación, categorías y alertas. Candidatos pendientes: `TooltipPayload` / `CustomTooltip` y el skeleton de [income-outcome-chart.tsx](../../frontend/src/components/dashboard/income-outcome-chart.tsx) y [profit-percent-chart.tsx](../../frontend/src/components/dashboard/profit-percent-chart.tsx) → `ChartCard`, `ChartSkeleton`, `ChartTooltip`.

### 8. Idioma y textos
- Idioma de la UI: **inglés**, coherente con `<html lang="en">` en [index.html](../../frontend/index.html).
- El mensaje de error de [App.tsx](../../frontend/src/App.tsx) ya está en inglés (`LOAD_ERROR_MESSAGE`), igual que el botón `Retry` de [load-error-alert.tsx](../../frontend/src/components/dashboard/load-error-alert.tsx); antes era `"No se pudo cargar la informacion financiera..."`.
- Los textos nuevos se centralizan en un módulo (p. ej. `src/lib/messages.ts`).

### 9. Estilo de código y tipado
- Comillas dobles y punto y coma, como en [App.tsx](../../frontend/src/App.tsx) y [financial-utils.ts](../../frontend/src/lib/financial-utils.ts). Al editar un archivo con otro estilo no se reformatea entero; se adoptará Prettier para unificar.
- Imports de tipos con `type`: `import { type FinancialMovement } from "@/lib/financial-types"` (requerido por `verbatimModuleSyntax`).
- Usar el alias `@/` en lugar de rutas relativas largas.
- `tsconfig.app.json` y `tsconfig.node.json` declaran `"strict": true`; no se desactiva ni se relaja por archivo. Las aserciones no nulas (`!`) se justifican con un comentario.

### 10. Sin código muerto
No se mantienen archivos, exports ni assets sin referencias. Ejemplo: `src/lib/mock-data.ts` (datos de 2024 que nunca se importaban) fue eliminado. Los datos de ejemplo para tests viven en los propios tests.
