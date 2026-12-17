import assert from "node:assert/strict";
import test from "node:test";
import Driver from "../src/models/driver.js";
import Maintenance from "../src/models/maintenance.js";
import Trip from "../src/models/trip.js";
import Vehicle from "../src/models/vehicle.js";
import { getDashboardSummary } from "../src/services/dashboardService.js";

function findQuery(data) {
  return {
    sort() {
      return this;
    },
    limit() {
      return this;
    },
    populate() {
      return this;
    },
    lean: async () => data
  };
}

test("dashboard summary combines fleet counts, maintenance spend, and upcoming work", async (t) => {
  let vehicleCount = 0;
  t.mock.method(Vehicle, "countDocuments", async () =>
    vehicleCount++ === 0 ? 12 : 7
  );
  t.mock.method(Driver, "countDocuments", async () => 9);
  let tripCount = 0;
  t.mock.method(Trip, "countDocuments", async () =>
    tripCount++ === 0 ? 2 : 4
  );
  t.mock.method(Maintenance, "countDocuments", async () => 3);
  t.mock.method(Maintenance, "aggregate", async () => [{ totalCost: 1850 }]);
  t.mock.method(Trip, "find", () => findQuery([{ _id: "trip-1" }]));
  t.mock.method(Maintenance, "find", () => findQuery([{ _id: "maintenance-1" }]));

  const summary = await getDashboardSummary(new Date("2026-02-14T12:00:00Z"));

  assert.deepEqual(summary.totals, {
    totalVehicles: 12,
    availableVehicles: 7,
    activeDrivers: 9,
    tripsInProgress: 2,
    tripsToday: 4,
    openMaintenance: 3,
    monthlyMaintenanceCost: 1850
  });
  assert.equal(summary.upcomingTrips.length, 1);
  assert.equal(summary.upcomingMaintenance.length, 1);
});
