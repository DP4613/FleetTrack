import Maintenance from "../models/maintenance.js";
import Trip from "../models/trip.js";
import Vehicle from "../models/vehicle.js";
import Driver from "../models/driver.js";

export async function getDashboardSummary(now = new Date()) {
  const startOfDay = new Date(now);
  startOfDay.setUTCHours(0, 0, 0, 0);
  const startOfTomorrow = new Date(startOfDay);
  startOfTomorrow.setUTCDate(startOfTomorrow.getUTCDate() + 1);
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const startOfNextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const upcomingWindow = new Date(startOfDay);
  upcomingWindow.setUTCDate(upcomingWindow.getUTCDate() + 7);

  const [
    totalVehicles,
    availableVehicles,
    activeDrivers,
    tripsInProgress,
    tripsToday,
    openMaintenance,
    monthlyMaintenance,
    upcomingTrips,
    upcomingMaintenance
  ] = await Promise.all([
    Vehicle.countDocuments(),
    Vehicle.countDocuments({ status: "available" }),
    Driver.countDocuments({ status: "active" }),
    Trip.countDocuments({ status: "in_progress" }),
    Trip.countDocuments({
      scheduledStart: { $gte: startOfDay, $lt: startOfTomorrow },
      status: { $ne: "cancelled" }
    }),
    Maintenance.countDocuments({ status: { $in: ["scheduled", "in_progress"] } }),
    Maintenance.aggregate([
      {
        $match: {
          status: "completed",
          completedDate: { $gte: startOfMonth, $lt: startOfNextMonth }
        }
      },
      {
        $group: {
          _id: null,
          totalCost: { $sum: { $ifNull: ["$cost", 0] } }
        }
      }
    ]),
    Trip.find({
      status: "planned",
      scheduledStart: { $gte: now, $lt: upcomingWindow }
    })
      .sort({ scheduledStart: 1 })
      .limit(5)
      .populate([
        { path: "vehicleId", select: "registrationNumber make model" },
        { path: "driverId", select: "fullName" }
      ])
      .lean(),
    Maintenance.find({
      status: { $in: ["scheduled", "in_progress"] },
      scheduledDate: { $gte: startOfDay, $lt: upcomingWindow }
    })
      .sort({ scheduledDate: 1 })
      .limit(5)
      .populate({ path: "vehicleId", select: "registrationNumber make model" })
      .lean()
  ]);

  return {
    totals: {
      totalVehicles,
      availableVehicles,
      activeDrivers,
      tripsInProgress,
      tripsToday,
      openMaintenance,
      monthlyMaintenanceCost: monthlyMaintenance[0]?.totalCost || 0
    },
    upcomingTrips,
    upcomingMaintenance
  };
}
