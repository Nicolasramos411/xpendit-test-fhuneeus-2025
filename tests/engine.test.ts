import { validarGasto, mockConverter } from "../src/engine";
import { Gasto, Empleado, Politica, CurrencyConverter } from "../src/models";

// ─── Helpers ────────────────────────────────────────────────────────────────

function isoHace(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  return d.toISOString().split("T")[0];
}

// ─── Fixtures ───────────────────────────────────────────────────────────────

const politica: Politica = {
  moneda_base: "USD",
  limite_antiguedad: {
    pendiente_dias: 30,
    rechazado_dias: 60,
  },
  limites_por_categoria: {
    food: { aprobado_hasta: 100, pendiente_hasta: 150 },
    transport: { aprobado_hasta: 200, pendiente_hasta: 200 },
  },
  reglas_centro_costo: [
    { cost_center: "core_engineering", categoria_prohibida: "food" },
  ],
};

const empleadoSales: Empleado = {
  id: "e_1",
  nombre: "Ana",
  apellido: "Lopez",
  cost_center: "sales_team",
};

const empleadoEng: Empleado = {
  id: "e_2",
  nombre: "Pedro",
  apellido: "Ríos",
  cost_center: "core_engineering",
};

function gastoFood(id: string, monto: number, diasAtras = 0): Gasto {
  return { id, monto, moneda: "USD", fecha: isoHace(diasAtras), categoria: "food" };
}

function gastoTransport(id: string, monto: number, diasAtras = 0): Gasto {
  return { id, monto, moneda: "USD", fecha: isoHace(diasAtras), categoria: "transport" };
}

function gastoSoftware(id: string, monto: number, diasAtras = 0): Gasto {
  return { id, monto, moneda: "USD", fecha: isoHace(diasAtras), categoria: "software" };
}

// ─── Regla 1: Antigüedad ────────────────────────────────────────────────────

describe("Regla 1 – Antigüedad", () => {
  test("0 días → APROBADO", () => {
    const result = validarGasto(gastoFood("g_1", 50, 0), empleadoSales, politica);
    expect(result.status).toBe("APROBADO");
  });

  test("30 días → APROBADO (boundary)", () => {
    const result = validarGasto(gastoFood("g_2", 50, 30), empleadoSales, politica);
    expect(result.status).toBe("APROBADO");
  });

  test("31 días → PENDIENTE", () => {
    const result = validarGasto(gastoFood("g_3", 50, 31), empleadoSales, politica);
    expect(result.status).toBe("PENDIENTE");
    expect(result.alertas.some((a) => a.codigo === "LIMITE_ANTIGUEDAD")).toBe(true);
  });

  test("60 días → PENDIENTE (boundary)", () => {
    const result = validarGasto(gastoFood("g_4", 50, 60), empleadoSales, politica);
    expect(result.status).toBe("PENDIENTE");
  });

  test("61 días → RECHAZADO", () => {
    const result = validarGasto(gastoFood("g_5", 50, 61), empleadoSales, politica);
    expect(result.status).toBe("RECHAZADO");
    expect(result.alertas.some((a) => a.codigo === "LIMITE_ANTIGUEDAD")).toBe(true);
  });

  test("fecha futura (días < 0) → PENDIENTE con alerta FECHA_FUTURA", () => {
    const gasto: Gasto = {
      id: "g_6",
      monto: 50,
      moneda: "USD",
      fecha: isoHace(-5), // 5 days in the future
      categoria: "food",
    };
    const result = validarGasto(gasto, empleadoSales, politica);
    expect(result.status).toBe("PENDIENTE");
    expect(result.alertas.some((a) => a.codigo === "FECHA_FUTURA")).toBe(true);
  });

  test("gasto_id incluido en resultado", () => {
    const result = validarGasto(gastoFood("g_id_check", 50, 0), empleadoSales, politica);
    expect(result.gasto_id).toBe("g_id_check");
  });
});

// ─── Regla 2: Límite por categoría (food) ───────────────────────────────────

describe("Regla 2 – Límite categoría 'food'", () => {
  test("$100 USD → APROBADO (en el límite)", () => {
    const result = validarGasto(gastoFood("g_10", 100, 0), empleadoSales, politica);
    expect(result.status).toBe("APROBADO");
  });

  test("$99 USD → APROBADO", () => {
    const result = validarGasto(gastoFood("g_11", 99, 0), empleadoSales, politica);
    expect(result.status).toBe("APROBADO");
  });

  test("$101 USD → PENDIENTE", () => {
    const result = validarGasto(gastoFood("g_12", 101, 0), empleadoSales, politica);
    expect(result.status).toBe("PENDIENTE");
    expect(result.alertas.some((a) => a.codigo === "LIMITE_CATEGORIA")).toBe(true);
  });

  test("$150 USD → PENDIENTE (en el límite superior)", () => {
    const result = validarGasto(gastoFood("g_13", 150, 0), empleadoSales, politica);
    expect(result.status).toBe("PENDIENTE");
  });

  test("$151 USD → RECHAZADO", () => {
    const result = validarGasto(gastoFood("g_14", 151, 0), empleadoSales, politica);
    expect(result.status).toBe("RECHAZADO");
    expect(result.alertas.some((a) => a.codigo === "LIMITE_CATEGORIA")).toBe(true);
  });
});

