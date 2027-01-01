export const INVITATION_STATUSES = Object.freeze({
  PENDING: "pending",
  ACCEPTED: "accepted",
  DECLINED: "declined",
  CANCELLED: "cancelled", // withdrawn by the customer
});

export const INVITATION_STATUS_VALUES = Object.freeze(
  Object.values(INVITATION_STATUSES),
);

export const INVITATION_LIMITS = Object.freeze({
  MESSAGE_MAX: 500,
  MAX_PENDING_PER_JOB: 10,
});

// Used as the application message when a worker accepts without writing one.
// It goes through the SAME validation as any application message (20 to 2000
// characters), and a test proves it passes.
export const DEFAULT_ACCEPT_MESSAGE =
  "I accepted your invitation and I am interested in this job.";
