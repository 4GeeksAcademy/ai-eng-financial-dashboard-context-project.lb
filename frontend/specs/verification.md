# Verificación

## Mis dudas antes de mirar la API
- Funcionalidad 1:
¿Qué pasa si solo relleno la fecha de inicio?
¿qué pasa si la fecha de inicio es mayor que la de fin?
- Funcionalidad 2:
¿qué se muestra si no hay anomalías?
¿Qué pasa si el umbral es 0 o mayor a 1?
- Funcionalidad 3:
¿qué se muestra si un panel tiene menos de 5 categorías?
¿De dónde sale el dato del gráfico comparativo?

## Afirmaciones verificadas
| Afirmación | Fuente | Estado (✅ ❌ ❓) |
|---|---|---|
| `GET /api/metrics/facets`: sin parámetros de query definidos en OpenAPI. | `openapi.json` (`/api/metrics/facets`, `parameters: []`) | ✅ |
| `GET /api/metrics/facets` → `operation_types`: array de strings; obligatorio; valores válidos `income`, `outcome`. | OpenAPI `MetricsFacets` y respuesta real HTTP 200: `['income', 'outcome']` | ✅ |
| `GET /api/metrics/facets` → `business_types`: array de strings; obligatorio; valores válidos `B2B`, `B2C`. | OpenAPI `MetricsFacets` y respuesta real HTTP 200: `['B2B', 'B2C']` | ✅ |
| `GET /api/metrics/facets` → `categories`: array de strings; obligatorio; valores válidos `suppliers`, `sales`, `operational`, `administrative`, `others`. | OpenAPI `MetricsFacets` y respuesta real HTTP 200 | ✅ |
| `GET /api/metrics/facets` → `min_date`: string con formato date o null; obligatorio; valor observado `2025-12-02` (formato `YYYY-MM-DD` si es string). | OpenAPI `MetricsFacets` y respuesta real HTTP 200 | ✅ |
| `GET /api/metrics/facets` → `max_date`: string con formato date o null; obligatorio; valor observado `2026-11-27` (formato `YYYY-MM-DD` si es string). | OpenAPI `MetricsFacets` y respuesta real HTTP 200 | ✅ |
| `GET /api/metrics/alerts` → `threshold`: number; opcional; mínimo `0`, sin máximo indicado; default `0.3`; valor enviado `0.3`. | OpenAPI y petición real HTTP 200 con `?threshold=0.3` | ✅ |
| `GET /api/metrics/alerts` → `group_by`: string; opcional; valores `day`, `week`, `month`; default `month` (no enviado, aplicado por default). | OpenAPI y respuesta real HTTP 200 de alertas | ✅ |
| `GET /api/metrics/alerts` → `business_type`: string o null; opcional; valores `B2B`, `B2C` o null. | OpenAPI; no enviado en la petición real | ✅ |
| `GET /api/metrics/alerts` → `start_date`: string con formato date o null; opcional; formato `YYYY-MM-DD` cuando es string. | OpenAPI; no enviado en la petición real | ✅ |
| `GET /api/metrics/alerts` → `end_date`: string con formato date o null; opcional; formato `YYYY-MM-DD` cuando es string. | OpenAPI; no enviado en la petición real | ✅ |
| `GET /api/metrics/alerts` respuesta: array de objetos `MetricsAlert`; cada objeto requiere los campos listados debajo. | OpenAPI; respuesta real HTTP 200 devolvió tres objetos | ✅ |
| `GET /api/metrics/alerts` → `period`: string; obligatorio; ejemplo observado `2026-03` (OpenAPI no restringe formato ni enum). | OpenAPI `MetricsAlert` y respuesta real HTTP 200 | ✅ |
| `GET /api/metrics/alerts` → `outcome_total`: number; obligatorio; valores observados `88076.9`, `80212.01`, `82189.37` (sin rango restringido en OpenAPI). | OpenAPI `MetricsAlert` y respuesta real HTTP 200 | ✅ |
| `GET /api/metrics/alerts` → `baseline_average`: number; obligatorio; valores observados `59977.58`, `60085.17`, `62652.82` (sin rango restringido en OpenAPI). | OpenAPI `MetricsAlert` y respuesta real HTTP 200 | ✅ |
| `GET /api/metrics/alerts` → `increase_ratio`: number; obligatorio; valores observados `0.4685`, `0.335`, `0.3118` (sin rango restringido en OpenAPI). | OpenAPI `MetricsAlert` y respuesta real HTTP 200 | ✅ |
| `GET /api/metrics/categories/top` → `operation_type`: string; opcional; valores `income`, `outcome`; default `outcome`; valor enviado `income`. | OpenAPI y petición real HTTP 200 con `operation_type=income` | ✅ |
| `GET /api/metrics/categories/top` → `limit`: integer; opcional; mínimo `1`, máximo `20`; default `5`; valor enviado `5`. | OpenAPI y petición real HTTP 200 con `limit=5` | ✅ |
| `GET /api/metrics/categories/top` → `business_type`: string o null; opcional; valores `B2B`, `B2C` o null. | OpenAPI; no enviado en la petición real | ✅ |
| `GET /api/metrics/categories/top` → `start_date`: string con formato date o null; opcional; formato `YYYY-MM-DD` cuando es string. | OpenAPI; no enviado en la petición real | ✅ |
| `GET /api/metrics/categories/top` → `end_date`: string con formato date o null; opcional; formato `YYYY-MM-DD` cuando es string. | OpenAPI; no enviado en la petición real | ✅ |
| `GET /api/metrics/categories/top` respuesta: array de objetos `TopCategoryItem`; cada objeto requiere los campos listados debajo. | OpenAPI; respuesta real HTTP 200 devolvió dos objetos | ✅ |
| `GET /api/metrics/categories/top` → `category`: string; obligatorio; enum `suppliers`, `sales`, `operational`, `administrative`, `others`; observados `sales` y `others`. | OpenAPI `TopCategoryItem` y respuesta real HTTP 200 | ✅ |
| `GET /api/metrics/categories/top` → `operation_type`: string; obligatorio; enum `income`, `outcome`; observado `income`. | OpenAPI `TopCategoryItem` y respuesta real HTTP 200 | ✅ |
| `GET /api/metrics/categories/top` → `total_amount`: number; obligatorio; valores observados `1132097.38`, `126049.49` (sin rango restringido en OpenAPI). | OpenAPI `TopCategoryItem` y respuesta real HTTP 200 | ✅ |

