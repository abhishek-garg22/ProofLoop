// Labels and display rules for applications and invitations.
// The limits mirror the server (server/src/utils/applicationConstants.js).

export const APPLICATION_LIMITS = {
  MESSAGE_MIN: 20,
  MESSAGE_MAX: 2000,
  AMOUNT_MIN: 1,
  AMOUNT_MAX: 10_000_000,
};

export const APPLICATION_STATUSES = {
  pending: { label: "Pending", tone: "amber" },
  selected: { label: "Selected", tone: "green" },
  withdrawn: { label: "Withdrawn", tone: "slate" },
  rejected: { label: "Rejected", tone: "red" },
};

export const INVITATION_STATUSES = {
  pending: { label: "Pending", tone: "amber" },
  accepted: { label: "Accepted", tone: "green" },
  declined: { label: "Declined", tone: "slate" },
  cancelled: { label: "Cancelled", tone: "red" },
};

export const APPLICATION_TABS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "selected", label: "Selected" },
  { value: "withdrawn", label: "Withdrawn" },
];

// A worker can open a job while it is open, or when it is assigned to them.
// `job` is the summary that comes with applications and invitations.
export const isJobViewable = (job) =>
  Boolean(job) && (job.status === "open" || job.assignedToMe);

// What an application means for the worker RIGHT NOW. The stored status is only part of the
// story: a pending application on a job that was given to someone else is "on hold".
export function getApplicationDisplay(application) {
  const base = APPLICATION_STATUSES[application.status] ?? {
    label: application.status,
    tone: "slate",
  };
  const job = application.job;

  if (application.status === "selected") {
    return { ...base, note: "The customer selected you for this job." };
  }
  if (application.status !== "pending" || !job || job.status === "open") {
    return { ...base, note: "" };
  }
  if (job.status === "assigned") {
    return {
      label: "On hold",
      tone: "amber",
      note: "Another worker was selected. If the customer releases them, your application becomes active again.",
    };
  }
  return {
    label: "Job closed",
    tone: "slate",
    note: "This job is no longer open.",
  };
}

// Whether a pending invitation can still be accepted (only while the job is open), and why not.
export function getInvitationDisplay(invitation) {
  const base = INVITATION_STATUSES[invitation.status] ?? {
    label: invitation.status,
    tone: "slate",
  };
  const pending = invitation.status === "pending";
  const canAccept = pending && invitation.job?.status === "open";

  let reason = "";
  if (pending && !canAccept) {
    reason =
      invitation.job?.status === "assigned"
        ? "A worker has already been selected for this job."
        : "This job is no longer open.";
  }

  return { ...base, canAccept, reason };
}
