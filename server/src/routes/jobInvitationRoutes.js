import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import {
  listJobInvitations,
  sendInvitation,
} from "../controllers/invitationController.js";

// Mounted at /api/jobs/:jobId/invitations ("mergeParams" makes :jobId available here).
const router = Router({ mergeParams: true });

router.use(authenticate);

router.post("/", authorize("customer"), sendInvitation);
router.get("/", authorize("customer"), listJobInvitations);

export default router;
