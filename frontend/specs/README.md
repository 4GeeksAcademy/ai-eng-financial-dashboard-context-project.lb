# Especificación funcional del frontend

Punto de entrada para una sesión nueva del agente. Lee este resumen junto con [`pm-brief.md`](./pm-brief.md), [`verification.md`](./verification.md), [`api-types.ts`](./api-types.ts), [`param-types.ts`](./param-types.ts) y [`components.md`](./components.md). Las rutas y contratos marcados como brecha describen cambios requeridos al backend, no comportamiento que pueda darse por implementado.

## Funcionalidad 1 — Filtro de rango de fechas

**Requisito PM:** [Funcionalidad 1 de `pm-brief.md`](./pm-brief.md): permitir que Finanzas filtre el dashboard por fechas opcionales, enviar fechas en `YYYY-MM-DD` y mostrar el rango disponible.

### Endpoints verificados y propagación

- `GET /api/metrics/facets`: sin parámetros; obtener el rango disponible (`min_date`, `max_date`) para los controles.
- `GET /api/metrics`: `start_date` y `end_date` opcionales (`date`, `YYYY-MM-DD`), además de `category` y `operation_type`. El backend filtra inclusivamente (`>= start_date`, `<= end_date`) y responde 422 si inicio > fin.
- **Consultas que usa el dashboard y deben recibir el rango compartido:**
	- `GET /api/metrics/summary` (KPIs y gráficos de ingresos/gastos): rango, `group_by=month` y `business_type` activo.
	- `GET /api/metrics/categories/top` (tarjeta de categorías): rango, `operation_type=outcome`, `limit=5` y `business_type` activo.
	- `GET /api/metrics/alerts` (alertas): rango, `group_by=month`, threshold activo y `business_type` activo.
	- `GET /api/metrics/comparison` (tarjeta de comparación existente): compara neto, no ingresos; actualmente exige ambas fechas y admite `business_type` opcional. Sin filtro de usuario, conserva el comportamiento actual de comparar el último mes disponible con el período previo de igual duración. Con ambas fechas, compara exactamente ese rango. Con un solo extremo, no inventar el otro ni mostrar un período distinto como filtrado: mostrar “Comparison unavailable for a partial date range” hasta que el endpoint acepte rango parcial.

### Tipos enlazados

- Respuesta de facetas y sus fechas: [`FacetsResponse`](./api-types.ts) (`min_date` y `max_date` son `string | null`, fecha `YYYY-MM-DD`).
- Parámetros de fecha: [`DateRangeFilter`](./param-types.ts), compartido por los endpoints que aceptan extremos opcionales; parámetros de `GET /api/metrics/comparison`: [`MetricsComparisonParams`](./param-types.ts).

### Parámetros y restricciones

- Los dos controles de fecha son opcionales; sin fechas, summary/top/alerts consultan todos los datos disponibles y la tarjeta comparison conserva su comparación por defecto actual.
- `start_date` y `end_date` son fechas calendario opcionales `YYYY-MM-DD` y límites inclusivos para las rutas indicadas; `/api/metrics/comparison` requiere ambas.
- Facetas no acepta query params. Sus fechas disponibles pueden ser `null`; en ese caso mostrar “Date range unavailable”.
- Los cambios válidos se consultan automáticamente; no hay botón Apply. Mientras se consultan los datos, deshabilitar temporalmente los controles para evitar carreras de solicitudes.
- Si hay límites disponibles, establecer `min`/`max` en los inputs. Una fecha individual fuera del rango bloquea las consultas y muestra “Date must be within the available range: {min_date} – {max_date}.”; no depender de que el backend devuelva una lista vacía.
- El filtro debe conservar una fecha si solo se completa un extremo y omitir el otro. La UI no debe enviar un rango invertido.

### Casos límite y UI esperada

1. **Solo una fecha:** conservar y enviar solo el extremo rellenado como `start_date` o `end_date`; dejar el otro omitido. No completar ni inventar una fecha. Las consultas summary, top categories y alerts filtran por ese extremo; la tarjeta comparison muestra su estado no disponible definido arriba.
2. **Inicio posterior al fin:** mostrar “Start date must be on or before end date” y no solicitar datos con ese rango.
3. **Fecha individual fuera del disponible:** bloquear la consulta incluso si solo se rellenó un extremo, mantener la selección visible para corrección y mostrar “Date must be within the available range: {min_date} – {max_date}.”. Los inputs también limitan la selección con `min`/`max`.
4. **Dataset sin límites conocidos (`min_date` o `max_date` es `null`):** mostrar “Date range unavailable”; los filtros siguen siendo opcionales y no se inventa un límite.

