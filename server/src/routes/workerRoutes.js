import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { listWorkers } from "../controllers/workerController.js";

const router = Router();

router.use(authenticate);

router.get("/", authorize("customer"), listWorkers);

export default router;
