import {
  type BusinessSegment,
  type DateRange,
  type KPIMetrics,
  type MetricsAlert,
  type MetricsComparison,
  type MetricsFacets,
  type MonthlyDataPoint,
  type TopCategoryItem,
} from "./financial-types";
import {
  computeKPIs,
  computeMonthlyData,
  getLatestMonthRange,
} from "./financial-utils";
import {
  fetchMetricsComparison,
  fetchMonthlySummary,
  fetchOutcomeAlerts,
  fetchTopOutcomeCategories,
} from "./metrics-api";

export interface DashboardData {
  kpis: KPIMetrics;
  monthlyData: MonthlyDataPoint[];
  topCategories: TopCategoryItem[];
  alerts: MetricsAlert[];
  comparison: MetricsComparison;
  comparisonRange: DateRange;
}

export async function loadDashboardData(
  facets: MetricsFacets,
  segment: BusinessSegment,
  signal?: AbortSignal,
): Promise<DashboardData> {
  if (facets.max_date === null) {
    throw new Error("No movements available: facets have no date range");
  }
  const businessType = segment === "all" ? undefined : segment;
  const comparisonRange = getLatestMonthRange(facets.max_date);

  const [summary, topCategories, alerts, comparison] = await Promise.all([
    fetchMonthlySummary(businessType, signal),
    fetchTopOutcomeCategories(businessType, signal),
    fetchOutcomeAlerts(businessType, signal),
    fetchMetricsComparison(comparisonRange, businessType, signal),
  ]);

  return {
    kpis: computeKPIs(summary),
    monthlyData: computeMonthlyData(summary),
    topCategories,
    alerts,
    comparison,
    comparisonRange,
  };
}
