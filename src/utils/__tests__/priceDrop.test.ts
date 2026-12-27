import { describe, expect, it } from "vitest";
import type { Station } from "../fuelStations";
import { cheapestWithin, isPriceDrop } from "../priceDrop";

const station = (brand: string, km: number, benzina?: { self?: number; served?: number }): Station => ({
  id: brand,
  brand,
  name: brand,
  address: "",
  lat: 0,
  lng: 0,
  km,
  prices: benzina ? { benzina } : {},
});

describe("calo prezzo benzina vicino", () => {
  it("trova il più economico entro 10 km", () => {
    const best = cheapestWithin(
      [station("A", 2, { self: 1.85 }), station("B", 5, { served: 1.79 }), station("C", 20, { self: 1.7 }), station("D", 1)],
      "benzina",
    );
    expect(best).toEqual({ brand: "B", price: 1.79, km: 5 });
  });

  it("avvisa solo con calo di almeno 3 centesimi", () => {
    expect(isPriceDrop(1.85, 1.82)).toBe(true);
    expect(isPriceDrop(1.85, 1.83)).toBe(false);
    expect(isPriceDrop(1.85, 1.9)).toBe(false);
    expect(isPriceDrop(null, 1.7)).toBe(false);
  });
});
