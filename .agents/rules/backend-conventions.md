# Regla: Convenciones del backend (FastAPI)

## Nombre
`backend-conventions`

## Alcance
- `backend/app/**/*.py`
- `backend/Dockerfile`, `backend/requirements*.txt`
- Aplica a cualquier endpoint, modelo, función de negocio o generador de datos nuevo o modificado.

## Justificación
Hoy [routes.py](../../backend/app/routes.py) (431 líneas) concentra modelos, generación de datos, filtros, agregaciones y los 9 endpoints (hallazgo **A1**). Además:

- Los 9 endpoints llaman directamente a `generate_mock_movements(seed=42)`, que modifica el estado global de `random` (**A2**).
- El filtro por `business_type` está copiado 4 veces (**A4**).
- Ningún endpoint validaba que `start_date <= end_date`: un rango invertido devolvía `200` con ceros (**E5**). Corregido con la dependencia de §4.
- `build_metrics_facets([])` lanzaba `IndexError` (**E6**). Corregido: devuelve `min_date`/`max_date` a `None` (§5).

Estas reglas evitan que el archivo siga creciendo y que los errores lleguen al cliente como `500` o como datos silenciosamente vacíos.

## Guía

### 1. Separación por capas
Todo código nuevo se ubica según esta estructura objetivo (migrar de forma incremental cuando se toque `routes.py`):

```text
backend/app/
├─ main.py          # crea la app, middlewares, routers, exception handlers
├─ models.py        # DTOs Pydantic (FinancialMovement, MetricsSummaryItem, ...)
├─ data/            # fuentes de datos (mock hoy, BD mañana)
├─ services/        # funciones puras: filtros y agregaciones
└─ routes/          # endpoints: solo parseo de parámetros + llamada a services
```

Un endpoint no contiene lógica de negocio. Hoy:

```python
# ❌ routes.py — get_metrics_comparison calcula el periodo previo dentro del endpoint
duration = end_date - start_date
previous_end = start_date - timedelta(days=1)
previous_start = previous_end - duration
```

```python
# ✅ el endpoint delega en un servicio puro y testeable
return build_period_comparison(movements, start_date, end_date)
```

### 2. Acceso a datos por dependencia, sin estado global
```python
# ❌ routes.py — repetido en los 9 endpoints, y random.seed() es global
movements = generate_mock_movements(seed=42)
```

```python
# ✅
MOCK_SEED = 42

def get_movements() -> list[FinancialMovement]:
    return generate_mock_movements(rng=random.Random(MOCK_SEED))

@router.get("/api/metrics")
def get_metrics(movements: list[FinancialMovement] = Depends(get_movements), ...):
```

Prohibido llamar a `random.seed()` global; usar una instancia de `random.Random`.

### 3. Un único punto de filtrado (DRY)
Todo filtro sobre `FinancialMovement` vive en `filter_movements`. No se crean endpoints que solo fijen el valor de un filtro.

```python
# ❌ copiado en get_metrics_summary, get_top_categories, get_metrics_comparison y get_metrics_alerts
if business_type is not None:
    movements = [item for item in movements if item.business_type == business_type]
```

```python
# ✅ business_type es un parámetro más de filter_movements
filtered = filter_movements(movements, start_date, end_date, category, operation_type, business_type)
```

`/api/metrics/b2b` y `/api/metrics/b2c` se mantienen por compatibilidad, pero las funcionalidades nuevas usan `?business_type=`.

### 4. Validar parámetros relacionados
Los parámetros que dependen entre sí se validan juntos y responden `422`, con el mismo formato que el resto de errores de validación de FastAPI. Todo endpoint con rango de fechas usa las dependencias existentes en [routes.py](../../backend/app/routes.py), en lugar de declarar `start_date`/`end_date` sueltos:

```python
# ✅ patrón actual
@router.get("/api/metrics/summary")
def get_metrics_summary(
    date_range: DateRange = Depends(get_date_range),                  # fechas opcionales
    ...
)

@router.get("/api/metrics/comparison")
def get_metrics_comparison(
    date_range: RequiredDateRange = Depends(get_required_date_range),  # fechas obligatorias
    ...
)
```

Un rango invertido responde `422` con `loc: ["query", "start_date"]` y `msg: "start_date must be on or before end_date"`. Un rango de un solo día (`start_date == end_date`) es válido.

Los valores cerrados se tipan con `Literal` (como ya hacen `Category`, `OperationType`, `BusinessType` y `GroupBy`), y los rangos numéricos con `Query(ge=..., le=...)` (como `limit: int = Query(default=5, ge=1, le=20)`).

### 5. Colecciones vacías y métricas no calculables
- Toda función de servicio maneja el caso de lista vacía. Por ejemplo, `build_metrics_facets` usa `min(dates, default=None)` en lugar de indexar `ordered[0]`.
- Las métricas no calculables se devuelven como `None`, nunca como `0`, `NaN` ni `Infinity`. Sigue el patrón existente de `MetricsComparison.delta_pct`:

```python
# ✅ routes.py — patrón a mantener
delta_pct = None
if previous_net != 0:
    delta_pct = round((delta_abs / abs(previous_net)) * 100, 2)
```

### 6. Errores uniformes
[main.py](../../backend/app/main.py) registra `handle_unexpected_error`: cualquier excepción no prevista responde `500` con `{"detail": "Internal server error", "code": "internal_error"}` y deja la traza en el logger `app` (`logger.exception`). Nunca se devuelve al cliente el mensaje interno de la excepción. Los errores de validación siguen siendo `422` de FastAPI. Para nuevos errores de dominio, se añade un `exception_handler` específico con su propio `code`.

### 7. Naming
- Funciones en `snake_case` que empiezan por un verbo: `build_*`, `filter_*`, `calculate_*`, `detect_*`, `summarize_*`.
- Helpers internos del módulo con prefijo `_` (`_year_for_month`, `_build_movement`).
- Modelos de respuesta con sufijo semántico: `*Item`, `*Facets`, `*Comparison`, `*Alert`.
- Términos de dominio canónicos: `income`, `outcome`, `movement`, `business_type`, `net`. No introducir sinónimos (`expense`, `revenue`).

### 8. Configuración segura por defecto
- CORS: orígenes leídos de `CORS_ALLOW_ORIGINS` (lista separada por comas; por defecto `http://localhost:5173,http://127.0.0.1:5173`), con `allow_credentials=False` y solo `GET`, porque la API es de solo lectura y no usa cookies. Nunca `allow_origins=["*"]` con `allow_credentials=True`. El frontend normal no necesita CORS porque va por el proxy del mismo origen (Vite o nginx).
- `debugpy` y `uvicorn --reload` son exclusivos de desarrollo (ver [dev-environment.md](./dev-environment.md)).

### 9. Dependencias y calidad
- Versiones fijadas en `requirements.txt` (runtime) y `requirements-dev.txt` (`pytest`, `pytest-cov`, `httpx2`, `debugpy`).
- Formateo y lint con `ruff format` + `ruff check`, y tipado con `mypy`. La configuración vive en `backend/pyproject.toml`.
