import { InputError, validateBody, validateListQuery, validateUpdateBody } from "./input.js";

const objectIdPattern = /^[a-f\d]{24}$/i;
const statuses = ["planned", "in_progress", "completed", "cancelled"];
const fields = {
  vehicleId: { type: "string", required: true, pattern: objectIdPattern },
  driverId: { type: "string", required: true, pattern: objectIdPattern },
  startLocation: { type: "string", required: true, maxLength: 200 },
  endLocation: { type: "string", required: true, maxLength: 200 },
  scheduledStart: { type: "datetime", required: true },
  scheduledEnd: { type: "datetime", required: true },
  actualStart: { type: "datetime" },
  actualEnd: { type: "datetime" },
  distanceKm: { type: "number", min: 0 },
  status: { type: "string", enum: statuses },
  notes: { type: "string", maxLength: 1000 }
};

const validateTripBody = validateBody(fields);

export function validateTripCreate(req, res, next) {
  validateTripBody(req, res, (error) => {
    if (error) {
      return next(error);
    }
    if (req.validatedBody.status && req.validatedBody.status !== "planned") {
      return next(new InputError("New trips must start in planned status."));
    }
    if (req.validatedBody.actualStart || req.validatedBody.actualEnd) {
      return next(new InputError("New trips cannot have actual start or end times."));
    }
    if (req.validatedBody.scheduledEnd <= req.validatedBody.scheduledStart) {
      return next(new InputError("scheduledEnd must be after scheduledStart."));
    }
    next();
  });
}

export const validateTripUpdate = validateUpdateBody(fields);
export const validateTripList = validateListQuery(
  ["status", "vehicleId", "driverId"],
  { status: statuses },
  { vehicleId: objectIdPattern, driverId: objectIdPattern }
);
