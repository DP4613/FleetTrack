import { validateBody, validateListQuery, validateUpdateBody } from "./input.js";

const fields = {
  registrationNumber: { type: "string", required: true, minLength: 2, maxLength: 20, uppercase: true },
  make: { type: "string", required: true, maxLength: 60 },
  model: { type: "string", required: true, maxLength: 60 },
  year: { type: "number", required: true, integer: true, min: 1886, max: new Date().getFullYear() + 1 },
  type: { type: "string", required: true, enum: ["sedan", "suv", "van", "truck", "bus", "other"] },
  status: { type: "string", enum: ["available", "in_use", "maintenance", "inactive"] },
  odometerKm: { type: "number", min: 0 },
  notes: { type: "string", maxLength: 1000 }
};

export const validateVehicleCreate = validateBody(fields);
export const validateVehicleUpdate = validateUpdateBody(fields);
export const validateVehicleList = validateListQuery(["status", "type"], {
  status: ["available", "in_use", "maintenance", "inactive"],
  type: ["sedan", "suv", "van", "truck", "bus", "other"]
});
