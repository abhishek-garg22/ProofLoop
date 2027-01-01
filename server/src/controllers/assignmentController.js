import Application from "../models/Application.js";
import Job from "../models/Job.js";
import ApiError from "../utils/ApiError.js";
import { APPLICATION_STATUSES } from "../utils/applicationConstants.js";
import { isObjectIdString } from "../utils/ids.js";
import { JOB_STATUSES } from "../utils/jobConstants.js";
import { runInTransaction } from "../utils/transactions.js";
import { WORKER_PUBLIC_FIELDS } from "../utils/userRefs.js";

const describeStatus = (status) => status.replace("_", " ");

const statusChange = (status, at, userId) => ({
  status,
  changedAt: at,
  changedBy: userId,
});

// Loads what the response needs after the transaction has committed.
const respondWithJobAndApplication = async (res, job, application) => {
  await job.populate([
    { path: "customer", select: "name" },
    { path: "assignedWorker", select: "name" },
  ]);
  await application.populate("worker", WORKER_PUBLIC_FIELDS);

  res.json({ job: job.toOwnerJSON(), application });
};

// POST /api/applications/:id/select  (the job's owner only)
//
// ONE transaction changes two records together: the job (open -> assigned, worker set)
// and the application (pending -> selected). If the second step fails, the first is undone.
// The job update comes first and is conditional on the job still being open, so two
// simultaneous selections can never both succeed.
export const selectApplication = async (req, res) => {
  const { id } = req.params;
  if (!isObjectIdString(id)) {
    throw ApiError.notFound("Application not found");
  }

  // Someone else's application looks exactly like a missing one.
  const application = await Application.findById(id);
  const job = application
    ? await Job.findOne({ _id: application.job, customer: req.user._id })
    : null;
  if (!application || !job) {
    throw ApiError.notFound("Application not found");
  }

  const result = await runInTransaction(async (session) => {
    const now = new Date();

    const updatedJob = await Job.findOneAndUpdate(
      { _id: job._id, customer: req.user._id, status: JOB_STATUSES.OPEN },
      {
        $set: {
          status: JOB_STATUSES.ASSIGNED,
          assignedWorker: application.worker,
        },
        $push: {
          statusHistory: statusChange(JOB_STATUSES.ASSIGNED, now, req.user._id),
        },
      },
      { session, returnDocument: "after" },
    );

    if (!updatedJob) {
      const current = await Job.findById(job._id).session(session);
      throw ApiError.conflict(
        `A job that is ${describeStatus(current?.status ?? job.status)} cannot have a worker selected`,
      );
    }

    const updatedApplication = await Application.findOneAndUpdate(
      {
        _id: application._id,
        job: job._id,
        status: APPLICATION_STATUSES.PENDING,
      },
      {
        $set: { status: APPLICATION_STATUSES.SELECTED },
        $push: {
          statusHistory: statusChange(
            APPLICATION_STATUSES.SELECTED,
            now,
            req.user._id,
          ),
        },
      },
      { session, returnDocument: "after" },
    );

    if (!updatedApplication) {
      const current = await Application.findById(application._id).session(
        session,
      );
      throw ApiError.conflict(
        `An application that is ${current?.status ?? application.status} cannot be selected`,
      );
    }

    return { job: updatedJob, application: updatedApplication };
  });

  await respondWithJobAndApplication(res, result.job, result.application);
};

// POST /api/jobs/:id/release  (the job's owner only; only while assigned)
//
// ONE transaction: the job goes back to open and the worker is cleared, and the selected
// application goes back to pending. The history is only appended to, so it reads
// pending -> selected -> pending. Nothing is ever deleted or rewritten.
export const releaseJob = async (req, res) => {
  const { id } = req.params;
  if (!isObjectIdString(id)) {
    throw ApiError.notFound("Job not found");
  }

  const job = await Job.findOne({ _id: id, customer: req.user._id });
  if (!job) {
    throw ApiError.notFound("Job not found");
  }

  const result = await runInTransaction(async (session) => {
    const now = new Date();

    const updatedJob = await Job.findOneAndUpdate(
      { _id: job._id, customer: req.user._id, status: JOB_STATUSES.ASSIGNED },
      {
        $set: { status: JOB_STATUSES.OPEN, assignedWorker: null },
        $push: {
          statusHistory: statusChange(JOB_STATUSES.OPEN, now, req.user._id),
        },
      },
      { session, returnDocument: "after" },
    );

    if (!updatedJob) {
      const current = await Job.findById(job._id).session(session);
      throw ApiError.conflict(
        `A job that is ${describeStatus(current?.status ?? job.status)} cannot be released`,
      );
    }

    const application = await Application.findOneAndUpdate(
      { job: job._id, status: APPLICATION_STATUSES.SELECTED },
      {
        $set: { status: APPLICATION_STATUSES.PENDING },
        $push: {
          statusHistory: statusChange(
            APPLICATION_STATUSES.PENDING,
            now,
            req.user._id,
          ),
        },
      },
      { session, returnDocument: "after" },
    );

    // An assigned job always has exactly one selected application. If it does not, the data
    // is already inconsistent: abort, so that this request changes nothing.
    if (!application) {
      throw new Error(
        `Job ${job._id} is assigned but has no selected application`,
      );
    }

    return { job: updatedJob, application };
  });

  await respondWithJobAndApplication(res, result.job, result.application);
};
