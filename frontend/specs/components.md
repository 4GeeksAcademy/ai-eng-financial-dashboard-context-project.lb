# Especificación de componentes

## Funcionalidad 1 — Filtro de rango de fechas en el dashboard principal

### 1. Propósito
Permitir filtrar el dashboard por una fecha inicial, una fecha final o ambas, mostrando junto a los controles el rango disponible informado por `FacetsResponse`.

### 2. Componentes
- `DateRangeFilterBar`
- `AvailableDateRange`

### 3. Props de cada componente

#### `DateRangeFilterBar`

| nombre | tipo | obligatoria sí/no | descripción |
|---|---|---|---|
| `value` | `DateRangeFilter` | sí | Selección actual; `start_date` y `end_date` son opcionales y usan formato `YYYY-MM-DD`. |
| `facets` | `FacetsResponse` | sí | Proporciona `min_date` y `max_date` para mostrar el rango disponible. |
| `onChange` | `(value: DateRangeFilter) => void` | sí | Notifica cambios; si solo se rellena una fecha, conserva esa propiedad y deja omitida la otra. |
| `disabled` | `boolean` | no | Desactiva ambos inputs mientras no se puedan aceptar cambios, por ejemplo durante una carga. |

#### `AvailableDateRange`

| nombre | tipo | obligatoria sí/no | descripción |
|---|---|---|---|
| `facets` | `FacetsResponse` | sí | Lee `min_date` y `max_date` de las facetas. |

### 4. Estados

| Estado | Qué ve exactamente el usuario |
|---|---|
| Cargando | Los inputs se muestran deshabilitados; el rango disponible muestra un indicador de carga hasta recibir `FacetsResponse`. |
| Vacío | Si `min_date` o `max_date` es `null`, el texto indica “Date range unavailable”; los inputs siguen siendo opcionales. |
| Error | Se muestra el mensaje de error de carga del dashboard y la acción “Retry”; no se presenta un rango como si estuviera confirmado. |
| Dato parcial o inválido | Si solo hay fecha inicial o solo final, se muestra esa fecha y se omite el parámetro vacío; no se sustituye por una fecha inventada. Si ambas fechas existen pero la inicial supera a la final, la UI muestra “Start date must be on or before end date” y no envía ese rango; el comportamiento de la API principal para ese caso está pendiente de verificación. Los nombres de parámetros para `/api/metrics` también están pendientes. |

### 5. Decisiones aplicadas (de verification.md)
- El rango disponible proviene de `FacetsResponse.min_date` y `FacetsResponse.max_date`; ambas propiedades pueden ser `null`.
- `start_date` y `end_date` están confirmadas como parámetros opcionales para `/api/metrics/alerts` y `/api/metrics/categories/top`, con formato `YYYY-MM-DD`; las fuentes consultadas no especifican si los límites son inclusivos.
- `param-types.ts` documenta esos límites como inclusivos, mientras que la tabla de `verification.md` solo registra opcionalidad y formato. Confirmar esa semántica contra el contrato antes de tratarla como requisito verificado.
- Para el endpoint principal `/api/metrics`, se debe consultar OpenAPI y usar los nombres exactos que documente; no se debe asumir que coinciden con los de otros endpoints.

## Funcionalidad 2 — Tabla de alertas de anomalías

### 1. Propósito
Mostrar en una tabla las alertas de gasto del período seleccionado y permitir ajustar el umbral de detección.

### 2. Componentes
- `OutcomeAlertsTable`
- `AlertThresholdControl`

### 3. Props de cada componente

#### `OutcomeAlertsTable`

| nombre | tipo | obligatoria sí/no | descripción |
|---|---|---|---|
| `alerts` | `AlertsResponse` | sí | Lista de alertas recibida de `GET /api/metrics/alerts`. |
| `loading` | `boolean` | sí | Indica que se está consultando la lista. |
| `error` | `string \| null` | sí | Mensaje de error de la consulta o `null`. |
| `threshold` | `number` | sí | Umbral activo que se muestra en el mensaje de estado vacío; el control siempre debe recibir el valor efectivo, incluido el default. |

#### `AlertThresholdControl`

| nombre | tipo | obligatoria sí/no | descripción |
|---|---|---|---|
| `value` | `number` | sí | Umbral actual. Valor inicial `0.3`; el rango requerido por PM es `0.01–1.0`. |
| `onChange` | `(value: number) => void` | sí | Notifica el nuevo umbral cuando es numérico y válido dentro del rango acordado. |
| `disabled` | `boolean` | no | Desactiva el control mientras se actualizan los resultados. |

**Columnas de `OutcomeAlertsTable`**

