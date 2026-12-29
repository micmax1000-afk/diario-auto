import { describe, it, expect } from "vitest";
import {
  vehicleStepError,
  nextVehicleStep,
  previousVehicleStep,
  vehicleTransitionLocked,
  vehicleErrorStep,
  VEHICLE_STEP_TRANSITION_MS,
} from "../vehicleFormSteps";

describe("passi veicolo", () => {
  it("passo 1 richiede nome e km validi", () => {
    expect(vehicleStepError(1, "", "100", "")).toBe("name");
    expect(vehicleStepError(1, "Kia", "", "")).toBe("km");
    expect(vehicleStepError(1, "Kia", "211000", "")).toBeNull();
  });

  it("tocco fantasma dopo Continua/Salta non salta Aspetto né salva", () => {
    const until = 1000 + VEHICLE_STEP_TRANSITION_MS;
    expect(vehicleTransitionLocked(until, 1100)).toBe(true);
    expect(vehicleTransitionLocked(until, until)).toBe(false);
    expect(vehicleTransitionLocked(until, until + 100)).toBe(false);
  });

  it("errore anno torna al passo 2 visibile, nome/km al passo 1", () => {
    expect(vehicleErrorStep("year")).toBe(2);
    expect(vehicleErrorStep("name")).toBe(1);
    expect(vehicleErrorStep("km")).toBe(1);
  });

  it("passo 2 anno facoltativo ma valido", () => {
    expect(vehicleStepError(2, "Kia", "1", "")).toBeNull();
    expect(vehicleStepError(2, "Kia", "1", "1800", 2026)).toBe("year");
  });

  it("naviga 1-2-3 e indietro", () => {
    expect(nextVehicleStep(1)).toBe(2);
    expect(nextVehicleStep(2)).toBe(3);
    expect(nextVehicleStep(3)).toBe(3);
    expect(previousVehicleStep(3)).toBe(2);
  });
});
