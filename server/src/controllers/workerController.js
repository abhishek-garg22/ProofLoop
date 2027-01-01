import Application from "../models/Application.js";
import Invitation from "../models/Invitation.js";
import Job from "../models/Job.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import { USER_ROLES } from "../utils/constants.js";
import { buildPagination, parsePagination } from "../utils/pagination.js";
import { WORKER_PUBLIC_FIELDS, toWorkerRef } from "../utils/userRefs.js";
import { validateWorkerSearch } from "../validators/workerValidators.js";

// Makes user text safe to use inside a regular expression, so "(" or ".*" are just characters.
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/workers?search=&jobId=&page=&limit=  (customers only)
//
// The worker directory. It returns only the public facts (name, profession, city,
// experience), NEVER email or phone. With `jobId` (it must be the caller's own job) each
// worker also shows their current invitation and application status for that job.
export const listWorkers = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { search, jobId } = validateWorkerSearch(req.query);

  if (jobId) {
    const owned = await Job.exists({ _id: jobId, customer: req.user._id });
    if (!owned) {
      throw ApiError.notFound("Job not found");
    }
  }

  const filter = { role: USER_ROLES.WORKER };
  if (search) {
    const pattern = new RegExp(escapeRegExp(search), "i");
    filter.$or = [
      { name: pattern },
      { "workerProfile.profession": pattern },
      { "workerProfile.city": pattern },
    ];
  }

  const [workers, total] = await Promise.all([
    User.find(filter)
      .select(WORKER_PUBLIC_FIELDS)
      .sort({ name: 1, _id: 1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  const applicationStatus = new Map();
  const invitationStatus = new Map();

  if (jobId && workers.length > 0) {
    const ids = workers.map((worker) => worker._id);

    const [applications, invitations] = await Promise.all([
      Application.find({ job: jobId, worker: { $in: ids } }).select(
        "worker status",
      ),
      Invitation.find({ job: jobId, worker: { $in: ids } }).select(
        "worker status",
      ),
    ]);

    applications.forEach((item) =>
      applicationStatus.set(String(item.worker), item.status),
    );
    invitations.forEach((item) =>
      invitationStatus.set(String(item.worker), item.status),
    );
  }

  res.json({
    workers: workers.map((worker) => ({
      ...toWorkerRef(worker),
      ...(jobId && {
        application: applicationStatus.get(String(worker._id)) ?? null,
        invitation: invitationStatus.get(String(worker._id)) ?? null,
      }),
    })),
    pagination: buildPagination({ page, limit, total }),
  });
};
