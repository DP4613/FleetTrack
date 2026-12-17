import { Router } from "express";
import Maintenance from "../models/maintenance.js";
import { createCrudHandlers } from "../controllers/createCrudHandlers.js";
import {
  createMaintenance,
  updateMaintenance
} from "../services/maintenanceService.js";
import { validateObjectId } from "../validators/input.js";
import {
  validateMaintenanceCreate,
  validateMaintenanceList,
  validateMaintenanceUpdate
} from "../validators/maintenance.js";

const router = Router();
const handlers = createCrudHandlers(Maintenance, {
  searchableFields: ["description"],
  filterFields: { status: "status", vehicleId: "vehicleId" },
  populate: [{ path: "vehicleId", select: "registrationNumber make model" }],
  createRecord: createMaintenance,
  updateRecord: updateMaintenance
});

router
  .route("/")
  .get(validateMaintenanceList, handlers.list)
  .post(validateMaintenanceCreate, handlers.create);
router
  .route("/:id")
  .all(validateObjectId)
  .get(handlers.get)
  .patch(validateMaintenanceUpdate, handlers.update)
  .delete(handlers.remove);

export default router;
