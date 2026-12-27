/** Filtros de fecha opcionales aceptados por endpoints confirmados en verification.md. */
export interface DateRangeFilter {
  /**
   * Límite inicial inclusivo para filtrar los datos.
   * Formato: fecha calendario ISO `YYYY-MM-DD`.
   * @see GET /api/metrics/alerts; GET /api/metrics/categories/top
   */
  start_date?: string;

  /**
   * Límite final inclusivo para filtrar los datos.
   * Formato: fecha calendario ISO `YYYY-MM-DD`.
   * @see GET /api/metrics/alerts; GET /api/metrics/categories/top
   */
  end_date?: string;
}

/** Parámetros confirmados de `GET /api/metrics/alerts`. */
export interface AlertsParams extends DateRangeFilter {
  /**
   * Ratio de aumento requerido para detectar una alerta.
   * Valores válidos confirmados: número mayor o igual que `0`; default `0.3`; OpenAPI no documenta máximo.
   * @see GET /api/metrics/alerts
   */
  threshold?: number;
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

// TODO: verification.md aún no confirma los parámetros de fecha del endpoint GET /api/metrics.
