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
| ¿Qué total debe mostrar el gráfico comparativo B2B vs B2C? | Mostrar el total general de ingresos de cada grupo usando un endpoint de agregación adecuado; no asumir que la suma del top 5 es el total. Verificar primero qué endpoint lo proporciona. | yo |
| ¿Cómo tratar un `threshold` fuera de `0.01–1.0`? | Validar ese rango en la API y responder con error si no se cumple, en lugar de ajustar silenciosamente el valor. | yo |
| ¿Qué parámetros de fecha usar en el endpoint de métricas existente? | Consultar el OpenAPI de `/api/metrics` y usar los nombres exactos que documente; no inferirlos de otros endpoints. | yo |
