import { apiRequest } from "./api";
import { buildQuery } from "./query";

// application: { id, job, worker, message, proposedAmount, source, status, statusHistory, createdAt, updatedAt }
// In "mine" lists, `job` is a summary: { id, title, category, status, budget, deadline, customer, assignedToMe }.

// POST /api/jobs/:jobId/applications  { message, proposedAmount? } -> { application }
export const applyToJob = (jobId, application) =>
  apiRequest(`/api/jobs/${encodeURIComponent(jobId)}/applications`, {
    method: "POST",
    body: application,
  });

// GET /api/applications/mine?status=&job=&page=&limit= -> { applications, pagination }
export const listMyApplications = ({ status, job, page, limit } = {}) =>
  apiRequest(
    `/api/applications/mine${buildQuery({ status, job, page, limit })}`,
  );

// POST /api/applications/:id/withdraw -> { application }
export const withdrawApplication = (id) =>
  apiRequest(`/api/applications/${encodeURIComponent(id)}/withdraw`, {
    method: "POST",
  });

// --- Customers (the job's owner) ---

// GET /api/jobs/:jobId/applications?status=&page=&limit= -> { applications, pagination }
// Each application has worker: { id, name, profession, city, experienceYears }.
export const listJobApplications = (jobId, { status, page, limit } = {}) =>
  apiRequest(
    `/api/jobs/${encodeURIComponent(jobId)}/applications${buildQuery({ status, page, limit })}`,
  );

// POST /api/applications/:id/select -> { job, application } (the job goes open -> assigned)
export const selectApplication = (id) =>
  apiRequest(`/api/applications/${encodeURIComponent(id)}/select`, {
    method: "POST",
  });
