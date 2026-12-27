import { describe, expect, it } from "vitest";
import { isValidBackupData, toCsvRow } from "../storage";

describe("isValidBackupData", () => {
  const minimal = { version: 1, vehicles: [], fuelEntries: [], maintenanceEntries: [], reminders: [] };

  it("accetta un backup minimo", () => {
    expect(isValidBackupData(minimal)).toBe(true);
  });

  it("accetta un backup di una versione precedente senza i campi nuovi (OBD, tragitto, storico codici)", () => {
    expect(isValidBackupData({ ...minimal, vehicles: [{ id: "v1", name: "Auto", currentKm: 1000 }] })).toBe(true);
  });

  it("accetta i veicoli con le carrozzerie nuove (es. cabrio)", () => {
    expect(isValidBackupData({ ...minimal, vehicles: [{ id: "v1", name: "Spider", currentKm: 1000, bodyType: "convertible", color: "#f06292" }] })).toBe(true);
  });

  it("rifiuta file che non sono backup di Diario Auto", () => {
    expect(isValidBackupData(null)).toBe(false);
    expect(isValidBackupData("testo")).toBe(false);
    expect(isValidBackupData({ vehicles: [] })).toBe(false);
    expect(isValidBackupData({ ...minimal, version: "1" })).toBe(false);
    expect(isValidBackupData({ ...minimal, fuelEntries: {} })).toBe(false);
  });
});

describe("isValidBackupData: voci corrotte", () => {
  const minimal = { version: 2, vehicles: [], fuelEntries: [], maintenanceEntries: [], reminders: [] };

  it("rifiuta elementi null o senza id", () => {
    expect(isValidBackupData({ ...minimal, vehicles: [null] })).toBe(false);
    expect(isValidBackupData({ ...minimal, fuelEntries: [{ km: 10 }] })).toBe(false);
    expect(isValidBackupData({ ...minimal, reminders: ["x"] })).toBe(false);
  });

  it("rifiuta veicoli senza nome o con km non numerici", () => {
    expect(isValidBackupData({ ...minimal, vehicles: [{ id: "v1", currentKm: 10 }] })).toBe(false);
    expect(isValidBackupData({ ...minimal, vehicles: [{ id: "v1", name: "Auto", currentKm: "10" }] })).toBe(false);
    expect(isValidBackupData({ ...minimal, vehicles: [{ id: "v1", name: "Auto", currentKm: Number.NaN }] })).toBe(false);
  });

  it("rifiuta campi facoltativi presenti ma non array di voci", () => {
    expect(isValidBackupData({ ...minimal, expenseEntries: {} })).toBe(false);
    expect(isValidBackupData({ ...minimal, obdProfiles: [{ id: "x" }] })).toBe(false);
    expect(isValidBackupData({ ...minimal, obdProfiles: [{ vehicleId: "v1" }] })).toBe(true);
  });
});

describe("toCsvRow", () => {
  it("neutralizza le formule del foglio di calcolo", () => {
    expect(toCsvRow(["=1+1", "+cmd", "-2", "@SUM(A1)"])).toBe("'=1+1;'+cmd;'-2;'@SUM(A1)");
  });

  it("quota separatori, virgolette e a capo", () => {
    expect(toCsvRow(['a;b', 'a"b', "a\nb"])).toBe('"a;b";"a""b";"a\nb"');
  });
});
