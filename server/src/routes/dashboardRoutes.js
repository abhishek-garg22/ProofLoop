import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import {
  getCustomerDashboard,
  getWorkerDashboard,
  listMyProjects,
} from "../controllers/dashboardController.js";

const router = Router();

router.use(authenticate);

router.get("/customer", authorize("customer"), getCustomerDashboard);
router.get("/worker", authorize("worker"), getWorkerDashboard);
router.get("/projects", authorize("worker"), listMyProjects);

export default router;
