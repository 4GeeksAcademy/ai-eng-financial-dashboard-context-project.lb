import {
  type BusinessType,
  type DateRange,
  type MetricsAlert,
  type MetricsComparison,
  type MetricsFacets,
  type MetricsSummaryItem,
  type TopCategoryItem,
} from "./financial-types";
import {
  type Parser,
  parseMetricsAlerts,
  parseMetricsComparison,
  parseMetricsFacets,
  parseMetricsSummary,
  parseTopCategories,
} from "./api-validation";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";

export const TOP_CATEGORIES_LIMIT = 5;
export const OUTCOME_ALERT_THRESHOLD = 0.3;

type QueryParams = Record<string, string | number | undefined>;

async function getJson<T>(
  path: string,
  params: QueryParams,
  parse: Parser<T>,
  signal?: AbortSignal,
): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      query.set(key, String(value));
    }
  }
  const queryString = query.toString();
  const url = `${API_BASE_URL}${path}${queryString ? `?${queryString}` : ""}`;

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Request to ${path} failed with status ${response.status}`);
  }
  const payload: unknown = await response.json();
  return parse(payload, path);
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export function fetchMetricsFacets(signal?: AbortSignal): Promise<MetricsFacets> {
  return getJson("/api/metrics/facets", {}, parseMetricsFacets, signal);
}

export function fetchMonthlySummary(
  businessType: BusinessType | undefined,
  signal?: AbortSignal,
): Promise<MetricsSummaryItem[]> {
  return getJson(
    "/api/metrics/summary",
    { group_by: "month", business_type: businessType },
    parseMetricsSummary,
    signal,
  );
}

export function fetchTopOutcomeCategories(
  businessType: BusinessType | undefined,
  signal?: AbortSignal,
): Promise<TopCategoryItem[]> {
  return getJson(
    "/api/metrics/categories/top",
    {
      operation_type: "outcome",
      limit: TOP_CATEGORIES_LIMIT,
      business_type: businessType,
    },
    parseTopCategories,
    signal,
  );
}

export function fetchMetricsComparison(
  range: DateRange,
  businessType: BusinessType | undefined,
  signal?: AbortSignal,
): Promise<MetricsComparison> {
  return getJson(
    "/api/metrics/comparison",
    { ...range, business_type: businessType },
    parseMetricsComparison,
    signal,
  );
}

export function fetchOutcomeAlerts(
  businessType: BusinessType | undefined,
  signal?: AbortSignal,
): Promise<MetricsAlert[]> {
  return getJson(
    "/api/metrics/alerts",
    {
      group_by: "month",
      threshold: OUTCOME_ALERT_THRESHOLD,
      business_type: businessType,
    },
    parseMetricsAlerts,
    signal,
  );
}
