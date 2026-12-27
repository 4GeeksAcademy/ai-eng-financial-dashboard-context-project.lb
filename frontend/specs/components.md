# Especificación de componentes

## Funcionalidad 1 — Filtro de rango de fechas en el dashboard principal

### 1. Propósito
Permitir filtrar el dashboard por una fecha inicial, una fecha final o ambas, mostrando junto a los controles el rango disponible informado por `FacetsResponse`.

La barra aparece en la parte superior del shell compartido, debajo del encabezado global y antes del contenido de página. Su estado de rango es único para Dashboard y Comparativa B2B vs B2C, y persiste al navegar entre ambos.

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
| `disabled` | `boolean` | no | Desactiva ambos inputs mientras se resuelven o fallan todas las consultas disparadas por la última selección; respuestas de solicitudes obsoletas no reemplazan datos actuales. |

#### `AvailableDateRange`

| nombre | tipo | obligatoria sí/no | descripción |
|---|---|---|---|
| `facets` | `FacetsResponse` | sí | Lee `min_date` y `max_date` de las facetas. |

### 4. Estados

| Estado | Qué ve exactamente el usuario |
|---|---|
| Cargando | Los inputs se muestran deshabilitados; el rango disponible muestra un indicador de carga hasta recibir `FacetsResponse`. |
| Vacío | Si `min_date` o `max_date` es `null`, el texto indica “Date range unavailable”; se permiten fechas manuales válidas y no se bloquea la consulta por falta de límites conocidos. |
| Error | Se muestra el mensaje de error de carga del dashboard y la acción “Retry”; no se presenta un rango como si estuviera confirmado. |
| Dato parcial o inválido | Si solo hay fecha inicial o final, se conserva esa fecha y se omite el parámetro vacío. Si hay ambos límites conocidos y la fecha supera el rango, mantenerla visible, mostrar “Date must be within the available range: {min_date} – {max_date}.” y bloquear las consultas. Si no hay límites conocidos, validar solo formato/orden y permitir consultar. Si inicio > fin, mostrar “Start date must be on or before end date” y no consultar. Summary, categorías y alertas aceptan rangos parciales. Comparison debe devolver neto filtrado por el único límite y benchmark/variación no disponibles; hasta implementar backend, el mensaje temporal “Comparison unavailable for a partial date range” no debe ocultar que es una brecha pendiente. |

### 5. Decisiones aplicadas (de verification.md)
- El rango disponible proviene de `FacetsResponse.min_date` y `FacetsResponse.max_date`; ambas propiedades pueden ser `null`.
- `start_date` y `end_date` son fechas `YYYY-MM-DD`, opcionales e inclusivas para `/api/metrics`, `/api/metrics/summary`, `/api/metrics/categories/top` y `/api/metrics/alerts`; en el backend actual `/api/metrics/comparison` requiere ambas. El contrato objetivo de comparison debe admitir cada extremo opcional para cumplir el filtro global.
- El rango se propaga a todas las consultas actuales: summary (KPIs/gráficos), top categories, alerts y comparison. La comparación existente mide neto, no ingresos. Con un extremo filtra el neto actual y deja benchmark/variación no disponibles; con ambos compara ese rango con el tramo anterior de igual duración.
- Los cambios válidos disparan consultas automáticamente (sin Apply); los controles se deshabilitan globalmente hasta que todas las solicitudes iniciadas por esa selección concluyan. Cada panel conserva estado de éxito/error independiente.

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
| `value` | `number` | sí | Último umbral activo válido. Valor inicial `0.3`; rango válido `0.01–1.0`, inclusive. El texto de edición puede diferir temporalmente. |
| `onChange` | `(value: number) => void` | sí | Notifica solo cuando el borrador es numérico, finito y válido dentro del rango acordado. Mantiene internamente un borrador de texto para edición temporal incompleta o inválida. |
| `disabled` | `boolean` | no | Desactiva el control mientras se actualizan los resultados. |

**Columnas de `OutcomeAlertsTable`**

| columna | tipo de dato | formato de visualización |
|---|---|---|
| Período | `AlertEntry["period"]` (`string`) | Mostrar el valor del período tal como llega; OpenAPI no confirma formato ni enum. |
| Outcome registrado | `AlertEntry["outcome_total"]` (`number`) | Moneda con dos decimales. |
| Media de referencia | `AlertEntry["baseline_average"]` (`number`) | USD con dos decimales; debe ser la media de los tres períodos inmediatamente anteriores. Los primeros tres períodos no generan alertas. El backend actual usa promedio acumulativo y debe corregirse. |
| Incremento | `AlertEntry["increase_ratio"]` (`number`) | Multiplicar por 100 y mostrar como porcentaje con dos decimales; por ejemplo, `0.4685` → `46.85%`. |

