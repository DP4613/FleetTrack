import assert from "node:assert/strict";
import test from "node:test";
import Driver from "../src/models/driver.js";
import Maintenance from "../src/models/maintenance.js";
import Trip from "../src/models/trip.js";
import Vehicle from "../src/models/vehicle.js";
import {
  buildTripConflictQuery,
  createTrip,
  ensureDriverHasNoTrips,
  ensureVehicleHasNoHistory,
  updateTrip,
  validateTripAssignment,
  isTripTransitionAllowed
} from "../src/services/tripService.js";
import {
  createMaintenance,
  isMaintenanceTransitionAllowed,
  updateMaintenance
} from "../src/services/maintenanceService.js";
import { validateMaintenanceCreate } from "../src/validators/maintenance.js";
import { validateTripCreate } from "../src/validators/trip.js";

function runMiddleware(middleware, req) {
  let error;
  middleware(req, {}, (nextError) => {
    error = nextError;
  });
  return error;
}

const validTrip = {
  vehicleId: "0123456789abcdef01234567",
  driverId: "abcdef0123456789abcdef01",
  startLocation: "Depot",
  endLocation: "Client site",
  scheduledStart: "2027-01-01T08:00:00Z",
  scheduledEnd: "2027-01-01T10:00:00Z"
};

const validMaintenance = {
  vehicleId: "0123456789abcdef01234567",
  category: "routine",
  description: "Scheduled oil service",
  scheduledDate: "2027-01-01"
};

test("trip creation accepts planned ISO trips and rejects invalid schedules or initial statuses", () => {
  const req = { body: validTrip };
  assert.equal(runMiddleware(validateTripCreate, req), undefined);
  assert.ok(req.validatedBody.scheduledStart instanceof Date);

  const invalidOrder = {
    body: {
      ...validTrip,
      scheduledStart: "2027-01-01T10:00:00Z",
      scheduledEnd: "2027-01-01T08:00:00Z"
    }
  };
  assert.match(runMiddleware(validateTripCreate, invalidOrder).message, /after scheduledStart/);

  const invalidDate = {
    body: { ...validTrip, scheduledStart: "2027-02-31T08:00:00Z" }
  };
  assert.match(runMiddleware(validateTripCreate, invalidDate).message, /valid ISO date-time/);

  const invalidInitialStatus = {
    body: { ...validTrip, status: "completed" }
  };
  assert.match(runMiddleware(validateTripCreate, invalidInitialStatus).message, /start in planned/);

  const actualTimesOnNewTrip = {
    body: { ...validTrip, actualStart: "2027-01-01T08:00:00Z" }
  };
  assert.match(runMiddleware(validateTripCreate, actualTimesOnNewTrip).message, /cannot have actual/);
});

test("maintenance creation validates references, dates, status, and nonnegative costs", () => {
  const req = { body: validMaintenance };
  assert.equal(runMiddleware(validateMaintenanceCreate, req), undefined);
  assert.ok(req.validatedBody.scheduledDate instanceof Date);

  const invalidId = {
    body: { ...validMaintenance, vehicleId: "not-an-id" }
  };
  assert.match(runMiddleware(validateMaintenanceCreate, invalidId).message, /invalid format/);

  const negativeCost = {
    body: { ...validMaintenance, cost: -0.01 }
  };
  assert.match(runMiddleware(validateMaintenanceCreate, negativeCost).message, /at least 0/);

  const invalidStatus = {
    body: { ...validMaintenance, status: "completed" }
  };
  assert.match(runMiddleware(validateMaintenanceCreate, invalidStatus).message, /start as scheduled/);
});

