import { apiRequest } from "./api";
import { buildQuery } from "./query";

// GET /api/workers?search=&jobId=&page=&limit= -> { workers, pagination }
// worker: { id, name, profession, city, experienceYears }, never email or phone.
// With jobId (one of your own jobs) each worker also has `application` and `invitation`:
// their status for that job, or null.
export const listWorkers = ({ search, jobId, page, limit } = {}) =>
  apiRequest(`/api/workers${buildQuery({ search, jobId, page, limit })}`);
