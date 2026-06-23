import { Gasto, Empleado, Politica, RuleResult } from "../models";

export function reglaCentroCosto(
  gasto: Gasto,
  empleado: Empleado,
  politica: Politica
): RuleResult | null {
  for (const regla of politica.reglas_centro_costo) {
    if (
      empleado.cost_center === regla.cost_center &&
      gasto.categoria === regla.categoria_prohibida
    ) {
      return {
        status: "RECHAZADO",
        alerta: {
          codigo: "POLITICA_CENTRO_COSTO",
          mensaje: `El C.C. '${empleado.cost_center}' no puede reportar '${gasto.categoria}'.`,
        },
      };
    }
  }

  // No rule matched — this rule does not apply
  return null;
}
