import Application from "../models/Application.js";
import Invitation from "../models/Invitation.js";
import Job from "../models/Job.js";
import ApiError from "../utils/ApiError.js";
import { APPLICATION_STATUS_VALUES } from "../utils/applicationConstants.js";
import { INVITATION_STATUSES } from "../utils/invitationConstants.js";
import { JOB_STATUSES, JOB_STATUS_VALUES } from "../utils/jobConstants.js";
import { buildPagination, parsePagination } from "../utils/pagination.js";

const LIST_SIZE = 5;
const PROJECT_STATUSES = [
  JOB_STATUSES.ASSIGNED,
  JOB_STATUSES.IN_PROGRESS,
  JOB_STATUSES.COMPLETED,
];
const ACTIVE_PROJECT_STATUSES = [
  JOB_STATUSES.ASSIGNED,
  JOB_STATUSES.IN_PROGRESS,
];

// { key: 0, ... } for every key, filled from an aggregation result of [{ _id, count }].
const countBy = (keys, groups) => {
  const counts = Object.fromEntries(keys.map((key) => [key, 0]));

  for (const group of groups) {
    if (group._id in counts) counts[group._id] = group.count;
  }

  return counts;
};

const groupByStatus = (Model, match) =>
  Model.aggregate([
    { $match: match },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);

// An explicit, minimal shape: names only for the other party, never email or phone.
const toProject = (job) => ({
  id: String(job._id),
  title: job.title,
  category: job.category,
  status: job.status,
  budget: job.budget,
  deadline: job.deadline,
  customer: job.customer
    ? { id: String(job.customer._id), name: job.customer.name }
    : null,
  worker: job.assignedWorker
    ? { id: String(job.assignedWorker._id), name: job.assignedWorker.name }
    : null,
});

// GET /api/dashboard/customer  (customers only)
export const getCustomerDashboard = async (req, res) => {
  const customerId = req.user._id;

  const [statusGroups, openTotals, needsAttention, projects] =
    await Promise.all([
      groupByStatus(Job, { customer: customerId }),
      // Applicants and invitations only matter while the job is still open.
      Job.aggregate([
        { $match: { customer: customerId, status: JOB_STATUSES.OPEN } },
        {
          $group: {
            _id: null,
            applicants: { $sum: "$applicationCount" },
            invitations: { $sum: "$pendingInvitationCount" },
          },
        },
      ]),
      Job.find({
        customer: customerId,
        status: JOB_STATUSES.OPEN,
        applicationCount: { $gt: 0 },
      })
        .sort({ applicationCount: -1, updatedAt: -1, _id: -1 })
        .limit(LIST_SIZE)
        .select("title status applicationCount updatedAt"),
      Job.find({
        customer: customerId,
        status: { $in: ACTIVE_PROJECT_STATUSES },
      })
        .sort({ updatedAt: -1, _id: -1 })
        .limit(LIST_SIZE)
        .populate("assignedWorker", "name")
        .select("title category status budget deadline assignedWorker"),
    ]);

  const counts = countBy(JOB_STATUS_VALUES, statusGroups);
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  const open = openTotals[0] ?? {};

  res.json({
    counts: { ...counts, total },
    pendingApplicants: open.applicants ?? 0,
    pendingInvitations: open.invitations ?? 0,
    needsAttention: needsAttention.map((job) => ({
      id: String(job._id),
      title: job.title,
      status: job.status,
      applicationCount: job.applicationCount,
      updatedAt: job.updatedAt,
    })),
    projects: projects.map(toProject),
  });
};

// GET /api/dashboard/worker  (workers only)
export const getWorkerDashboard = async (req, res) => {
  const workerId = req.user._id;

  const [applicationGroups, invitedJobIds, projectGroups, activeProjects] =
    await Promise.all([
      groupByStatus(Application, { worker: workerId }),
      Invitation.distinct("job", {
        worker: workerId,
        status: INVITATION_STATUSES.PENDING,
      }),
      groupByStatus(Job, { assignedWorker: workerId }),
      Job.find({
        assignedWorker: workerId,
        status: { $in: ACTIVE_PROJECT_STATUSES },
      })
        .sort({ updatedAt: -1, _id: -1 })
        .limit(LIST_SIZE)
        .populate("customer", "name")
        .select("title category status budget deadline customer"),
    ]);

  // A pending invitation can only be answered while its job is still open.
  const pendingInvitations = invitedJobIds.length
    ? await Job.countDocuments({
        _id: { $in: invitedJobIds },
        status: JOB_STATUSES.OPEN,
      })
    : 0;

  res.json({
    applications: countBy(APPLICATION_STATUS_VALUES, applicationGroups),
    pendingInvitations,
    projects: countBy(PROJECT_STATUSES, projectGroups),
    activeProjects: activeProjects.map(toProject),
  });
};

// GET /api/dashboard/projects?status=&page=&limit=  (workers only)
// Every job assigned to the logged-in worker (assigned, in progress or completed).
export const listMyProjects = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);

  let statuses = PROJECT_STATUSES;
  const raw = req.query.status;
  if (raw !== undefined) {
    if (typeof raw !== "string" || !PROJECT_STATUSES.includes(raw)) {
      throw ApiError.badRequest("Invalid filter", {
        status: `Status must be one of: ${PROJECT_STATUSES.join(", ")}`,
      });
    }
    statuses = [raw];
  }

  const filter = { assignedWorker: req.user._id, status: { $in: statuses } };

  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("customer", "name")
      .select("title category status budget deadline customer"),
    Job.countDocuments(filter),
  ]);

  res.json({
    projects: jobs.map(toProject),
    pagination: buildPagination({ page, limit, total }),
  });
};