## Funcionalidad 2 — Alertas de anomalías de gasto

**Requisito PM:** [Funcionalidad 2 de `pm-brief.md`](./pm-brief.md): tabla de cuatro columnas (período, gasto, referencia de tres períodos e incremento), umbral configurable y estado vacío explícito; respetar el rango de fechas.

### Endpoint verificado

- `GET /api/metrics/alerts?threshold=<ratio>`; admite también los filtros descritos abajo. Responde una lista de alertas.

### Tipos enlazados

- Filas: [`AlertEntry`](./api-types.ts) (`period`, `outcome_total`, `baseline_average`, `increase_ratio`) y [`AlertsResponse`](./api-types.ts).
- Query params y fechas: [`AlertsParams`](./param-types.ts), que extiende [`DateRangeFilter`](./param-types.ts).

### Parámetros y restricciones

- `threshold`: número, default `0.3`; contrato objetivo `0.01–1.0`, incluidos ambos límites. El backend actual solo valida `>= 0` sin máximo; es una brecha que debe corregirse en backend/OpenAPI, no relajar el requisito del PM.
- `group_by`: opcional; `day`, `week` o `month`; default `month` (verificado en `verification.md`; no aparece en `AlertsParams.ts`).
- `business_type`: opcional; `B2B`, `B2C` o ausencia/null.
- `start_date`, `end_date`: opcionales, formato `YYYY-MM-DD`; pasar las fechas activas de la Funcionalidad 1.
- `baseline_average` debe ser la media aritmética de los **tres períodos inmediatamente anteriores** del `group_by` seleccionado. Para un rango que comienza en medio de una serie, usar los tres períodos anteriores al inicio como contexto de cálculo, pero devolver alertas solo para períodos dentro del rango solicitado. Si el dataset completo no tiene tres períodos previos, ese período no genera alerta. El backend actual usa una media acumulativa y debe actualizarse.
- Los cambios válidos del threshold consultan automáticamente; no hay botón de confirmación. Mientras se carga una nueva respuesta, deshabilitar el control.
- Formato monetario: `en-US`, `USD`, exactamente dos decimales. Decisión provisional basada en la configuración existente de `formatCurrency` (`en-US`, `USD`); producto debe confirmar que USD es la moneda oficial. El nuevo formateo debe mostrar dos decimales, aunque el helper general actualmente redondea a enteros.
- Validación de filas: `period` no vacío; `outcome_total`, `baseline_average` e `increase_ratio` finitos; `baseline_average > 0`, `outcome_total >= 0`, `increase_ratio >= 0`; ratio coherente con `(outcome_total - baseline_average) / baseline_average` con tolerancia `0.0001` y mayor que el threshold activo. Una fila inválida/inconsistente convierte la respuesta completa en error; no descartar filas silenciosamente.

### Casos límite y UI esperada

1. **Umbral menor que `0.01` o mayor que `1.0`:** mostrar “Threshold must be between 0.01 and 1.0.”, no enviar la consulta con ese valor y no corregirlo automáticamente. La API también debe responder error según la decisión registrada.
2. **Sin alertas para el umbral/rango activo:** mantener encabezado y columnas visibles y mostrar explícitamente “No se detectaron anomalías para el umbral {threshold}”. No ocultar la tabla ni confundirlo con error.
3. **Períodos iniciales sin tres períodos previos:** ningún período con menos de tres períodos anteriores en la serie completa genera alerta. Si el rango seleccionado empieza más adelante, los períodos previos al rango sirven como contexto, pero solo se devuelven alertas del rango seleccionado. No rellenar valores en cliente.
4. **Error o respuesta inválida/inconsistente:** mostrar estado de error y acción “Retry”; no representar el error como una lista vacía ni mostrar filas parciales.

## Funcionalidad 3 — Comparativa de ingresos B2B vs B2C

**Requisito PM:** [Funcionalidad 3 de `pm-brief.md`](./pm-brief.md): dos paneles paralelos con hasta cinco categorías de ingreso y su proporción sobre el total del grupo, más un gráfico de totales B2B/B2C filtrable por fechas.

