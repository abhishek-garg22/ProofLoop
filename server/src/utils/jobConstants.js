// Everything about jobs that more than one file needs to agree on.

export const JOB_STATUSES = Object.freeze({
  DRAFT: "draft",
  OPEN: "open",
  IN_PROGRESS: "in_progress",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
});

export const JOB_STATUS_VALUES = Object.freeze(Object.values(JOB_STATUSES));

// Which status may follow which. Later phases move jobs to in_progress (a worker is
// selected) and completed. completed and cancelled are final.
export const JOB_STATUS_TRANSITIONS = Object.freeze({
  draft: ["open", "cancelled"],
  open: ["in_progress", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
});

export const canTransition = (from, to) =>
  JOB_STATUS_TRANSITIONS[from]?.includes(to) ?? false;

export const JOB_CATEGORIES = Object.freeze([
  "web-development",
  "mobile-development",
  "design",
  "writing-translation",
  "marketing",
  "data-ai",
  "video-audio",
  "business-consulting",
  "other",
]);

export const JOB_CURRENCIES = Object.freeze(["USD", "EUR", "GBP", "INR"]);

export const JOB_LIMITS = Object.freeze({
  TITLE_MIN: 5,
  TITLE_MAX: 120,
  DESCRIPTION_MIN: 20,
  DESCRIPTION_MAX: 5000,
  SKILLS_MAX: 10,
  SKILL_MIN: 2,
  SKILL_MAX: 30,
  BUDGET_MIN: 1,
  BUDGET_MAX: 10_000_000,
  DEADLINE_MAX_DAYS: 3650, // about 10 years
});

// Letters, numbers, spaces and . + # / - (for example "node.js", "c++", "ci/cd").
export const SKILL_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} .+#/-]*$/u;

// Which fields the owner may change, by current status. Statuses not listed are read-only.
// Once a job is published its core terms (title, category, budget) are fixed.
export const EDITABLE_JOB_FIELDS = Object.freeze({
  draft: ["title", "description", "category", "skills", "budget", "deadline"],
  open: ["description", "skills", "deadline"],
});
