import { describe, expect, it } from "vitest";

import {
  computeKPIs,
  computeMonthlyData,
  formatCurrency,
  formatMonthYearLabel,
  formatPercent,
  formatPeriodLabel,
  formatSignedCurrency,
  formatSignedPercent,
  getLatestMonthRange,
} from "./financial-utils";
import type { MetricsSummaryItem } from "./financial-types";

const sampleSummary: MetricsSummaryItem[] = [
  { period: "2024-01", income: 1000, outcome: 250, net: 750 },
  { period: "2024-02", income: 500, outcome: 0, net: 500 },
];

describe("computeKPIs", () => {
  it("calculates totals and profit values from the monthly summary", () => {
    expect(computeKPIs(sampleSummary)).toEqual({
      totalIncome: 1500,
      totalOutcome: 250,
      profit: 1250,
      profitPercent: (1250 / 1500) * 100,
    });
  });

  it("returns 0 profitPercent when there is no income", () => {
    const onlyOutcomes: MetricsSummaryItem[] = [
      { period: "2024-03", income: 0, outcome: 350, net: -350 },
    ];

    expect(computeKPIs(onlyOutcomes).profitPercent).toBe(0);
  });
});

describe("computeMonthlyData", () => {
  it("returns chronological month points with profit margin", () => {
    const unsortedCrossYear: MetricsSummaryItem[] = [
      { period: "2026-01", income: 300, outcome: 0, net: 300 },
      { period: "2025-12", income: 1000, outcome: 200, net: 800 },
    ];

    expect(computeMonthlyData(unsortedCrossYear)).toEqual([
      { month: "Dec 2025", income: 1000, outcome: 200, profitPercent: 80 },
      { month: "Jan 2026", income: 300, outcome: 0, profitPercent: 100 },
    ]);
  });
});

describe("formatPeriodLabel", () => {
  it("returns the first and last month of the data range", () => {
    expect(formatPeriodLabel("2025-12-01", "2026-11-27")).toBe(
      "Dec 2025 – Nov 2026",
    );
  });

  it("returns a single month when both dates share it", () => {
    expect(formatPeriodLabel("2024-01-10", "2024-01-15")).toBe("Jan 2024");
  });
});

describe("formatMonthYearLabel", () => {
  it("does not shift the month for first-day dates", () => {
    expect(formatMonthYearLabel("2025-12-01")).toBe("Dec 2025");
  });
});

describe("getLatestMonthRange", () => {
  it("spans from the first day of the max date's month to the max date", () => {
    expect(getLatestMonthRange("2026-11-27")).toEqual({
      start_date: "2026-11-01",
      end_date: "2026-11-27",
    });
  });
});

describe("formatters", () => {
  it("formats currency without decimals", () => {
    expect(formatCurrency(1234.56)).toBe("$1,235");
  });

  it("formats percent with one decimal", () => {
    expect(formatPercent(15.555)).toBe("15.6%");
  });

  it("prefixes positive deltas with a plus sign", () => {
    expect(formatSignedCurrency(1500)).toBe("+$1,500");
    expect(formatSignedCurrency(-1500)).toBe("-$1,500");
    expect(formatSignedPercent(12.34)).toBe("+12.3%");
    expect(formatSignedPercent(0)).toBe("0.0%");
  });
});
