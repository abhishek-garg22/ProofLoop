import { apiRequest } from "./api";
import { buildQuery } from "./query";

// GET /api/dashboard/customer
//   -> { counts: { draft, open, assigned, in_progress, completed, cancelled, total },
//        pendingApplicants, pendingInvitations,
//        needsAttention: [{ id, title, status, applicationCount, updatedAt }],
//        projects: [project] }
export const getCustomerDashboard = () => apiRequest("/api/dashboard/customer");

// GET /api/dashboard/worker
//   -> { applications: { pending, selected, withdrawn, rejected }, pendingInvitations,
//        projects: { assigned, in_progress, completed }, activeProjects: [project] }
export const getWorkerDashboard = () => apiRequest("/api/dashboard/worker");

// GET /api/dashboard/projects?status=&page=&limit= -> { projects: [project], pagination }
//   project: { id, title, category, status, budget, deadline, customer: {id,name}|null, worker: {id,name}|null }
export const listMyProjects = ({ status, page, limit } = {}) =>
  apiRequest(`/api/dashboard/projects${buildQuery({ status, page, limit })}`);
