import { apiRequest } from "./api";
import { buildQuery } from "./query";

// invitation: { id, job, worker, customer, message, status, statusHistory, createdAt, updatedAt }
// In "mine" lists, `job` is a summary (see services/applications.js).

// GET /api/invitations/mine?status=&job=&page=&limit= -> { invitations, pagination }
export const listMyInvitations = ({ status, job, page, limit } = {}) =>
  apiRequest(
    `/api/invitations/mine${buildQuery({ status, job, page, limit })}`,
  );

// POST /api/invitations/:id/accept  { message?, proposedAmount? } -> { invitation, application }
export const acceptInvitation = (id, body = {}) =>
  apiRequest(`/api/invitations/${encodeURIComponent(id)}/accept`, {
    method: "POST",
    body,
  });

// POST /api/invitations/:id/decline -> { invitation }
export const declineInvitation = (id) =>
  apiRequest(`/api/invitations/${encodeURIComponent(id)}/decline`, {
    method: "POST",
  });

// --- Customers (the job's owner) ---

// POST /api/jobs/:jobId/invitations  { workerId, message? } -> { invitation }
export const sendInvitation = (jobId, invitation) =>
  apiRequest(`/api/jobs/${encodeURIComponent(jobId)}/invitations`, {
    method: "POST",
    body: invitation,
  });

// GET /api/jobs/:jobId/invitations?status=&page=&limit= -> { invitations, pagination }
export const listJobInvitations = (jobId, { status, page, limit } = {}) =>
  apiRequest(
    `/api/jobs/${encodeURIComponent(jobId)}/invitations${buildQuery({ status, page, limit })}`,
  );

// POST /api/invitations/:id/cancel -> { invitation }
export const cancelInvitation = (id) =>
  apiRequest(`/api/invitations/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
  });
