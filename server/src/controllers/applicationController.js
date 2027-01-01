import Application from "../models/Application.js";
import Job from "../models/Job.js";
import ApiError from "../utils/ApiError.js";
import { APPLICATION_STATUSES } from "../utils/applicationConstants.js";
import { isObjectIdString } from "../utils/ids.js";
import { JOB_STATUSES } from "../utils/jobConstants.js";
import { buildPagination, parsePagination } from "../utils/pagination.js";
import { runInTransaction } from "../utils/transactions.js";
import {
  validateApplication,
  validateApplicationQuery,
} from "../validators/applicationValidators.js";

const statusChange = (status, userId) => ({
  status,
  changedAt: new Date(),
  changedBy: userId,
});

// Only the job facts a worker needs on their application list.
const summarizeJob = (job, userId) => {
  if (!job) return null;

  return {
    id: String(job._id),
    title: job.title,
    category: job.category,
    status: job.status,
    budget: job.budget,
    deadline: job.deadline,
    customer: job.customer
      ? { id: String(job.customer._id), name: job.customer.name }
      : null,
    assignedToMe: Boolean(
      job.assignedWorker && job.assignedWorker.equals(userId),
    ),
  };
};

// POST /api/jobs/:jobId/applications  (workers only)
//
// One transaction: (1) write to the job document, but only if it is still OPEN. That both
// counts the applicant and makes a simultaneous close/selection wait or retry, so an
// application can never be added to a job that stopped being open. (2) Create the
// application, or re-activate the worker's withdrawn one. If anything fails, nothing is saved.
export const applyToJob = async (req, res) => {
  const { jobId } = req.params;
  if (!isObjectIdString(jobId)) {
    throw ApiError.notFound("Job not found");
  }

  const { message, proposedAmount } = validateApplication(req.body);
  const workerId = req.user._id;

  let application;
  try {
    application = await runInTransaction(async (session) => {
      const job = await Job.findOneAndUpdate(
        { _id: jobId, status: JOB_STATUSES.OPEN },
        { $inc: { applicationCount: 1 } },
        { session, timestamps: false, returnDocument: "after" },
      );

      // Workers can only see open jobs, so any other job looks like a missing one.
      if (!job) {
        throw ApiError.notFound("Job not found");
      }

      const existing = await Application.findOne({
        job: job._id,
        worker: workerId,
      }).session(session);

      if (existing && existing.status !== APPLICATION_STATUSES.WITHDRAWN) {
        throw ApiError.conflict("You have already applied to this job");
      }

      if (existing) {
        // Applying again after a withdrawal: same record, new message, history kept.
        return Application.findOneAndUpdate(
          { _id: existing._id, status: APPLICATION_STATUSES.WITHDRAWN },
          {
            $set: {
              status: APPLICATION_STATUSES.PENDING,
              message,
              proposedAmount,
            },
            $push: {
              statusHistory: statusChange(
                APPLICATION_STATUSES.PENDING,
                workerId,
              ),
            },
          },
          { session, returnDocument: "after", runValidators: true },
        );
      }

      const [created] = await Application.create(
        [
          {
            job: job._id,
            worker: workerId,
            message,
            proposedAmount,
            source: "direct",
          },
        ],
        { session },
      );
      return created;
    });
  } catch (err) {
    if (err.code === 11000) {
      throw ApiError.conflict("You have already applied to this job");
    }
    throw err;
  }

  res.status(201).json({ application });
};

// GET /api/applications/mine?status=&job=&page=&limit=  (workers only)
export const listMyApplications = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { status, jobId } = validateApplicationQuery(req.query);

  const filter = { worker: req.user._id };
  if (status) filter.status = status;
  if (jobId) filter.job = jobId;

  const [applications, total] = await Promise.all([
    Application.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate({
        path: "job",
        select: "title category status budget deadline customer assignedWorker",
        populate: { path: "customer", select: "name" },
      }),
    Application.countDocuments(filter),
  ]);

  res.json({
    applications: applications.map((application) => ({
      ...application.toJSON(),
      job: summarizeJob(application.job, req.user._id),
    })),
    pagination: buildPagination({ page, limit, total }),
  });
};

// POST /api/applications/:id/withdraw  (workers only; only while pending)
// One transaction: mark the application withdrawn AND lower the job's counter.
export const withdrawApplication = async (req, res) => {
  const { id } = req.params;
  if (!isObjectIdString(id)) {
    throw ApiError.notFound("Application not found");
  }

  const application = await runInTransaction(async (session) => {
    const updated = await Application.findOneAndUpdate(
      { _id: id, worker: req.user._id, status: APPLICATION_STATUSES.PENDING },
      {
        $set: { status: APPLICATION_STATUSES.WITHDRAWN },
        $push: {
          statusHistory: statusChange(
            APPLICATION_STATUSES.WITHDRAWN,
            req.user._id,
          ),
        },
      },
      { session, returnDocument: "after" },
    );

    if (!updated) {
      const current = await Application.findOne({
        _id: id,
        worker: req.user._id,
      }).session(session);

      if (!current) {
        throw ApiError.notFound("Application not found");
      }
      throw ApiError.conflict(
        `An application that is ${current.status} cannot be withdrawn`,
      );
    }

    // The counter can never go below zero.
    await Job.updateOne(
      { _id: updated.job, applicationCount: { $gt: 0 } },
      { $inc: { applicationCount: -1 } },
      { session, timestamps: false },
    );

    return updated;
  });

  res.json({ application });
};

// GET /api/jobs/:jobId/applications?status=&page=&limit=  (the job's owner only)
// Shows each worker's public facts (name, profession, city, experience), never email or phone.
export const listJobApplications = async (req, res) => {
  const { jobId } = req.params;
  if (!isObjectIdString(jobId)) {
    throw ApiError.notFound("Job not found");
  }

  const owned = await Job.exists({ _id: jobId, customer: req.user._id });
  if (!owned) {
    throw ApiError.notFound("Job not found");
  }

  const { page, limit, skip } = parsePagination(req.query);
  const { status } = validateApplicationQuery(req.query);

  const filter = { job: jobId };
  if (status) filter.status = status;

  const [applications, total] = await Promise.all([
    Application.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate(
        "worker",
        "name workerProfile.profession workerProfile.city workerProfile.experienceYears",
      ),
    Application.countDocuments(filter),
  ]);

  res.json({
    applications,
    pagination: buildPagination({ page, limit, total }),
  });
};
