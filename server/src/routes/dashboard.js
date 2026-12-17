import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { getDashboardSummary } from "../services/dashboardService.js";

const router = Router();

router.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const data = await getDashboardSummary();
    res.json({ data });
  })
);

export default router;
