import { describe, expect, it } from "vitest";
import type { ChargingEntry, FuelEntry, FuelSource } from "../../types";
import {
  averageConsumption,
  averageElectricConsumption,
  calculateConsumption,
  calculateElectricConsumption,
  consumptionPointsSince,
  consumptionUnit,
  mainFuelSource,
  quantityUnit,
  vehicleConsumptionPoints,
} from "../calculations";

// Audit consumi per alimentazione: esempi verificati a mano.
// Metodo pieno-a-pieno: il primo pieno è il punto di partenza (non conta),
// conta il carburante versato dopo, fino al pieno successivo compreso.

let n = 0;
function fuel(km: number, qty: number, source: FuelSource, fullTank = true, totalCost = qty * 2, date = "2026-01-01"): FuelEntry {
  return { id: `a${n++}`, vehicleId: "v1", date, km, liters: qty, totalCost, source, fullTank };
}
function charge(km: number, kWh: number, date = "2026-01-01"): ChargingEntry {
  return { id: `c${n++}`, vehicleId: "v1", date, km, kWh, pricePerKWh: 0.3, totalCost: kWh * 0.3 };
}

describe("audit consumi per alimentazione", () => {
  it("benzina: 40 l su 500 km = 8,0 l/100km = 12,5 km/l", () => {
    const [p] = calculateConsumption([fuel(10000, 45, "benzina"), fuel(10500, 40, "benzina")]);
    expect(p.litersPer100Km).toBeCloseTo(8);
    expect(p.kmPerLiter).toBeCloseTo(12.5);
    expect(consumptionUnit("benzina")).toBe("l/100");
  });

  it("diesel: 35 l su 700 km = 5,0 l/100km", () => {
    const [p] = calculateConsumption([fuel(20000, 50, "diesel"), fuel(20700, 35, "diesel")]);
    expect(p.litersPer100Km).toBeCloseTo(5);
    expect(consumptionUnit("diesel")).toBe("l/100");
  });

  it("GPL: 42 l su 600 km = 7,0 l/100km, benzina di riserva esclusa dal consumo principale", () => {
    const entries = [
      fuel(30000, 42, "gpl"),
      fuel(30100, 5, "benzina"),
      fuel(30600, 42, "gpl"),
      fuel(31200, 42, "gpl"),
    ];
    const points = calculateConsumption(entries);
    const avg = averageConsumption(points, mainFuelSource("gpl"))!;
    expect(100 / avg).toBeCloseTo(7);
    expect(consumptionUnit("gpl")).toBe("l/100");
  });

  it("metano: 12 kg su 400 km = 3,0 kg/100km (mai litri)", () => {
    const [p] = calculateConsumption([fuel(40000, 15, "metano"), fuel(40400, 12, "metano")]);
    expect(p.litersPer100Km).toBeCloseTo(3);
    expect(p.kmPerLiter).toBeCloseTo(400 / 12);
    expect(quantityUnit("metano")).toBe("kg");
    expect(consumptionUnit("metano")).toBe("kg/100");
  });

  it("elettrico: 45 kWh su 300 km = 15 kWh/100km, prima ricarica esclusa", () => {
    const points = calculateElectricConsumption([charge(5000, 50), charge(5300, 45)]);
    expect(points).toHaveLength(1);
    expect(averageElectricConsumption(points)).toBeCloseTo(15);
    expect(consumptionUnit("elettrico")).toBe("kWh/100");
  });

  it("ibrido: consumo benzina pieno-a-pieno separato dalle ricariche", () => {
    const fuelPoints = calculateConsumption([fuel(60000, 40, "benzina"), fuel(60800, 32, "benzina")]);
    expect(fuelPoints[0].litersPer100Km).toBeCloseTo(4);
    const electricPoints = calculateElectricConsumption([charge(60000, 10), charge(60400, 40)]);
    expect(averageElectricConsumption(electricPoints)).toBeCloseTo(10);
  });

  it("bi-fuel: nessun consumo in litri (km per carburante sconosciuti)", () => {
    const entries = [fuel(1000, 40, "benzina"), fuel(1500, 30, "benzina"), fuel(2000, 25, "gpl")];
    expect(vehicleConsumptionPoints(entries, { secondFuel: "gpl" })).toEqual([]);
  });

  it("parziali sommati fino al pieno successivo", () => {
    const [p] = calculateConsumption([
      fuel(1000, 40, "benzina"),
      fuel(1250, 10, "benzina", false),
      fuel(1500, 20, "benzina"),
    ]);
    expect(p.liters).toBe(30);
    expect(p.litersPer100Km).toBeCloseTo(6);
  });

  it("due pieni alla stessa lettura km: il carburante non si perde", () => {
    // Pieno a 1000, altro pieno a 1000 (+5 l), pieno a 1500 (+30 l):
    // consumati 35 l su 500 km = 7,0 l/100km (prima usciva 6,0).
    const points = calculateConsumption([fuel(1000, 40, "benzina"), fuel(1000, 5, "benzina"), fuel(1500, 30, "benzina")]);
    expect(points).toHaveLength(1);
    expect(points[0].liters).toBe(35);
    expect(points[0].litersPer100Km).toBeCloseTo(7);
  });

  it("ricariche alla stessa lettura km: l'energia non si perde", () => {
    const points = calculateElectricConsumption([charge(1000, 50), charge(1000, 10), charge(1300, 20)]);
    expect(points).toHaveLength(1);
    expect(points[0].kWh).toBe(30);
    expect(averageElectricConsumption(points)).toBeCloseTo(10);
  });

  it("voci impossibili (km o quantità zero) non falsano il tratto", () => {
    const points = calculateConsumption([
      fuel(1000, 40, "benzina"),
      fuel(-5, 10, "benzina", false),
      fuel(1200, 0, "benzina"),
      fuel(1500, 30, "benzina"),
    ]);
    expect(points).toHaveLength(1);
    expect(points[0].litersPer100Km).toBeCloseTo(6);
  });

  it("costo al km del tratto: 60 euro su 500 km = 0,12 euro/km", () => {
    const [p] = calculateConsumption([
      fuel(1000, 40, "benzina", true, 80),
      fuel(1250, 10, "benzina", false, 20),
      fuel(1500, 20, "benzina", true, 40),
    ]);
    expect(p.costPerKm).toBeCloseTo(0.12);
  });

  it("periodo: il pieno di partenza prima del periodo conta come base", () => {
    // Pieno a dicembre, pieno a gennaio: il tratto si chiude a gennaio e
    // deve comparire nel consumo di gennaio anche se la base è prima.
    const points = calculateConsumption([
      fuel(1000, 40, "benzina", true, 80, "2025-12-20"),
      fuel(1500, 40, "benzina", true, 80, "2026-01-10"),
      fuel(2000, 25, "benzina", true, 50, "2026-02-10"),
    ]);
    const january = consumptionPointsSince(points, new Date("2026-01-01"));
    expect(january).toHaveLength(2);
    expect(january[0].litersPer100Km).toBeCloseTo(8);
  });

  it("media pesata sui km, uguale in ogni superficie (stessa funzione)", () => {
    const points = calculateConsumption([
      fuel(0, 40, "benzina"),
      fuel(100, 10, "benzina"), // tratto corto 10 l/100km
      fuel(1100, 50, "benzina"), // tratto lungo 5 l/100km
    ]);
    // 60 l su 1100 km = 5,45 l/100km, non la media semplice 7,5.
    expect(100 / averageConsumption(points)!).toBeCloseTo(60 / 11, 5);
  });
});
