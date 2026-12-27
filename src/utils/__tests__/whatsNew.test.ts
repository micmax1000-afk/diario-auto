import { describe, expect, it } from "vitest";
import { shouldShowWhatsNew, WHATS_NEW_VERSION } from "../whatsNew";

describe("shouldShowWhatsNew", () => {
  it("utente esistente che aggiorna: mostrata", () => {
    expect(shouldShowWhatsNew({ hasAnyData: true, seenVersion: null })).toBe(true);
    expect(shouldShowWhatsNew({ hasAnyData: true, seenVersion: "1.0.108" })).toBe(true);
  });

  it("già vista per questa versione: mai due volte", () => {
    expect(shouldShowWhatsNew({ hasAnyData: true, seenVersion: WHATS_NEW_VERSION })).toBe(false);
  });

  it("nuovo utente senza dati: mai mostrata", () => {
    expect(shouldShowWhatsNew({ hasAnyData: false, seenVersion: null })).toBe(false);
  });
});
