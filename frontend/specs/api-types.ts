/** Respuesta de `GET /api/metrics/facets`. */
export interface FacetsResponse {
  /**
   * Tipos de operación disponibles en los movimientos.
   * Valores válidos: `income`, `outcome`.
   * @see GET /api/metrics/facets
   */
  operation_types: ("income" | "outcome")[];

  /**
   * Líneas de negocio disponibles.
   * Valores válidos: `B2B`, `B2C`.
   * @see GET /api/metrics/facets
   */
  business_types: ("B2B" | "B2C")[];

  /**
   * Categorías disponibles para los movimientos.
   * Valores válidos: `suppliers`, `sales`, `operational`, `administrative`, `others`.
   * @see GET /api/metrics/facets
   */
  categories: ("suppliers" | "sales" | "operational" | "administrative" | "others")[];

  /**
   * Catálogo de categorías disponible por línea de negocio.
    * Requiere extender el endpoint actual `/api/metrics/facets`, que hoy solo entrega `categories` global.
   * Valores de clave: `B2B`, `B2C`; valores de categoría como `categories`.
    * Cada grupo puede tener lista vacía; las categorías son las presentes en todo el dataset, no dependen del filtro de fechas.
   * @see GET /api/metrics/facets (contrato objetivo; backend pendiente de implementar)
   */
  categories_by_business_type: Record<"B2B" | "B2C", ("suppliers" | "sales" | "operational" | "administrative" | "others")[]>;

  /**
   * Fecha mínima presente en el dataset.
   * Valores válidos: fecha calendario ISO `YYYY-MM-DD` o `null`.
   * @see GET /api/metrics/facets
   */
  min_date: string | null;

  /**
   * Fecha máxima presente en el dataset.
   * Valores válidos: fecha calendario ISO `YYYY-MM-DD` o `null`.
   * @see GET /api/metrics/facets
   */
  max_date: string | null;
}

/** Una alerta de gasto devuelta por `GET /api/metrics/alerts`. */
export interface AlertEntry {
  /**
   * Período agregado al que corresponde la alerta.
   * Valores válidos observados: `2026-03`; OpenAPI no define formato ni enum.
   * @see GET /api/metrics/alerts
   */
  period: string;

  /**
   * Gasto total observado durante el período.
   * Valores válidos: número; OpenAPI no especifica un rango.
   * @see GET /api/metrics/alerts
   */
  outcome_total: number;

  /**
   * Media de gasto de referencia de los períodos anteriores.
   * Valores válidos: número; OpenAPI no especifica un rango.
   * @see GET /api/metrics/alerts
   */
  baseline_average: number;

  /**
   * Incremento relativo del gasto frente a la referencia.
   * Valores válidos observados: `0.4685`, `0.335`, `0.3118`; OpenAPI no especifica un rango.
   * @see GET /api/metrics/alerts
   */
  increase_ratio: number;
}

/** Lista de alertas devuelta por `GET /api/metrics/alerts`. */
export interface AlertsResponse extends Array<AlertEntry> {}

/** Una categoría ordenada devuelta por `GET /api/metrics/categories/top`. */
export interface CategoryEntry {
  /**
   * Nombre de la categoría.
   * Valores válidos: `suppliers`, `sales`, `operational`, `administrative`, `others`.
   * @see GET /api/metrics/categories/top
   */
  category: "suppliers" | "sales" | "operational" | "administrative" | "others";

  /**
   * Tipo de operación asociado a la categoría.
   * Valores válidos: `income`, `outcome`.
   * @see GET /api/metrics/categories/top
   */
  operation_type: "income" | "outcome";

  /**
   * Importe total agregado de la categoría.
   * Valores válidos: número; OpenAPI no especifica un rango.
   * @see GET /api/metrics/categories/top
   */
  total_amount: number;
}

/** Lista de categorías principales devuelta por `GET /api/metrics/categories/top`. */
export interface TopCategoriesResponse extends Array<CategoryEntry> {}
