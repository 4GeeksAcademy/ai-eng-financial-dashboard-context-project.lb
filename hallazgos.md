# hallazgos.md — Análisis de arquitectura, convenciones y riesgos

> Análisis realizado el 2026-12-05 sobre el commit `d132bd0` (rama `main`).
> Cada hallazgo cita archivos o hechos concretos del repositorio y propone una **regla accionable** pensada para trasladarse a `./.agents/rules`.
> Los hallazgos marcados con 🧪 se han **comprobado ejecutando código** (contenedor del backend con `TestClient` o `node` en el host).
>
> Severidad: 🔴 alta · 🟠 media · 🟢 baja.

---

## Resumen

| Categoría | Hallazgos | 🔴 | 🟠 | 🟢 |
|---|---|---|---|---|
| [Arquitectura](#1-arquitectura) | 9 | 2 | 5 | 2 |
| [Naming](#2-naming) | 5 | 0 | 2 | 3 |
| [Error Handling](#3-error-handling) | 7 | 2 | 4 | 1 |
| [Testing](#4-testing) | 7 | 2 | 4 | 1 |
| [DX](#5-dx-developer-experience) | 10 | 1 | 6 | 3 |

**Patrones de diseño identificados**

- **Backend:** API REST en *capa única* (FastAPI + `APIRouter`). Usa DTOs Pydantic como contrato, tipos cerrados con `Literal` (`OperationType`, `Category`, `BusinessType`, `GroupBy`), funciones puras de agregación (`summarize_movements`, `build_top_categories`, `detect_outcome_alerts`) y un generador de datos sintéticos con semilla (`generate_mock_movements`). No hay capa de servicio, repositorio ni inyección de dependencias.
- **Frontend:** SPA React 19 con un *container component* ([App.tsx](./frontend/src/App.tsx)) que hace el fetch, guarda el estado con `useState` y pasa props a componentes de presentación ([components/dashboard/](./frontend/src/components/dashboard)). También usa primitivas UI de estilo shadcn ([components/ui/](./frontend/src/components/ui)), funciones puras de transformación ([financial-utils.ts](./frontend/src/lib/financial-utils.ts)) y estilos por variante mediante un mapa `Record<variant, classes>` ([kpi-card.tsx](./frontend/src/components/dashboard/kpi-card.tsx)).
- **Buenas prácticas que conviene conservar:** el backend tipa los parámetros con `Literal`, así que FastAPI devuelve `422` automáticamente ante valores inválidos. Las agregaciones son puras y testeables. Los componentes tienen estados de *loading* con `Skeleton` y de *empty state*. Se usa el alias `@/` y `ensure_chronological_order` mantiene el orden cronológico.

---

## 1. Arquitectura

### A1 🔴 Backend monolítico en un único archivo
- **Hallazgo:** [backend/app/routes.py](./backend/app/routes.py) (391 líneas) mezcla 6 modelos Pydantic, el generador de datos mock, los filtros, las agregaciones de negocio y los 9 endpoints. [main.py](./backend/app/main.py) solo crea la app y registra el router.
- **Riesgo:** cualquier cambio toca el mismo archivo. Además, no se puede sustituir la fuente de datos (mock → BD) sin editar los endpoints.
- **Regla:** *Separar el backend en capas: `app/models.py` (DTOs Pydantic), `app/data/` (fuente de datos), `app/services/` (filtros y agregaciones puras) y `app/routes/` (solo parseo de parámetros y llamada al servicio). Un endpoint no debe contener lógica de negocio de más de una línea.*

### A2 🟠 Fuente de datos acoplada y con estado global
- **Hallazgo:** los 9 endpoints llaman directamente a `generate_mock_movements(seed=42)` (líneas 255, 264, 277, 295, 311, 350, 370, 386), y esa función ejecuta `random.seed(seed)` sobre el **módulo global** `random` (línea 96). Cada petición regenera 360 objetos.
- **Riesgo:** el estado global del `random` es compartido por todo el proceso, la semilla está duplicada y no hay un punto único para cambiar de proveedor de datos.
- **Regla:** *Los endpoints obtienen los datos mediante una dependencia FastAPI (`Depends(get_movements_repository)`). Los generadores aleatorios usan una instancia local `random.Random(seed)`; está prohibido llamar a `random.seed()` global. La semilla se define en una única constante o en configuración.*

### A3 🟠 Lógica de agregación duplicada entre frontend y backend
- **Hallazgo:** el backend ya expone `GET /api/metrics/summary` (`summarize_movements`, agrupa por mes con `income`, `outcome` y `net`). Aun así, el frontend descarga los 360 movimientos crudos y recalcula KPIs y la serie mensual en el cliente con `computeKPIs` y `computeMonthlyData` ([financial-utils.ts](./frontend/src/lib/financial-utils.ts)). Los otros 7 endpoints (`facets`, `categories/top`, `comparison`, `alerts`, `b2b`, `b2c`) no tienen consumidor en `frontend/src`.
- **Riesgo:** hay dos implementaciones de la misma regla de negocio que pueden divergir (de hecho ya divergen: ver T3, bug de zona horaria solo en el cliente). Además se transfieren datos de más.
- **Regla:** *Las agregaciones de negocio (totales, márgenes, series por periodo) se calculan en el backend y el frontend solo formatea y renderiza. Antes de añadir lógica de cálculo en `frontend/src/lib`, comprobar si existe un endpoint que la cubra o crearlo.*

### A4 🟠 Duplicación de filtros y endpoints casi idénticos
- **Hallazgo:** el filtro `item.business_type == business_type` está copiado 4 veces (líneas 280, 298, 314 y 353) en lugar de formar parte de `filter_movements`. `get_b2b_metrics` y `get_b2c_metrics` (líneas 363–391) son idénticos salvo por el literal `"B2B"`/`"B2C"`, y equivalen a `/api/metrics?business_type=...`, parámetro que `/api/metrics` no acepta.
- **Regla:** *Todo filtro sobre `FinancialMovement` vive en `filter_movements` y se reutiliza. No crear endpoints que solo fijen el valor de un filtro: exponer el filtro como query param del endpoint general.*

### A5 🟠 Contrato API ↔ UI duplicado a mano
- **Hallazgo:** [financial-types.ts](./frontend/src/lib/financial-types.ts) replica a mano `OperationType`, `Category`, `BusinessType` y `FinancialMovement` de [routes.py](./backend/app/routes.py). Ningún mecanismo detecta si divergen.
- **Regla:** *Los tipos de la API en el frontend se generan desde `/openapi.json` (p. ej. `openapi-typescript`) o, como mínimo, cualquier cambio en un modelo Pydantic exige actualizar `financial-types.ts` en el mismo commit.*

### A6 🟠 Periodo mostrado desacoplado de los datos reales
- **Hallazgo:** [App.tsx](./frontend/src/App.tsx) muestra el literal `"2024 - Full Year"` en la cabecera. Sin embargo, el backend genera una **ventana móvil de 12 meses** relativa a `date.today()` (`_year_for_month`, línea 65). 🧪 Hoy los datos van de `2025-12-02` a `2026-11-27`. El valor por defecto de [dashboard-header.tsx](./frontend/src/components/dashboard/dashboard-header.tsx) es otro literal distinto (`'2024 — Full Year'`, con raya).
- **Regla:** *Ningún texto de UI que describa los datos (periodos, rangos, totales) puede estar hardcodeado: debe derivarse de la respuesta de la API (p. ej. `min_date`/`max_date` de `/api/metrics/facets`).*

### A7 🔴 Configuración de desarrollo usada como única configuración
- **Hallazgo:** [main.py](./backend/app/main.py) combina `allow_origins=["*"]` con `allow_credentials=True`. El [backend/Dockerfile](./backend/Dockerfile) arranca **siempre** con `debugpy --listen 0.0.0.0:5678` y `uvicorn --reload`, y [docker-compose.yml](./docker-compose.yml) publica el puerto `5678`. No existe un perfil de producción.
- **Riesgo:** si se despliega tal cual, queda expuesto un depurador remoto (ejecución arbitraria de código) y un CORS permisivo.
- **Regla:** *La configuración de entorno (orígenes CORS, debug, reload) se lee de variables de entorno con valores seguros por defecto. `debugpy` y `--reload` solo se activan en `docker-compose.override.yml` o en un *target* `dev` del Dockerfile. Nunca combinar `allow_origins=["*"]` con `allow_credentials=True`.*

### A8 🟢 Código muerto
- **Hallazgo:** [mock-data.ts](./frontend/src/lib/mock-data.ts) (`mockMovements`, datos de 2024) y [hero.png](./frontend/src/assets/hero.png) no se importan en ningún sitio. En el backend, `get_metrics`, `get_b2b_metrics` y `get_b2c_metrics` vuelven a ordenar con `ensure_chronological_order` una lista que `generate_mock_movements` ya devuelve ordenada (línea 103) y que los filtros por comprensión no desordenan.
- **Regla:** *No se mantienen archivos, exports ni assets sin referencias. Los datos de ejemplo para tests viven junto a los tests (`*.test.ts`, `tests/fixtures`). Ejecutar un detector de código muerto (`knip` / `vulture`) antes de cerrar una tarea.*

### A9 🟢 Componentes con código duplicado
- **Hallazgo:** [income-outcome-chart.tsx](./frontend/src/components/dashboard/income-outcome-chart.tsx) y [profit-percent-chart.tsx](./frontend/src/components/dashboard/profit-percent-chart.tsx) redefinen las mismas interfaces `TooltipPayload` y `CustomTooltipProps`, el mismo *skeleton* de carga, el mismo bloque de *empty state* y la misma configuración de ejes.
- **Regla:** *Si dos componentes comparten más de ~10 líneas de JSX o tipos, se extrae un componente o tipo común en `components/dashboard/` (p. ej. `ChartCard`, `ChartSkeleton`, `ChartTooltip`).*

---

## 2. Naming

### N1 🟠 Idioma mezclado en la UI
- **Hallazgo:** toda la UI está en inglés ("Financial Overview", "Total Income", "No data available to display"), pero el único mensaje de error de [App.tsx](./frontend/src/App.tsx) está en español y sin tildes: `"No se pudo cargar la informacion financiera. Revisa la API de backend."`. A esto se suma que [index.html](./frontend/index.html) declara `lang="en"`.
- **Regla:** *La UI usa un único idioma, el declarado en `<html lang>`. Todos los textos visibles se centralizan en un módulo de textos (p. ej. `src/lib/messages.ts`) y no se escriben inline en los componentes.*

### N2 🟠 Convenciones de casing mezcladas en los tipos del frontend
- **Hallazgo:** en [financial-types.ts](./frontend/src/lib/financial-types.ts), `FinancialMovement` usa `snake_case` (`create_date`, `operation_type`, el formato del wire de FastAPI), mientras que los modelos de UI `KPIMetrics` y `MonthlyDataPoint` usan `camelCase` (`totalIncome`, `profitPercent`). La frontera entre ambos no está explícita.
- **Regla:** *Los tipos que representan payloads de la API conservan `snake_case` y llevan el sufijo `Dto` (o viven en `src/api/types.ts`). Los modelos internos de UI usan `camelCase`. La conversión se hace en un único punto (la capa de fetch). Alternativa: configurar `alias_generator=to_camel` en Pydantic.*

### N3 🟢 Nombres de dominio ambiguos
- **Hallazgo:** `create_date` es en realidad la **fecha del movimiento**, no una marca de creación del registro. `outcome` se usa como sinónimo de gasto (*expense*) en ambas capas. Es coherente, pero no es el término contable habitual.
- **Regla:** *Mantener un glosario de dominio en `memory-bank/` (`income`, `outcome`, `movement`, `business_type`, `net`, `profit`) y no introducir sinónimos (`expense`, `spending`, `revenue`) en código nuevo. Los campos de fecha de negocio se nombran por su significado (`movement_date`) en futuras versiones del contrato.*

### N4 🟢 Identificadores genéricos de proyecto
- **Hallazgo:** `<title>frontend</title>` en [index.html](./frontend/index.html), `"name": "frontend"` y `"version": "0.0.0"` en [package.json](./frontend/package.json).
- **Regla:** *El título del documento y el nombre del paquete reflejan el producto ("Financial Metrics Dashboard").*

### N5 🟢 Convenciones de archivos y símbolos (positivas, a preservar)
- **Hallazgo:**
  - **Frontend:** archivos en `kebab-case` (`kpi-card.tsx`, `financial-utils.ts`), componentes como *named exports* en `PascalCase` (`KPICard`, `IncomeOutcomeChart`), props tipadas con `interface <Componente>Props` y tests junto al código (`financial-utils.test.ts`).
  - **Backend:** funciones en `snake_case` con verbo (`build_*`, `filter_*`, `calculate_*`, `detect_*`), helpers privados con prefijo `_` y modelos de respuesta con sufijo semántico (`*Item`, `*Facets`, `*Comparison`).
- **Regla:** *Archivos frontend en `kebab-case`; componentes como named export en `PascalCase` con `interface XProps`; acrónimos en mayúsculas (`KPI`). Funciones backend en `snake_case` con verbo inicial; helpers internos del módulo con prefijo `_`.*

---

## 3. Error Handling

### E1 🔴 El frontend descarta el error original
- **Hallazgo:** en [App.tsx](./frontend/src/App.tsx), `.catch(() => { setError("...") })` ignora el objeto de error. No se registra en consola ni se distingue un fallo de red de un `4xx/5xx` o de un JSON inválido, y no hay opción de reintentar.
- **Regla:** *Ningún `catch` descarta el error: como mínimo se hace `console.error(error)` (o se envía a un logger) y se mapea a un mensaje de usuario según su tipo. Toda vista con error de carga ofrece una acción de reintento.*

### E2 🟠 Respuesta de la API sin validar en tiempo de ejecución
- **Hallazgo:** `fetchFinancialData` devuelve `response.json()` tipado como `Promise<FinancialMovement[]>` sin comprobar la forma del payload ([App.tsx](./frontend/src/App.tsx)). Si el backend cambia el contrato, el fallo aparece más tarde como `NaN` o gráficos vacíos, no como un error.
- **Regla:** *Todo payload externo se valida en la frontera (p. ej. con `zod`: `schema.parse(await response.json())`). Los tipos TS de la API se infieren del esquema de validación.*

### E3 🟠 Efecto de carga sin cancelación
- **Hallazgo:** el `useEffect` de [App.tsx](./frontend/src/App.tsx) no usa `AbortController` ni función de limpieza. Con `<StrictMode>` ([main.tsx](./frontend/src/main.tsx)) el efecto se ejecuta dos veces en desarrollo y lanza dos peticiones; si el componente se desmonta, se llama a `setState` igualmente.
- **Regla:** *Todo `fetch` dentro de `useEffect` usa `AbortController` y lo aborta en la función de limpieza. Alternativa: centralizar el data fetching en una librería (TanStack Query) en lugar de usar `useEffect` manual.*

### E4 🟠 Estado de error indistinguible del estado vacío
- **Hallazgo:** cuando falla la carga, [kpi-row.tsx](./frontend/src/components/dashboard/kpi-row.tsx) muestra `'—'` y los dos gráficos muestran `"No data available to display"`, el mismo texto que para un rango sin datos. El banner de error aparece solo encima.
- **Regla:** *Los componentes de datos aceptan un estado explícito (`loading | error | empty | ready`) y renderizan un mensaje distinto para cada uno.*

### E5 🔴 Rangos de fechas inválidos aceptados silenciosamente 🧪
- **Hallazgo:** ningún endpoint valida `start_date <= end_date`. Comprobado:
  - `GET /api/metrics?start_date=2026-05-01&end_date=2026-01-01` → `200 []`.
  - `GET /api/metrics/comparison?start_date=2026-05-01&end_date=2026-01-01` → `200` con `{"current_period": 0.0, "previous_period": 0.0, "delta_abs": 0.0, "delta_pct": null}`. Aquí `duration` es negativo (líneas 321–323) y produce un "periodo anterior" sin sentido.
- **Regla:** *Los parámetros relacionados se validan juntos: si `start_date > end_date` se responde `422` con un mensaje claro. La validación vive en una dependencia o modelo de query reutilizable (`DateRangeParams`), no repetida en cada endpoint.*

### E6 🟠 Errores latentes no controlados en el backend 🧪
- **Hallazgo:** `build_metrics_facets([])` lanza `IndexError` (`ordered[0]`, línea 156), lo que daría un `500` en cuanto la fuente de datos pueda devolver una lista vacía. [main.py](./backend/app/main.py) no registra *exception handlers* ni configura logging, así que los errores no tienen un formato común.
- **Regla:** *Las funciones de servicio manejan explícitamente las colecciones vacías (devolver `None` u `Optional` en `min_date`/`max_date`, o lanzar una excepción de dominio). La app registra un `exception_handler` que devuelve un cuerpo de error uniforme (`{"detail": ..., "code": ...}`) y registra la traza con `logging`.*

### E7 🟢 Semántica de `null` en métricas derivadas (positivo, documentar)
- **Hallazgo:** `MetricsComparison.delta_pct` es `float | None` y vale `None` cuando `previous_net == 0` (líneas 330–332), en lugar de dividir por cero. En el frontend, `computeKPIs` devuelve `profitPercent = 0` si no hay ingresos.
- **Regla:** *Las métricas no calculables se representan como `null` (nunca `0`, `NaN` ni `Infinity`) y la UI muestra `'—'` para ellas. El frontend debe seguir el mismo criterio que el backend.*

---

## 4. Testing

### T1 🔴 Tests dependientes de la fecha actual 🧪
- **Hallazgo:** los datos dependen de `date.today()` (`_year_for_month`), y `test_metrics_comparison_returns_delta_fields` ([test_routes.py](./backend/tests/test_routes.py)) usa el rango fijo `2025-03-01..2025-03-31`, que **ya queda fuera** de la ventana de datos. Hoy el endpoint devuelve todo a `0.0` y `delta_pct: null`, y el test pasa porque solo comprueba los nombres de las claves.
- **Regla:** *Los tests no dependen del reloj del sistema: la fecha "hoy" se inyecta como parámetro o dependencia (o se congela con `freezegun` / `time-machine`). Los rangos de fechas de los tests se calculan a partir de esa fecha controlada.*

### T2 🔴 Bug de zona horaria no detectado por los tests 🧪
- **Hallazgo:** `computeMonthlyData` hace `new Date("YYYY-MM-DD")` (se interpreta en **UTC**) y luego `getMonth()` (hora **local**) ([financial-utils.ts](./frontend/src/lib/financial-utils.ts)). Con `TZ=America/Bogota`, `new Date("2025-12-01")` cae en **noviembre**. El dataset actual tiene 16 movimientos en día `01`, que se asignarían al mes anterior en cualquier zona UTC−X. Los tests de Vitest pasan porque el contenedor corre en UTC.
- **Regla:** *Las fechas `YYYY-MM-DD` se tratan como strings o se parsean como fecha local (`new Date(y, m - 1, d)`), nunca con `new Date(isoString)` + getters locales. Los tests de lógica con fechas se ejecutan con una zona horaria no UTC (p. ej. `TZ=America/Bogota` en el script `test`).*

### T3 🟠 Aserciones débiles o vacías
- **Hallazgo:** en [test_routes.py](./backend/tests/test_routes.py):
  - `test_metrics_alerts_returns_anomaly_candidates` solo comprueba algo dentro de `if payload:`, así que pasa aunque nunca haya alertas.
  - `test_metrics_summary_by_week_honors_business_type_filter` solo hace `assert payload` y no verifica el filtro.
  - Ningún test comprueba valores calculados (`net = income - outcome`, `delta_abs`, `increase_ratio`).
- **Regla:** *Cada test verifica el comportamiento, no solo la forma: al menos una aserción sobre un valor calculado con datos de entrada conocidos. Están prohibidas las aserciones condicionales (`if payload:`) que puedan pasar en vacío.*

### T4 🟠 Lógica pura probada solo de forma indirecta
- **Hallazgo:** `summarize_movements` (agrupación `day`/`week`), `build_top_categories`, `calculate_net_value` y `detect_outcome_alerts` son funciones puras, pero solo se prueban a través de endpoints que usan los 360 movimientos aleatorios. Ningún test usa *fixtures* pequeñas con resultados esperados conocidos.
- **Regla:** *Cada función pura de `services/` tiene tests unitarios con fixtures mínimas construidas a mano (2–5 movimientos) y resultados esperados exactos. Los tests de endpoint se limitan a la integración (parámetros, códigos HTTP, forma de la respuesta).*

### T5 🟠 Sin tests de casos negativos en la API
- **Hallazgo:** ninguno de los 15 tests verifica respuestas `422`, aunque el comportamiento existe y es parte del contrato: `category=foo`, `limit=0`, `limit=21`, `threshold=-1`, `/comparison` sin fechas.
- **Regla:** *Cada endpoint con parámetros validados tiene al menos un test de entrada inválida que espera `422`.*

### T6 🟠 Frontend sin tests de componentes
- **Hallazgo:** el único archivo de test es [financial-utils.test.ts](./frontend/src/lib/financial-utils.test.ts) (5 tests de funciones puras). No hay tests para [App.tsx](./frontend/src/App.tsx) ni para los estados `loading`/`error`/`empty` de los componentes, y en [package.json](./frontend/package.json) no está instalado `@testing-library/react` ni `jsdom`.
- **Regla:** *Todo componente con lógica condicional (loading, error, empty) tiene tests con Testing Library que cubren cada rama. Las llamadas a la API se simulan con `msw` o con un mock de `fetch`, nunca contra el backend real.*

### T7 🟢 Infraestructura de tests incompleta
- **Hallazgo:** `pytest-cov` y `@vitest/coverage-v8` están instalados pero no hay umbral de cobertura configurado. No existe `pytest.ini`/`pyproject.toml`: [conftest.py](./backend/tests/conftest.py) modifica `sys.path` a mano para que los tests importen `app`. La deprecación `httpx`/`starlette.testclient` aparece en cada ejecución.
- **Regla:** *La configuración de tests se declara en `backend/pyproject.toml` (`[tool.pytest.ini_options]` con `pythonpath = ["."]` y `--cov-fail-under`) y en `vite.config.ts` (`test.coverage.thresholds`). No se manipula `sys.path` en `conftest.py`. Los warnings de deprecación se resuelven o se silencian explícitamente con justificación.*

---

## 5. DX (Developer Experience)

### D1 🔴 Sin integración continua
- **Hallazgo:** no existe el directorio `.github/`. Lint, tests y build ([verificar.md](./verificar.md), §1.5) solo se ejecutan si alguien lo hace a mano.
- **Regla:** *Todo PR ejecuta en CI: `pytest` (backend), `npm run lint`, `npm test` y `npm run build` (frontend). No se mergea con CI en rojo.*

### D2 🟠 Dependencias del backend sin fijar y mezcladas
- **Hallazgo:** [requirements.txt](./backend/requirements.txt) lista `fastapi`, `uvicorn[standard]`, `debugpy`, `pytest`, `pytest-cov` y `httpx` **sin versiones**, y mezcla dependencias de runtime con las de desarrollo y test en la misma imagen.
- **Regla:** *Las dependencias Python se fijan con versión (`==` o lockfile: `uv lock` / `pip-tools`) y se separan en `requirements.txt` (runtime) y `requirements-dev.txt` (test/debug).*

### D3 🟠 Sin linter, formateador ni type-checker en Python
- **Hallazgo:** no hay configuración de `ruff`, `black` ni `mypy`, aunque [.gitignore](./.gitignore) ya ignora `.ruff_cache/` y `.mypy_cache/`. El código tiene saltos de línea poco naturales, como `random.random(\n    ) < income_probability` (línea 72), típicos de un formateo automático inconsistente.
- **Regla:** *El backend se formatea y lintea con `ruff format` + `ruff check` y se tipa con `mypy --strict` (o `pyright`). La configuración vive en `backend/pyproject.toml` y se ejecuta en CI.*

### D4 🟠 Estilo de código inconsistente en el frontend
- **Hallazgo:** [App.tsx](./frontend/src/App.tsx), [financial-utils.ts](./frontend/src/lib/financial-utils.ts) y [vite.config.ts](./frontend/vite.config.ts) usan comillas dobles y punto y coma. En cambio, [main.tsx](./frontend/src/main.tsx), [financial-types.ts](./frontend/src/lib/financial-types.ts), [mock-data.ts](./frontend/src/lib/mock-data.ts) y todos los componentes de `components/dashboard/` usan comillas simples y sin punto y coma. No hay Prettier configurado.
- **Regla:** *El frontend usa Prettier con una configuración versionada (`.prettierrc`) y `npm run format:check` en CI. No se discute estilo en code review.*

### D5 🟠 Modo estricto de TypeScript no declarado
- **Hallazgo:** [tsconfig.app.json](./frontend/tsconfig.app.json) activa `noUnusedLocals` y `noUnusedParameters`, pero **no declara** `"strict": true`, así que depende del valor por defecto de la versión de TypeScript instalada (`~6.0.2`). [main.tsx](./frontend/src/main.tsx) usa una aserción no nula (`getElementById('root')!`).
- **Regla:** *`tsconfig.app.json` declara explícitamente `"strict": true` y `"noUncheckedIndexedAccess": true`. Las aserciones no nulas (`!`) requieren un comentario que las justifique.*

### D6 🟠 Proxy de Vite solo funciona dentro de Docker
- **Hallazgo:** [vite.config.ts](./frontend/vite.config.ts) fija `target: "http://backend:8000"`, un hostname que solo existe en la red de Docker Compose. Con `npm run dev` en el host, `/api` falla aunque el README diga que no hacen falta variables de entorno.
- **Regla:** *El `target` del proxy se lee de una variable de entorno con fallback (`process.env.VITE_PROXY_TARGET ?? "http://localhost:8000"`), y docker-compose la define como `http://backend:8000`.*

### D7 🟠 Docker de desarrollo poco reproducible
- **Hallazgo:**
  - [frontend/Dockerfile](./frontend/Dockerfile) usa `npm install` en lugar de `npm ci`, aunque existe `package-lock.json`.
  - [docker-compose.yml](./docker-compose.yml) monta `/app/node_modules` como volumen anónimo: al añadir una dependencia hay que reconstruir con `--build -V` o el contenedor sigue con los módulos viejos.
  - No hay `healthcheck`: `depends_on` solo ordena el arranque y no espera a que el backend responda.
- **Regla:** *Las imágenes instalan dependencias desde el lockfile (`npm ci`, `pip install` con versiones fijadas). El backend define un `healthcheck` sobre `/health` y el frontend usa `depends_on: backend: condition: service_healthy`. Documentar `docker compose up --build -V` tras cambiar dependencias.*

### D8 🟢 Depurador expuesto sin configuración de attach
- **Hallazgo:** el backend expone `debugpy` en `5678` ([backend/Dockerfile](./backend/Dockerfile)), pero no hay `.vscode/launch.json` versionado ([.gitignore](./.gitignore) solo permite `.vscode/extensions.json`) y el README no menciona el puerto.
- **Regla:** *Toda herramienta de desarrollo expuesta (puertos, depuradores) se documenta en el README e incluye su configuración versionada (`.vscode/launch.json` con `"request": "attach"` a `localhost:5678`).*

### D9 🟢 Comandos habituales dispersos
- **Hallazgo:** ejecutar tests, lint o build requiere conocer comandos largos (`docker compose exec backend python -m pytest -q`, `docker compose exec frontend npm run lint`, ...). Solo están documentados en [verificar.md](./verificar.md) y no en el README.
- **Regla:** *Los comandos habituales se exponen como tareas con nombre corto (`Makefile` o `.vscode/tasks.json`: `make up`, `make test`, `make lint`) y se listan en el README.*

### D10 🟢 Guía de agentes que apunta a directorios inexistentes
- **Hallazgo:** [AGENTS.md](./AGENTS.md) ordena leer `./.agents/rules`, `./.agents/skills` y `./memory-bank`, pero ninguno de los tres existe en el repositorio.
- **Regla:** *Las reglas propuestas en este documento se materializan en `./.agents/rules/<categoria>.md` (una regla por sección, con su ID: A1, N1, ...) y el contexto del proyecto (arquitectura, glosario, decisiones) en `./memory-bank/`. `AGENTS.md` solo referencia rutas existentes.*

---

## Prioridades sugeridas

1. **Seguridad y correctitud:** A7 (debugpy/CORS), E5 (rangos inválidos), T2 (bug de zona horaria), T1 (tests dependientes de la fecha).
2. **Red de seguridad:** D1 (CI), D2 (versiones fijadas), T3/T5 (aserciones y casos negativos).
3. **Mantenibilidad:** A1/A2/A4 (capas y DRY en el backend), A3/A6 (frontend consumiendo agregaciones y periodos reales), E1–E4 (manejo de errores en la UI).
4. **Consistencia:** N1/N2, D3/D4/D5 (idioma, casing, formateo y tipado estricto).