Formato monetario de esta funcionalidad: `en-US`, `USD`, exactamente dos decimales, usando la moneda ya configurada por el dashboard. El helper actual redondea a enteros; el nuevo uso debe fijar dos decimales sin cambiar la presentación de otros componentes.

### 4. Estados

| Estado | Qué ve exactamente el usuario |
|---|---|
| Cargando | El encabezado de tabla y sus cuatro columnas permanecen visibles; las filas se sustituyen por un indicador de carga. |
| Vacío | Se muestra explícitamente “No se detectaron anomalías para el umbral {threshold}”; la tabla no desaparece. |
| Error | Se muestra una alerta de error con la acción “Retry”; no se presenta el estado de error como si fuera una lista vacía. |
| Dato parcial o inválido | Un borrador vacío/incompleto o inválido no dispara consulta y conserva los resultados del último valor válido. Si está fuera de `0.01–1.0`, mostrar “Threshold must be between 0.01 and 1.0.”; al perder foco restaurar el último valor válido. La API debe rechazar valores fuera de rango. Si una respuesta no se puede validar, se trata como error y no se muestran filas incompletas. |

### 5. Decisiones aplicadas (de verification.md)
- La tabla fija `group_by=month`; no hay selector de granularidad y la columna período representa meses. El PM solicita período, gasto registrado, referencia media de los tres períodos anteriores e incremento porcentual. La respuesta contiene `period`, `outcome_total`, `baseline_average` e `increase_ratio`. El backend actual usa promedio acumulativo; actualizarlo a ventana exacta de tres.
- `increase_ratio` llega como ratio decimal (ejemplos observados: `0.4685`, `0.335`, `0.3118`), por lo que se convierte a porcentaje solo para su presentación.
- El rango de `threshold` es `0.01–1.0`, inclusive; validar en UI y API, sin ajustar silenciosamente. El backend actual solo implementa mínimo `0`, sin máximo; actualizar backend y OpenAPI.
- `AlertsParams` confirma `threshold`, `start_date` y `end_date`; se envían las fechas que estén activas.

## Funcionalidad 3 — Vista comparativa B2B vs B2C

### 1. Propósito
Comparar en paralelo las cinco categorías principales de ingreso de B2B y B2C y, debajo, contrastar el total general de ingresos de ambas líneas.

### 2. Componentes
- `BusinessComparisonPage`
- `BusinessCategoryPanel`
- `BusinessIncomeComparisonChart`
- `DateRangeFilterBar`

### Navegación y shell compartido
- Acceso mediante un elemento persistente del menú principal llamado “Comparativa B2B vs B2C”, junto al destino “Dashboard”; abre una página/vista propia, no una tarjeta inline.
- Reutiliza encabezado y barra de fechas globales. El rango es el mismo que en Dashboard y persiste al cambiar de vista; modificarlo en una vista actualiza ambas experiencias.

### 3. Props de cada componente

#### `BusinessComparisonPage`

| nombre | tipo | obligatoria sí/no | descripción |
|---|---|---|---|
| `dateRange` | `DateRangeFilter` | sí | Rango global compartido con Dashboard y ambas líneas; persiste al navegar. |
| `facets` | `FacetsResponse` | sí | Incluye `business_types`, categorías globales y el campo `categories_by_business_type` (requerido en el contrato final). El catálogo es de todo el dataset y no cambia con el rango. |
| `b2bCategories` | `TopCategoriesResponse` | sí | Resultados de `GET /api/metrics/categories/top` con `operation_type: "income"`, `limit: 5` y `business_type: "B2B"`. |
| `b2cCategories` | `TopCategoriesResponse` | sí | Resultados equivalentes con `business_type: "B2C"`. |
| `b2bIncomeTotal` | `number \| null` | sí | Suma del campo `income` de `GET /api/metrics/summary?group_by=month&business_type=B2B` filtrado al mismo rango. |
| `b2cIncomeTotal` | `number \| null` | sí | Suma del campo `income` de `GET /api/metrics/summary?group_by=month&business_type=B2C` filtrado al mismo rango. |
| `loading` | `Record<"B2B" \| "B2C", boolean>` | sí | Estado de carga independiente por línea, para conservar visible el panel que ya resolvió. |
| `error` | `Record<"B2B" \| "B2C", string \| null>` | sí | Error de carga independiente por línea; solo el panel fallido muestra “Retry”. |

#### `BusinessCategoryPanel`