test("trip and maintenance schemas enforce relationship and enum fields", async () => {
  const tripError = await new Trip({
    ...validTrip,
    vehicleId: "0123456789abcdef01234567",
    driverId: "abcdef0123456789abcdef01",
    scheduledStart: new Date(validTrip.scheduledStart),
    scheduledEnd: new Date(validTrip.scheduledEnd),
    status: "unknown"
  }).validate().then(
    () => null,
    (error) => error
  );
  assert.ok(tripError.errors.status);

  const maintenanceError = await new Maintenance({
    ...validMaintenance,
    vehicleId: "0123456789abcdef01234567",
    scheduledDate: new Date(validMaintenance.scheduledDate),
    category: "unknown",
    cost: -1
  }).validate().then(
    () => null,
    (error) => error
  );
  assert.ok(maintenanceError.errors.category);
  assert.ok(maintenanceError.errors.cost);
});

test("trip conflict queries cover overlapping assignments and exclude the current trip", () => {
  const tripId = "0123456789abcdef01234567";
  const query = buildTripConflictQuery(
    {
      vehicleId: validTrip.vehicleId,
      driverId: validTrip.driverId,
      scheduledStart: new Date(validTrip.scheduledStart),
      scheduledEnd: new Date(validTrip.scheduledEnd)
    },
    tripId
  );

  assert.deepEqual(query, {
    status: { $in: ["planned", "in_progress"] },
    scheduledStart: { $lt: new Date(validTrip.scheduledEnd) },
    scheduledEnd: { $gt: new Date(validTrip.scheduledStart) },
    $or: [
      { vehicleId: validTrip.vehicleId },
      { driverId: validTrip.driverId }
    ],
    _id: { $ne: tripId }
  });
  assert.equal(isTripTransitionAllowed("planned", "in_progress"), true);
  assert.equal(isTripTransitionAllowed("planned", "completed"), false);
  assert.equal(isTripTransitionAllowed("completed", "planned"), false);
});

test("maintenance transitions prevent reopening completed and cancelled records", () => {
  assert.equal(isMaintenanceTransitionAllowed("scheduled", "in_progress"), true);
  assert.equal(isMaintenanceTransitionAllowed("in_progress", "completed"), true);
  assert.equal(isMaintenanceTransitionAllowed("completed", "scheduled"), false);
  assert.equal(isMaintenanceTransitionAllowed("cancelled", "in_progress"), false);
});

test("trip assignment requires an available vehicle, active driver, and unexpired license", () => {
  const trip = { scheduledStart: new Date("2030-04-15T10:00:00Z") };
  const vehicle = { status: "available" };
  const driver = { status: "active", licenseExpiry: new Date("2030-04-15T00:00:00Z") };

  assert.equal(validateTripAssignment(vehicle, driver, trip), undefined);
  assert.throws(
    () => validateTripAssignment({ status: "maintenance" }, driver, trip),
    /Vehicle is not available/
  );
  assert.throws(
    () => validateTripAssignment(vehicle, { ...driver, status: "inactive" }, trip),
    /Driver is not active/
  );
  assert.throws(
    () => validateTripAssignment(vehicle, { ...driver, licenseExpiry: new Date("2030-04-14") }, trip),
    /license expires/
  );
});

test("trip creation checks related records and persists only after conflict checks", async (t) => {
  t.mock.method(Vehicle, "findById", () => ({
    lean: async () => ({ status: "available" })
  }));
  t.mock.method(Driver, "findById", () => ({
    lean: async () => ({
      status: "active",
      licenseExpiry: new Date("2030-12-31T23:59:59Z")
    })
  }));
  t.mock.method(Trip, "exists", async () => null);
  let created;
  t.mock.method(Trip, "create", async (trip) => {
    created = trip;
    return trip;
  });

  const trip = await createTrip({
    ...validTrip,
    vehicleId: "0123456789abcdef01234567",
    driverId: "abcdef0123456789abcdef01",
    scheduledStart: new Date("2030-04-15T10:00:00Z"),
    scheduledEnd: new Date("2030-04-15T12:00:00Z")
  });

  assert.equal(trip.status, "planned");
  assert.equal(created.vehicleId, "0123456789abcdef01234567");
});

