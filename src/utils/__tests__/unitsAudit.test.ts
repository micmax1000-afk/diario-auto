import { describe, expect, it } from "vitest";
import { parseVoiceFuel } from "../voiceFuel";
import { convertRows, detectMapping } from "../csvImport";
import { fuelEntriesToCsv, expenseEntriesToCsv } from "../storage";
import { pdfSafeText } from "../pdfText";
import type { FuelEntry, Vehicle } from "../../types";

describe("voce metano kg", () => {
  it("12 kg di metano a 1,40 al kg, 30 euro", () => {
    const v = parseVoiceFuel("metano 12 kg a 1,40 al kg, 30 euro, pieno", []);
    expect(v.liters).toBe(12);
    expect(v.pricePerUnit).toBeCloseTo(1.4);
  });
  it("prezzo JPY non scambiato per importo", () => {
    const v = parseVoiceFuel("40 litri a 290, 11600 euro", [], "JPY");
    expect(v.pricePerUnit).toBe(290);
  });
});

describe("import kg", () => {
  it("colonna Quantità (kg) riconosciuta, nessuna conversione galloni", () => {
    const headers = ["Data", "Km", "Quantità (kg)", "Costo", "Alimentazione"];
    const mapping = detectMapping(headers);
    expect(mapping.liters).toBe(2);
    const { rows } = convertRows({ headers, rows: [["2026-01-10", "50000", "12", "16.80", "metano"]] }, mapping);
    expect(rows[0].liters).toBe(12);
    expect(rows[0].source).toBe("metano");
  });
});

describe("CSV export valuta/lingua/kg", () => {
  const vehicle = { id: "v1", name: "Auto" } as unknown as Vehicle;
  const entry = { id: "f1", vehicleId: "v1", date: "2026-01-10T10:00:00.000Z", km: 50000, liters: 12, totalCost: 1680.4, source: "metano", fullTank: true } as unknown as FuelEntry;
  it("inglese + JPY: intestazioni EN, costo JPY intero, quantità l/kg/kWh", () => {
    const csv = fuelEntriesToCsv([entry], [vehicle], { currency: "JPY", language: "en" });
    expect(csv).toContain("Quantity (l/kg/kWh)");
    expect(csv).toContain("Cost (JPY)");
    expect(csv).toContain("1680");
    expect(csv).not.toContain("1680.40");
  });
  it("arabo + AED nelle spese", () => {
    const csv = expenseEntriesToCsv(
      [{ id: "e1", vehicleId: "v1", date: "2026-01-10T10:00:00.000Z", category: "x", description: "y", amount: 10.5 } as never],
      [vehicle],
      { currency: "AED", language: "ar" },
    );
    expect(csv).toContain("(AED)");
    expect(csv).toContain("المبلغ");
  });
  it("tutte le 10 lingue hanno intestazioni proprie", () => {
    for (const lang of ["it","en","es","fr","pt","de","ru","id","hi","ar"]) {
      const csv = fuelEntriesToCsv([entry], [vehicle], { currency: "EUR", language: lang });
      expect(csv).toContain("(EUR)");
      expect(csv.split("\n")[0]).not.toContain("Litri/kWh");
    }
  });
});

describe("PDF simboli ISO", () => {
  it("simboli non latini diventano codice ISO, mai ?", () => {
    expect(pdfSafeText("₽ 5.000")).toContain("RUB");
    expect(pdfSafeText("₹ 4.500")).toContain("INR");
    expect(pdfSafeText("zł 210")).toContain("PLN");
    expect(pdfSafeText("€ 42,50")).toBe("€ 42,50");
    expect(pdfSafeText("₽")).not.toContain("?");
  });
});