## Decisiones
| Duda | Decisión | Quién la confirma (yo / el PM) |
|---|---|---|
| ¿Qué total debe mostrar el gráfico comparativo B2B vs B2C? | Sumar `income` del endpoint `/api/metrics/summary` por grupo y rango; nunca sumar el top-5. | yo |
| ¿Cómo tratar un `threshold` fuera de `0.01–1.0`? | Mantener el rango requerido por PM, validar en UI/API y actualizar contrato backend/OpenAPI; rechazar sin ajustar silenciosamente. | yo |
| ¿Qué parámetros de fecha usar en el endpoint de métricas existente? | `start_date` y `end_date`, opcionales e inclusivos para `/api/metrics`; misma semántica para summary, alerts y top categories. Comparison requiere ambos. | yo (verificado en código del workspace) |

## Verificación adicional contra la implementación del workspace

Estas observaciones se verificaron en `backend/app/routes.py`, `frontend/src/lib/dashboard-data.ts`, `frontend/src/lib/metrics-api.ts`, `frontend/src/App.tsx` y `frontend/src/lib/financial-utils.ts`. Describen el código actual; no sustituyen pruebas contra el OpenAPI desplegado.

| Afirmación | Fuente | Estado |
|---|---|---|
| `GET /api/metrics` acepta `start_date` y `end_date` opcionales como fechas; filtra inclusivamente (`>= start_date`, `<= end_date`) y rechaza inicio posterior al fin con HTTP 422. También acepta `category` y `operation_type`. | `backend/app/routes.py`: `get_date_range`, `filter_movements_by_date`, `get_metrics`; tests de rango | ✅ código |
| `GET /api/metrics/summary`, `/api/metrics/categories/top` y `/api/metrics/alerts` también reciben `start_date`/`end_date` opcionales a través de `get_date_range`; el filtrado por fechas es inclusivo y el rango invertido se rechaza con 422. | `backend/app/routes.py` | ✅ código |
| `GET /api/metrics/comparison` requiere ambos `start_date` y `end_date`; recibe `business_type` opcional. Calcula neto (ingresos menos gastos) del rango contra período previo de igual duración; no calcula total de ingresos, y no admite un rango parcial. | `backend/app/routes.py`: `RequiredDateRange`, `get_metrics_comparison` | ✅ código |
| El dashboard actual carga cuatro fuentes: `/api/metrics/summary` (KPIs y gráficos), `/api/metrics/categories/top` (categorías), `/api/metrics/alerts` y `/api/metrics/comparison` (tarjeta de comparación). El selector de segmento propaga `business_type`; las funciones actuales no reciben fechas. | `frontend/src/lib/dashboard-data.ts`, `frontend/src/lib/metrics-api.ts` | ✅ código |
| La comparación del dashboard existente es neto del mes más reciente contra el período anterior de igual duración, no una comparación de ingresos totales. | `frontend/src/lib/dashboard-data.ts`, `financial-utils.ts`, backend `/comparison` | ✅ código |
| `detect_outcome_alerts` no implementa media móvil de los tres períodos anteriores: usa la media de todos los períodos anteriores presentes en la serie filtrada. El primer período no puede alertar; el segundo ya puede usar un solo período previo. | `backend/app/routes.py`: `detect_outcome_alerts` | ✅ código; contradice PM |
| El endpoint de alertas en código acepta `threshold >= 0` sin máximo. La decisión de negocio documentada sigue siendo validar y rechazar fuera de `0.01–1.0`; backend y OpenAPI deben alinearse antes de considerarlo contrato cumplido. | `backend/app/routes.py`: `get_metrics_alerts`; decisión anterior | ✅ código; discrepancia |
| `/api/metrics/facets` devuelve un catálogo global de categorías, no categorías agrupadas por `business_type`. `/categories/top` aplica `business_type`, `operation_type` y límite; por tanto devuelve las categorías con datos del grupo/rango pero no constituye facetas por grupo. | `backend/app/routes.py`: `MetricsFacets`, `build_metrics_facets`, `get_top_categories` | ✅ código |
| No hay endpoint dedicado de total general de ingresos por negocio. Sí hay una fuente implementable: `GET /api/metrics/summary` acepta `business_type`, fechas y `group_by`; sumar su campo `income` sobre los períodos del grupo/rango entrega el total para la comparativa. Los valores de summary están redondeados por período, limitación aceptada en esta spec; `/api/metrics/comparison` no sirve porque calcula neto. | `backend/app/routes.py`: `get_metrics_summary`, `summarize_movements`, `get_metrics_comparison` | ✅ fuente existente; no es endpoint de total dedicado |
| El frontend configura `formatCurrency` con `en-US`, `USD`, pero redondea a cero decimales. Para nuevas funcionalidades se fija USD/en-US con dos decimales, sin cambiar el formateo legado del resto del dashboard. | `frontend/src/lib/financial-utils.ts`; decisión de esta spec | ✅ código / decisión |

