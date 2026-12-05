import { Router } from "express";
import {
  registerCustomer,
  registerWorker,
  login,
  logout,
  getMe,
} from "../controllers/authController.js";
import { authenticate } from "../middleware/authenticate.js";
import { registerLimiter, loginLimiter } from "../middleware/rateLimiters.js";

const router = Router();

router.post("/register/customer", registerLimiter, registerCustomer);
router.post("/register/worker", registerLimiter, registerWorker);
router.post("/login", loginLimiter, login);
router.post("/logout", logout);
router.get("/me", authenticate, getMe);

export default router;
