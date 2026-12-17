import Maintenance from "../models/maintenance.js";
import Vehicle from "../models/vehicle.js";
import { HttpError, InputError } from "../validators/input.js";

const allowedTransitions = {
  scheduled: ["scheduled", "in_progress", "completed", "cancelled"],
  in_progress: ["in_progress", "completed", "cancelled"],
  completed: ["completed"],
  cancelled: ["cancelled"]
};

export async function createMaintenance(payload) {
  const record = { ...payload, status: payload.status || "scheduled" };
  if (record.completedDate) {
    throw new InputError("New maintenance records cannot have a completedDate.");
  }
  await requireVehicle(record.vehicleId);
  return Maintenance.create(record);
}

export async function updateMaintenance(id, payload) {
  const current = await Maintenance.findById(id);
  if (!current) {
    throw new HttpError(404, "Record not found.");
  }

  const updates = { ...payload };
  const nextStatus = updates.status || current.status;
  if (!isMaintenanceTransitionAllowed(current.status, nextStatus)) {
    throw new HttpError(
      409,
      `Cannot change maintenance status from ${current.status} to ${nextStatus}.`
    );
  }

  const editableFields = {
    scheduled: null,
    in_progress: new Set([
      "status",
      "completedDate",
      "cost",
      "odometerKm",
      "description",
      "notes"
    ]),
    completed: new Set(["status", "notes"]),
    cancelled: new Set(["status", "notes"])
  }[current.status];
  const forbiddenField = editableFields
    ? Object.keys(updates).find((field) => !editableFields.has(field))
    : undefined;
  if (forbiddenField) {
    throw new HttpError(409, "Completed or cancelled maintenance records cannot be changed.");
  }

  const merged = { ...current.toObject(), ...updates, status: nextStatus };
  validateMaintenanceDates(merged);
  if (nextStatus === "completed" && !merged.completedDate) {
    throw new InputError("completedDate is required when marking maintenance complete.");
  }
  if (nextStatus !== "completed" && merged.completedDate) {
    throw new InputError("completedDate is only valid for completed maintenance.");
  }
  if (updates.vehicleId) {
    await requireVehicle(updates.vehicleId);
  }

  const record = await Maintenance.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true
  });
  if (!record) {
    throw new HttpError(404, "Record not found.");
  }
  return record;
}

export function isMaintenanceTransitionAllowed(currentStatus, nextStatus) {
  return allowedTransitions[currentStatus]?.includes(nextStatus) ?? false;
}

async function requireVehicle(vehicleId) {
  const vehicle = await Vehicle.findById(vehicleId).select("_id");
  if (!vehicle) {
    throw new HttpError(404, "Vehicle not found.");
  }
}

function validateMaintenanceDates(record) {
  if (record.completedDate && record.completedDate < record.scheduledDate) {
    throw new InputError("completedDate cannot be before scheduledDate.");
  }
}