test("trip creation rejects overlapping assignments and blocks deletion of referenced records", async (t) => {
  t.mock.method(Vehicle, "findById", () => ({
    lean: async () => ({ status: "available" })
  }));
  t.mock.method(Driver, "findById", () => ({
    lean: async () => ({
      status: "active",
      licenseExpiry: new Date("2030-12-31T23:59:59Z")
    })
  }));
  let tripExists = async () => ({ _id: "existing-trip" });
  t.mock.method(Trip, "exists", (...args) => tripExists(...args));
  t.mock.method(Trip, "create", async () => assert.fail("must reject conflicting trip"));

  await assert.rejects(
    createTrip({
      ...validTrip,
      vehicleId: "0123456789abcdef01234567",
      driverId: "abcdef0123456789abcdef01",
      scheduledStart: new Date("2030-04-15T10:00:00Z"),
      scheduledEnd: new Date("2030-04-15T12:00:00Z")
    }),
    { statusCode: 409 }
  );

  tripExists = async (query) =>
    Object.hasOwn(query, "driverId") ? { _id: "trip" } : null;
  t.mock.method(Maintenance, "exists", async () => ({ _id: "maintenance" }));
  await assert.rejects(ensureVehicleHasNoHistory("vehicle-id"), { statusCode: 409 });
  await assert.rejects(ensureDriverHasNoTrips("driver-id"), { statusCode: 409 });
});

test("trip transitions persist actual times and reject invalid lifecycle transitions", async (t) => {
  let current = {
    status: "planned",
    vehicleId: "0123456789abcdef01234567",
    driverId: "abcdef0123456789abcdef01",
    scheduledStart: new Date("2030-04-15T10:00:00Z"),
    scheduledEnd: new Date("2030-04-15T12:00:00Z"),
    toObject() {
      return { ...this };
    }
  };
  t.mock.method(Trip, "findById", async () => current);
  t.mock.method(Vehicle, "findById", () => ({
    lean: async () => ({ status: "available" })
  }));
  t.mock.method(Driver, "findById", () => ({
    lean: async () => ({
      status: "active",
      licenseExpiry: new Date("2030-12-31T23:59:59Z")
    })
  }));
  t.mock.method(Trip, "exists", async () => null);
  let updates;
  t.mock.method(Trip, "findByIdAndUpdate", async (_id, patch) => {
    updates = patch;
    return { ...current, ...patch };
  });

  const started = await updateTrip("0123456789abcdef01234567", {
    status: "in_progress"
  });
  assert.equal(started.status, "in_progress");
  assert.ok(updates.actualStart instanceof Date);

  current = {
    ...current,
    status: "completed",
    toObject() {
      return { ...this };
    }
  };
  await assert.rejects(
    updateTrip("0123456789abcdef01234567", { status: "planned" }),
    { statusCode: 409 }
  );
});

test("maintenance creation requires an existing vehicle and update enforces completion dates", async (t) => {
  t.mock.method(Vehicle, "findById", () => ({
    select: async () => ({ _id: "0123456789abcdef01234567" })
  }));
  let created;
  t.mock.method(Maintenance, "create", async (record) => {
    created = record;
    return record;
  });

  await createMaintenance({
    ...validMaintenance,
    vehicleId: "0123456789abcdef01234567",
    scheduledDate: new Date("2030-04-15")
  });
  assert.equal(created.status, "scheduled");

  const inProgressRecord = {
    status: "in_progress",
    scheduledDate: new Date("2030-04-15"),
    toObject() {
      return { ...this };
    }
  };
  t.mock.method(Maintenance, "findById", async () => inProgressRecord);
  t.mock.method(Maintenance, "findByIdAndUpdate", async (_id, updates) => updates);

  await assert.rejects(
    updateMaintenance("maintenance-id", { status: "completed" }),
    { statusCode: 400 }
  );
  const completed = await updateMaintenance("maintenance-id", {
    status: "completed",
    completedDate: new Date("2030-04-16")
  });
  assert.equal(completed.status, "completed");
});
