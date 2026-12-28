export type VehicleFormStep=1|2|3;
export function vehicleStepError(step:VehicleFormStep,name:string,km:string,year:string,currentYear=new Date().getFullYear()):"name"|"km"|"year"|null{
 if(step===1){if(!name.trim())return"name";const v=Number(km);if(!km.trim()||Number.isNaN(v)||v<0)return"km"}
 if(step===2&&year.trim()){const v=Number(year);if(!Number.isInteger(v)||v<1950||v>currentYear+1)return"year"}
 return null;
}
export function nextVehicleStep(step:VehicleFormStep):VehicleFormStep{return Math.min(3,step+1) as VehicleFormStep}
export function previousVehicleStep(step:VehicleFormStep):VehicleFormStep{return Math.max(1,step-1) as VehicleFormStep}
