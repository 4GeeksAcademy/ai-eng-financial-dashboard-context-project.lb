import { describe, expect, it, vi } from "vitest";

import { formatCurrency } from "@/lib/financial-utils";
import { findHostElements, renderHtml } from "@/test/react-tree";
import { BusinessSegmentFilter } from "./business-segment-filter";
import { ComparisonCard } from "./comparison-card";
import { DashboardHeader } from "./dashboard-header";
import { IncomeOutcomeChart } from "./income-outcome-chart";
import { KPIRow } from "./kpi-row";
import { OutcomeAlertsCard } from "./outcome-alerts-card";
import { ProfitPercentChart } from "./profit-percent-chart";
import { TopCategoriesCard } from "./top-categories-card";

const EMPTY_TEXT = "No data available to display";
const SKELETON = 'data-slot="skeleton"';

describe("TopCategoriesCard", () => {
  it("shows skeletons and no content while loading", () => {
    const html = renderHtml(<TopCategoriesCard categories={[]} loading />);

    expect(html).toContain(SKELETON);
    expect(html).not.toContain("Top Outcome Categories");
    expect(html).not.toContain(EMPTY_TEXT);
  });

  it("shows the empty message when there are no categories", () => {
    expect(renderHtml(<TopCategoriesCard categories={[]} />)).toContain(EMPTY_TEXT);
  });

  it("lists categories with their totals and relative bar widths", () => {
    const html = renderHtml(
      <TopCategoriesCard
        categories={[
          { category: "suppliers", operation_type: "outcome", total_amount: 2000 },
          { category: "operational", operation_type: "outcome", total_amount: 500 },
        ]}
      />,
    );

    expect(html).toContain("suppliers");
    expect(html).toContain(formatCurrency(2000));
    expect(html).toContain("width:100%");
    expect(html).toContain("width:25%");
    expect(html).not.toContain(EMPTY_TEXT);
  });
});

describe("OutcomeAlertsCard", () => {
  it("uses its own empty message and shows the threshold", () => {
    const html = renderHtml(<OutcomeAlertsCard alerts={[]} threshold={0.3} />);

    expect(html).toContain("No outcome spikes detected");
    expect(html).toContain("by more than 30%");
  });

  it("renders each alert with its month and increase", () => {
    const html = renderHtml(
      <OutcomeAlertsCard
        alerts={[
          { period: "2026-03", outcome_total: 200, baseline_average: 100, increase_ratio: 1 },
        ]}
        threshold={0.3}
      />,
    );

    expect(html).toContain("Mar 2026");
    expect(html).toContain("+100.0%");
  });
});

describe("ComparisonCard", () => {
  it("shows the range, values and a dash when delta_pct is null", () => {
    const html = renderHtml(
      <ComparisonCard
        comparison={{ current_period: 1500, previous_period: 0, delta_abs: 1500, delta_pct: null }}
        range={{ start_date: "2026-11-01", end_date: "2026-11-27" }}
      />,
    );

    expect(html).toContain("2026-11-01 → 2026-11-27");
    expect(html).toContain(`+${formatCurrency(1500)}`);
    expect(html).toContain("(—)");
  });

  it("is empty without a comparison", () => {
    expect(renderHtml(<ComparisonCard comparison={null} range={null} />)).toContain(EMPTY_TEXT);
  });
});

describe("charts", () => {
  const point = { month: "Jan 2026", income: 1000, outcome: 400, profitPercent: 60 };

  it.each([
    ["IncomeOutcomeChart", IncomeOutcomeChart],
    ["ProfitPercentChart", ProfitPercentChart],
  ])("%s distinguishes loading, empty and ready", (_, Chart) => {
    const loadingHtml = renderHtml(<Chart data={[]} loading />);
    const emptyHtml = renderHtml(<Chart data={[]} />);
    const readyHtml = renderHtml(<Chart data={[point]} />);

    expect(loadingHtml).toContain(SKELETON);
    expect(loadingHtml).not.toContain(EMPTY_TEXT);
    expect(emptyHtml).toContain(EMPTY_TEXT);
    expect(readyHtml).not.toContain(EMPTY_TEXT);
    expect(readyHtml).not.toContain(SKELETON);
  });
});

describe("KPIRow", () => {
  it("formats the four KPIs", () => {
    const html = renderHtml(
      <KPIRow
        metrics={{ totalIncome: 1500, totalOutcome: 250, profit: 1250, profitPercent: 83.333 }}
      />,
    );

    expect(html).toContain(formatCurrency(1500));
    expect(html).toContain(formatCurrency(250));
    expect(html).toContain(formatCurrency(1250));
    expect(html).toContain("83.3%");
  });

  it("shows dashes without metrics", () => {
    expect(renderHtml(<KPIRow metrics={null} />).match(/—/g)?.length).toBeGreaterThanOrEqual(4);
  });
});

describe("DashboardHeader", () => {
  it("shows the period, or a dash when it is unknown", () => {
    expect(renderHtml(<DashboardHeader period="Dec 2025 – Nov 2026" />)).toContain(
      "Dec 2025 – Nov 2026",
    );
    expect(renderHtml(<DashboardHeader period={null} />)).toContain("—</span>");
  });
});

describe("BusinessSegmentFilter", () => {
  it("renders All plus each option and marks the selected one", () => {
    const html = renderHtml(
      <BusinessSegmentFilter options={["B2B", "B2C"]} value="B2B" onChange={() => {}} />,
    );

    expect(html.match(/<button/g)).toHaveLength(3);
    expect(html).toMatch(/aria-pressed="true"[^>]*>B2B</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>All</);
  });

  it("reports the clicked segment", () => {
    const onChange = vi.fn();
    const buttons = findHostElements<{ onClick: () => void }>(
      BusinessSegmentFilter({ options: ["B2B", "B2C"], value: "all", onChange }),
      "button",
    );

    buttons[2].props.onClick();

    expect(onChange).toHaveBeenCalledWith("B2C");
  });
});
