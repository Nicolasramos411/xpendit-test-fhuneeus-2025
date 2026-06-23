import {
  Gasto,
  Empleado,
  Politica,
  ResultadoValidacion,
  RuleResult,
  EstadoValidacion,
  Alerta,
  CurrencyConverter,
} from "./models";
import { reglAntiguedad } from "./rules/antiguedad";
import { reglaLimiteCategoria } from "./rules/limiteCategoria";
import { reglaCentroCosto } from "./rules/centroCosto";

// Mock converter: assumes all currencies equal 1:1 with base (override for tests or real use)
export const mockConverter: CurrencyConverter = (monto) => monto;

function resolveStatus(results: RuleResult[]): {
  status: EstadoValidacion;
  alertas: Alerta[];
} {
  const alertas: Alerta[] = results
    .filter((r) => r.alerta !== undefined)
    .map((r) => r.alerta!);

  if (results.some((r) => r.status === "RECHAZADO")) {
    return { status: "RECHAZADO", alertas };
  }

  if (results.some((r) => r.status === "PENDIENTE")) {
    return { status: "PENDIENTE", alertas };
  }

  if (results.some((r) => r.status === "APROBADO")) {
    return { status: "APROBADO", alertas: [] };
  }

  // No rules applied
  return { status: "PENDIENTE", alertas: [] };
}

export function validarGasto(
  gasto: Gasto,
  empleado: Empleado,
  politica: Politica,
  convertir: CurrencyConverter = mockConverter
): ResultadoValidacion {
  const results: RuleResult[] = [];

  results.push(reglAntiguedad(gasto, politica));

  const limiteResult = reglaLimiteCategoria(gasto, politica, convertir);
  if (limiteResult) results.push(limiteResult);

  const centroCostoResult = reglaCentroCosto(gasto, empleado, politica);
  if (centroCostoResult) results.push(centroCostoResult);

  const { status, alertas } = resolveStatus(results);

  return {
    gasto_id: gasto.id,
    status,
    alertas,
  };
}
