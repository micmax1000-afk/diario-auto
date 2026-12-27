import { describe, expect, it } from "vitest";
import { legacyRouteToAutoSegment } from "../navigation";

describe("vecchie rotte verso scheda Auto", () => {
  it("reindirizza movimenti e manutenzione ai segmenti giusti", () => {
    expect(legacyRouteToAutoSegment("movimenti")).toBe("rifornimenti");
    expect(legacyRouteToAutoSegment("manutenzione")).toBe("manutenzioni");
    expect(legacyRouteToAutoSegment("spese")).toBe("spese");
    expect(legacyRouteToAutoSegment("scadenze")).toBe("scadenze");
  });
  it("ignora rotte sconosciute", () => {
    expect(legacyRouteToAutoSegment("home")).toBeNull();
  });
});
