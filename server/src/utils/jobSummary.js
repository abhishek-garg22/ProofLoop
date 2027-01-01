// Only the job facts a worker needs on a list of their applications or invitations.
// `job` must be loaded with its customer's name.
export const summarizeJob = (job, userId) => {
  if (!job) return null;

  return {
    id: String(job._id),
    title: job.title,
    category: job.category,
    status: job.status,
    budget: job.budget,
    deadline: job.deadline,
    customer: job.customer
      ? { id: String(job.customer._id), name: job.customer.name }
      : null,
    assignedToMe: Boolean(
      job.assignedWorker && job.assignedWorker.equals(userId),
    ),
  };
};
