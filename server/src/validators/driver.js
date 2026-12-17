import { validateBody, validateListQuery, validateUpdateBody } from "./input.js";

const fields = {
  fullName: { type: "string", required: true, maxLength: 120 },
  licenseNumber: { type: "string", required: true, minLength: 3, maxLength: 32, uppercase: true },
  licenseExpiry: { type: "date", required: true },
  phone: { type: "string", required: true, maxLength: 24, pattern: /^[+()\d -]{7,24}$/ },
  status: { type: "string", enum: ["active", "inactive"] },
  notes: { type: "string", maxLength: 1000 }
};

export const validateDriverCreate = validateBody(fields);
export const validateDriverUpdate = validateUpdateBody(fields);
export const validateDriverList = validateListQuery(["status"], {
  status: ["active", "inactive"]
});
