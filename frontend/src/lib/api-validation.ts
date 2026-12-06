import {
  type BusinessType,
  type Category,
  type MetricsAlert,
  type MetricsComparison,
  type MetricsFacets,
  type MetricsSummaryItem,
  type OperationType,
  type TopCategoryItem,
} from "./financial-types";

// Runtime validation of API payloads at the boundary (see .agents/rules/api-contract.md §2).
// Hand-written instead of a schema library so no new npm dependency is needed.

export class ApiContractError extends Error {
  constructor(path: string, expected: string, received: unknown) {
    super(`Invalid API payload at ${path}: expected ${expected}, received ${describe(received)}`);
    this.name = "ApiContractError";
  }
}

export type Parser<T> = (value: unknown, path: string) => T;

function describe(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value === "string" ? JSON.stringify(value) : typeof value;
}

const number: Parser<number> = (value, path) => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new ApiContractError(path, "a finite number", value);
  }
  return value;
};

const string: Parser<string> = (value, path) => {
  if (typeof value !== "string") throw new ApiContractError(path, "a string", value);
  return value;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const isoDate: Parser<string> = (value, path) => {
  if (typeof value !== "string" || !ISO_DATE.test(value)) {
    throw new ApiContractError(path, "a YYYY-MM-DD date", value);
  }
  return value;
};

function nullable<T>(parser: Parser<T>): Parser<T | null> {
  return (value, path) => (value === null ? null : parser(value, path));
}

// Built from a Record so TypeScript fails if a union member is missing.
function oneOf<T extends string>(members: Record<T, true>): Parser<T> {
  const allowed = Object.keys(members) as T[];
  return (value, path) => {
    if (typeof value !== "string" || !allowed.includes(value as T)) {
      throw new ApiContractError(path, `one of ${allowed.join(", ")}`, value);
    }
    return value as T;
  };
}

function arrayOf<T>(parser: Parser<T>): Parser<T[]> {
  return (value, path) => {
    if (!Array.isArray(value)) throw new ApiContractError(path, "an array", value);
    return value.map((item, index) => parser(item, `${path}[${index}]`));
  };
}

function object<T>(shape: { [K in keyof T]: Parser<T[K]> }): Parser<T> {
  return (value, path) => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new ApiContractError(path, "an object", value);
    }
    const record = value as Record<string, unknown>;
    const result = {} as T;
    for (const key of Object.keys(shape) as (keyof T & string)[]) {
      result[key] = shape[key](record[key], `${path}.${key}`);
    }
    return result;
  };
}

const operationType = oneOf<OperationType>({ income: true, outcome: true });
const businessType = oneOf<BusinessType>({ B2B: true, B2C: true });
const category = oneOf<Category>({
  suppliers: true,
  sales: true,
  operational: true,
  administrative: true,
  others: true,
});

export const parseMetricsFacets = object<MetricsFacets>({
  operation_types: arrayOf(operationType),
  business_types: arrayOf(businessType),
  categories: arrayOf(category),
  min_date: nullable(isoDate),
  max_date: nullable(isoDate),
});

export const parseMetricsSummary = arrayOf(
  object<MetricsSummaryItem>({
    period: string,
    income: number,
    outcome: number,
    net: number,
  }),
);

export const parseTopCategories = arrayOf(
  object<TopCategoryItem>({
    category,
    operation_type: operationType,
    total_amount: number,
  }),
);

export const parseMetricsComparison = object<MetricsComparison>({
  current_period: number,
  previous_period: number,
  delta_abs: number,
  delta_pct: nullable(number),
});

export const parseMetricsAlerts = arrayOf(
  object<MetricsAlert>({
    period: string,
    outcome_total: number,
    baseline_average: number,
    increase_ratio: number,
  }),
);
