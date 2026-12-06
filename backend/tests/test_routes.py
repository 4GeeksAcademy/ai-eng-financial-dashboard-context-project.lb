import random
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app import routes
from app.main import get_cors_allow_origins
from app.routes import (
    FinancialMovement,
    MetricsSummaryItem,
    build_metrics_facets,
    detect_outcome_alerts,
    filter_movements_by_date,
    generate_mock_movements,
)


client = TestClient(app)


def test_generate_mock_movements_returns_full_year_sorted_data():
    movements = generate_mock_movements(seed=42)

    assert len(movements) == 360
    assert movements == sorted(movements, key=lambda item: item.create_date)


def test_generate_mock_movements_does_not_alter_global_random_state():
    random.seed(1)
    expected = random.random()

    random.seed(1)
    generate_mock_movements(seed=42)

    assert random.random() == expected


def test_generate_mock_movements_window_ends_before_given_today():
    movements = generate_mock_movements(seed=42, today=date(2026, 6, 15))

    assert movements[0].create_date >= date(2025, 6, 1)
    assert movements[-1].create_date < date(2026, 6, 1)
    assert movements == generate_mock_movements(seed=42, today=date(2026, 6, 15))


def test_filter_movements_by_date_includes_range_edges():
    movements = generate_mock_movements(seed=42)
    target_date = movements[0].create_date

    filtered = filter_movements_by_date(movements, target_date, target_date)

    assert filtered
    assert all(movement.create_date == target_date for movement in filtered)


