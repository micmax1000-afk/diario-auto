import { describe, expect, it } from "vitest";
import type { FuelEntry, FuelSource } from "../../types";
import { estimatedConsumption } from "../calculations";

// Consumo stimato dai parziali: carburante immesso dopo il primo
// rifornimento / km del periodo. Sempre dichiarato, mai una misura.

let n = 0;
function fuel(km: number, qty: number, source: FuelSource = "benzina", fullTank = false, missedBefore = false): FuelEntry {
  return { id: `e${n++}`, vehicleId: "v1", date: "2026-01-01", km, liters: qty, totalCost: qty * 2, source, fullTank, missedBefore };
}

describe("consumo stimato dai parziali", () => {
  it("soli parziali: (20+20) l immessi dopo il primo su 500 km = 8,0 l/100 stimato", () => {
    const est = estimatedConsumption([fuel(10000, 25), fuel(10250, 20), fuel(10500, 20)], { fuelType: "benzina" });
    expect(est?.per100).toBeCloseTo(8);
    expect(est?.quantity).toBe(40);
    expect(est?.distanceKm).toBe(500);
    expect(est?.fills).toBe(2);
  });

  it("un solo parziale o meno di 100 km: nessuna stima", () => {
    expect(estimatedConsumption([fuel(10000, 25)], { fuelType: "benzina" })).toBeNull();
    expect(estimatedConsumption([fuel(10000, 25), fuel(10080, 10)], { fuelType: "benzina" })).toBeNull();
  });

  it("appena un pieno chiude un tratto misurato la stima sparisce", () => {
    const entries = [fuel(10000, 25), fuel(10250, 20), fuel(10500, 20, "benzina", true), fuel(10750, 20)];
    // Qui il primo rifornimento è parziale: nessun tratto pieno-pieno ancora.
    expect(estimatedConsumption(entries, { fuelType: "benzina" })).not.toBeNull();
    const measured = [fuel(10000, 40, "benzina", true), fuel(10500, 40, "benzina", true), fuel(10750, 20)];
    expect(estimatedConsumption(measured, { fuelType: "benzina" })).toBeNull();
  });

  it("rifornimento saltato: il periodo riparte da lì", () => {
    const entries = [fuel(10000, 25), fuel(11000, 60), fuel(11500, 30, "benzina", false, true), fuel(12000, 40)];
    const est = estimatedConsumption(entries, { fuelType: "benzina" });
    expect(est?.per100).toBeCloseTo(8);
    expect(est?.distanceKm).toBe(500);
  });

  it("metano in kg e GPL senza benzina di riserva", () => {
    const methane = estimatedConsumption([fuel(40000, 10, "metano"), fuel(40400, 12, "metano")], { fuelType: "metano" });
    expect(methane?.per100).toBeCloseTo(3);
    const gpl = estimatedConsumption(
      [fuel(30000, 30, "gpl"), fuel(30100, 5, "benzina"), fuel(30600, 42, "gpl")],
      { fuelType: "gpl" },
    );
    expect(gpl?.per100).toBeCloseTo(7);
  });

  it("bifuel: nessuna stima, km per carburante ignoti", () => {
    const entries = [fuel(10000, 25), fuel(10500, 40)];
    expect(estimatedConsumption(entries, { fuelType: "benzina", secondFuel: "gpl" })).toBeNull();
  });
});
