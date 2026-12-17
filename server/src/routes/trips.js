import { Router } from "express";
import Trip from "../models/trip.js";
import { createCrudHandlers } from "../controllers/createCrudHandlers.js";
import {
  createTrip,
  updateTrip
} from "../services/tripService.js";
import {
  validateObjectId
} from "../validators/input.js";
import {
  validateTripCreate,
  validateTripList,
  validateTripUpdate
} from "../validators/trip.js";

const router = Router();
const handlers = createCrudHandlers(Trip, {
  searchableFields: ["startLocation", "endLocation"],
  filterFields: { status: "status", vehicleId: "vehicleId", driverId: "driverId" },
  populate: [
    { path: "vehicleId", select: "registrationNumber make model" },
    { path: "driverId", select: "fullName licenseNumber" }
  ],
  createRecord: createTrip,
  updateRecord: updateTrip
});

router
  .route("/")
  .get(validateTripList, handlers.list)
  .post(validateTripCreate, handlers.create);
router
  .route("/:id")
  .all(validateObjectId)
  .get(handlers.get)
  .patch(validateTripUpdate, handlers.update)
  .delete(handlers.remove);

export default router;
