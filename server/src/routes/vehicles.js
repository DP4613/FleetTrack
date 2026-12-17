import { Router } from "express";
import Vehicle from "../models/vehicle.js";
import { createCrudHandlers } from "../controllers/createCrudHandlers.js";
import { ensureVehicleHasNoHistory } from "../services/tripService.js";
import { validateObjectId } from "../validators/input.js";
import {
  validateVehicleCreate,
  validateVehicleList,
  validateVehicleUpdate
} from "../validators/vehicle.js";

const router = Router();
const handlers = createCrudHandlers(Vehicle, {
  searchableFields: ["registrationNumber", "make", "model"],
  filterFields: { status: "status", type: "type" },
  beforeDelete: ensureVehicleHasNoHistory
});

router
  .route("/")
  .get(validateVehicleList, handlers.list)
  .post(validateVehicleCreate, handlers.create);
router
  .route("/:id")
  .all(validateObjectId)
  .get(handlers.get)
  .patch(validateVehicleUpdate, handlers.update)
  .delete(handlers.remove);

export default router;
