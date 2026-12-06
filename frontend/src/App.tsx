import { useEffect, useState } from "react";
import { BusinessSegmentFilter } from "@/components/dashboard/business-segment-filter";
import { ComparisonCard } from "@/components/dashboard/comparison-card";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { IncomeOutcomeChart } from "@/components/dashboard/income-outcome-chart";
import { KPIRow } from "@/components/dashboard/kpi-row";
import { LoadErrorAlert } from "@/components/dashboard/load-error-alert";
import { OutcomeAlertsCard } from "@/components/dashboard/outcome-alerts-card";
import { ProfitPercentChart } from "@/components/dashboard/profit-percent-chart";
import { TopCategoriesCard } from "@/components/dashboard/top-categories-card";
import { type DashboardData, loadDashboardData } from "@/lib/dashboard-data";
import {
  type BusinessSegment,
  type MetricsFacets,
} from "@/lib/financial-types";
import { formatPeriodLabel } from "@/lib/financial-utils";
import {
  OUTCOME_ALERT_THRESHOLD,
  fetchMetricsFacets,
  isAbortError,
} from "@/lib/metrics-api";

const LOAD_ERROR_MESSAGE =
  "Could not load the financial data. Please check that the backend API is running.";

interface DashboardResult {
  segment: BusinessSegment;
  data: DashboardData | null;
}

function App() {
  const [segment, setSegment] = useState<BusinessSegment>("all");
  const [facets, setFacets] = useState<MetricsFacets | null>(null);
  const [result, setResult] = useState<DashboardResult | null>(null);
  const [facetsFailed, setFacetsFailed] = useState(false);
  // Bumped by "Retry" to re-run the requests that failed.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (facets) return;
    const controller = new AbortController();
    fetchMetricsFacets(controller.signal)
      .then(setFacets)
      .catch((err: unknown) => {
        if (isAbortError(err)) return;
        console.error(err);
        setFacetsFailed(true);
      });
    return () => controller.abort();
  }, [facets, attempt]);

  useEffect(() => {
    if (!facets) return;
    const controller = new AbortController();
    loadDashboardData(facets, segment, controller.signal)
      .then((data) => setResult({ segment, data }))
      .catch((err: unknown) => {
        if (isAbortError(err)) return;
        console.error(err);
        setResult({ segment, data: null });
      });
    return () => controller.abort();
  }, [facets, segment, attempt]);

  const retry = () => {
    setFacetsFailed(false);
    setResult(null);
    setAttempt((value) => value + 1);
  };

  // Derived (not stored) so that switching segment shows skeletons until that segment's data arrives.
  const loading = !facetsFailed && result?.segment !== segment;
  const data = loading ? null : (result?.data ?? null);
  const error =
    facetsFailed || (result?.segment === segment && result.data === null)
      ? LOAD_ERROR_MESSAGE
      : null;
  const period =
    facets?.min_date && facets.max_date
      ? formatPeriodLabel(facets.min_date, facets.max_date)
      : null;

  return (
    <main className="dark min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8">
          <DashboardHeader
            period={period}
            loading={!facets && !facetsFailed}
            actions={
              facets ? (
                <BusinessSegmentFilter
                  options={facets.business_types}
                  value={segment}
                  onChange={setSegment}
                  disabled={loading}
                />
              ) : null
            }
          />

          {/* On error the data sections are hidden: their "No data available" text is only for empty data. */}
          {error ? (
            <LoadErrorAlert message={error} onRetry={retry} />
          ) : (
            <>
              <section aria-label="Key performance indicators">
                <KPIRow metrics={data?.kpis ?? null} loading={loading} />
              </section>

              <section
                aria-label="Financial charts"
                className="grid grid-cols-1 gap-4 xl:grid-cols-2"
              >
                <IncomeOutcomeChart data={data?.monthlyData ?? []} loading={loading} />
                <ProfitPercentChart data={data?.monthlyData ?? []} loading={loading} />
              </section>

              <section
                aria-label="Financial insights"
                className="grid grid-cols-1 gap-4 lg:grid-cols-3"
              >
                <ComparisonCard
                  comparison={data?.comparison ?? null}
                  range={data?.comparisonRange ?? null}
                  loading={loading}
                />
                <TopCategoriesCard
                  categories={data?.topCategories ?? []}
                  loading={loading}
                />
                <OutcomeAlertsCard
                  alerts={data?.alerts ?? []}
                  threshold={OUTCOME_ALERT_THRESHOLD}
                  loading={loading}
                />
              </section>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

export default App;
