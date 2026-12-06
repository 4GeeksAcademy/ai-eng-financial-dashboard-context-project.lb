---
name: add-metrics-endpoint
description: Add or change a backend metrics endpoint end-to-end (FastAPI model + service + route, tests, TypeScript mirror types, metrics-api fetcher and README table). Use when the dashboard needs a new aggregation or an existing endpoint's contract changes.
---

# Skill: add-metrics-endpoint

Checklist to keep backend, frontend contract and docs in sync. It applies [backend-conventions.md](../../rules/backend-conventions.md), [api-contract.md](../../rules/api-contract.md) and [testing.md](../../rules/testing.md).

## 0. Check whether it is needed
Before creating an endpoint, check if a query param of an existing one covers it (`group_by`, `business_type`, `operation_type`, `start_date`/`end_date`, `limit`, `threshold`). Example: B2B data is `?business_type=B2B`, not a new `/b2b` route.

## 1. Backend — [routes.py](../../../backend/app/routes.py)
1. **Response model** (Pydantic) with a semantic suffix, like the existing ones:
   ```python
   class MetricsSummaryItem(BaseModel):
       period: str
       income: float
       outcome: float
       net: float
   ```
   Metrics that cannot be calculated are `float | None` (see `MetricsComparison.delta_pct`).
2. **Pure service function** named verb + object (`build_*`, `summarize_*`, `detect_*`, `calculate_*`) that receives `list[FinancialMovement]` and handles the empty list.
3. **Route**: closed values with `Literal` aliases (`GroupBy`, `BusinessType`...), numeric ranges with `Query(ge=..., le=...)`, and filtering through `filter_movements`:
   ```python
   @router.get("/api/metrics/summary", response_model=list[MetricsSummaryItem])
   def get_metrics_summary(
       group_by: GroupBy = Query(default="month"),
       business_type: BusinessType | None = Query(default=None),
       ...
   ) -> list[MetricsSummaryItem]:
   ```
   All data routes live under `/api/...`.

## 2. Backend tests — [test_routes.py](../../../backend/tests/test_routes.py)
- One test of the service function with a small hand-built list of movements and exact expected values.
- One endpoint test for status `200` and response shape.
- One negative test per validated param that expects `422`.
- Never use hard-coded dates that may fall outside the rolling 12-month window: derive them from `/api/metrics/facets` or pass `today=` to `generate_mock_movements`.

## 3. Frontend contract
1. Mirror the model in [financial-types.ts](../../../frontend/src/lib/financial-types.ts) **in the same commit** (`snake_case` fields, dates as `string`, `None` → `null`).
2. Add a `fetch*` function in [metrics-api.ts](../../../frontend/src/lib/metrics-api.ts) that calls `getJson` and accepts `signal?: AbortSignal` as last parameter:
   ```ts
   export function fetchMonthlySummary(businessType: BusinessType | undefined, signal?: AbortSignal) {
     return getJson<MetricsSummaryItem[]>("/api/metrics/summary", { group_by: "month", business_type: businessType }, signal);
   }
   ```
3. If the dashboard uses it, orchestrate it in [dashboard-data.ts](../../../frontend/src/lib/dashboard-data.ts); components only receive props.

## 4. Docs
- Update the "API endpoints and frontend usage" table in [README.md](../../../README.md) **and** [README.es.md](../../../README.es.md).
- Update the endpoint table in [memory-bank/systemPatterns.md](../../../memory-bank/systemPatterns.md).

## 5. Verify
Run the [verify-project](../verify-project/SKILL.md) skill and check the new route in http://localhost:8000/docs.
