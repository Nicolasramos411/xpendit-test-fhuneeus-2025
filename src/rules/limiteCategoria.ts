import { Gasto, Politica, RuleResult, CurrencyConverter } from "../models";

export function reglaLimiteCategoria(
  gasto: Gasto,
  politica: Politica,
  convertir: CurrencyConverter
): RuleResult | null {
  const limite = politica.limites_por_categoria[gasto.categoria];

  // Rule does not apply if no limit is defined for this category
  if (!limite) return null;

  const montoBase = convertir(gasto.monto, gasto.moneda, politica.moneda_base);

  if (montoBase > limite.pendiente_hasta) {
    return {
      status: "RECHAZADO",
      alerta: {
        codigo: "LIMITE_CATEGORIA",
        mensaje: `Gasto de ${montoBase.toFixed(2)} ${politica.moneda_base} en '${gasto.categoria}' excede el límite de ${limite.pendiente_hasta} ${politica.moneda_base}.`,
      },
    };
  }

  if (montoBase > limite.aprobado_hasta) {
    return {
      status: "PENDIENTE",
      alerta: {
        codigo: "LIMITE_CATEGORIA",
        mensaje: `Gasto de ${montoBase.toFixed(2)} ${politica.moneda_base} en '${gasto.categoria}' requiere revisión (límite aprobado: ${limite.aprobado_hasta} ${politica.moneda_base}).`,
      },
    };
  }

  return { status: "APROBADO" };
}