| columna | tipo de dato | formato de visualización |
|---|---|---|
| Período | `AlertEntry["period"]` (`string`) | Mostrar el valor del período tal como llega; OpenAPI no confirma formato ni enum. |
| Outcome registrado | `AlertEntry["outcome_total"]` (`number`) | Moneda con dos decimales. |
| Media de referencia | `AlertEntry["baseline_average"]` (`number`) | Moneda con dos decimales. El API lo llama `baseline_average`; no confirma que siempre sea específicamente una media móvil de exactamente tres períodos. |
| Incremento | `AlertEntry["increase_ratio"]` (`number`) | Multiplicar por 100 y mostrar como porcentaje con dos decimales; por ejemplo, `0.4685` → `46.85%`. |

El formato de moneda debe usar la configuración regional de la aplicación; la moneda concreta no está especificada en las fuentes consultadas.

### 4. Estados

| Estado | Qué ve exactamente el usuario |
|---|---|
| Cargando | El encabezado de tabla y sus cuatro columnas permanecen visibles; las filas se sustituyen por un indicador de carga. |
| Vacío | Se muestra explícitamente “No se detectaron anomalías para el umbral {threshold}”; la tabla no desaparece. |
| Error | Se muestra una alerta de error con la acción “Retry”; no se presenta el estado de error como si fuera una lista vacía. |
| Dato parcial o inválido | Si el umbral está fuera de `0.01–1.0`, se muestra “Threshold must be between 0.01 and 1.0.” y no se solicita una actualización con ese valor; la API debe rechazarlo con error como protección adicional. Si una respuesta no se puede validar, se trata como error y no se muestran filas incompletas. |

### 5. Decisiones aplicadas (de verification.md)
- El PM solicita cuatro columnas: período, gasto registrado, referencia media de los tres períodos anteriores e incremento porcentual. La respuesta confirmada contiene `period`, `outcome_total`, `baseline_average` e `increase_ratio`; la API no especifica en OpenAPI que `baseline_average` use exactamente tres períodos anteriores.
- `increase_ratio` llega como ratio decimal (ejemplos observados: `0.4685`, `0.335`, `0.3118`), por lo que se convierte a porcentaje solo para su presentación.
- El rango solicitado de `threshold` es `0.01–1.0`. La decisión registrada es validar ese rango en la API y responder con error fuera de él, no ajustar silenciosamente el valor. OpenAPI actualmente solo documenta mínimo `0`, sin máximo; ese contrato aún necesita implementarse/verificarse.
- `AlertsParams` confirma `threshold`, `start_date` y `end_date`; se envían las fechas que estén activas.

## Funcionalidad 3 — Vista comparativa B2B vs B2C

### 1. Propósito
Comparar en paralelo las cinco categorías principales de ingreso de B2B y B2C y, debajo, contrastar el total general de ingresos de ambas líneas.

### 2. Componentes
- `BusinessComparisonPage`
- `BusinessCategoryPanel`
- `BusinessIncomeComparisonChart`
- `DateRangeFilterBar`

### 3. Props de cada componente

#### `BusinessComparisonPage`

| nombre | tipo | obligatoria sí/no | descripción |
|---|---|---|---|
| `dateRange` | `DateRangeFilter` | sí | Fechas opcionales compartidas entre ambas líneas. |
| `facets` | `FacetsResponse` | sí | Incluye `business_types` y `categories` disponibles. |
| `b2bCategories` | `TopCategoriesResponse` | sí | Resultados de `GET /api/metrics/categories/top` con `operation_type: "income"`, `limit: 5` y `business_type: "B2B"`. |
| `b2cCategories` | `TopCategoriesResponse` | sí | Resultados equivalentes con `business_type: "B2C"`. |
| `b2bIncomeTotal` | `number \| null` | sí | Total general de ingresos B2B obtenido de una fuente de agregación adecuada; la respuesta top-categories no confirma este total. |
| `b2cIncomeTotal` | `number \| null` | sí | Total general de ingresos B2C obtenido de una fuente de agregación adecuada; la respuesta top-categories no confirma este total. |
| `loading` | `boolean` | sí | Indica que se están cargando resultados para la comparación. |
| `error` | `string \| null` | sí | Error de carga o `null`. |

#### `BusinessCategoryPanel`

| nombre | tipo | obligatoria sí/no | descripción |
|---|---|---|---|
| `businessType` | `FacetsResponse["business_types"][number]` | sí | Identifica el panel como `B2B` o `B2C`. |
| `categories` | `TopCategoriesResponse` | sí | Categorías principales de ingreso de ese grupo. |
| `groupIncomeTotal` | `number \| null` | sí | Total general de ingresos para calcular el porcentaje del grupo; `null` mientras la fuente adecuada no esté confirmada/disponible. |
| `loading` | `boolean` | sí | Estado de carga del panel. |
| `error` | `string \| null` | sí | Error del panel o `null`. |

