import Driver from "../models/driver.js";
import Maintenance from "../models/maintenance.js";
import Trip from "../models/trip.js";
import Vehicle from "../models/vehicle.js";
import { HttpError, InputError } from "../validators/input.js";

const activeStatuses = ["planned", "in_progress"];
const allowedTransitions = {
  planned: ["planned", "in_progress", "cancelled"],
  in_progress: ["in_progress", "completed", "cancelled"],
  completed: ["completed"],
  cancelled: ["cancelled"]
};
const editableAfterStart = new Set([
  "status",
  "actualEnd",
  "distanceKm",
  "notes"
]);

export async function createTrip(payload) {
  const trip = { ...payload, status: payload.status || "planned" };
  validateTripDates(trip);
  await assertTripAvailability(trip);
  return Trip.create(trip);
}

export async function updateTrip(id, payload) {
  const current = await Trip.findById(id);
  if (!current) {
    throw new HttpError(404, "Record not found.");
  }

  const updates = { ...payload };
  const nextStatus = updates.status || current.status;
  if (!isTripTransitionAllowed(current.status, nextStatus)) {
    throw new HttpError(409, `Cannot change trip status from ${current.status} to ${nextStatus}.`);
  }

  if (current.status !== "planned") {
    const editableFields =
      current.status === "in_progress"
        ? editableAfterStart
        : new Set(["status", "notes"]);
    const forbiddenField = Object.keys(updates).find((field) => !editableFields.has(field));
    if (forbiddenField) {
      throw new HttpError(409, "Trip assignment and schedule cannot be changed after it starts.");
    }
  }

  const merged = { ...current.toObject(), ...updates, status: nextStatus };
  validateTripDates(merged);
  if (nextStatus === "planned" && (merged.actualStart || merged.actualEnd)) {
    throw new InputError("Planned trips cannot have actual start or end times.");
  }
  if (nextStatus === "in_progress" && merged.actualEnd) {
    throw new InputError("A trip must be completed before recording an actual end time.");
  }
  if (nextStatus === "in_progress" && !merged.actualStart) {
    updates.actualStart = new Date();
    merged.actualStart = updates.actualStart;
  }
  if (nextStatus === "completed" && !merged.actualEnd) {
    updates.actualEnd = new Date();
    merged.actualEnd = updates.actualEnd;
  }
  if (merged.actualEnd && !merged.actualStart) {
    throw new InputError("actualStart is required when actualEnd is set.");
  }
  if (merged.actualStart && merged.actualEnd && merged.actualEnd < merged.actualStart) {
    throw new InputError("actualEnd must be after actualStart.");
  }
  if (current.status === "planned" && activeStatuses.includes(nextStatus)) {
    await assertTripAvailability(merged, id);
  }

  const trip = await Trip.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true
  });
  if (!trip) {
    throw new HttpError(404, "Record not found.");
  }
  return trip;
}

export async function ensureVehicleHasNoHistory(vehicleId) {
  const [trip, maintenance] = await Promise.all([
    Trip.exists({ vehicleId }),
    Maintenance.exists({ vehicleId })
  ]);
  if (trip || maintenance) {
    throw new HttpError(409, "This vehicle has operational history; mark it inactive instead.");
  }
}

export async function ensureDriverHasNoTrips(driverId) {
  const trip = await Trip.exists({ driverId });
  if (trip) {
    throw new HttpError(409, "This driver has trip history; mark them inactive instead.");
  }
}

async function assertTripAvailability(trip, excludeTripId) {
  if (trip.scheduledEnd <= trip.scheduledStart) {
    throw new InputError("scheduledEnd must be after scheduledStart.");
  }

  const [vehicle, driver] = await Promise.all([
    Vehicle.findById(trip.vehicleId).lean(),
    Driver.findById(trip.driverId).lean()
  ]);
  validateTripAssignment(vehicle, driver, trip);

  const conflictQuery = buildTripConflictQuery(trip, excludeTripId);
  const conflict = await Trip.exists(conflictQuery);
  if (conflict) {
    throw new HttpError(409, "Vehicle or driver already has a trip during this time.");
  }
}

export function validateTripAssignment(vehicle, driver, trip) {
  if (!vehicle) {
    throw new HttpError(404, "Vehicle not found.");
  }
  if (!driver) {
    throw new HttpError(404, "Driver not found.");
  }
  if (vehicle.status !== "available") {
    throw new HttpError(409, "Vehicle is not available for this trip.");
  }
  if (driver.status !== "active") {
    throw new HttpError(409, "Driver is not active.");
  }

  const expiryEnd = new Date(driver.licenseExpiry);
  expiryEnd.setUTCHours(23, 59, 59, 999);
  if (expiryEnd < new Date(trip.scheduledStart)) {
    throw new HttpError(409, "Driver's license expires before the trip starts.");
  }
}

export function isTripTransitionAllowed(currentStatus, nextStatus) {
  return allowedTransitions[currentStatus]?.includes(nextStatus) ?? false;
}

export function buildTripConflictQuery(trip, excludeTripId) {
  const query = {
    status: { $in: activeStatuses },
    scheduledStart: { $lt: trip.scheduledEnd },
    scheduledEnd: { $gt: trip.scheduledStart },
    $or: [{ vehicleId: trip.vehicleId }, { driverId: trip.driverId }]
  };
  if (excludeTripId) {
    query._id = { $ne: excludeTripId };
  }
  return query;
}

export function validateTripDates(trip) {
  if (trip.scheduledEnd <= trip.scheduledStart) {
    throw new InputError("scheduledEnd must be after scheduledStart.");
  }
}