### Endpoints verificados

- Dos llamadas a `GET /api/metrics/categories/top?operation_type=income&limit=5&business_type=B2B` y la misma ruta con `business_type=B2C`; fechas opcionales según el rango seleccionado.
- `GET /api/metrics/facets`: sin parámetros; informa líneas de negocio y catálogo global, pero no categorías por negocio.
- Totales generales por grupo: `GET /api/metrics/summary?group_by=month&business_type=B2B|B2C&start_date=...&end_date=...`; sumar `income` de los períodos del grupo/rango. No usar la suma de `categories/top` como total. Una lista summary vacía equivale a total `0`.
- **Facetas por línea:** el contrato actual de `/facets` no cumple literalmente “categorías disponibles para cada grupo”. Extender facets con categorías agrupadas por negocio (por ejemplo, `categories_by_business_type`), actualizar `FacetsResponse` y usar esa propiedad como fuente de opciones. No presentar la lista top como si fuese facets. La interpretación inicial es catálogo disponible en todo el dataset, sin dependencia del rango.

### Tipos enlazados

- Categorías y respuesta: [`CategoryEntry`](./api-types.ts) y [`TopCategoriesResponse`](./api-types.ts).
- Facetas (`business_types`, categorías globales y el campo objetivo `categories_by_business_type`): [`FacetsResponse`](./api-types.ts); el último requiere extensión backend.
- Query params: [`TopCategoriesParams`](./param-types.ts), [`MetricsSummaryParams`](./param-types.ts) y [`DateRangeFilter`](./param-types.ts).

### Parámetros y restricciones

- `operation_type`: `income` o `outcome`; para esta vista usar `income`.
- `limit`: entero entre `1` y `20`; default `5`; usar `5`.
- `business_type`: `B2B` o `B2C`; ejecutar una consulta por línea.
- `start_date`, `end_date`: opcionales, `YYYY-MM-DD`, confirmados para `/api/metrics/categories/top`.
- Facetas no acepta query params; `business_types` válidos: `B2B`, `B2C`; categorías globales observadas: `suppliers`, `sales`, `operational`, `administrative`, `others`. Hace falta extenderlas por grupo.
- El endpoint top puede devolver menos de cinco categorías. Los porcentajes usan `total_amount / sum(summary.income)` del mismo grupo y rango; si el denominador es cero, mostrar “Group share unavailable”. Nunca usar suma del top-5.
- Moneda de la tabla y el gráfico: `en-US`, `USD`, exactamente dos decimales. Decisión provisional basada en la configuración actual del dashboard; confirmar USD con producto.
- Si falla una consulta B2B/B2C, conservar el panel exitoso y mostrar error con Retry solo en el panel fallido. El gráfico muestra error si falta cualquiera de los totales; `[]` válido no es fallo.

### Casos límite y UI esperada

1. **Menos de cinco categorías:** mostrar todas las recibidas, sin filas ficticias hasta completar cinco. Mantener el panel y su encabezado.
2. **Un grupo sin ingresos/categorías:** mantener el panel correspondiente y mostrar “No income categories for B2B in the selected date range.” o el equivalente para `B2C`; sus shares dicen “Group share unavailable” cuando el total es cero. El otro panel continúa.
3. **Rango válido sin datos:** ambos paneles vacíos; suma summary vacía es cero y se muestra `$0.00` en el gráfico, no unavailable.
4. **Falla una consulta de grupo:** conservar el panel exitoso; error y Retry en el panel fallido; el gráfico muestra error porque no dispone de ambos totales.
5. **Rango invertido:** mostrar el error de validación indicado en la Funcionalidad 1 y no lanzar las consultas de comparación.

## Pendientes que debe verificar una sesión nueva

1. Mantener el estado unavailable de `/api/metrics/comparison` para un rango parcial; solo ampliar el endpoint mediante un cambio explícito de contrato, sin inventar el extremo faltante.
2. Alinear backend/OpenAPI de alerts con `threshold` entre `0.01` y `1.0`.
3. Cambiar backend a media móvil exacta de tres períodos anteriores.
4. Extender `/api/metrics/facets` y `FacetsResponse` con categorías por línea de negocio.
5. Formatear importes de esta UI como USD/en-US con dos decimales y confirmar con producto que USD es la moneda oficial.
