import Job from "../models/Job.js";
import { JOB_STATUSES } from "../utils/jobConstants.js";
import { buildPagination, parsePagination } from "../utils/pagination.js";
import { buildTextFilter } from "../utils/search.js";
import {
  validateBrowseQuery,
  validateMyJobsFilters,
} from "../validators/jobQueryValidators.js";

// The id is always the last tie-breaker, so pages never repeat or skip a job.
const BROWSE_SORTS = {
  newest: { publishedAt: -1, _id: -1 },
  deadline: { deadline: 1, _id: -1 },
  budget_high: { "budget.amount": -1, _id: -1 },
  budget_low: { "budget.amount": 1, _id: -1 },
};

const MY_JOBS_SORTS = {
  updated: { updatedAt: -1, _id: -1 },
  newest: { createdAt: -1, _id: -1 },
  deadline: { deadline: 1, _id: -1 },
  title: { title: 1, _id: 1 },
};

// GET /api/jobs  (workers only): open jobs, with search, filters and sorting.
export const searchOpenJobs = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { search, category, currency, minBudget, maxBudget, skill, sort } =
    validateBrowseQuery(req.query);

  const filter = { status: JOB_STATUSES.OPEN };

  if (category) filter.category = category;
  if (currency) filter["budget.currency"] = currency;
  if (minBudget !== undefined || maxBudget !== undefined) {
    filter["budget.amount"] = {};
    if (minBudget !== undefined) filter["budget.amount"].$gte = minBudget;
    if (maxBudget !== undefined) filter["budget.amount"].$lte = maxBudget;
  }
  if (skill) filter.skills = skill; // skills are stored in lowercase
  if (search)
    Object.assign(
      filter,
      buildTextFilter(search, ["title", "description", "skills"]),
    );

  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .sort(BROWSE_SORTS[sort])
      .skip(skip)
      .limit(limit)
      .populate("customer", "name"),
    Job.countDocuments(filter),
  ]);

  res.json({ jobs, pagination: buildPagination({ page, limit, total }) });
};

// GET /api/jobs/mine  (customers only): the customer's own jobs, with status, search,
// category and sorting.
export const searchMyJobs = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { status, search, category, sort } = validateMyJobsFilters(req.query);

  const filter = { customer: req.user._id };

  if (status) filter.status = status;
  if (category) filter.category = category;
  if (search)
    Object.assign(filter, buildTextFilter(search, ["title", "description"]));

  let jobsQuery = Job.find(filter).sort(MY_JOBS_SORTS[sort]);
  if (sort === "title") {
    jobsQuery = jobsQuery.collation({ locale: "en", strength: 2 }); // A-Z ignoring case
  }

  const [jobs, total] = await Promise.all([
    jobsQuery.skip(skip).limit(limit).populate("customer", "name"),
    Job.countDocuments(filter),
  ]);

  res.json({ jobs, pagination: buildPagination({ page, limit, total }) });
};
