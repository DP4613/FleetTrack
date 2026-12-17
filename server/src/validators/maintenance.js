import { InputError, validateBody, validateListQuery, validateUpdateBody } from "./input.js";

const objectIdPattern = /^[a-f\d]{24}$/i;
const statuses = ["scheduled", "in_progress", "completed", "cancelled"];
const fields = {
  vehicleId: { type: "string", required: true, pattern: objectIdPattern },
  category: {
    type: "string",
    required: true,
    enum: ["routine", "repair", "inspection", "tires", "other"]
  },
  description: { type: "string", required: true, maxLength: 1000 },
  scheduledDate: { type: "date", required: true },
  completedDate: { type: "date" },
  cost: { type: "number", min: 0 },
  odometerKm: { type: "number", min: 0 },
  status: { type: "string", enum: statuses },
  notes: { type: "string", maxLength: 1000 }
};

const validateMaintenanceBody = validateBody(fields);

export function validateMaintenanceCreate(req, res, next) {
  validateMaintenanceBody(req, res, (error) => {
    if (error) {
      return next(error);
    }
    if (req.validatedBody.status && req.validatedBody.status !== "scheduled") {
      return next(new InputError("New maintenance records must start as scheduled."));
    }
    next();
  });
}

export const validateMaintenanceUpdate = validateUpdateBody(fields);
export const validateMaintenanceList = validateListQuery(
  ["status", "vehicleId"],
  { status: statuses },
  { vehicleId: objectIdPattern }
);
