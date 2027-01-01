import Application from "../models/Application.js";
import Invitation from "../models/Invitation.js";
import Job from "../models/Job.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import {
  ACTIVE_APPLICATION_STATUSES,
  APPLICATION_STATUSES,
} from "../utils/applicationConstants.js";
import { isObjectIdString } from "../utils/ids.js";
import {
  INVITATION_LIMITS,
  INVITATION_STATUSES,
} from "../utils/invitationConstants.js";
import { JOB_STATUSES } from "../utils/jobConstants.js";
import { summarizeJob } from "../utils/jobSummary.js";
import { buildPagination, parsePagination } from "../utils/pagination.js";
import { runInTransaction } from "../utils/transactions.js";
import { USER_ROLES } from "../utils/constants.js";
import { WORKER_PUBLIC_FIELDS } from "../utils/userRefs.js";
import {
  validateAcceptance,
  validateInvitation,
  validateInvitationQuery,
} from "../validators/invitationValidators.js";

const describeStatus = (status) => status.replace("_", " ");

const statusChange = (status, userId) => ({
  status,
  changedAt: new Date(),
  changedBy: userId,
});

// POST /api/jobs/:jobId/invitations  (the job's owner only)
//
// ONE transaction. The first step is a conditional update of the job: it must belong to the
// caller, be OPEN and have fewer than the allowed pending invitations. That single atomic
// step enforces the limit even when many invitations arrive at once, and it makes any
// simultaneous change to the job wait or retry.
export const sendInvitation = async (req, res) => {
  const { jobId } = req.params;
  if (!isObjectIdString(jobId)) {
    throw ApiError.notFound("Job not found");
  }

  const { workerId, message } = validateInvitation(req.body);

  const owned = await Job.exists({ _id: jobId, customer: req.user._id });
  if (!owned) {
    throw ApiError.notFound("Job not found");
  }

  const worker = await User.findOne({
    _id: workerId,
    role: USER_ROLES.WORKER,
  }).select("_id");
  if (!worker) {
    throw ApiError.notFound("Worker not found");
  }

  let invitation;
  try {
    invitation = await runInTransaction(async (session) => {
      const job = await Job.findOneAndUpdate(
        {
          _id: jobId,
          customer: req.user._id,
          status: JOB_STATUSES.OPEN,
          // "not at the limit yet" (this also matches jobs created before the counter existed)
          pendingInvitationCount: {
            $not: { $gte: INVITATION_LIMITS.MAX_PENDING_PER_JOB },
          },
        },
        { $inc: { pendingInvitationCount: 1 } },
        { session, timestamps: false, returnDocument: "after" },
      );

      if (!job) {
        const current = await Job.findOne({
          _id: jobId,
          customer: req.user._id,
        }).session(session);

        if (!current) {
          throw ApiError.notFound("Job not found");
        }
        if (current.status !== JOB_STATUSES.OPEN) {
          throw ApiError.conflict(
            `A job that is ${describeStatus(current.status)} cannot receive invitations`,
          );
        }
        throw ApiError.conflict(
          `You can have at most ${INVITATION_LIMITS.MAX_PENDING_PER_JOB} pending invitations for a job`,
        );
      }

      const activeApplication = await Application.exists({
        job: job._id,
        worker: worker._id,
        status: { $in: ACTIVE_APPLICATION_STATUSES },
      }).session(session);

      if (activeApplication) {
        throw ApiError.conflict("This worker has already applied to this job");
      }

      const [created] = await Invitation.create(
        [{ job: job._id, worker: worker._id, customer: req.user._id, message }],
        { session },
      );
      return created;
    });
  } catch (err) {
    // The unique (job, worker) index: this worker was already invited.
    if (err.code === 11000) {
      throw ApiError.conflict(
        "This worker has already been invited to this job",
      );
    }
    throw err;
  }

  await invitation.populate("worker", WORKER_PUBLIC_FIELDS);
  res.status(201).json({ invitation });
};

// GET /api/jobs/:jobId/invitations?status=&page=&limit=  (the job's owner only)
export const listJobInvitations = async (req, res) => {
  const { jobId } = req.params;
  if (!isObjectIdString(jobId)) {
    throw ApiError.notFound("Job not found");
  }

  const owned = await Job.exists({ _id: jobId, customer: req.user._id });
  if (!owned) {
    throw ApiError.notFound("Job not found");
  }

  const { page, limit, skip } = parsePagination(req.query);
  const { status } = validateInvitationQuery(req.query);

  const filter = { job: jobId };
  if (status) filter.status = status;

  const [invitations, total] = await Promise.all([
    Invitation.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("worker", WORKER_PUBLIC_FIELDS),
    Invitation.countDocuments(filter),
  ]);

  res.json({
    invitations,
    pagination: buildPagination({ page, limit, total }),
  });
};

// GET /api/invitations/mine?status=&page=&limit=  (workers only)
export const listMyInvitations = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { status, jobId } = validateInvitationQuery(req.query);

  const filter = { worker: req.user._id };
  if (status) filter.status = status;
  if (jobId) filter.job = jobId;

  const [invitations, total] = await Promise.all([
    Invitation.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate({
        path: "job",
        select: "title category status budget deadline customer assignedWorker",
        populate: { path: "customer", select: "name" },
      }),
    Invitation.countDocuments(filter),
  ]);

  res.json({
    invitations: invitations.map((invitation) => ({
      ...invitation.toJSON(),
      job: summarizeJob(invitation.job, req.user._id),
    })),
    pagination: buildPagination({ page, limit, total }),
  });
};

