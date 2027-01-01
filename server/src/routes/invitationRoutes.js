import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import {
  acceptInvitation,
  cancelInvitation,
  declineInvitation,
  listMyInvitations,
} from "../controllers/invitationController.js";

const router = Router();

router.use(authenticate);

router.get("/mine", authorize("worker"), listMyInvitations); // must stay above "/:id/..."
router.post("/:id/accept", authorize("worker"), acceptInvitation);
router.post("/:id/decline", authorize("worker"), declineInvitation);
router.post("/:id/cancel", authorize("customer"), cancelInvitation);

export default router;
