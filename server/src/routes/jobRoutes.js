import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import {
  createJob,
  getJob,
  updateJob,
  publishJob,
  closeJob,
} from "../controllers/jobController.js";
import {
  searchMyJobs,
  searchOpenJobs,
} from "../controllers/jobSearchController.js";
import { releaseJob } from "../controllers/assignmentController.js";

const router = Router();

// Every job route needs a logged-in user.
router.use(authenticate);

router.post("/", authorize("customer"), createJob);
router.get("/", authorize("worker"), searchOpenJobs);
router.get("/mine", authorize("customer"), searchMyJobs); // must stay above "/:id"
router.get("/:id", authorize("customer", "worker"), getJob);
router.patch("/:id", authorize("customer"), updateJob);
router.post("/:id/publish", authorize("customer"), publishJob);
router.post("/:id/close", authorize("customer"), closeJob);
router.post("/:id/release", authorize("customer"), releaseJob);

export default router;
