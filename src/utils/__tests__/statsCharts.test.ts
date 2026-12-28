import { describe, expect, it } from "vitest";
import type { FuelEntry } from "../../types";
import {
  consumptionChartRows,
  cumulativeCostSeries,
  monthKeysEnding,
  monthKeysForYear,
  monthlyKmSeries,
  openSegmentEstimate,
} from "../statsCharts";

function fuel(km: number, liters: number, fullTank: boolean, date = "2026-12-01", missedBefore = false): FuelEntry {
  return {
    id: `${km}-${liters}-${fullTank}`,
    vehicleId: "v1",
    date,
    km,
    liters,
    totalCost: liters * 1.8,
    source: "benzina",
    fullTank,
    missedBefore,
  };
}

describe("grafici statistiche", () => {
  it("consumo: media pesata sui km e stima in serie separata tratteggiata", () => {
    const { rows, average, last } = consumptionChartRows(
      [
        { date: "2026-10-01", value: 8, distanceKm: 500 },
        { date: "2026-11-01", value: 6, distanceKm: 1000 },
      ],
      { date: "2026-12-01", value: 7 },
    );
    expect(average).toBeCloseTo(6.67, 2);
    expect(last).toBe(6);
    expect(rows).toHaveLength(3);
    expect(rows[1].estimated).toBe(6); // aggancio del tratteggio all'ultimo misurato
    expect(rows[2]).toMatchObject({ estimated: 7 });
    expect(rows[2].measured).toBeUndefined();
  });

  it("consumo: senza misurati resta solo il punto stimato, senza dati niente", () => {
    expect(consumptionChartRows([], { date: "2026-12-01", value: 7 }).rows).toHaveLength(1);
    expect(consumptionChartRows([], null)).toEqual({ rows: [], average: null, last: null });
  });

  it("stima tratto aperto: parziali dopo l'ultimo pieno, mai bifuel o tratti corti", () => {
    const entries = [fuel(10000, 40, true), fuel(10500, 40, true), fuel(10750, 10, false), fuel(11000, 10, false, "2026-12-20")];
    const estimate = openSegmentEstimate(entries, { fuelType: "benzina" });
    expect(estimate).toMatchObject({ per100: 4, date: "2026-12-20", distanceKm: 500 });
    expect(openSegmentEstimate(entries, { fuelType: "benzina", secondFuel: "gpl" })).toBeNull();
    expect(openSegmentEstimate([fuel(10000, 40, true), fuel(10050, 5, false)], { fuelType: "benzina" })).toBeNull();
    expect(openSegmentEstimate([fuel(10000, 40, true), fuel(10500, 40, true)], { fuelType: "benzina" })).toBeNull();
  });

  it("km al mese: mesi continui, media solo dei mesi con letture", () => {
    expect(monthKeysEnding(new Date(2026, 0, 15), 3)).toEqual(["2025-11", "2025-12", "2026-01"]);
    expect(monthKeysForYear(2026, new Date(2026, 2, 10))).toEqual(["2026-01", "2026-02", "2026-03"]);
    const readings = [
      { date: "2025-11-20", km: 10000 },
      { date: "2025-12-20", km: 11200 },
      { date: "2026-01-20", km: 11960 },
    ];
    const { rows, average, last } = monthlyKmSeries(readings, ["2025-11", "2025-12", "2026-01"]);
    expect(rows.map((r) => r.km)).toEqual([null, 1200, 760]);
    expect(average).toBe(980);
    expect(last).toMatchObject({ month: "2026-01", km: 760 });
  });

  it("spese cumulative: mesi vuoti inclusi, totale finale uguale alla somma", () => {
    const rows = cumulativeCostSeries([
      { date: "2026-10-05", value: 80 },
      { date: "2026-12-05", value: 272 },
      { date: "2026-12-20", value: -0.15 },
    ]);
    expect(rows.map((r) => r.period)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(rows.map((r) => r.total)).toEqual([80, 80, 351.85]);
    expect(cumulativeCostSeries([])).toEqual([]);
  });

  it("spese cumulative: storico oltre 60 mesi aggregato per anno", () => {
    const rows = cumulativeCostSeries([
      { date: "2020-01-05", value: 100 },
      { date: "2026-01-05", value: 50 },
    ]);
    expect(rows.map((r) => r.period)).toEqual(["2020", "2021", "2022", "2023", "2024", "2025", "2026"]);
    expect(rows.at(-1)?.total).toBe(150);
  });
});
