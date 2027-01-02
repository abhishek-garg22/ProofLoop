import { apiRequest } from "./api";
import { buildQuery } from "./query";

// GET /api/jobs?q=&category=&currency=&minBudget=&maxBudget=&skill=&sort=&page=&limit=
//   -> { jobs, pagination }   (workers: open jobs only)
export const searchOpenJobs = (params = {}) =>
  apiRequest(`/api/jobs${buildQuery(params)}`);

// GET /api/jobs/mine?status=&q=&category=&sort=&page=&limit=
//   -> { jobs, pagination }   (customers: their own jobs)
export const searchMyJobs = (params = {}) =>
  apiRequest(`/api/jobs/mine${buildQuery(params)}`);