def test_health_endpoint_returns_ok():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_metrics_endpoint_respects_date_filters():
    base_response = client.get("/api/metrics")
    assert base_response.status_code == 200
    first_date = base_response.json()[0]["create_date"]

    response = client.get(
        "/api/metrics",
        params={"start_date": first_date, "end_date": first_date},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload
    assert all(item["create_date"] == first_date for item in payload)


def test_b2b_endpoint_only_returns_b2b_records():
    response = client.get("/api/metrics/b2b")

    assert response.status_code == 200
    payload = response.json()
    assert payload
    assert all(item["business_type"] == "B2B" for item in payload)
    assert payload == sorted(payload, key=lambda item: item["create_date"])


def test_b2c_endpoint_only_returns_b2c_records():
    response = client.get("/api/metrics/b2c")

    assert response.status_code == 200
    payload = response.json()
    assert payload
    assert all(item["business_type"] == "B2C" for item in payload)
    assert payload == sorted(payload, key=lambda item: item["create_date"])


def test_metrics_endpoint_filters_by_category():
    response = client.get("/api/metrics", params={"category": "sales"})

    assert response.status_code == 200
    payload = response.json()
    assert payload
    assert all(item["category"] == "sales" for item in payload)


def test_metrics_endpoint_filters_by_operation_type():
    response = client.get("/api/metrics", params={"operation_type": "income"})

    assert response.status_code == 200
    payload = response.json()
    assert payload
    assert all(item["operation_type"] == "income" for item in payload)


def test_b2b_endpoint_combines_new_filters():
    response = client.get(
        "/api/metrics/b2b",
        params={"operation_type": "outcome", "category": "suppliers"},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload
    assert all(item["business_type"] == "B2B" for item in payload)
    assert all(item["operation_type"] == "outcome" for item in payload)
    assert all(item["category"] == "suppliers" for item in payload)


def test_metrics_facets_returns_filter_options_and_date_range():
    response = client.get("/api/metrics/facets")

    assert response.status_code == 200
    payload = response.json()
    assert sorted(payload["operation_types"]) == ["income", "outcome"]
    assert payload["business_types"] == ["B2B", "B2C"]
    assert payload["categories"] == [
        "administrative",
        "operational",
        "others",
        "sales",
        "suppliers",
    ]
    assert payload["min_date"] <= payload["max_date"]


def test_metrics_summary_by_month_returns_balances():
    response = client.get("/api/metrics/summary", params={"group_by": "month"})

    assert response.status_code == 200
    payload = response.json()
    assert payload
    first = payload[0]
    assert set(first.keys()) == {"period", "income", "outcome", "net"}
    assert all(item["income"] >= 0 for item in payload)
    assert all(item["outcome"] >= 0 for item in payload)


def test_metrics_summary_by_week_honors_business_type_filter():
    response = client.get(
        "/api/metrics/summary",
        params={"group_by": "week", "business_type": "B2C"},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload


def test_top_categories_returns_limited_sorted_categories():
    response = client.get(
        "/api/metrics/categories/top",
        params={"operation_type": "outcome", "limit": 3},
    )

    assert response.status_code == 200
    payload = response.json()
    assert len(payload) == 3
    assert payload[0]["total_amount"] >= payload[1]["total_amount"]
    assert all(item["operation_type"] == "outcome" for item in payload)


def _net_from_movements(start: date, end: date) -> float:
    response = client.get(
        "/api/metrics",
        params={"start_date": start.isoformat(), "end_date": end.isoformat()},
    )
    assert response.status_code == 200
    return sum(
        item["amount"] if item["operation_type"] == "income" else -item["amount"]
        for item in response.json()
    )


def test_metrics_comparison_returns_expected_delta_for_latest_month():
    # Dates come from the data window, so the test does not expire as the rolling window moves.
    max_date = date.fromisoformat(client.get("/api/metrics/facets").json()["max_date"])
    start_date = max_date.replace(day=1)
    previous_end = start_date - timedelta(days=1)
    previous_start = previous_end - (max_date - start_date)

    response = client.get(
        "/api/metrics/comparison",
        params={"start_date": start_date.isoformat(), "end_date": max_date.isoformat()},
    )

    assert response.status_code == 200
    payload = response.json()
    expected_current = _net_from_movements(start_date, max_date)
    expected_previous = _net_from_movements(previous_start, previous_end)
    assert expected_current != 0
    assert expected_previous != 0
    assert payload["current_period"] == pytest.approx(expected_current, abs=0.01)
    assert payload["previous_period"] == pytest.approx(expected_previous, abs=0.01)
    assert payload["delta_abs"] == pytest.approx(
        expected_current - expected_previous, abs=0.01
    )
    assert payload["delta_pct"] == pytest.approx(
        (expected_current - expected_previous) / abs(expected_previous) * 100,
        abs=0.01,
    )


def _summary_item(period: str, outcome: float) -> MetricsSummaryItem:
    return MetricsSummaryItem(period=period, income=0.0, outcome=outcome, net=-outcome)


def _outcome(day: date, amount: float) -> FinancialMovement:
    return FinancialMovement(
        create_date=day,
        amount=amount,
        operation_type="outcome",
        category="operational",
        business_type="B2B",
    )


def test_detect_outcome_alerts_flags_known_spike():
    summary = [
        _summary_item("2026-01", 100),
        _summary_item("2026-02", 100),
        _summary_item("2026-03", 200),
    ]

    alerts = detect_outcome_alerts(summary, threshold=0.3)

    assert [alert.period for alert in alerts] == ["2026-03"]
    assert alerts[0].outcome_total == 200
    assert alerts[0].baseline_average == 100
    assert alerts[0].increase_ratio == 1.0


def test_detect_outcome_alerts_requires_increase_above_threshold():
    summary = [_summary_item("2026-01", 100), _summary_item("2026-02", 130)]

    assert detect_outcome_alerts(summary, threshold=0.3) == []


def test_metrics_alerts_endpoint_returns_spike_from_data(monkeypatch):
    movements = [
        _outcome(date(2026, 1, 10), 100),
        _outcome(date(2026, 2, 10), 100),
        _outcome(date(2026, 3, 10), 200),
    ]
    monkeypatch.setattr(routes, "generate_mock_movements", lambda **_: movements)

    response = client.get(
        "/api/metrics/alerts", params={"threshold": 0.3, "group_by": "month"}
    )

    assert response.status_code == 200
    assert response.json() == [
        {
            "period": "2026-03",
            "outcome_total": 200.0,
            "baseline_average": 100.0,
            "increase_ratio": 1.0,
        }
    ]


def test_build_metrics_facets_handles_empty_movements():
    facets = build_metrics_facets([])

    assert facets.operation_types == []
    assert facets.business_types == []
    assert facets.categories == []
    assert facets.min_date is None
    assert facets.max_date is None


DATE_RANGE_ENDPOINTS = [
    "/api/metrics",
    "/api/metrics/summary",
    "/api/metrics/categories/top",
    "/api/metrics/comparison",
    "/api/metrics/alerts",
    "/api/metrics/b2b",
    "/api/metrics/b2c",
]


@pytest.mark.parametrize("path", DATE_RANGE_ENDPOINTS)
def test_endpoints_reject_inverted_date_range(path):
    response = client.get(
        path, params={"start_date": "2026-05-01", "end_date": "2026-01-01"}
    )

    assert response.status_code == 422
    error = response.json()["detail"][0]
    assert error["loc"] == ["query", "start_date"]
    assert error["msg"] == "start_date must be on or before end_date"


@pytest.mark.parametrize("path", DATE_RANGE_ENDPOINTS)
def test_endpoints_accept_single_day_range(path):
    response = client.get(
        path, params={"start_date": "2026-01-15", "end_date": "2026-01-15"}
    )

    assert response.status_code == 200


@pytest.mark.parametrize(
    ("path", "params"),
    [
        ("/api/metrics", {"category": "foo"}),
        ("/api/metrics", {"operation_type": "refund"}),
        ("/api/metrics", {"start_date": "not-a-date"}),
        ("/api/metrics/summary", {"group_by": "year"}),
        ("/api/metrics/summary", {"business_type": "B2X"}),
        ("/api/metrics/categories/top", {"limit": 0}),
        ("/api/metrics/categories/top", {"limit": 21}),
        ("/api/metrics/alerts", {"threshold": -1}),
        ("/api/metrics/comparison", {}),
        ("/api/metrics/comparison", {"start_date": "2026-01-01"}),
    ],
)
def test_endpoints_reject_invalid_query_params(path, params):
    response = client.get(path, params=params)

    assert response.status_code == 422


def test_cors_allows_configured_origin_without_credentials():
    response = client.get("/health", headers={"Origin": "http://localhost:5173"})

    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert "access-control-allow-credentials" not in response.headers


def test_cors_does_not_reflect_unknown_origin():
    response = client.get("/health", headers={"Origin": "http://evil.example"})

    assert "access-control-allow-origin" not in response.headers


def test_cors_allow_origins_reads_comma_separated_env(monkeypatch):
    monkeypatch.setenv("CORS_ALLOW_ORIGINS", " https://a.example , https://b.example,")

    assert get_cors_allow_origins() == ["https://a.example", "https://b.example"]


def test_unexpected_error_returns_uniform_500_and_is_logged(monkeypatch, caplog):
    def broken_generator(**_):
        raise RuntimeError("boom")

    monkeypatch.setattr(routes, "generate_mock_movements", broken_generator)
    safe_client = TestClient(app, raise_server_exceptions=False)

    with caplog.at_level("ERROR", logger="app"):
        response = safe_client.get("/api/metrics/facets")

    assert response.status_code == 500
    assert response.json() == {"detail": "Internal server error", "code": "internal_error"}
    assert "Unhandled error on GET /api/metrics/facets" in caplog.text
    assert "boom" in caplog.text

