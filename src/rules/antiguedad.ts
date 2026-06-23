import { Gasto, Politica, RuleResult } from "../models";

export function reglAntiguedad(gasto: Gasto, politica: Politica): RuleResult {
  const [year, month, day] = gasto.fecha.split("-").map(Number);
  const fechaGasto = new Date(year!, month! - 1, day!);
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  fechaGasto.setHours(0, 0, 0, 0);

  const diffMs = hoy.getTime() - fechaGasto.getTime();
  const dias = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  const { pendiente_dias, rechazado_dias } = politica.limite_antiguedad;

  if (dias < 0) {
    return {
      status: "PENDIENTE",
      alerta: {
        codigo: "FECHA_FUTURA",
        mensaje: `La fecha del gasto (${gasto.fecha}) es futura. Requiere revisión.`,
      },
    };
  }

  if (dias > rechazado_dias) {
    return {
      status: "RECHAZADO",
      alerta: {
        codigo: "LIMITE_ANTIGUEDAD",
        mensaje: `Gasto tiene ${dias} días de antigüedad. Supera el límite de ${rechazado_dias} días.`,
      },
    };
  }

  if (dias > pendiente_dias) {
    return {
      status: "PENDIENTE",
      alerta: {
        codigo: "LIMITE_ANTIGUEDAD",
        mensaje: `Gasto excede los ${pendiente_dias} días. Requiere revisión.`,
      },
    };
  }

  return { status: "APROBADO" };
}
