import { Router } from "express";
import {
  registerCustomer,
  registerWorker,
  login,
  logout,
} from "../controllers/authController.js";
import { registerLimiter, loginLimiter } from "../middleware/rateLimiters.js";

const router = Router();

router.post("/register/customer", registerLimiter, registerCustomer);
router.post("/register/worker", registerLimiter, registerWorker);
router.post("/login", loginLimiter, login);
router.post("/logout", logout);

export default router;
