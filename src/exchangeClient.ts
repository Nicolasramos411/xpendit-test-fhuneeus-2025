import { CurrencyConverter } from "./models";

const API_BASE = "https://openexchangerates.org/api/latest.json";
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

interface OpenExchangeResponse {
  base: string;
  rates: Record<string, number>;
  error?: boolean;
  message?: string;
}

export class ExchangeRateClient {
  private rates: Record<string, number> | null = null;
  private lastFetchAt: number = 0;

  constructor(private readonly appId: string) {
    if (!appId) {
      throw new Error(
        "ExchangeRateClient: OPEN_EXCHANGE_APP_ID is missing. " +
          "Set it in your .env file."
      );
    }
  }

  private isCacheStale(): boolean {
    return Date.now() - this.lastFetchAt > CACHE_TTL_MS;
  }

  async fetchRates(): Promise<void> {
    if (this.rates && !this.isCacheStale()) return;

    const url = `${API_BASE}?app_id=${this.appId}&base=USD`;
    const res = await fetch(url);

    if (!res.ok) {
      throw new Error(
        `ExchangeRateClient: HTTP ${res.status} from Open Exchange Rates.`
      );
    }

    const data = (await res.json()) as OpenExchangeResponse;

    if (data.error) {
      throw new Error(
        `ExchangeRateClient: API error — ${data.message ?? "unknown error"}`
      );
    }

    this.rates = data.rates;
    this.lastFetchAt = Date.now();
  }

  // Returns a sync CurrencyConverter backed by the cached rates.
  // Call fetchRates() first to warm the cache.
  getConverter(): CurrencyConverter {
    if (!this.rates) {
      throw new Error(
        "ExchangeRateClient: rates not loaded. Call fetchRates() first."
      );
    }

    const rates = this.rates;

    return (monto: number, moneda: string, monedaBase: string): number => {
      if (moneda === monedaBase) return monto;

      // Free tier always returns rates relative to USD.
      // To convert moneda → monedaBase:
      //   monedaBase/USD rate ÷ moneda/USD rate × monto
      const monedaRate = rates[moneda];
      const baseRate = rates[monedaBase];

      if (monedaRate === undefined) {
        throw new Error(`ExchangeRateClient: unknown currency '${moneda}'.`);
      }
      if (baseRate === undefined) {
        throw new Error(
          `ExchangeRateClient: unknown base currency '${monedaBase}'.`
        );
      }

      return (monto / monedaRate) * baseRate;
    };
  }
}

// Convenience factory — reads app_id from env automatically.
export function createExchangeClientFromEnv(): ExchangeRateClient {
  const appId = process.env["OPEN_EXCHANGE_APP_ID"];
  if (!appId) {
    throw new Error(
      "OPEN_EXCHANGE_APP_ID environment variable is not set. " +
        "Copy .env.example to .env and add your key."
    );
  }
  return new ExchangeRateClient(appId);
}
