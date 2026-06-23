# Análisis de Gastos Históricos

Fecha de análisis: 2026-06-20
Archivo: `gastos_historicos.csv`
Total de gastos procesados: **50**

---

## 1. Desglose por Estado

| Estado     | Cantidad | % del total |
|------------|----------|-------------|
| APROBADO   | 11       | 22%         |
| PENDIENTE  | 14       | 28%         |
| RECHAZADO  | 25       | 50%         |

La mitad de los gastos fueron **rechazados**. La causa principal es antigüedad: muchos registros del sistema antiguo tienen más de 60 días, lo que los rechaza automáticamente por política.

---

## 2. Anomalías Detectadas

### 2.1 Duplicados Exactos (7 grupos, ~18 gastos afectados)

Se detectaron gastos con **monto, moneda y fecha idénticos**:

| Clave (monto\|moneda\|fecha) | IDs duplicados              | Observación                            |
|------------------------------|-----------------------------|----------------------------------------|
| 90\|USD\|2026-06-08          | g_042, g_043, g_044         | Triple carga del mismo gasto (Bruno Soto) |
| 150\|USD\|2026-03-15         | g_037, g_039, g_047         | Tres empleados distintos o triple carga  |
| 50\|USD\|2026-06-03          | g_001, g_011                | Bruno Soto y Ana Reyes (distinto empleado) |
| 120\|USD\|2026-05-29         | g_002, g_012                | Bruno Soto y Ana Reyes                 |
| 120\|USD\|2026-03-15         | g_025, g_029                | Bruno Soto y Ana Reyes                 |
| 70\|USD\|2026-06-03          | g_036, g_041                | Bruno Soto y Eva Luna                  |
| 130\|EUR\|2026-04-24         | g_038, g_050                | Ambos de Carla Mora (doble carga exacta)|

**Ejemplo más claro:** `g_042`, `g_043` y `g_044` son tres entradas de $90 USD el 2026-06-08 del mismo empleado (Bruno Soto, sales_team) — carga triple del mismo gasto.

### 2.2 Montos Negativos

**No se encontraron** montos negativos en este lote.

---

## 3. Optimización de Llamadas a la API (Anti N+1)

### El problema N+1

Un enfoque naive llamaría a `fetchRates()` **por cada una de las 50 filas** del CSV = 50 requests HTTP.

### Solución implementada

El `ExchangeRateClient` usa un **caché en memoria con TTL de 1 hora**. El script de batch llama a `fetchRates()` una única vez antes del loop y reutiliza el mismo conversor para todas las filas:

```typescript
// Una sola llamada a la API para todo el batch
await client.fetchRates();
const convertir = client.getConverter();

for (const row of rows) {
  validarGasto(gasto, empleado, POLITICA, convertir); // sin I/O
}
```

**Resultado: 1 request HTTP para 50 gastos** en lugar de 50.

### Optimización adicional (si hubiera tasas históricas)

Si el plan de API incluyera tasas históricas (endpoint `/historical/YYYY-MM-DD.json`), se podría ir un paso más allá:

```
Fechas únicas en el CSV: 18 fechas distintas
→ 18 requests en lugar de 50 (reducción del 64%)
```

La estrategia sería agrupar los gastos por fecha, hacer un request por fecha única, y procesar cada grupo con las tasas correspondientes a ese día. La implementación actual ya está preparada para esto ya que el `CurrencyConverter` es inyectable por el engine.
