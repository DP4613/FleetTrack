import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { getFleetReport } from "../services/reportService.js";
import { validateReportRange } from "../validators/input.js";

const router = Router();

router.get(
  "/",
  validateReportRange,
  asyncHandler(async (req, res) => {
    const data = await getFleetReport(req.validatedRange);
    res.json({ data });
  })
);

export default router;
