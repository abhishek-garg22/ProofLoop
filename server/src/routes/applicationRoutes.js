import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import {
  listMyApplications,
  withdrawApplication,
} from "../controllers/applicationController.js";
import { selectApplication } from "../controllers/assignmentController.js";

const router = Router();

router.use(authenticate);

router.get("/mine", authorize("worker"), listMyApplications); // must stay above "/:id/..."
router.post("/:id/withdraw", authorize("worker"), withdrawApplication);
router.post("/:id/select", authorize("customer"), selectApplication);

export default router;
