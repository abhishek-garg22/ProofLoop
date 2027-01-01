export const APPLICATION_STATUSES = Object.freeze({
  PENDING: "pending",
  SELECTED: "selected",
  WITHDRAWN: "withdrawn",
  REJECTED: "rejected", // reserved: set when a different worker starts the project (Phase 4)
});

export const APPLICATION_STATUS_VALUES = Object.freeze(
  Object.values(APPLICATION_STATUSES),
);

// "active" applications are the ones that count towards a job's applicationCount.
export const ACTIVE_APPLICATION_STATUSES = Object.freeze([
  "pending",
  "selected",
]);

export const APPLICATION_SOURCES = Object.freeze(["direct", "invitation"]);

// Which status may follow which.
//   selected -> pending   the customer releases the worker (history is kept)
//   withdrawn -> pending  the worker applies again
export const APPLICATION_STATUS_TRANSITIONS = Object.freeze({
  pending: ["selected", "withdrawn", "rejected"],
  selected: ["pending", "rejected"],
  withdrawn: ["pending"],
  rejected: [],
});

export const canTransitionApplication = (from, to) =>
  APPLICATION_STATUS_TRANSITIONS[from]?.includes(to) ?? false;

export const APPLICATION_LIMITS = Object.freeze({
  MESSAGE_MIN: 20,
  MESSAGE_MAX: 2000,
  AMOUNT_MIN: 1,
  AMOUNT_MAX: 10_000_000,
});
