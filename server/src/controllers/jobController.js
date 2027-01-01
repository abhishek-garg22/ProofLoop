import Job from "../models/Job.js";
import ApiError from "../utils/ApiError.js";
import { USER_ROLES } from "../utils/constants.js";
import { isAfterToday } from "../utils/dates.js";
import {
  EDITABLE_JOB_FIELDS,
  JOB_STATUSES,
  canTransition,
} from "../utils/jobConstants.js";
import { buildPagination, parsePagination } from "../utils/pagination.js";
import {
  validateCreateJob,
  validateJobUpdate,
  validateMyJobsQuery,
} from "../validators/jobValidators.js";

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const STALE_JOB_MESSAGE =
  "This job was changed by another request. Reload it and try again.";

const describeStatus = (status) => status.replace("_", " ");

// A malformed id gets the same 404 as a missing job, so nothing is revealed about what exists.
const assertValidJobId = (id) => {
  if (typeof id !== "string" || !OBJECT_ID_PATTERN.test(id)) {
    throw ApiError.notFound("Job not found");
  }
};

// Loads a job only if it belongs to the logged-in customer. Someone else's job is
// indistinguishable from a missing one (404).
const loadOwnedJob = async (req) => {
  assertValidJobId(req.params.id);

  const job = await Job.findOne({ _id: req.params.id, customer: req.user._id });
  if (!job) {
    throw ApiError.notFound("Job not found");
  }

  return job;
};

// POST /api/jobs  (customers only)
// The job always starts as a draft. The owner is the logged-in customer; status,
// customer and the other server-controlled fields in the request are ignored.
export const createJob = async (req, res) => {
  const data = validateCreateJob(req.body);

  const job = await Job.create({
    ...data,
    customer: req.user._id,
    status: JOB_STATUSES.DRAFT,
  });
  await job.populate("customer", "name");

  res.status(201).json({ job: job.toOwnerJSON() });
};

// GET /api/jobs  (workers only): the open jobs, newest published first
export const listJobs = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = { status: JOB_STATUSES.OPEN };

  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .sort({ publishedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("customer", "name"),
    Job.countDocuments(filter),
  ]);

  res.json({ jobs, pagination: buildPagination({ page, limit, total }) });
};

// GET /api/jobs/mine  (customers only): your own jobs, most recently updated first
export const listMyJobs = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { status } = validateMyJobsQuery(req.query);

  const filter = { customer: req.user._id };
  if (status) {
    filter.status = status;
  }

  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("customer", "name"),
    Job.countDocuments(filter),
  ]);

  res.json({ jobs, pagination: buildPagination({ page, limit, total }) });
};

// GET /api/jobs/:id
// - the owning customer sees the job in ANY status, with its history
// - a worker sees OPEN jobs, and any job that is ASSIGNED to that worker
// - everyone else gets a 404
export const getJob = async (req, res) => {
  assertValidJobId(req.params.id);

  const job = await Job.findById(req.params.id);
  if (!job) {
    throw ApiError.notFound("Job not found");
  }

  const isWorker = req.user.role === USER_ROLES.WORKER;
  const isOwner =
    req.user.role === USER_ROLES.CUSTOMER && job.customer.equals(req.user._id);
  const isAssignedToMe =
    isWorker && Boolean(job.assignedWorker?.equals(req.user._id));
  const isPublicView =
    isWorker && (job.status === JOB_STATUSES.OPEN || isAssignedToMe);

  if (!isOwner && !isPublicView) {
    throw ApiError.notFound("Job not found");
  }

  await job.populate("customer", "name");
  res.json({ job: isOwner ? job.toOwnerJSON() : job.toJSON() });
};

// PATCH /api/jobs/:id  (owner only)
// Draft: every field can be edited. Open: only description, skills and deadline.
// Any other status: read-only.
export const updateJob = async (req, res) => {
  const job = await loadOwnedJob(req);

  const editableFields = EDITABLE_JOB_FIELDS[job.status];
  if (!editableFields) {
    throw ApiError.conflict(
      `A job that is ${describeStatus(job.status)} cannot be edited`,
    );
  }

  const { values, providedFields } = validateJobUpdate(req.body);

  const lockedFields = providedFields.filter(
    (field) => !editableFields.includes(field),
  );
  if (lockedFields.length > 0) {
    throw ApiError.conflict(
      `Some fields cannot be changed while the job is ${describeStatus(job.status)}`,
      Object.fromEntries(
        lockedFields.map((field) => [
          field,
          `Cannot be changed while the job is ${describeStatus(job.status)}`,
        ]),
      ),
    );
  }

  // The status in the filter makes the write fail if the job changed since we read it.
  const updated = await Job.findOneAndUpdate(
    { _id: job._id, customer: req.user._id, status: job.status },
    { $set: values },
    { returnDocument: "after", runValidators: true },
  ).populate("customer", "name");

  if (!updated) {
    throw ApiError.conflict(STALE_JOB_MESSAGE);
  }

  res.json({ job: updated.toOwnerJSON() });
};

// Moves a job to a new status. The database update only succeeds if the job is STILL
// in the status we checked, so simultaneous requests cannot both succeed.
const changeStatus = async (
  req,
  res,
  { allowedFrom, to, verb, precondition },
) => {
  const job = await loadOwnedJob(req);

  if (!allowedFrom.includes(job.status) || !canTransition(job.status, to)) {
    throw ApiError.conflict(
      `A job that is ${describeStatus(job.status)} cannot be ${verb}`,
    );
  }

  if (precondition) {
    precondition(job);
  }

  const now = new Date();
  const set = { status: to };
  if (to === JOB_STATUSES.OPEN) {
    set.publishedAt = now;
  }

  const updated = await Job.findOneAndUpdate(
    { _id: job._id, customer: req.user._id, status: job.status },
    {
      $set: set,
      $push: {
        statusHistory: { status: to, changedAt: now, changedBy: req.user._id },
      },
    },
    { returnDocument: "after" },
  ).populate("customer", "name");

  if (!updated) {
    throw ApiError.conflict(STALE_JOB_MESSAGE);
  }

  res.json({ job: updated.toOwnerJSON() });
};

// POST /api/jobs/:id/publish  (owner only): draft -> open
export const publishJob = (req, res) =>
  changeStatus(req, res, {
    allowedFrom: [JOB_STATUSES.DRAFT],
    to: JOB_STATUSES.OPEN,
    verb: "published",
    // The deadline was valid when the draft was saved but may have passed since.
    precondition: (job) => {
      if (!isAfterToday(job.deadline)) {
        throw ApiError.badRequest("Validation failed", {
          deadline:
            "The deadline must be a future date. Edit the job before publishing.",
        });
      }
    },
  });

// POST /api/jobs/:id/close  (owner only): draft or open -> cancelled
// Jobs that are already assigned or in progress cannot be closed here; those go through
// release and the agreement and dispute flows in later phases.
export const closeJob = (req, res) =>
  changeStatus(req, res, {
    allowedFrom: [JOB_STATUSES.DRAFT, JOB_STATUSES.OPEN],
    to: JOB_STATUSES.CANCELLED,
    verb: "closed",
  });