| nombre | tipo | obligatoria sí/no | descripción |
|---|---|---|---|
| `businessType` | `FacetsResponse["business_types"][number]` | sí | Identifica el panel como `B2B` o `B2C`. |
| `categories` | `TopCategoriesResponse` | sí | Categorías principales de ingreso de ese grupo. |
| `groupIncomeTotal` | `number \| null` | sí | Total general sumado desde `/api/metrics/summary` para el mismo grupo/rango; cero significa grupo sin ingresos. |
| `loading` | `boolean` | sí | Estado de carga del panel. |
| `error` | `string \| null` | sí | Error del panel o `null`. |

**Columnas de cada `BusinessCategoryPanel`**

| columna | tipo de dato | formato de visualización |
|---|---|---|
| Categoría | `CategoryEntry["category"]` | Nombre/valor de categoría recibido. |
| Total de ingresos | `CategoryEntry["total_amount"]` (`number`) | USD con dos decimales (locale `en-US`), según la configuración monetaria existente del dashboard. |
| Porcentaje sobre el total del grupo | `number \| null` (derivado de `total_amount / groupIncomeTotal`) | Porcentaje con dos decimales si el total es mayor que cero; si es cero, “Group share unavailable”. No se calcula con suma top-5. |

#### `BusinessIncomeComparisonChart`

| nombre | tipo | obligatoria sí/no | descripción |
|---|---|---|---|
| `b2bIncomeTotal` | `number \| null` | sí | Total general de ingresos de B2B; `null` mientras no esté disponible o no sea calculable. |
| `b2cIncomeTotal` | `number \| null` | sí | Total general de ingresos de B2C; `null` mientras no esté disponible o no sea calculable. |
| `loading` | `boolean` | sí | Indica que se cargan los totales necesarios para el gráfico. |
| `error` | `string \| null` | sí | Error de carga del total o `null`; debe activarse si falla cualquiera de las dos consultas de summary. |

#### `DateRangeFilterBar`

| nombre | tipo | obligatoria sí/no | descripción |
|---|---|---|---|
| `value` | `DateRangeFilter` | sí | Rango global compartido por Dashboard y ambas consultas de categorías/totales. |
| `facets` | `FacetsResponse` | sí | Fuente del rango de fechas disponible (`min_date`, `max_date`). |
| `onChange` | `(value: DateRangeFilter) => void` | sí | Notifica el cambio del filtro. |

**Layout de `BusinessComparisonPage`**: dos `BusinessCategoryPanel` en paralelo; debajo de ambos, un solo `BusinessIncomeComparisonChart` de ancho compartido. El gráfico compara dos totales generales para el mismo rango: ingresos B2B e ingresos B2C.

**Porcentaje sobre el total del grupo en cada tabla**: obtener el total sumando `income` de `/api/metrics/summary` para mismo grupo/rango. Nunca usar suma top-5. Si el total es cero, mostrar “Group share unavailable”. La tarjeta de comparación existente del dashboard principal conserva su default sin fechas; con fechas parciales muestra neto filtrado y benchmark/variación no disponibles; con ambas fechas usa exactamente ese rango.

### 4. Estados

| Estado | Qué ve exactamente el usuario |
|---|---|
| Cargando | Se ven los dos paneles paralelos con encabezados “B2B” y “B2C” y filas de carga; bajo ellos, el área del gráfico muestra un indicador de carga. La barra global permanece deshabilitada hasta que todas las consultas de la selección terminen. |
| Vacío | Si el top-5 de un panel es `[]`, ese panel permanece en el layout y muestra “No income categories for B2B in the selected date range.” o el mismo texto con `B2C`. Si ambos son vacíos, ambos mensajes se muestran. El gráfico solo muestra los totales generales confirmados; no sustituye un total ausente con la suma del top-5. |
| Error | Un fallo en una línea muestra error y “Retry” solo en su panel; el otro conserva los datos válidos. El gráfico muestra error si falta uno de los totales. |
| Dato parcial o inválido | Si una línea tiene categorías y la otra no, mostrar lista y mensaje vacío respectivamente. Totales cero son válidos, no unavailable. Si falla una consulta, aplicar estado de error parcial. Rango invertido muestra “Start date must be on or before end date” y no se consulta. |

### 5. Decisiones aplicadas (de verification.md)
- `business_type` está confirmado en `/api/metrics/categories/top` con valores `B2B` y `B2C`; se envía una consulta por línea y cada respuesta puede contener menos de cinco elementos (la llamada real con límite cinco devolvió dos categorías).
- `FacetsResponse` actual solo tiene categorías globales; ampliar el endpoint/tipo para entregar categorías por `business_type`. El resultado top no sustituye facets.
- Totales generales: suma de `income` en `/api/metrics/summary` por negocio y rango; no usar suma top-5.
- `DateRangeFilter` usa los parámetros confirmados `start_date` y `end_date` para `/api/metrics/categories/top`, con formato `YYYY-MM-DD`.
