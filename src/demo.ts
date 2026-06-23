import "dotenv/config";
import { createExchangeClientFromEnv } from "./exchangeClient";
import { validarGasto } from "./engine";
import { Gasto, Empleado, Politica } from "./models";

const politica: Politica = {
  moneda_base: "USD",
  limite_antiguedad: { pendiente_dias: 30, rechazado_dias: 60 },
  limites_por_categoria: {
    food: { aprobado_hasta: 100, pendiente_hasta: 150 },
    transport: { aprobado_hasta: 200, pendiente_hasta: 200 },
  },
  reglas_centro_costo: [
    { cost_center: "core_engineering", categoria_prohibida: "food" },
  ],
};

const empleado: Empleado = {
  id: "e_1",
  nombre: "Ana",
  apellido: "Lopez",
  cost_center: "sales_team",
};

// A food expense in CLP — will be converted to USD using real rates
const gasto: Gasto = {
  id: "g_demo",
  monto: 90000, // CLP
  moneda: "CLP",
  fecha: new Date().toISOString().split("T")[0]!,
  categoria: "food",
};

async function main() {
  const client = createExchangeClientFromEnv();
  await client.fetchRates();
  const convertir = client.getConverter();

  const result = validarGasto(gasto, empleado, politica, convertir);
  console.log(JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
