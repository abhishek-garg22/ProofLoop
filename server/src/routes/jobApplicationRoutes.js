import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import {
  applyToJob,
  listJobApplications,
} from "../controllers/applicationController.js";

// Mounted at /api/jobs/:jobId/applications ("mergeParams" makes :jobId available here).
const router = Router({ mergeParams: true });

router.use(authenticate);

router.post("/", authorize("worker"), applyToJob);
router.get("/", authorize("customer"), listJobApplications);

export default router;
