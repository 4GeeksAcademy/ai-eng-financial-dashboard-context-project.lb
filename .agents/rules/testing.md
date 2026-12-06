# Regla: Testing

## Nombre
`testing`

## Alcance
- `backend/tests/**/*.py`
- `frontend/src/**/*.test.{ts,tsx}`
- Cualquier cambio de comportamiento en backend o frontend.

## Justificación
- Los datos dependen de `date.today()`, y el antiguo `test_metrics_comparison_returns_delta_fields` usaba `2025-03`, fuera de la ventana de datos, así que pasaba con todo a `0.0` (**T1**; corregido: ahora deriva las fechas de `facets` y comprueba valores).
- El bug de zona horaria de `computeMonthlyData` no se detectaba porque Vitest corre en UTC (**T2**, comprobado; corregido al pasar a `/api/metrics/summary`).
- Había aserciones condicionales que pasaban en vacío (**T3**; corregido en el test de alertas, ver §3).
- No había tests de `422` (**T5**; corregido, ver §5). No había tests de componentes (**T6**; corregido, ver §7).

## Guía

### 1. Cómo ejecutar
```bash
docker compose exec backend  python -m pytest -q
docker compose exec frontend npm test
docker compose exec frontend npm run lint
docker compose exec frontend npm run build
```
Los cuatro comandos deben pasar antes de dar una tarea por terminada.

### 2. Tests deterministas, sin depender del reloj
```python
# ❌ test_routes.py — fecha fija que caduca con la ventana móvil
params={"start_date": "2025-03-01", "end_date": "2025-03-31"}
```

```python
# ✅ inyectar "hoy" o congelar el tiempo
@freeze_time("2026-06-15")
def test_metrics_comparison_returns_expected_delta(): ...
```

### 3. Aserciones sobre comportamiento, nunca condicionales
```python
# ❌ antiguo test_metrics_alerts_returns_anomaly_candidates — pasaba aunque no hubiera alertas
if payload:
    first = payload[0]
    assert set(first.keys()) == {...}
```

```python
# ✅ fixture controlada con un pico conocido
summary = [item("2026-01", outcome=100), item("2026-02", outcome=100), item("2026-03", outcome=200)]
alerts = detect_outcome_alerts(summary, threshold=0.3)
assert [a.period for a in alerts] == ["2026-03"]
assert alerts[0].increase_ratio == 1.0
```

Para un test de endpoint con valores exactos, se sustituye la fuente de datos con `monkeypatch.setattr(routes, "generate_mock_movements", lambda **_: movements)`, como hace `test_metrics_alerts_endpoint_returns_spike_from_data`.

### 4. Funciones puras con fixtures mínimas
`summarize_movements`, `build_top_categories`, `calculate_net_value` y `detect_outcome_alerts` se prueban con 2–5 movimientos construidos a mano. El estilo de referencia es [financial-utils.test.ts](../../frontend/src/lib/financial-utils.test.ts), con `sampleMovements` explícitos y resultados exactos. Los tests de endpoint se limitan a parámetros, códigos HTTP y forma de la respuesta.

### 5. Casos negativos obligatorios
Cada endpoint con parámetros validados tiene al menos un test de entrada inválida que espera `422`, por ejemplo:

```python
def test_top_categories_rejects_limit_out_of_range():
    assert client.get("/api/metrics/categories/top", params={"limit": 0}).status_code == 422
```

Cubiertos en [test_routes.py](../../backend/tests/test_routes.py) con `pytest.mark.parametrize`: `test_endpoints_reject_invalid_query_params` (`Literal` inválidos, `limit` 0/21, `threshold` −1, fecha mal formada, `/comparison` sin fechas) y `test_endpoints_reject_inverted_date_range` (los 7 endpoints con fechas). Un endpoint o parámetro validado nuevo se añade a esas listas.

### 6. Fechas y zona horaria
Los tests de lógica con fechas del frontend también se ejecutan con una zona horaria no UTC:

```bash
TZ=America/Bogota npx vitest run
```

Ejemplo existente en [financial-utils.test.ts](../../frontend/src/lib/financial-utils.test.ts): `formatMonthYearLabel("2025-12-01")` debe devolver `"Dec 2025"`, que en UTC−5 se desplazaría a noviembre si se parseara con `new Date()`.

### 7. Componentes
Los componentes con ramas (`loading`, `error`, `empty`, `ready`) se prueban **sin DOM**, con los helpers de [react-tree.ts](../../frontend/src/test/react-tree.ts). No se usan `@testing-library/react` ni `jsdom` porque añadirlos cambiaría `package-lock.json`, que está restringido por la política de exclusión de contenido.

- `renderHtml(<Componente … />)` (`react-dom/server`): se comprueba el HTML de cada estado (`data-slot="skeleton"` al cargar, texto vacío, valores formateados).
- `findHostElements(Componente(props), "button")`: se llama al componente como función y se invocan sus `onClick` para comprobar los callbacks. Solo recorre lo que devuelve ese componente, no los componentes anidados.
- Ejemplos: [dashboard-components.test.tsx](../../frontend/src/components/dashboard/dashboard-components.test.tsx) y [load-error-alert.test.tsx](../../frontend/src/components/dashboard/load-error-alert.test.tsx).
- Limitación: no se pueden probar efectos (`useEffect`) ni el flujo de `App.tsx` con `fetch`. Si se levanta la restricción del lockfile, se pasará a testing-library + jsdom para cubrirlos.

### 8. Cobertura y configuración
- Backend: `[tool.pytest.ini_options]` en `backend/pyproject.toml` con `pythonpath = ["."]`, en lugar del `sys.path.insert` de [conftest.py](../../backend/tests/conftest.py).
- Umbral mínimo de cobertura en `pytest --cov-fail-under` y en `test.coverage.thresholds` de Vitest.

### 9. Cada bug corregido trae su test
Todo fix incluye un test que falla sin el cambio y pasa con él.
