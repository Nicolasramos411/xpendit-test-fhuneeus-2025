import "dotenv/config";
import * as fs from "fs";
import * as path from "path";
import { createExchangeClientFromEnv } from "./exchangeClient";
import { validarGasto } from "./engine";
import { Gasto, Empleado, Politica, ResultadoValidacion, Alerta } from "./models";

// ─── Policy ─────────────────────────────────────────────────────────────────

const POLITICA: Politica = {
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

// ─── CSV Parsing ─────────────────────────────────────────────────────────────

interface CsvRow {
  gasto_id: string;
  empleado_id: string;
  empleado_nombre: string;
  empleado_apellido: string;
  empleado_cost_center: string;
  categoria: string;
  monto: number;
  moneda: string;
  fecha: string;
}

function parseCsv(filePath: string): CsvRow[] {
  const content = fs.readFileSync(filePath, "utf-8");
  const [headerLine, ...dataLines] = content.trim().split("\n");
  const headers = headerLine!.split(",");

  return dataLines.map((line) => {
    const values = line.split(",");
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h.trim()] = values[i]!.trim();
    });

    return {
      gasto_id: row["gasto_id"]!,
      empleado_id: row["empleado_id"]!,
      empleado_nombre: row["empleado_nombre"]!,
      empleado_apellido: row["empleado_apellido"]!,
      empleado_cost_center: row["empleado_cost_center"]!,
      categoria: row["categoria"]!,
      monto: parseFloat(row["monto"]!),
      moneda: row["moneda"]!,
      fecha: row["fecha"]!,
    };
  });
}

// ─── Anomaly Detection ───────────────────────────────────────────────────────

function detectNegativeAmount(row: CsvRow): Alerta | null {
  if (row.monto < 0) {
    return {
      codigo: "MONTO_NEGATIVO",
      mensaje: `Monto inválido: ${row.monto} ${row.moneda}.`,
    };
  }
  return null;
}

function buildDuplicateMap(rows: CsvRow[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const row of rows) {
    const key = `${row.monto}|${row.moneda}|${row.fecha}`;
    const group = map.get(key) ?? [];
    group.push(row.gasto_id);
    map.set(key, group);
  }
  return map;
}

// ─── Main ────────────────────────────────────────────────────────────────────

interface BatchResult {
  gasto_id: string;
  empleado_id: string;
  status: string;
  alertas: Alerta[];
}

interface BatchSummary {
  total: number;
  por_estado: Record<string, number>;
  anomalias: {
    duplicados: { ids: string[]; clave: string }[];
    montos_negativos: string[];
  };
}

async function main() {
  const csvPath = path.resolve(__dirname, "../gastos_historicos.csv");
  const rows = parseCsv(csvPath);

  // ── Optimization: fetch rates ONCE for the entire batch ──────────────────
  // Naive approach would call fetchRates() per row (N calls).
  // We fetch once and reuse the cached converter for all rows.
  const client = createExchangeClientFromEnv();
  await client.fetchRates();
  const convertir = client.getConverter();

  // ── Anomaly pre-pass ─────────────────────────────────────────────────────
  const duplicateMap = buildDuplicateMap(rows);

  // ── Validate each row ────────────────────────────────────────────────────
  const results: BatchResult[] = [];

  for (const row of rows) {
    const gasto: Gasto = {
      id: row.gasto_id,
      monto: row.monto,
      moneda: row.moneda,
      fecha: row.fecha,
      categoria: row.categoria,
    };

    const empleado: Empleado = {
      id: row.empleado_id,
      nombre: row.empleado_nombre,
      apellido: row.empleado_apellido,
      cost_center: row.empleado_cost_center,
    };

    const result: ResultadoValidacion = validarGasto(
      gasto,
      empleado,
      POLITICA,
      convertir
    );

    const extraAlertas: Alerta[] = [];

    // Negative amount anomaly
    const negAlerta = detectNegativeAmount(row);
    if (negAlerta) extraAlertas.push(negAlerta);

    // Duplicate anomaly
    const dupKey = `${row.monto}|${row.moneda}|${row.fecha}`;
    const dupGroup = duplicateMap.get(dupKey)!;
    if (dupGroup.length > 1) {
      const others = dupGroup.filter((id) => id !== row.gasto_id).join(", ");
      extraAlertas.push({
        codigo: "GASTO_DUPLICADO",
        mensaje: `Monto/moneda/fecha idénticos a: ${others}.`,
      });
    }

    results.push({
      gasto_id: result.gasto_id,
      empleado_id: row.empleado_id,
      status: result.status,
      alertas: [...result.alertas, ...extraAlertas],
    });
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  const porEstado: Record<string, number> = {
    APROBADO: 0,
    PENDIENTE: 0,
    RECHAZADO: 0,
  };
  for (const r of results) {
    porEstado[r.status] = (porEstado[r.status] ?? 0) + 1;
  }

  const duplicados = Array.from(duplicateMap.entries())
    .filter(([, ids]) => ids.length > 1)
    .map(([clave, ids]) => ({ clave, ids }));

  const montosNegativos = rows
    .filter((r) => r.monto < 0)
    .map((r) => r.gasto_id);

  const summary: BatchSummary = {
    total: rows.length,
    por_estado: porEstado,
    anomalias: {
      duplicados,
      montos_negativos: montosNegativos,
    },
  };

  // ── Output ────────────────────────────────────────────────────────────────
  console.log("=== RESULTADOS ===");
  console.log(JSON.stringify(results, null, 2));
  console.log("\n=== RESUMEN ===");
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
