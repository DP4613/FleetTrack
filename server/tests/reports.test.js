import assert from "node:assert/strict";
import test from "node:test";
import Maintenance from "../src/models/maintenance.js";
import Trip from "../src/models/trip.js";
import Vehicle from "../src/models/vehicle.js";
import { getFleetReport } from "../src/services/reportService.js";
import { validateReportRange } from "../src/validators/input.js";

function runMiddleware(middleware, req) {
  let error;
  middleware(req, {}, (nextError) => {
    error = nextError;
  });
  return error;
}

test("report range validation accepts inclusive dates and rejects invalid ranges", () => {
  const req = { query: { from: "2026-01-01", to: "2026-02-01" } };
  assert.equal(runMiddleware(validateReportRange, req), undefined);
  assert.equal(req.validatedRange.startDate.toISOString(), "2026-01-01T00:00:00.000Z");
  assert.equal(req.validatedRange.endExclusive.toISOString(), "2026-02-02T00:00:00.000Z");
  assert.equal(req.validatedRange.days, 32);

  assert.match(
    runMiddleware(validateReportRange, { query: { from: "2026-02-01", to: "2026-01-01" } }).message,
    /on or before/
  );
  assert.match(
    runMiddleware(validateReportRange, { query: { from: "2026-02-30" } }).message,
    /valid YYYY-MM-DD/
  );
  assert.match(
    runMiddleware(validateReportRange, { query: { debug: "true" } }).message,
    /Unknown query parameter/
  );
  assert.match(
    runMiddleware(validateReportRange, { query: { from: "2024-01-01", to: "2026-01-01" } }).message,
    /cannot exceed 366/
  );
});

test("fleet report aggregates trip, maintenance, and active fleet utilization metrics", async (t) => {
  const trips = [
    [{ totalTrips: 4, completedTrips: 3, totalDistanceKm: 640 }],
    [{ registrationNumber: "AB-1", tripCount: 3, distanceKm: 400 }],
    [{ fullName: "Taylor Driver", tripCount: 2, completedTrips: 2, distanceKm: 300 }]
  ];
  let tripAggregateIndex = 0;
  const tripPipelines = [];
  t.mock.method(Trip, "aggregate", async (pipeline) => {
    tripPipelines.push(pipeline);
    return trips[tripAggregateIndex++];
  });
  t.mock.method(Trip, "distinct", async () => [
    "vehicle-active-1",
    "vehicle-active-2",
    "vehicle-inactive"
  ]);
  let maintenanceAggregateIndex = 0;
  const maintenancePipelines = [];
  t.mock.method(Maintenance, "aggregate", async (pipeline) => {
    maintenancePipelines.push(pipeline);
    return maintenanceAggregateIndex++ === 0
      ? [{ totalRecords: 3, completedRecords: 2, totalCost: 1250 }]
      : [{ _id: "routine", recordCount: 2, totalCost: 750 }];
  });
  t.mock.method(Vehicle, "distinct", async () => [
    "vehicle-active-1",
    "vehicle-active-2"
  ]);

  const report = await getFleetReport({
    from: "2026-01-01",
    to: "2026-01-31",
    startDate: new Date("2026-01-01T00:00:00Z"),
    endExclusive: new Date("2026-02-01T00:00:00Z")
  });

  assert.deepEqual(report.period, { from: "2026-01-01", to: "2026-01-31" });
  assert.equal(report.trips.totalTrips, 4);
  assert.equal(report.maintenance.totalCost, 1250);
  assert.equal(report.utilization.activeVehicles, 2);
  assert.equal(report.utilization.vehiclesUsed, 2);
  assert.equal(report.utilization.percent, 100);
  assert.equal(report.byVehicle[0].registrationNumber, "AB-1");
  assert.equal(report.byDriver[0].fullName, "Taylor Driver");
  assert.equal(report.maintenanceByCategory[0]._id, "routine");
  assert.deepEqual(tripPipelines[0][0], {
    $match: { scheduledStart: { $gte: new Date("2026-01-01T00:00:00Z"), $lt: new Date("2026-02-01T00:00:00Z") } }
  });
  assert.deepEqual(
    maintenancePipelines[0][1].$group.totalCost.$sum.$cond[0],
    { $eq: ["$status", "completed"] }
  );
  assert.deepEqual(
    maintenancePipelines[1][1].$group.totalCost.$sum.$cond[0],
    { $eq: ["$status", "completed"] }
  );
});

test("fleet report returns zero summaries when the selected period has no records", async (t) => {
  t.mock.method(Trip, "aggregate", async () => []);
  t.mock.method(Trip, "distinct", async () => []);
  t.mock.method(Maintenance, "aggregate", async () => []);
  t.mock.method(Vehicle, "distinct", async () => []);

  const report = await getFleetReport({
    from: "2026-01-01",
    to: "2026-01-31",
    startDate: new Date("2026-01-01T00:00:00Z"),
    endExclusive: new Date("2026-02-01T00:00:00Z")
  });

  assert.deepEqual(report.trips, {
    totalTrips: 0,
    completedTrips: 0,
    totalDistanceKm: 0
  });
  assert.deepEqual(report.maintenance, {
    totalRecords: 0,
    completedRecords: 0,
    totalCost: 0
  });
  assert.equal(report.utilization.percent, 0);
});
