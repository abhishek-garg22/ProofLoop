import {
  JOB_CATEGORIES,
  JOB_CURRENCIES,
  JOB_LIMITS,
  SKILL_PATTERN,
} from "../utils/jobConstants.js";
import { validateMyJobsQuery } from "./jobValidators.js";
import { throwIfInvalid } from "./validationHelpers.js";

export const SEARCH_MAX_LENGTH = 100;
export const BROWSE_SORTS = Object.freeze([
  "newest",
  "deadline",
  "budget_high",
  "budget_low",
]);
export const MY_JOBS_SORTS = Object.freeze([
  "updated",
  "newest",
  "deadline",
  "title",
]);

const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

// The trimmed text, undefined when absent or empty, or null when invalid
// (a repeated parameter arrives as an array).
const readString = (query, field) => {
  const raw = query?.[field];

  if (raw === undefined) return undefined;
  if (typeof raw !== "string") return null;

  const value = raw.trim();
  return value === "" ? undefined : value;
};

const readSearch = (query, errors) => {
  const value = readString(query, "q");

  if (value === null) {
    errors.q = "Search must be a single piece of text";
    return undefined;
  }
  if (value && value.length > SEARCH_MAX_LENGTH) {
    errors.q = `Search must be at most ${SEARCH_MAX_LENGTH} characters`;
    return undefined;
  }
  return value;
};

const readChoice = (
  query,
  field,
  allowed,
  label,
  errors,
  { upper = false } = {},
) => {
  let value = readString(query, field);

  if (value === null) {
    errors[field] = `${label} must be a single value`;
    return undefined;
  }
  if (value === undefined) return undefined;

  if (upper) value = value.toUpperCase();
  if (!allowed.includes(value)) {
    errors[field] = `${label} must be one of: ${allowed.join(", ")}`;
    return undefined;
  }
  return value;
};

const readAmount = (query, field, label, errors) => {
  const value = readString(query, field);

  if (value === null || (value !== undefined && !AMOUNT_PATTERN.test(value))) {
    errors[field] = `${label} must be a number with up to 2 decimal places`;
    return undefined;
  }
  if (value === undefined) return undefined;

  const amount = Number(value);
  if (amount > JOB_LIMITS.BUDGET_MAX) {
    errors[field] =
      `${label} must be at most ${JOB_LIMITS.BUDGET_MAX.toLocaleString("en-US")}`;
    return undefined;
  }
  return amount;
};

const readSkill = (query, errors) => {
  const value = readString(query, "skill");

  if (value === null) {
    errors.skill = "Skill must be a single value";
    return undefined;
  }
  if (value === undefined) return undefined;

  const skill = value.replace(/\s+/g, " ").toLowerCase();
  const validLength =
    skill.length >= JOB_LIMITS.SKILL_MIN &&
    skill.length <= JOB_LIMITS.SKILL_MAX;

  if (!validLength || !SKILL_PATTERN.test(skill)) {
    errors.skill =
      "Skill must be 2 to 30 characters of letters, numbers, spaces and . + # / -";
    return undefined;
  }
  return skill;
};

// Query of GET /api/jobs (workers browsing open jobs).
export const validateBrowseQuery = (query) => {
  const errors = {};

  const search = readSearch(query, errors);
  const category = readChoice(
    query,
    "category",
    JOB_CATEGORIES,
    "Category",
    errors,
  );
  const currency = readChoice(
    query,
    "currency",
    JOB_CURRENCIES,
    "Currency",
    errors,
    { upper: true },
  );
  const minBudget = readAmount(query, "minBudget", "Minimum budget", errors);
  const maxBudget = readAmount(query, "maxBudget", "Maximum budget", errors);
  const skill = readSkill(query, errors);
  const sort =
    readChoice(query, "sort", BROWSE_SORTS, "Sort", errors) ?? "newest";

  // Amounts in different currencies cannot be compared, so budget rules need a currency.
  const usesBudget =
    minBudget !== undefined ||
    maxBudget !== undefined ||
    sort === "budget_high" ||
    sort === "budget_low";
  if (usesBudget && !currency && !errors.currency) {
    errors.currency = "Choose a currency to filter or sort by budget";
  }
  if (
    minBudget !== undefined &&
    maxBudget !== undefined &&
    minBudget > maxBudget
  ) {
    errors.maxBudget = "Maximum budget must not be below the minimum";
  }

  throwIfInvalid(errors);
  return { search, category, currency, minBudget, maxBudget, skill, sort };
};

// Query of GET /api/jobs/mine (a customer's own jobs).
export const validateMyJobsFilters = (query) => {
  const { status } = validateMyJobsQuery(query);
  const errors = {};

  const search = readSearch(query, errors);
  const category = readChoice(
    query,
    "category",
    JOB_CATEGORIES,
    "Category",
    errors,
  );
  const sort =
    readChoice(query, "sort", MY_JOBS_SORTS, "Sort", errors) ?? "updated";

  throwIfInvalid(errors);
  return { status, search, category, sort };
};
