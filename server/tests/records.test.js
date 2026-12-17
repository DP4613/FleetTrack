import assert from "node:assert/strict";
import test from "node:test";
import Driver from "../src/models/driver.js";
import Vehicle from "../src/models/vehicle.js";
import { validateObjectId, validateUpdateBody } from "../src/validators/input.js";
import {
  validateDriverCreate,
  validateDriverList
} from "../src/validators/driver.js";
import {
  validateVehicleCreate,
  validateVehicleList
} from "../src/validators/vehicle.js";

function runMiddleware(middleware, req) {
  let error;
  middleware(req, {}, (nextError) => {
    error = nextError;
  });
  return error;
}

const validVehicle = {
  registrationNumber: " ab-123 ",
  make: "Fleet Motors",
  model: "Transit",
  year: 2024,
  type: "van"
};

const validDriver = {
  fullName: "Taylor Driver",
  licenseNumber: " lic-123 ",
  licenseExpiry: "2030-04-15",
  phone: "+1 555 123 4567"
};

test("vehicle create validation trims and normalizes registration numbers", () => {
  const req = { body: validVehicle };

  assert.equal(runMiddleware(validateVehicleCreate, req), undefined);
  assert.equal(req.validatedBody.registrationNumber, "AB-123");
  assert.equal(req.validatedBody.make, "Fleet Motors");
});

test("vehicle create validation rejects missing fields and invalid numeric values", () => {
  for (const field of ["registrationNumber", "make", "model", "year", "type"]) {
    const body = { ...validVehicle };
    delete body[field];
    assert.match(
      runMiddleware(validateVehicleCreate, { body }).message,
      new RegExp(`${field} is required`)
    );
  }

  const missing = { body: { ...validVehicle, make: " " } };
  assert.match(runMiddleware(validateVehicleCreate, missing).message, /make is required/);

  const invalidOdometer = {
    body: { ...validVehicle, odometerKm: -1 }
  };
  assert.match(runMiddleware(validateVehicleCreate, invalidOdometer).message, /at least 0/);

  const invalidYear = { body: { ...validVehicle, year: 2024.5 } };
  assert.match(runMiddleware(validateVehicleCreate, invalidYear).message, /integer/);
});

test("vehicle validation rejects unknown fields and invalid status values", () => {
  const unknown = { body: { ...validVehicle, unexpected: true } };
  assert.match(runMiddleware(validateVehicleCreate, unknown).message, /Unknown field/);

  const invalidStatus = { body: { ...validVehicle, status: "decommissioned" } };
  assert.match(runMiddleware(validateVehicleCreate, invalidStatus).message, /must be one of/);
});

test("driver validation requires a real date and a valid phone number", () => {
  for (const field of ["fullName", "licenseNumber", "licenseExpiry", "phone"]) {
    const body = { ...validDriver };
    delete body[field];
    assert.match(
      runMiddleware(validateDriverCreate, { body }).message,
      new RegExp(`${field} is required`)
    );
  }

  const req = { body: validDriver };
  assert.equal(runMiddleware(validateDriverCreate, req), undefined);
  assert.equal(req.validatedBody.licenseNumber, "LIC-123");
  assert.equal(req.validatedBody.licenseExpiry.toISOString(), "2030-04-15T00:00:00.000Z");

  const impossibleDate = {
    body: { ...validDriver, licenseExpiry: "2030-02-31" }
  };
  assert.match(runMiddleware(validateDriverCreate, impossibleDate).message, /valid date/);

  const invalidPhone = { body: { ...validDriver, phone: "call me" } };
  assert.match(runMiddleware(validateDriverCreate, invalidPhone).message, /invalid format/);

  const invalidStatus = { body: { ...validDriver, status: "on_leave" } };
  assert.match(runMiddleware(validateDriverCreate, invalidStatus).message, /must be one of/);
});

test("list validation bounds pagination and accepts only known filters", () => {
  const defaults = { query: {} };
  assert.equal(runMiddleware(validateVehicleList, defaults), undefined);
  assert.deepEqual(defaults.validatedQuery, {
    page: 1,
    limit: 20,
    search: undefined,
    filters: {}
  });

  const req = { query: { page: "2", limit: "25", status: "available", search: "van" } };
  assert.equal(runMiddleware(validateVehicleList, req), undefined);
  assert.deepEqual(req.validatedQuery, {
    page: 2,
    limit: 25,
    search: "van",
    filters: { status: "available" }
  });

  const tooLarge = { query: { limit: "101" } };
  assert.match(runMiddleware(validateVehicleList, tooLarge).message, /at most 100/);

  const invalidFilter = { query: { status: "active" } };
  assert.match(runMiddleware(validateVehicleList, invalidFilter).message, /must be one of/);

  const objectFilter = { query: { status: { $ne: "inactive" } } };
  assert.match(runMiddleware(validateDriverList, objectFilter).message, /must be a string/);

  const malformedPage = { query: { page: "01" } };
  assert.match(runMiddleware(validateVehicleList, malformedPage).message, /positive integer/);

  const longSearch = { query: { search: "x".repeat(101) } };
  assert.match(runMiddleware(validateVehicleList, longSearch).message, /at most 100/);
});

test("partial updates reject empty and unknown payloads", () => {
  const validateUpdate = validateUpdateBody({
    name: { type: "string", required: true }
  });

  assert.match(runMiddleware(validateUpdate, { body: {} }).message, /at least one field/);
  assert.match(
    runMiddleware(validateUpdate, { body: { $set: { name: "ignored" } } }).message,
    /Unknown field/
  );
});

test("record ids must be 24-character hexadecimal strings", () => {
  assert.equal(runMiddleware(validateObjectId, { params: { id: "0123456789abcdef01234567" } }), undefined);
  assert.match(
    runMiddleware(validateObjectId, { params: { id: "not-an-id" } }).message,
    /Invalid record id/
  );
});

test("vehicle and driver schemas enforce required and enum fields", async () => {
  const vehicleError = await new Vehicle({ ...validVehicle, type: "spaceship" }).validate().then(
    () => null,
    (error) => error
  );
  assert.ok(vehicleError.errors.type);

  const driverError = await new Driver({ fullName: "Taylor Driver" }).validate().then(
    () => null,
    (error) => error
  );
  assert.ok(driverError.errors.licenseNumber);
  assert.ok(driverError.errors.licenseExpiry);
});

test("vehicle and driver schemas normalize fields and apply defaults", async () => {
  const vehicle = new Vehicle({
    ...validVehicle,
    registrationNumber: " ab-123 ",
    make: " Fleet Motors ",
    model: " Transit "
  });
  await vehicle.validate();
  assert.equal(vehicle.registrationNumber, "AB-123");
  assert.equal(vehicle.make, "Fleet Motors");
  assert.equal(vehicle.model, "Transit");
  assert.equal(vehicle.status, "available");
  assert.equal(vehicle.odometerKm, 0);
  assert.equal(vehicle.notes, "");

  const driver = new Driver({
    ...validDriver,
    fullName: " Taylor Driver ",
    licenseNumber: " lic-123 ",
    phone: " +1 555 123 4567 "
  });
  await driver.validate();
  assert.equal(driver.fullName, "Taylor Driver");
  assert.equal(driver.licenseNumber, "LIC-123");
  assert.equal(driver.phone, "+1 555 123 4567");
  assert.equal(driver.status, "active");
  assert.equal(driver.notes, "");
});
