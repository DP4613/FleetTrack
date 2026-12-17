import Maintenance from "../models/maintenance.js";
import Trip from "../models/trip.js";
import Vehicle from "../models/vehicle.js";

export async function getFleetReport({ from, to, startDate, endExclusive }) {
  const [
    tripSummary,
    byVehicle,
    byDriver,
    maintenanceSummary,
    maintenanceByCategory,
    activeVehicleIds
  ] =
    await Promise.all([
      Trip.aggregate([
        { $match: { scheduledStart: { $gte: startDate, $lt: endExclusive } } },
        {
          $group: {
            _id: null,
            totalTrips: { $sum: 1 },
            completedTrips: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
            totalDistanceKm: { $sum: { $ifNull: ["$distanceKm", 0] } }
          }
        }
      ]),
      Trip.aggregate([
        { $match: { scheduledStart: { $gte: startDate, $lt: endExclusive }, status: { $ne: "cancelled" } } },
        {
          $group: {
            _id: "$vehicleId",
            tripCount: { $sum: 1 },
            distanceKm: { $sum: { $ifNull: ["$distanceKm", 0] } }
          }
        },
        {
          $lookup: {
            from: Vehicle.collection.name,
            localField: "_id",
            foreignField: "_id",
            as: "vehicle"
          }
        },
        { $unwind: "$vehicle" },
        {
          $project: {
            _id: 0,
            vehicleId: "$_id",
            registrationNumber: "$vehicle.registrationNumber",
            make: "$vehicle.make",
            model: "$vehicle.model",
            tripCount: 1,
            distanceKm: 1
          }
        },
        { $sort: { tripCount: -1, registrationNumber: 1 } },
        { $limit: 10 }
      ]),
      Trip.aggregate([
        { $match: { scheduledStart: { $gte: startDate, $lt: endExclusive }, status: { $ne: "cancelled" } } },
        {
          $group: {
            _id: "$driverId",
            tripCount: { $sum: 1 },
            completedTrips: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
            distanceKm: { $sum: { $ifNull: ["$distanceKm", 0] } }
          }
        },
        {
          $lookup: {
            from: "drivers",
            localField: "_id",
            foreignField: "_id",
            as: "driver"
          }
        },
        { $unwind: "$driver" },
        {
          $project: {
            _id: 0,
            driverId: "$_id",
            fullName: "$driver.fullName",
            tripCount: 1,
            completedTrips: 1,
            distanceKm: 1
          }
        },
        { $sort: { tripCount: -1, fullName: 1 } },
        { $limit: 10 }
      ]),
      Maintenance.aggregate([
        { $match: { scheduledDate: { $gte: startDate, $lt: endExclusive } } },
        {
          $group: {
            _id: null,
            totalRecords: { $sum: 1 },
            completedRecords: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
            totalCost: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "completed"] },
                  { $ifNull: ["$cost", 0] },
                  0
                ]
              }
            }
          }
        }
      ]),
      Maintenance.aggregate([
        { $match: { scheduledDate: { $gte: startDate, $lt: endExclusive } } },
        {
          $group: {
            _id: "$category",
            recordCount: { $sum: 1 },
            totalCost: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "completed"] },
                  { $ifNull: ["$cost", 0] },
                  0
                ]
              }
            }
          }
        },
        { $sort: { totalCost: -1 } }
      ]),
      Vehicle.distinct("_id", { status: { $ne: "inactive" } })
    ]);

  const activeVehicleIdSet = new Set(activeVehicleIds.map(String));
  const allVehiclesUsed = await Trip.distinct("vehicleId", {
    scheduledStart: { $gte: startDate, $lt: endExclusive },
    status: { $ne: "cancelled" }
  });
  const activeVehiclesUsed = allVehiclesUsed.filter((id) => activeVehicleIdSet.has(String(id)));

  return {
    period: { from, to },
    trips: tripSummary[0] || { totalTrips: 0, completedTrips: 0, totalDistanceKm: 0 },
    maintenance: maintenanceSummary[0] || { totalRecords: 0, completedRecords: 0, totalCost: 0 },
    utilization: {
      activeVehicles: activeVehicleIds.length,
      vehiclesUsed: activeVehiclesUsed.length,
      percent: activeVehicleIds.length
        ? Math.round((activeVehiclesUsed.length / activeVehicleIds.length) * 100)
        : 0
    },
    byVehicle,
    byDriver,
    maintenanceByCategory
  };
}
