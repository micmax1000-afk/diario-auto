import { describe, expect, it } from "vitest";
import { latestAverageBest } from "../chartKpis";

describe("latestAverageBest", () => {
  it("consumo: migliore è il minimo, media pesata sui km", () => {
    const k = latestAverageBest([8, 7, 9], "min", [500, 500, 100]);
    expect(k.latest).toBe(9);
    expect(k.best).toBe(7);
    expect(k.average).toBeCloseTo((8 * 500 + 7 * 500 + 9 * 100) / 1100);
  });
  it("km: migliore è il massimo", () => {
    expect(latestAverageBest([1000, 1434, 900], "max")).toEqual({ latest: 900, average: 1111.3333333333333, best: 1434 });
  });
  it("serie vuota: nessun numero inventato", () => {
    expect(latestAverageBest([], "min")).toEqual({ latest: null, average: null, best: null });
  });
});
