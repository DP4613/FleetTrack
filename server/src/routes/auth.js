import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  currentSession,
  login,
  logout,
  validateLogin
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: { message: "Too many login attempts. Try again later." } }
});

router.post("/login", loginLimiter, validateLogin, login);
router.use(requireAuth);
router.post("/logout", logout);
router.get("/me", currentSession);

export default router;
