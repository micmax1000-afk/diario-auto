import type { FuelEntry, FuelType, FuelSource } from "../types";
import { isBifuel, kmDrivenInMonth, mainFuelSource } from "./calculations";

export interface DatedValue {
  date: string;
  value: number;
  distanceKm?: number;
}

export interface ConsumptionChartRow {
  t: number;
  date: string;
  measured?: number;
  estimated?: number;
}

/**
 * Righe del grafico consumo: punti misurati pieno-pieno e, se c'è, un punto
 * stimato finale collegato con tratto tratteggiato all'ultimo misurato.
 * La stima resta in una serie separata, mai mescolata alla media.
 */
export function consumptionChartRows(
  measured: DatedValue[],
  estimate: DatedValue | null,
): { rows: ConsumptionChartRow[]; average: number | null; last: number | null } {
  const sorted = [...measured]
    .filter((p) => Number.isFinite(p.value) && p.value > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const rows: ConsumptionChartRow[] = sorted.map((p) => ({
    t: new Date(p.date).getTime(),
    date: p.date,
    measured: Math.round(p.value * 100) / 100,
  }));
  if (estimate && Number.isFinite(estimate.value) && estimate.value > 0) {
    const lastMeasured = rows[rows.length - 1];
    if (lastMeasured) lastMeasured.estimated = lastMeasured.measured;
    rows.push({
      t: new Date(estimate.date).getTime(),
      date: estimate.date,
      estimated: Math.round(estimate.value * 100) / 100,
    });
  }
  const totalDistance = sorted.reduce((sum, p) => sum + (p.distanceKm ?? 0), 0);
  const average =
    sorted.length === 0
      ? null
      : totalDistance > 0
        ? sorted.reduce((sum, p) => sum + p.value * (p.distanceKm ?? 0), 0) / totalDistance
        : sorted.reduce((sum, p) => sum + p.value, 0) / sorted.length;
  return { rows, average, last: sorted[sorted.length - 1]?.value ?? null };
}

export interface OpenSegmentEstimate {
  per100: number;
  date: string;
  quantity: number;
  distanceKm: number;
}

/**
 * Stima dichiarata del tratto aperto dopo l'ultimo pieno: carburante dei
 * parziali successivi diviso i km fino all'ultimo parziale. Serve solo per
 * il punto tratteggiato del grafico; non sostituisce il consumo misurato.
 */
export function openSegmentEstimate(
  entries: FuelEntry[],
  vehicle: { fuelType?: FuelType; secondFuel?: FuelSource } | undefined,
): OpenSegmentEstimate | null {
  if (isBifuel(vehicle)) return null;
  const source = mainFuelSource(vehicle?.fuelType);
  const sorted = [...entries]
    .filter((e) => e.km >= 0 && e.liters > 0 && (!source || e.source === source))
    .sort((a, b) => a.km - b.km);
  let lastFull: FuelEntry | null = null;
  let quantity = 0;
  let lastPartial: FuelEntry | null = null;
  for (const entry of sorted) {
    if (entry.missedBefore) {
      lastFull = entry.fullTank ? entry : null;
      quantity = 0;
      lastPartial = null;
      continue;
    }
    if (entry.fullTank) {
      lastFull = entry;
      quantity = 0;
      lastPartial = null;
      continue;
    }
    if (!lastFull) continue;
    quantity += entry.liters;
    lastPartial = entry;
  }
  if (!lastFull || !lastPartial) return null;
  const distanceKm = lastPartial.km - lastFull.km;
  if (distanceKm < 100 || quantity <= 0) return null;
  return { per100: (quantity / distanceKm) * 100, date: lastPartial.date, quantity, distanceKm };
}

function monthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}

/** Ultimi N mesi (chiavi AAAA-MM) fino al mese indicato compreso. */
export function monthKeysEnding(end: Date, count: number): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(end.getFullYear(), end.getMonth() - i, 1);
    keys.push(monthKey(d.getFullYear(), d.getMonth()));
  }
  return keys;
}

/** Mesi di un anno; per l'anno corrente solo fino al mese in corso. */
export function monthKeysForYear(year: number, now = new Date()): string[] {
  const lastMonth = year === now.getFullYear() ? now.getMonth() : 11;
  return Array.from({ length: lastMonth + 1 }, (_, m) => monthKey(year, m));
}

export interface MonthlyKmRow {
  month: string;
  km: number | null;
}

/** Km percorsi per mese dalle letture reali; media solo dei mesi con dati. */
export function monthlyKmSeries(
  readings: { date: string; km: number }[],
  months: string[],
): { rows: MonthlyKmRow[]; average: number | null; last: MonthlyKmRow | null } {
  const rows = months.map((month) => ({ month, km: kmDrivenInMonth(readings, month) }));
  const known = rows.filter((r): r is { month: string; km: number } => r.km !== null && r.km > 0);
  const average = known.length ? known.reduce((sum, r) => sum + r.km, 0) / known.length : null;
  return { rows, average, last: known[known.length - 1] ?? null };
}

export interface CumulativeCostRow {
  key: string;
  /** Mese (AAAA-MM) o anno (AAAA) se lo storico è molto lungo. */
  period: string;
  monthly: number;
  total: number;
}

/**
 * Spesa cumulativa mese per mese, mesi senza spese inclusi così la linea è
 * continua. Oltre 60 mesi aggrega per anno: il grafico resta leggibile.
 */
export function cumulativeCostSeries(items: { date: string; value: number }[]): CumulativeCostRow[] {
  const valid = items.filter((i) => Number.isFinite(i.value) && i.value !== 0 && /^\d{4}-\d{2}/.test(i.date));
  if (valid.length === 0) return [];
  const byMonth = new Map<string, number>();
  for (const item of valid) {
    const key = item.date.slice(0, 7);
    byMonth.set(key, (byMonth.get(key) ?? 0) + item.value);
  }
  const keys = [...byMonth.keys()].sort();
  const [startYear, startMonth] = keys[0].split("-").map(Number);
  const [endYear, endMonth] = keys[keys.length - 1].split("-").map(Number);
  const monthCount = (endYear - startYear) * 12 + (endMonth - startMonth) + 1;

  const periods: { period: string; monthly: number }[] = [];
  if (monthCount > 60) {
    const byYear = new Map<string, number>();
    for (const [key, value] of byMonth) byYear.set(key.slice(0, 4), (byYear.get(key.slice(0, 4)) ?? 0) + value);
    for (let year = startYear; year <= endYear; year++) {
      periods.push({ period: String(year), monthly: byYear.get(String(year)) ?? 0 });
    }
  } else {
    for (let i = 0; i < monthCount; i++) {
      const d = new Date(startYear, startMonth - 1 + i, 1);
      const key = monthKey(d.getFullYear(), d.getMonth());
      periods.push({ period: key, monthly: byMonth.get(key) ?? 0 });
    }
  }

  let total = 0;
  return periods.map((p) => {
    total += p.monthly;
    return {
      key: p.period,
      period: p.period,
      monthly: Math.round(p.monthly * 100) / 100,
      total: Math.round(total * 100) / 100,
    };
  });
}