**Columnas de cada `BusinessCategoryPanel`**

| columna | tipo de dato | formato de visualización |
|---|---|---|
| Categoría | `CategoryEntry["category"]` | Nombre/valor de categoría recibido. |
| Total de ingresos | `CategoryEntry["total_amount"]` (`number`) | Moneda con dos decimales; la moneda concreta no está especificada. |
| Porcentaje sobre el total del grupo | `number \| null` (derivado de `total_amount / groupIncomeTotal`) | Porcentaje con dos decimales solo si se dispone del total general válido; si no, “Group share unavailable”. No se calcula con la suma del top-5. |

#### `BusinessIncomeComparisonChart`

| nombre | tipo | obligatoria sí/no | descripción |
|---|---|---|---|
| `b2bIncomeTotal` | `number \| null` | sí | Total general de ingresos de B2B; `null` mientras no esté disponible o no sea calculable. |
| `b2cIncomeTotal` | `number \| null` | sí | Total general de ingresos de B2C; `null` mientras no esté disponible o no sea calculable. |
| `loading` | `boolean` | sí | Indica que se cargan los totales necesarios para el gráfico. |
| `error` | `string \| null` | sí | Error de carga del total o `null`. |

#### `DateRangeFilterBar`

| nombre | tipo | obligatoria sí/no | descripción |
|---|---|---|---|
| `value` | `DateRangeFilter` | sí | Rango opcional compartido por ambas consultas de categoría y la consulta de totales cuando el endpoint lo admita. |
| `facets` | `FacetsResponse` | sí | Fuente del rango de fechas disponible (`min_date`, `max_date`). |
| `onChange` | `(value: DateRangeFilter) => void` | sí | Notifica el cambio del filtro. |

**Layout de `BusinessComparisonPage`**: dos `BusinessCategoryPanel` en paralelo; debajo de ambos, un solo `BusinessIncomeComparisonChart` de ancho compartido. El gráfico compara dos totales generales para el mismo rango: ingresos B2B e ingresos B2C.

**Porcentaje sobre el total del grupo en cada tabla**: `TopCategoriesResponse` no incluye el total general del grupo. No se debe usar la suma del top-5 como denominador ni mostrar una cifra inferida; hasta confirmar una fuente de total general, mostrar “Group share unavailable”.

### 4. Estados

| Estado | Qué ve exactamente el usuario |
|---|---|
| Cargando | Se ven los dos paneles paralelos con encabezados “B2B” y “B2C” y filas de carga; bajo ellos, el área del gráfico muestra un indicador de carga. |
| Vacío | Si el top-5 de un panel es `[]`, ese panel permanece en el layout y muestra “No income categories for B2B in the selected date range.” o el mismo texto con `B2C`. Si ambos son vacíos, ambos mensajes se muestran. El gráfico solo muestra los totales generales confirmados; no sustituye un total ausente con la suma del top-5. |
| Error | Se muestra un mensaje de error con “Retry”; se conserva la estructura de los dos paneles y no se muestran cifras parciales como si fueran completas. |
| Dato parcial o inválido | Si solo una línea tiene categorías, el panel de esa línea muestra su lista y el otro su mensaje vacío. Si falta cualquiera de los totales generales, el gráfico muestra “Income totals unavailable” en lugar de inferirlos sumando las categorías top. Fechas individuales se conservan como filtros opcionales; un rango invertido muestra “Start date must be on or before end date” y no se consulta. |

### 5. Decisiones aplicadas (de verification.md)
- `business_type` está confirmado en `/api/metrics/categories/top` con valores `B2B` y `B2C`; se envía una consulta por línea y cada respuesta puede contener menos de cinco elementos (la llamada real con límite cinco devolvió dos categorías).
- `FacetsResponse` contiene las categorías disponibles, pero no entrega categorías separadas por línea de negocio. Para resultados por línea se usa el filtro `business_type` del endpoint de top categorías.
- El PM pide mostrar el total de ingresos de cada grupo en el gráfico. La decisión registrada es obtener el total general mediante un endpoint de agregación adecuado y no tratar la suma del top-5 como total. La fuente/end-point concreto sigue pendiente de verificación; el gráfico no debe inventar ni inferir esos totales.
- `DateRangeFilter` usa los parámetros confirmados `start_date` y `end_date` para `/api/metrics/categories/top`, con formato `YYYY-MM-DD`.
