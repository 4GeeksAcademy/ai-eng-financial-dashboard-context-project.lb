import { InsightCard } from "@/components/dashboard/insight-card";
import { cn } from "@/lib/utils";
import {
  type DateRange,
  type MetricsComparison,
} from "@/lib/financial-types";
import {
  formatCurrency,
  formatSignedCurrency,
  formatSignedPercent,
} from "@/lib/financial-utils";

interface ComparisonCardProps {
  comparison: MetricsComparison | null;
  range: DateRange | null;
  loading?: boolean;
}

export function ComparisonCard({
  comparison,
  range,
  loading,
}: ComparisonCardProps) {
  const description = range
    ? `Net result ${range.start_date} → ${range.end_date} vs. the previous period of equal length`
    : "Net result vs. the previous period of equal length";

  return (
    <InsightCard
      title="Latest Period vs. Previous"
      description={description}
      loading={loading}
      isEmpty={!comparison}
    >
      {comparison ? (
        <dl className="flex flex-col gap-3 text-sm">
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Current period</dt>
            <dd className="font-medium text-foreground">
              {formatCurrency(comparison.current_period)}
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Previous period</dt>
            <dd className="font-medium text-foreground">
              {formatCurrency(comparison.previous_period)}
            </dd>
          </div>
          <div className="flex items-center justify-between border-t border-border pt-3">
            <dt className="text-muted-foreground">Change</dt>
            <dd
              className={cn(
                "font-semibold",
                comparison.delta_abs >= 0
                  ? "text-[var(--income-badge-fg)]"
                  : "text-[var(--outcome-badge-fg)]",
              )}
            >
              {formatSignedCurrency(comparison.delta_abs)}
              {" "}
              ({comparison.delta_pct === null
                ? "—"
                : formatSignedPercent(comparison.delta_pct)})
            </dd>
          </div>
        </dl>
      ) : null}
    </InsightCard>
  );
}
