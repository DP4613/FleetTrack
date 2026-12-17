import { Router } from "express";
import Driver from "../models/driver.js";
import { createCrudHandlers } from "../controllers/createCrudHandlers.js";
import { ensureDriverHasNoTrips } from "../services/tripService.js";
import { validateObjectId } from "../validators/input.js";
import {
  validateDriverCreate,
  validateDriverList,
  validateDriverUpdate
} from "../validators/driver.js";

const router = Router();
const handlers = createCrudHandlers(Driver, {
  searchableFields: ["fullName", "licenseNumber"],
  filterFields: { status: "status" },
  beforeDelete: ensureDriverHasNoTrips
});

router
  .route("/")
  .get(validateDriverList, handlers.list)
  .post(validateDriverCreate, handlers.create);
router
  .route("/:id")
  .all(validateObjectId)
  .get(handlers.get)
  .patch(validateDriverUpdate, handlers.update)
  .delete(handlers.remove);

export default router;
