# Product Context — Financial Metrics Dashboard

> Fuente: código del repositorio (rama `main`, commit `87a1835`). Última verificación: 2026-12-06.

## Visión
Dashboard web de métricas financieras de un negocio: ingresos, gastos (*outcome*), beneficio y margen, con detección de gastos anómalos. Se segmenta por tipo de negocio (B2B / B2C). Es un proyecto formativo de 4Geeks Academy; su objetivo declarado ([README.md](../README.md)) es que un agente de IA analice frontend y backend y documente reglas y *memory bank*.

## Datos que muestra
- **Datos sintéticos** generados en memoria por `generate_mock_movements(seed=42)` en [routes.py](../backend/app/routes.py). No hay base de datos.
- 12 meses × 30 movimientos = **360 movimientos**, días 1–28 de cada mes.
- **Ventana móvil de 12 meses** que termina en el mes anterior al actual (`_year_for_month`). Comprobado hoy: `min_date = 2025-12-02`, `max_date = 2026-11-27`.
- Cada movimiento (`FinancialMovement`): `create_date`, `amount`, `operation_type` (`income`/`outcome`), `category`, `business_type` (`B2B` 55 % / `B2C` 45 %).
  - Ingresos: `sales` (90 %) u `others`, importe 800–12 000.
  - Gastos: `suppliers`, `operational`, `administrative` u `others`, importe 500–9 000.

## Funcionalidad real de la UI
Todo en inglés y en modo oscuro forzado ([App.tsx](../frontend/src/App.tsx)).

| Elemento (texto real en pantalla) | Qué muestra | Fuente |
|---|---|---|
| Cabecera **"Financial Overview"** + periodo (p. ej. `Dec 2025 – Nov 2026`) | Rango real de los datos | `GET /api/metrics/facets` → `formatPeriodLabel` |
| Selector **All / B2B / B2C** | Filtra todo el dashboard por segmento | opciones de `facets.business_types` |
| KPI **Total Income**, **Total Outcome**, **Profit**, **Profit Margin** | Totales del periodo | `GET /api/metrics/summary?group_by=month` |
| Gráfico **"Income vs. Outcome"** | Ingresos y gastos por mes (Recharts) | idem |
| Gráfico **"Profit Margin %"** | Margen mensual | idem |
| Tarjeta **"Latest Period vs. Previous"** | Neto del último mes frente al periodo anterior de igual duración | `GET /api/metrics/comparison` |
| Tarjeta **"Top Outcome Categories"** | 5 categorías con más gasto | `GET /api/metrics/categories/top?operation_type=outcome&limit=5` |
| Tarjeta **"Outcome Alerts"** | Meses cuyo gasto supera la media histórica previa en más de un 30 % | `GET /api/metrics/alerts?group_by=month&threshold=0.3` |

- Al cambiar de segmento se añade `business_type=B2B|B2C` a las cuatro últimas peticiones.
- Estados de carga con *skeletons*; si falla la carga aparece un banner `role="alert"`: *"Could not load the financial data. Please check that the backend API is running."*

## Capacidades de la API no usadas por la UI
Disponibles para clientes de la API y documentadas en `/docs`: `GET /api/metrics` (listado crudo con filtros), `GET /api/metrics/b2b`, `GET /api/metrics/b2c`, y `group_by=day|week` en `summary` y `alerts`.

## Fuera de alcance (no existe en el repo)
Autenticación, persistencia, carga o edición de movimientos, exportación, internacionalización, selector de rango de fechas en la UI y configuración de producción.
