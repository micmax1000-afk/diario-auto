import{describe,it,expect}from"vitest";
import{vehicleStepError,nextVehicleStep,previousVehicleStep}from"../vehicleFormSteps";
describe("passi veicolo",()=>{
 it("passo 1 richiede nome e km validi",()=>{expect(vehicleStepError(1,"","100","")).toBe("name");expect(vehicleStepError(1,"Kia","","")).toBe("km");expect(vehicleStepError(1,"Kia","211000","")).toBeNull()});
 it("passo 2 anno facoltativo ma valido",()=>{expect(vehicleStepError(2,"Kia","1","")).toBeNull();expect(vehicleStepError(2,"Kia","1","1800",2026)).toBe("year")});
 it("naviga 1-2-3 e indietro",()=>{expect(nextVehicleStep(1)).toBe(2);expect(nextVehicleStep(2)).toBe(3);expect(nextVehicleStep(3)).toBe(3);expect(previousVehicleStep(3)).toBe(2)});
});
