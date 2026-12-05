import { InsightCard } from "@/components/dashboard/insight-card";
import { type MetricsAlert } from "@/lib/financial-types";
import {
  formatCurrency,
  formatMonthYearLabel,
  formatSignedPercent,
} from "@/lib/financial-utils";

interface OutcomeAlertsCardProps {
  alerts: MetricsAlert[];
  threshold: number;
  loading?: boolean;
}

export function OutcomeAlertsCard({
  alerts,
  threshold,
  loading,
}: OutcomeAlertsCardProps) {
  const thresholdLabel = `${Math.round(threshold * 100)}%`;

  return (
    <InsightCard
      title="Outcome Alerts"
      description={`Months whose outcome exceeds the historical average by more than ${thresholdLabel}`}
      loading={loading}
      isEmpty={alerts.length === 0}
      emptyMessage="No outcome spikes detected"
    >
      <ul className="flex flex-col gap-3">
        {alerts.map((alert) => (
          <li
            key={alert.period}
            className="flex items-center justify-between rounded-lg border border-border/60 bg-[var(--outcome-badge)] px-3 py-2 text-sm"
          >
            <div className="flex flex-col">
              <span className="font-medium text-foreground">
                {formatMonthYearLabel(alert.period)}
              </span>
              <span className="text-xs text-muted-foreground">
                {formatCurrency(alert.outcome_total)} vs. avg.{" "}
                {formatCurrency(alert.baseline_average)}
              </span>
            </div>
            <span className="font-semibold text-[var(--outcome-badge-fg)]">
              {formatSignedPercent(alert.increase_ratio * 100)}
            </span>
          </li>
        ))}
      </ul>
    </InsightCard>
  );
}
