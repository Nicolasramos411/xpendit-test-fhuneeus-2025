export interface Gasto {
  id: string;
  monto: number;
  moneda: string;
  fecha: string; // ISO string, e.g. "2025-10-20"
  categoria: string; // e.g. "food", "transport", "software"
}

export interface Empleado {
  id: string;
  nombre: string;
  apellido: string;
  cost_center: string; // e.g. "sales_team", "core_engineering"
}

export interface LimiteCategoria {
  aprobado_hasta: number;
  pendiente_hasta: number;
}

export interface ReglaCentroCosto {
  cost_center: string;
  categoria_prohibida: string;
}

export interface LimiteAntiguedad {
  pendiente_dias: number;
  rechazado_dias: number;
}

export interface Politica {
  moneda_base: string;
  limite_antiguedad: LimiteAntiguedad;
  limites_por_categoria: Record<string, LimiteCategoria>;
  reglas_centro_costo: ReglaCentroCosto[];
}

export type EstadoValidacion = "APROBADO" | "PENDIENTE" | "RECHAZADO";

export interface Alerta {
  codigo: string;
  mensaje: string;
}

export interface ResultadoValidacion {
  gasto_id: string;
  status: EstadoValidacion;
  alertas: Alerta[];
}

export interface RuleResult {
  status: EstadoValidacion;
  alerta?: Alerta;
}

// Injected dependency: converts an amount from one currency to the base currency
export type CurrencyConverter = (
  monto: number,
  moneda: string,
  monedaBase: string,
) => number;
