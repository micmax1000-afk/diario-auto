import type { Station, StationFuel } from "./fuelStations";

/** Calo minimo (euro per litro/kg) per avvisare: sotto è rumore. */
export const PRICE_DROP_THRESHOLD = 0.03;

export interface CheapestStation {
  brand: string;
  price: number;
  km: number;
}

/** Distributore più economico entro il raggio, prezzo self o servito. */
export function cheapestWithin(stations: Station[], fuel: StationFuel, radiusKm = 10): CheapestStation | null {
  let best: CheapestStation | null = null;
  for (const s of stations) {
    if (s.km > radiusKm) continue;
    const p = s.prices[fuel];
    const price = p ? Math.min(p.self ?? Infinity, p.served ?? Infinity) : Infinity;
    if (!Number.isFinite(price)) continue;
    if (!best || price < best.price) best = { brand: s.brand, price, km: s.km };
  }
  return best;
}

/** Vero se il prezzo più basso è sceso di almeno la soglia rispetto all'ultimo controllo. */
export function isPriceDrop(previous: number | null, current: number, threshold = PRICE_DROP_THRESHOLD): boolean {
  return previous !== null && previous - current >= threshold - 1e-9;
}
