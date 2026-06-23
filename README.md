# Xpendit — Motor de Reglas de Gastos

Prototipo del motor de validación de gastos de Xpendit, construido en TypeScript/Node.js.

---

## Instalación

```bash
npm install
```

---

## Configuración

Copia el archivo de ejemplo y agrega tu API Key de [Open Exchange Rates](https://openexchangerates.org):

```bash
cp .env.example .env
```

Edita `.env`:

```
OPEN_EXCHANGE_APP_ID=tu_app_id_aqui
```

> La API Key solo es necesaria para la Parte 2 (demo) y la Parte 3 (analizador de lotes). Los tests unitarios de la Parte 1 no la requieren.

---

## Ejecutar los Tests Unitarios (Parte 1)

```bash
npm test
```

Corre 26 tests que cubren todas las reglas y estados (APROBADO, PENDIENTE, RECHAZADO).

---

## Ejecutar el Demo con Tasas Reales (Parte 2)

Requiere `.env` configurado.

```bash
npm run demo
```

Valida un gasto de ejemplo en CLP usando tasas de cambio reales de Open Exchange Rates.

---

## Ejecutar el Analizador de Lotes (Parte 3)

Requiere `.env` configurado.

```bash
npm run analizar
```

Procesa `gastos_historicos.csv`, aplica las reglas de política, detecta anomalías (duplicados, montos negativos) y muestra un resumen con el desglose por estado.

---

## Estructura del Proyecto

```
src/
  models/index.ts       # Tipos: Gasto, Empleado, Politica, CurrencyConverter
  rules/
    antiguedad.ts       # Regla 1: antigüedad del gasto
    limiteCategoria.ts  # Regla 2: límite de gasto por categoría
    centroCosto.ts      # Regla 3: categorías prohibidas por centro de costo
  engine.ts             # Orquestador de reglas y resolución de prioridad
  exchangeClient.ts     # Cliente de Open Exchange Rates con caché
  demo.ts               # Script de prueba manual (Parte 2)
  batchAnalyzer.ts      # Analizador de lotes CSV (Parte 3)
tests/
  engine.test.ts        # Tests unitarios de la Parte 1
gastos_historicos.csv   # Datos de entrada para la Parte 3
ANALISIS.md             # Hallazgos del análisis de lotes
```
