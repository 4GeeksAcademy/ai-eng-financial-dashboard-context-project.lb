export type OperationType = 'income' | 'outcome'
export type Category = 'suppliers' | 'sales' | 'operational' | 'administrative' | 'others'
export type BusinessType = 'B2B' | 'B2C'
export type BusinessSegment = 'all' | BusinessType

// API payloads: mirror the Pydantic models in backend/app/routes.py (snake_case wire format).
export interface FinancialMovement {
  create_date: string // ISO date
  amount: number
  operation_type: OperationType
  category: Category
  business_type: BusinessType
}

export interface MetricsFacets {
  operation_types: OperationType[]
  business_types: BusinessType[]
  categories: Category[]
  min_date: string | null // ISO date; null when there are no movements
  max_date: string | null // ISO date; null when there are no movements
}

export interface MetricsSummaryItem {
  period: string // "YYYY-MM" when group_by=month
  income: number
  outcome: number
  net: number
}

export interface TopCategoryItem {
  category: Category
  operation_type: OperationType
  total_amount: number
}

export interface MetricsComparison {
  current_period: number
  previous_period: number
  delta_abs: number
  delta_pct: number | null
}

export interface MetricsAlert {
  period: string
  outcome_total: number
  baseline_average: number
  increase_ratio: number
}

export interface DateRange {
  start_date: string // ISO date
  end_date: string // ISO date
}

// UI models (camelCase).
export interface KPIMetrics {
  totalIncome: number
  totalOutcome: number
  profit: number
  profitPercent: number
}

export interface MonthlyDataPoint {
  month: string
  income: number
  outcome: number
  profitPercent: number
}