// POST /api/invitations/:id/accept  (the invited worker only)
//
// ONE transaction. (1) Conditional update of the job: it must still be OPEN (this also
// locks it against simultaneous changes). (2) The invitation goes pending -> accepted.
// (3) The worker's application is created, or their withdrawn one is re-activated, or, if
// they already have an active one, left alone. The active-application counter changes
// ONLY when an application became active. If any step fails, nothing is saved.
export const acceptInvitation = async (req, res) => {
  const { id } = req.params;
  if (!isObjectIdString(id)) {
    throw ApiError.notFound("Invitation not found");
  }

  const { message, proposedAmount } = validateAcceptance(req.body);

  let outcome;
  try {
    outcome = await runInTransaction(async (session) => {
      const invitation = await Invitation.findOne({
        _id: id,
        worker: req.user._id,
      }).session(session);
      if (!invitation) {
        throw ApiError.notFound("Invitation not found");
      }
      if (invitation.status !== INVITATION_STATUSES.PENDING) {
        throw ApiError.conflict(
          `An invitation that is ${invitation.status} cannot be accepted`,
        );
      }

      const job = await Job.findOneAndUpdate(
        { _id: invitation.job, status: JOB_STATUSES.OPEN },
        { $inc: { pendingInvitationCount: -1 } },
        { session, timestamps: false, returnDocument: "after" },
      );
      if (!job) {
        const current = await Job.findById(invitation.job).session(session);
        throw ApiError.conflict(
          `A job that is ${describeStatus(current?.status ?? "closed")} cannot accept invitations`,
        );
      }

      const accepted = await Invitation.findOneAndUpdate(
        { _id: invitation._id, status: INVITATION_STATUSES.PENDING },
        {
          $set: { status: INVITATION_STATUSES.ACCEPTED },
          $push: {
            statusHistory: statusChange(
              INVITATION_STATUSES.ACCEPTED,
              req.user._id,
            ),
          },
        },
        { session, returnDocument: "after" },
      );
      if (!accepted) {
        throw ApiError.conflict("This invitation was already answered");
      }

      const existing = await Application.findOne({
        job: job._id,
        worker: req.user._id,
      }).session(session);
      let application;

      if (!existing) {
        [application] = await Application.create(
          [
            {
              job: job._id,
              worker: req.user._id,
              message,
              proposedAmount,
              source: "invitation",
            },
          ],
          { session },
        );
        await Job.updateOne(
          { _id: job._id },
          { $inc: { applicationCount: 1 } },
          { session, timestamps: false },
        );
      } else if (existing.status === APPLICATION_STATUSES.WITHDRAWN) {
        // Same record, new message, history kept: the application is active again.
        application = await Application.findOneAndUpdate(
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
                req.user._id,
              ),
            },
          },
          { session, returnDocument: "after", runValidators: true },
        );
        await Job.updateOne(
          { _id: job._id },
          { $inc: { applicationCount: 1 } },
          { session, timestamps: false },
        );
      } else if (ACTIVE_APPLICATION_STATUSES.includes(existing.status)) {
        // They already applied on their own: nothing to create, and the counter stays as it is.
        application = existing;
      } else {
        throw ApiError.conflict("You can no longer apply to this job");
      }

      return { invitation: accepted, application };
    });
  } catch (err) {
    if (err.code === 11000) {
      throw ApiError.conflict("You have already applied to this job");
    }
    throw err;
  }

  res.json({
    invitation: outcome.invitation,
    application: outcome.application,
  });
};

// Ends a pending invitation without creating anything: the invited worker declines it, or the
// customer cancels it. ONE transaction: the invitation changes and the pending counter goes
// down. This works whatever the job's status is.
const endInvitation = async (req, res, { ownerField, to, verb }) => {
  const { id } = req.params;
  if (!isObjectIdString(id)) {
    throw ApiError.notFound("Invitation not found");
  }

  const invitation = await runInTransaction(async (session) => {
    const updated = await Invitation.findOneAndUpdate(
      {
        _id: id,
        [ownerField]: req.user._id,
        status: INVITATION_STATUSES.PENDING,
      },
      {
        $set: { status: to },
        $push: { statusHistory: statusChange(to, req.user._id) },
      },
      { session, returnDocument: "after" },
    );

    if (!updated) {
      const current = await Invitation.findOne({
        _id: id,
        [ownerField]: req.user._id,
      }).session(session);

      if (!current) {
        throw ApiError.notFound("Invitation not found");
      }
      throw ApiError.conflict(
        `An invitation that is ${current.status} cannot be ${verb}`,
      );
    }

    // The counter can never go below zero.
    await Job.updateOne(
      { _id: updated.job, pendingInvitationCount: { $gt: 0 } },
      { $inc: { pendingInvitationCount: -1 } },
      { session, timestamps: false },
    );

    return updated;
  });

  res.json({ invitation });
};

// POST /api/invitations/:id/decline  (the invited worker only)
export const declineInvitation = (req, res) =>
  endInvitation(req, res, {
    ownerField: "worker",
    to: INVITATION_STATUSES.DECLINED,
    verb: "declined",
  });

// POST /api/invitations/:id/cancel  (the customer who sent it only)
export const cancelInvitation = (req, res) =>
  endInvitation(req, res, {
    ownerField: "customer",
    to: INVITATION_STATUSES.CANCELLED,
    verb: "cancelled",
  });