// ─── Regla 2: Límite por categoría (transport) ──────────────────────────────

describe("Regla 2 – Límite categoría 'transport'", () => {
  test("$200 USD → APROBADO (en el límite)", () => {
    const result = validarGasto(gastoTransport("g_20", 200, 0), empleadoSales, politica);
    expect(result.status).toBe("APROBADO");
  });

  test("$201 USD → RECHAZADO (aprobado_hasta === pendiente_hasta)", () => {
    const result = validarGasto(gastoTransport("g_21", 201, 0), empleadoSales, politica);
    expect(result.status).toBe("RECHAZADO");
  });
});

// ─── Regla 2: Categoría sin límite definido ──────────────────────────────────

describe("Regla 2 – Categoría sin límite definido", () => {
  test("'software' sin límite → no aplica regla de categoría → APROBADO por antigüedad", () => {
    const result = validarGasto(gastoSoftware("g_30", 9999, 0), empleadoSales, politica);
    expect(result.status).toBe("APROBADO");
    expect(result.alertas).toHaveLength(0);
  });
});

// ─── Regla 3: Centro de costo ────────────────────────────────────────────────

describe("Regla 3 – Centro de costo", () => {
  test("core_engineering + food → RECHAZADO", () => {
    const result = validarGasto(gastoFood("g_40", 10, 0), empleadoEng, politica);
    expect(result.status).toBe("RECHAZADO");
    expect(result.alertas.some((a) => a.codigo === "POLITICA_CENTRO_COSTO")).toBe(true);
  });

  test("sales_team + food → no aplica regla de centro de costo", () => {
    const result = validarGasto(gastoFood("g_41", 10, 0), empleadoSales, politica);
    expect(result.status).toBe("APROBADO");
  });

  test("core_engineering + transport → no aplica regla de centro de costo", () => {
    const result = validarGasto(gastoTransport("g_42", 50, 0), empleadoEng, politica);
    expect(result.status).toBe("APROBADO");
  });
});

// ─── Resolución de prioridad ─────────────────────────────────────────────────

describe("Resolución de prioridad", () => {
  test("RECHAZADO gana sobre PENDIENTE (antigüedad RECHAZADO + categoría PENDIENTE)", () => {
    // 61 días → RECHAZADO por antigüedad; $120 food → PENDIENTE por categoría
    const result = validarGasto(gastoFood("g_50", 120, 61), empleadoSales, politica);
    expect(result.status).toBe("RECHAZADO");
  });

  test("RECHAZADO gana sobre APROBADO", () => {
    // antigüedad OK ($10 food hoy) but core_engineering → RECHAZADO
    const result = validarGasto(gastoFood("g_51", 10, 0), empleadoEng, politica);
    expect(result.status).toBe("RECHAZADO");
  });

  test("Múltiples alertas acumuladas cuando hay RECHAZADO", () => {
    // 61 días (RECHAZADO) + $200 food (RECHAZADO) + core_engineering food (RECHAZADO)
    const result = validarGasto(gastoFood("g_52", 200, 61), empleadoEng, politica);
    expect(result.status).toBe("RECHAZADO");
    expect(result.alertas.length).toBeGreaterThanOrEqual(2);
  });

  test("PENDIENTE gana sobre APROBADO", () => {
    // 31 días → PENDIENTE; $50 food → APROBADO
    const result = validarGasto(gastoFood("g_53", 50, 31), empleadoSales, politica);
    expect(result.status).toBe("PENDIENTE");
  });

  test("Categoría sin límite y antigüedad OK → APROBADO", () => {
    const result = validarGasto(gastoSoftware("g_54", 5000, 5), empleadoSales, politica);
    expect(result.status).toBe("APROBADO");
    expect(result.alertas).toHaveLength(0);
  });
});

// ─── Conversión de moneda (inyección de dependencia) ─────────────────────────

describe("Conversión de moneda", () => {
  // Mock: 1 EUR = 1.1 USD
  const eurToUsd: CurrencyConverter = (monto, moneda, base) => {
    if (moneda === "EUR" && base === "USD") return monto * 1.1;
    return monto;
  };

  test("$95 EUR → $104.5 USD → PENDIENTE (supera 100 USD)", () => {
    const gasto: Gasto = {
      id: "g_60",
      monto: 95,
      moneda: "EUR",
      fecha: isoHace(0),
      categoria: "food",
    };
    const result = validarGasto(gasto, empleadoSales, politica, eurToUsd);
    expect(result.status).toBe("PENDIENTE");
  });

  test("$90 EUR → $99 USD → APROBADO", () => {
    const gasto: Gasto = {
      id: "g_61",
      monto: 90,
      moneda: "EUR",
      fecha: isoHace(0),
      categoria: "food",
    };
    const result = validarGasto(gasto, empleadoSales, politica, eurToUsd);
    expect(result.status).toBe("APROBADO");
  });

  test("mockConverter devuelve el monto sin conversión", () => {
    expect(mockConverter(200, "CLP", "USD")).toBe(200);
  });
});
