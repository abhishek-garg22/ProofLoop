import { apiRequest } from "./api";

// All job API calls. Every function resolves with the parsed JSON from the server and
// rejects with an ApiRequestError (status, message, per-field `errors`) on failure.
// A 401 is handled centrally (see api.js), so screens never deal with expired sessions.
//
//   job object: { id, title, description, category, skills[], budget: { amount, currency },
//                 deadline, status, publishedAt, createdAt, updatedAt, customer: { id, name } }
//   list result: { jobs: [job], pagination: { page, limit, total, totalPages,
//                                             hasNextPage, hasPreviousPage } }
//   The owner's single-job responses also contain statusHistory: [{ status, changedAt, changedBy }].

// Builds "?a=1&b=2" from an object, skipping empty values.
const buildQuery = (params) => {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }

  const query = search.toString();
  return query ? `?${query}` : "";
};

const jobPath = (id) => `/api/jobs/${encodeURIComponent(id)}`;

// --- Customers ---------------------------------------------------------------

// POST /api/jobs -> { job } (always created as a draft)
export const createJob = (job) =>
  apiRequest("/api/jobs", { method: "POST", body: job });

// GET /api/jobs/mine?status=&page=&limit= -> { jobs, pagination }
export const listMyJobs = ({ status, page, limit } = {}) =>
  apiRequest(`/api/jobs/mine${buildQuery({ status, page, limit })}`);

// PATCH /api/jobs/:id with ONLY the fields that changed -> { job }
export const updateJob = (id, changes) =>
  apiRequest(jobPath(id), { method: "PATCH", body: changes });

// POST /api/jobs/:id/publish (draft -> open) -> { job }
export const publishJob = (id) =>
  apiRequest(`${jobPath(id)}/publish`, { method: "POST" });

// POST /api/jobs/:id/close (draft or open -> cancelled) -> { job }
export const closeJob = (id) =>
  apiRequest(`${jobPath(id)}/close`, { method: "POST" });

// --- Workers -----------------------------------------------------------------

// GET /api/jobs?page=&limit= -> { jobs, pagination } (open jobs, newest published first)
export const listOpenJobs = ({ page, limit } = {}) =>
  apiRequest(`/api/jobs${buildQuery({ page, limit })}`);

// --- Both roles --------------------------------------------------------------

// GET /api/jobs/:id -> { job } (the owner sees any status; workers only see open jobs)
export const getJob = (id) => apiRequest(jobPath(id));

// POST /api/jobs/:id/release (assigned -> open; the selected application returns to pending)
// -> { job, application }
export const releaseJob = (id) =>
  apiRequest(`${jobPath(id)}/release`, { method: "POST" });
