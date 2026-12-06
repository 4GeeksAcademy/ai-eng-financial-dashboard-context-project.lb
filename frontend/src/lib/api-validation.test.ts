import { describe, expect, it } from "vitest";

import {
  ApiContractError,
  parseMetricsAlerts,
  parseMetricsComparison,
  parseMetricsFacets,
  parseMetricsSummary,
  parseTopCategories,
} from "./api-validation";

const validFacets = {
  operation_types: ["income", "outcome"],
  business_types: ["B2B", "B2C"],
  categories: ["administrative", "sales"],
  min_date: "2025-12-02",
  max_date: "2026-11-27",
};

describe("parseMetricsFacets", () => {
  it("returns a valid payload unchanged", () => {
    expect(parseMetricsFacets(validFacets, "/facets")).toEqual(validFacets);
  });

  it("accepts null dates when there are no movements", () => {
    const empty = { ...validFacets, min_date: null, max_date: null };
    expect(parseMetricsFacets(empty, "/facets")).toEqual(empty);
  });

  it("drops fields that are not part of the contract", () => {
    expect(parseMetricsFacets({ ...validFacets, extra: 1 }, "/facets")).toEqual(validFacets);
  });

  it("rejects an unknown enum member and reports where", () => {
    expect(() =>
      parseMetricsFacets({ ...validFacets, business_types: ["B2B", "B2X"] }, "/facets"),
    ).toThrow('Invalid API payload at /facets.business_types[1]: expected one of B2B, B2C, received "B2X"');
  });

  it("rejects a date that is not YYYY-MM-DD", () => {
    expect(() =>
      parseMetricsFacets({ ...validFacets, max_date: "27/11/2026" }, "/facets"),
    ).toThrow(ApiContractError);
  });
});

describe("parseMetricsSummary", () => {
  it("rejects a missing numeric field", () => {
    expect(() =>
      parseMetricsSummary([{ period: "2026-01", income: 1, outcome: 2 }], "/summary"),
    ).toThrow("Invalid API payload at /summary[0].net: expected a finite number, received undefined");
  });

  it("rejects a non-array payload", () => {
    expect(() => parseMetricsSummary({ detail: "error" }, "/summary")).toThrow(
      "expected an array, received object",
    );
  });
});

describe("other payloads", () => {
  it("accept valid top categories, comparison and alerts", () => {
    const top = [{ category: "suppliers", operation_type: "outcome", total_amount: 10 }];
    const comparison = { current_period: 1, previous_period: 0, delta_abs: 1, delta_pct: null };
    const alerts = [{ period: "2026-03", outcome_total: 2, baseline_average: 1, increase_ratio: 1 }];

    expect(parseTopCategories(top, "/top")).toEqual(top);
    expect(parseMetricsComparison(comparison, "/comparison")).toEqual(comparison);
    expect(parseMetricsAlerts(alerts, "/alerts")).toEqual(alerts);
  });

  it("rejects a string where a number is expected", () => {
    expect(() =>
      parseMetricsComparison(
        { current_period: "1", previous_period: 0, delta_abs: 1, delta_pct: null },
        "/comparison",
      ),
    ).toThrow(ApiContractError);
  });
});
