/** Filtros de fecha aceptados por endpoints con rango opcional. */
export interface DateRangeFilter {
  /**
   * Límite inicial inclusivo para filtrar los datos.
   * Formato: fecha calendario ISO `YYYY-MM-DD`.
    * Aceptado por GET /api/metrics, /api/metrics/summary, /api/metrics/alerts y /api/metrics/categories/top.
    * @see GET /api/metrics; GET /api/metrics/summary; GET /api/metrics/alerts; GET /api/metrics/categories/top
   */
  start_date?: string;

  /**
   * Límite final inclusivo para filtrar los datos.
   * Formato: fecha calendario ISO `YYYY-MM-DD`.
    * Aceptado por GET /api/metrics, /api/metrics/summary, /api/metrics/alerts y /api/metrics/categories/top.
    * @see GET /api/metrics; GET /api/metrics/summary; GET /api/metrics/alerts; GET /api/metrics/categories/top
   */
  end_date?: string;
}

/** Parámetros confirmados de `GET /api/metrics/alerts`. */
export interface AlertsParams extends DateRangeFilter {
  /**
   * Ratio de aumento requerido para detectar una alerta.
  * Contrato requerido por PM: número entre `0.01` y `1.0`, inclusive; default `0.3`.
  * El backend/OpenAPI actual solo aplica mínimo `0` y carece de máximo; debe alinearse.
   * @see GET /api/metrics/alerts
   */
  threshold?: number;

  /** La UI de alertas fija agrupación mensual; el backend acepta también day/week. */
  group_by?: "month";

  /** Línea de negocio; valores `B2B`, `B2C` o omitido para todos. */
  business_type?: "B2B" | "B2C";
}

/** Parámetros de `GET /api/metrics/summary`. */
export interface MetricsSummaryParams extends DateRangeFilter {
  /** Granularidad temporal; valores `day`, `week`, `month`; default `month`. */
  group_by?: "day" | "week" | "month";
  /** Tipo de operación opcional. */
  operation_type?: "income" | "outcome";
  /** Categoría opcional. */
  category?: "suppliers" | "sales" | "operational" | "administrative" | "others";
  /** Línea de negocio opcional. */
  business_type?: "B2B" | "B2C";
}

/** Parámetros objetivo de `GET /api/metrics/comparison`; el backend actual aún exige ambos extremos. */
export interface MetricsComparisonParams {
  /** Fecha inicial inclusiva `YYYY-MM-DD`, opcional para permitir rango parcial. */
  start_date?: string;
  /** Fecha final inclusiva `YYYY-MM-DD`, opcional para permitir rango parcial. */
  end_date?: string;
  /** Línea de negocio opcional. */
  business_type?: "B2B" | "B2C";
}

/** Parámetros confirmados de `GET /api/metrics/categories/top`. */
export interface TopCategoriesParams extends DateRangeFilter {
  /**
   * Tipo de operación cuyas categorías se ordenan.
   * Valores válidos: `income`, `outcome`; default `outcome`.
   * @see GET /api/metrics/categories/top
   */
  operation_type?: "income" | "outcome";

  /**
   * Cantidad máxima de categorías a devolver.
   * Valores válidos: enteros entre `1` y `20`; default `5`.
   * @see GET /api/metrics/categories/top
   */
  limit?: number;

  /**
   * Línea de negocio usada para filtrar los resultados.
   * Valores válidos: `B2B`, `B2C`.
   * @see GET /api/metrics/categories/top
   */
  business_type?: "B2B" | "B2C";
}

