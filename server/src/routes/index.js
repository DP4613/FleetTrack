import { Router } from "express";
import authRouter from "./auth.js";
import dashboardRouter from "./dashboard.js";
import driversRouter from "./drivers.js";
import maintenanceRouter from "./maintenance.js";
import reportsRouter from "./reports.js";
import tripsRouter from "./trips.js";
import vehiclesRouter from "./vehicles.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

router.get("/health", (req, res) => {
  res.json({ status: "ok" });
});
router.use("/auth", authRouter);
router.use(requireAuth);
router.use("/dashboard", dashboardRouter);
router.use("/reports", reportsRouter);
router.use("/trips", tripsRouter);
router.use("/maintenance", maintenanceRouter);
router.use("/vehicles", vehiclesRouter);
router.use("/drivers", driversRouter);

export default router;
