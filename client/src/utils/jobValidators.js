import { checkText } from "./validators";
import { splitApiError } from "./errors";
import {
  JOB_CATEGORIES,
  JOB_CURRENCIES,
  JOB_LIMITS,
  isRealDate,
  todayUtc,
  toDateInputValue,
} from "./jobOptions";

// Client-side rules for the job form. They mirror the server's
// (server/src/validators/jobValidators.js) so mistakes are caught before sending.
// This is a convenience only: the server always validates again.

// The job form keeps its values in this shape (budget is split into two fields).
export const EMPTY_JOB_FORM = {
  title: "",
  description: "",
  category: "",
  skills: [],
  budgetAmount: "",
  budgetCurrency: "USD",
  deadline: "",
};

export const JOB_FORM_FIELDS = [
  "title",
  "description",
  "category",
  "skills",
  "budgetAmount",
  "budgetCurrency",
  "deadline",
];

const SKILL_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} .+#/-]*$/u;
const DAY_MS = 86_400_000;

const checkCategory = (value) => {
  if (!value) return "Category is required";
  return JOB_CATEGORIES.some((category) => category.value === value)
    ? ""
    : "Please choose a valid category";
};

const checkSkills = (skills) => {
  if (!Array.isArray(skills) || skills.length === 0)
    return "Add at least one skill";
  if (skills.length > JOB_LIMITS.SKILLS_MAX)
    return `Add at most ${JOB_LIMITS.SKILLS_MAX} skills`;

  const allValid = skills.every(
    (skill) =>
      typeof skill === "string" &&
      skill.length >= JOB_LIMITS.SKILL_MIN &&
      skill.length <= JOB_LIMITS.SKILL_MAX &&
      SKILL_PATTERN.test(skill),
  );

  return allValid
    ? ""
    : `Each skill must be ${JOB_LIMITS.SKILL_MIN} to ${JOB_LIMITS.SKILL_MAX} characters and use only letters, numbers, spaces and . + # / -`;
};

const checkBudgetAmount = (value) => {
  const text = typeof value === "string" ? value.trim() : String(value ?? "");

  if (text === "") return "Budget amount is required";
  if (!/^\d+(\.\d{1,2})?$/.test(text))
    return "Enter a number with up to 2 decimal places";

  const amount = Number(text);
  if (amount < JOB_LIMITS.BUDGET_MIN || amount > JOB_LIMITS.BUDGET_MAX) {
    return `Budget must be between ${JOB_LIMITS.BUDGET_MIN} and ${JOB_LIMITS.BUDGET_MAX.toLocaleString("en-US")}`;
  }
  return "";
};

const checkCurrency = (value) =>
  JOB_CURRENCIES.some((currency) => currency.value === value)
    ? ""
    : "Please choose a currency";

const checkDeadline = (value) => {
  if (!value) return "Deadline is required";
  if (!isRealDate(value)) return "Enter a valid date";
  if (value <= todayUtc()) return "Deadline must be a future date";

  const latest = new Date(Date.now() + JOB_LIMITS.DEADLINE_MAX_DAYS * DAY_MS)
    .toISOString()
    .slice(0, 10);
  if (value > latest) return "Deadline must be within the next 10 years";

  return "";
};

const CHECKS = {
  title: (values) =>
    checkText(values.title, "Title", {
      min: JOB_LIMITS.TITLE_MIN,
      max: JOB_LIMITS.TITLE_MAX,
    }),
  description: (values) =>
    checkText(values.description, "Description", {
      min: JOB_LIMITS.DESCRIPTION_MIN,
      max: JOB_LIMITS.DESCRIPTION_MAX,
    }),
  category: (values) => checkCategory(values.category),
  skills: (values) => checkSkills(values.skills),
  budgetAmount: (values) => checkBudgetAmount(values.budgetAmount),
  budgetCurrency: (values) => checkCurrency(values.budgetCurrency),
  deadline: (values) => checkDeadline(values.deadline),
};

// Returns { fieldName: "message" } for the invalid fields only, in form order.
// Pass `fields` to check only some fields (for example when others are locked).
export function validateJobForm(values, fields = JOB_FORM_FIELDS) {
  const errors = {};

  for (const field of fields) {
    const message = CHECKS[field]?.(values);
    if (message) {
      errors[field] = message;
    }
  }

  return errors;
}

// --- Form values <-> API values -----------------------------------------------------

// The body for POST /api/jobs
export const buildJobPayload = (values) => ({
  title: values.title.trim(),
  description: values.description.trim(),
  category: values.category,
  skills: values.skills,
  budget: {
    amount: Number(values.budgetAmount.trim()),
    currency: values.budgetCurrency,
  },
  deadline: values.deadline,
});

// An existing job as form values (for the edit form).
export const jobToFormValues = (job) => ({
  title: job.title,
  description: job.description,
  category: job.category,
  skills: [...job.skills],
  budgetAmount: String(job.budget.amount),
  budgetCurrency: job.budget.currency,
  deadline: toDateInputValue(job.deadline),
});

// The body for PATCH /api/jobs/:id: ONLY the allowed fields that actually changed.
// `editableApiFields` uses the API's names (see EDITABLE_JOB_FIELDS in jobOptions.js).
export function buildJobChanges(job, values, editableApiFields) {
  const payload = buildJobPayload(values);
  const changes = {};

  if (editableApiFields.includes("title") && payload.title !== job.title) {
    changes.title = payload.title;
  }
  if (
    editableApiFields.includes("description") &&
    payload.description !== job.description
  ) {
    changes.description = payload.description;
  }
  if (
    editableApiFields.includes("category") &&
    payload.category !== job.category
  ) {
    changes.category = payload.category;
  }
  if (
    editableApiFields.includes("skills") &&
    JSON.stringify(payload.skills) !== JSON.stringify(job.skills)
  ) {
    changes.skills = payload.skills;
  }
  if (
    editableApiFields.includes("budget") &&
    (payload.budget.amount !== job.budget.amount ||
      payload.budget.currency !== job.budget.currency)
  ) {
    changes.budget = payload.budget;
  }
  if (
    editableApiFields.includes("deadline") &&
    payload.deadline !== toDateInputValue(job.deadline)
  ) {
    changes.deadline = payload.deadline;
  }

  return changes;
}

// --- Server errors -> form fields -----------------------------------------------------

const SERVER_FIELDS = [
  "title",
  "description",
  "category",
  "skills",
  "budget",
  "budget.amount",
  "budget.currency",
  "deadline",
];

const SERVER_TO_FORM_FIELD = {
  budget: "budgetAmount",
  "budget.amount": "budgetAmount",
  "budget.currency": "budgetCurrency",
};

// Same idea as splitApiError, but returns the errors keyed by FORM field names
// (the API reports "budget.amount", the form has "budgetAmount").
export function splitJobApiError(error) {
  const { fieldErrors, formError } = splitApiError(error, SERVER_FIELDS);

  const formFieldErrors = Object.fromEntries(
    Object.entries(fieldErrors).map(([field, message]) => [
      SERVER_TO_FORM_FIELD[field] ?? field,
      message,
    ]),
  );

  return { fieldErrors: formFieldErrors, formError };
}
