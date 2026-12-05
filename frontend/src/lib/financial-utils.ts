import {
  type DateRange,
  type KPIMetrics,
  type MetricsSummaryItem,
  type MonthlyDataPoint,
} from "./financial-types";

// Works on "YYYY-MM" / "YYYY-MM-DD" strings so labels never shift with the user's timezone.
export function formatMonthYearLabel(yearMonthKey: string): string {
  const [yearText, monthText] = yearMonthKey.split("-");
  const year = Number(yearText);
  const month = Number(monthText) - 1;
  return new Date(year, month, 1).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}

function profitPercentOf(income: number, outcome: number): number {
  return income > 0 ? ((income - outcome) / income) * 100 : 0;
}

export function computeKPIs(summary: MetricsSummaryItem[]): KPIMetrics {
  const totalIncome = summary.reduce((sum, item) => sum + item.income, 0);
  const totalOutcome = summary.reduce((sum, item) => sum + item.outcome, 0);

  return {
    totalIncome,
    totalOutcome,
    profit: totalIncome - totalOutcome,
    profitPercent: profitPercentOf(totalIncome, totalOutcome),
  };
}

export function computeMonthlyData(
  summary: MetricsSummaryItem[],
): MonthlyDataPoint[] {
  return [...summary]
    .sort((a, b) => a.period.localeCompare(b.period))
    .map((item) => ({
      month: formatMonthYearLabel(item.period),
      income: item.income,
      outcome: item.outcome,
      profitPercent: profitPercentOf(item.income, item.outcome),
    }));
}

export function formatPeriodLabel(minDate: string, maxDate: string): string {
  const start = formatMonthYearLabel(minDate.slice(0, 7));
  const end = formatMonthYearLabel(maxDate.slice(0, 7));
  return start === end ? start : `${start} – ${end}`;
}

export function getLatestMonthRange(maxDate: string): DateRange {
  return { start_date: `${maxDate.slice(0, 7)}-01`, end_date: maxDate };
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function formatSignedCurrency(value: number): string {
  return `${value > 0 ? "+" : ""}${formatCurrency(value)}`;
}

export function formatSignedPercent(value: number): string {
  return `${value > 0 ? "+" : ""}${formatPercent(value)}`;
}