## Decisiones para resolver los bloqueos

1. **Funcionalidad 1, cobertura/ubicación:** los inputs van en la parte superior del shell, debajo del encabezado global y antes del contenido de cada vista. Un rango global se conserva entre Dashboard y Comparativa B2B/B2C. El filtro abarca KPIs, gráficos, categorías, alertas y la tarjeta comparison existente, aunque esta mida neto. Sin fechas conserva su comportamiento por defecto; con ambos extremos, filtra el neto y compara contra el tramo anterior de igual duración; con un solo extremo filtra el neto actual y entrega benchmark/variación como no disponibles. Backend/OpenAPI debe admitir inicio solo, fin solo o ambos; el estado que oculta toda la tarjeta es fallback no conforme.
2. **Carga de rango:** la barra global se deshabilita hasta que terminen todas las consultas iniciadas para la última selección. Una consulta fallida cuenta como concluida; errores/Retry son por panel. Solicitudes obsoletas se abortan o sus resultados se ignoran.
3. **Dataset sin límites conocidos:** `min_date`/`max_date` null solo impide mostrar/validar el rango disponible. Se permiten fechas manuales con formato y orden válidos y se consulta la API; no se bloquea por falta de facetas.
4. **Funcionalidad 2, baseline:** actualizar `detect_outcome_alerts` para usar exactamente los tres períodos inmediatamente anteriores, sin filtrar la serie histórica antes de calcular el contexto. Para fechas seleccionadas, calcular con períodos previos al inicio del rango cuando existan, pero devolver alertas solo dentro del rango; si la serie completa no tiene tres previos, no generar alerta. No rellenar valores.
5. **Funcionalidad 2, threshold:** mantener requisito PM `0.01–1.0` y actualizar validación backend/OpenAPI a mínimo `0.01`, máximo `1.0`; default `0.3`. Mientras se escribe, mantener borrador local; incompleto/inválido no consulta, preserva resultado último válido y se restaura ese valor al blur. Hasta que API valide el rango, el contrato existente no cumple.
6. **Funcionalidad 2, período:** fijar `group_by=month` explícito para esta UI; no se ofrece selector de granularidad. Mostrar período mensual.
7. **Funcionalidad 3, totales:** usar la fuente existente `GET /api/metrics/summary` con `group_by=month`, `business_type` y rango; sumar `income` para obtener el total general. Aceptar y documentar el redondeo por período que aplica summary. Nunca usar la suma del top-5. Un endpoint dedicado puede sustituirla en el futuro si se requiere precisión sin redondeo intermedio.
8. **Funcionalidad 3, facetas:** extender facets con `categories_by_business_type`. El catálogo representa todas las categorías presentes por grupo en el dataset completo, independiente del rango seleccionado; el filtro temporal afecta resultados y cantidades, no catálogo.
9. **Funcionalidad 3, navegación:** crear destino propio al que se accede mediante elemento persistente “Comparativa B2B vs B2C” junto a “Dashboard”; comparte encabezado y filtros globales. El rango se conserva al navegar.
10. **Errores parciales B2B/B2C:** conservar panel exitoso y error/reintento solo en el que falló; gráfico muestra error si falta cualquiera de los totales. `[]` válido no es fallo.
11. **Formato monetario:** fijar para las nuevas funcionalidades `en-US`, `USD`, exactamente dos decimales, siguiendo la configuración monetaria existente del dashboard. No alterar silenciosamente el formateo legado de cero decimales en el resto del dashboard.

## Criterios de alcance/entrega

Los cambios de backend/OpenAPI que cierran los tres incumplimientos observados son parte de la entrega de las funcionalidades, no dependencias opcionales: comparación debe aceptar fechas parciales y devolver el neto filtrado; alertas debe validar el intervalo del threshold y usar baseline móvil exacto de tres períodos; facets debe devolver categorías agrupadas por negocio. La spec no se considera completamente satisfecha hasta que esos cambios y sus pruebas se integren. El fallback que oculta la tarjeta parcial solo es aceptable durante desarrollo intermedio.
