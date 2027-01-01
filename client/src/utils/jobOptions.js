// Everything the job screens need to LABEL, FORMAT and DECIDE about jobs.
//
// The lists and limits below mirror the server (server/src/utils/jobConstants.js).
// If a category, currency, limit or editing rule changes there, change it here too.

export const JOB_CATEGORIES = [
  { value: "web-development", label: "Web development" },
  { value: "mobile-development", label: "Mobile development" },
  { value: "design", label: "Design" },
  { value: "writing-translation", label: "Writing & translation" },
  { value: "marketing", label: "Marketing" },
  { value: "data-ai", label: "Data & AI" },
  { value: "video-audio", label: "Video & audio" },
  { value: "business-consulting", label: "Business consulting" },
  { value: "other", label: "Other" },
];

export const JOB_CURRENCIES = [
  { value: "USD", label: "USD ($)" },
  { value: "EUR", label: "EUR (€)" },
  { value: "GBP", label: "GBP (£)" },
  { value: "INR", label: "INR (₹)" },
];

// `tone` is a Badge tone (see components/ui/Badge.jsx).
export const JOB_STATUSES = {
  draft: { label: "Draft", tone: "slate" },
  open: { label: "Open", tone: "green" },
  assigned: { label: "Assigned", tone: "amber" },
  in_progress: { label: "In progress", tone: "indigo" },
  completed: { label: "Completed", tone: "teal" },
  cancelled: { label: "Cancelled", tone: "red" },
};

export const JOB_STATUS_ORDER = [
  "draft",
  "open",
  "assigned",
  "in_progress",
  "completed",
  "cancelled",
];

export const JOB_LIMITS = {
  TITLE_MIN: 5,
  TITLE_MAX: 120,
  DESCRIPTION_MIN: 20,
  DESCRIPTION_MAX: 5000,
  SKILLS_MAX: 10,
  SKILL_MIN: 2,
  SKILL_MAX: 30,
  BUDGET_MIN: 1,
  BUDGET_MAX: 10_000_000,
  DEADLINE_MAX_DAYS: 3650,
};

// Which job fields the owner may change, by status. Other statuses are read-only.
export const EDITABLE_JOB_FIELDS = {
  draft: ["title", "description", "category", "skills", "budget", "deadline"],
  open: ["description", "skills", "deadline"],
};

const DAY_MS = 86_400_000;

// --- Labels and rules ------------------------------------------------------------

export const getCategoryLabel = (value) =>
  JOB_CATEGORIES.find((category) => category.value === value)?.label ?? value;

export const getStatusInfo = (status) =>
  JOB_STATUSES[status] ?? { label: status, tone: "slate" };

export const canEditJob = (status) => status in EDITABLE_JOB_FIELDS;
export const canPublishJob = (status) => status === "draft";
export const canCloseJob = (status) => status === "draft" || status === "open";

// --- Formatting -------------------------------------------------------------------

export function formatBudget(budget) {
  if (!budget) return "—";

  const { amount, currency } = budget;
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

const parseDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

// Deadlines are calendar dates stored at 00:00 UTC, so they are shown in UTC.
// (Shown in local time they would appear one day early in time zones behind UTC.)
export function formatDeadline(value) {
  const date = parseDate(value);
  if (!date) return "—";

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

// Creation and publication times are real moments, shown in the viewer's local time.
export function formatDate(value) {
  const date = parseDate(value);
  if (!date) return "—";

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(value) {
  const date = parseDate(value);
  if (!date) return "—";

  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

// A short, human description of how close a deadline is, with a Badge tone.
export function getDeadlineInfo(value) {
  const deadline = parseDate(value);
  if (!deadline) return { label: "", tone: "slate" };

  const now = new Date();
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const days = Math.round((deadline.getTime() - todayUtc) / DAY_MS);

  if (days < 0) return { label: "Deadline passed", tone: "red" };
  if (days === 0) return { label: "Due today", tone: "amber" };
  if (days === 1) return { label: "Due tomorrow", tone: "amber" };
  if (days <= 7) return { label: `${days} days left`, tone: "amber" };
  return { label: `${days} days left`, tone: "slate" };
}

// Shortens text for card previews, cutting at a word boundary.
export function truncate(text, max = 160) {
  if (typeof text !== "string") return "";
  if (text.length <= max) return text;

  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  const trimmed = lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut;

  return `${trimmed.trimEnd()}…`;
}

export function getInitials(name) {
  if (typeof name !== "string") return "?";

  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";

  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return `${first}${last}`.toUpperCase();
}

// --- Dates for form inputs (all in UTC, matching the server's rule) ---------------

export const todayUtc = () => new Date().toISOString().slice(0, 10);
export const tomorrowUtc = () =>
  new Date(Date.now() + DAY_MS).toISOString().slice(0, 10);

// "2027-01-15T00:00:00.000Z" -> "2027-01-15" (what <input type="date"> expects)
export const toDateInputValue = (value) =>
  typeof value === "string" ? value.slice(0, 10) : "";

// True for real calendar dates in the format YYYY-MM-DD (so "2027-02-30" is false).
export function isRealDate(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text ?? "");
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}
