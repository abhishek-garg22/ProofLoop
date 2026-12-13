import ApiError from "../utils/ApiError.js";
import {
  addDaysUtc,
  isAfterToday,
  parseDateOnly,
  startOfTodayUtc,
} from "../utils/dates.js";
import {
  JOB_CATEGORIES,
  JOB_CURRENCIES,
  JOB_LIMITS,
  JOB_STATUS_VALUES,
  SKILL_PATTERN,
} from "../utils/jobConstants.js";
import {
  isPlainObject,
  readText,
  throwIfInvalid,
} from "./validationHelpers.js";

// Same approach as the auth validators: read ONLY the expected fields (anything else,
// such as "status" or "customer", is ignored), clean them, and throw a 400 with one
// message per invalid field.

const FIELD_NAMES = [
  "title",
  "description",
  "category",
  "skills",
  "budget",
  "deadline",
];

// One reader per field. Each returns the cleaned value, or records an error and returns undefined.
const readers = {
  title: (data, errors) =>
    readText(data, "title", "Title", errors, {
      min: JOB_LIMITS.TITLE_MIN,
      max: JOB_LIMITS.TITLE_MAX,
    }),

  description: (data, errors) =>
    readText(data, "description", "Description", errors, {
      min: JOB_LIMITS.DESCRIPTION_MIN,
      max: JOB_LIMITS.DESCRIPTION_MAX,
    }),

  category: (data, errors) => {
    const raw = data.category;

    if (raw === undefined || raw === null || raw === "") {
      errors.category = "Category is required";
      return undefined;
    }
    if (typeof raw !== "string" || !JOB_CATEGORIES.includes(raw.trim())) {
      errors.category = "Please choose a valid category";
      return undefined;
    }

    return raw.trim();
  },

  skills: (data, errors) => {
    const raw = data.skills;

    if (raw === undefined || raw === null) {
      errors.skills = "Add at least one skill";
      return undefined;
    }
    if (!Array.isArray(raw)) {
      errors.skills = "Skills must be a list";
      return undefined;
    }
    if (raw.length === 0) {
      errors.skills = "Add at least one skill";
      return undefined;
    }
    if (raw.length > JOB_LIMITS.SKILLS_MAX) {
      errors.skills = `Add at most ${JOB_LIMITS.SKILLS_MAX} skills`;
      return undefined;
    }

    const skills = [];
    for (const item of raw) {
      const skill =
        typeof item === "string"
          ? item.trim().replace(/\s+/g, " ").toLowerCase()
          : "";
      const validLength =
        skill.length >= JOB_LIMITS.SKILL_MIN &&
        skill.length <= JOB_LIMITS.SKILL_MAX;

      if (!validLength || !SKILL_PATTERN.test(skill)) {
        errors.skills =
          `Each skill must be ${JOB_LIMITS.SKILL_MIN} to ${JOB_LIMITS.SKILL_MAX} characters ` +
          "and use only letters, numbers, spaces and . + # / -";
        return undefined;
      }

      if (!skills.includes(skill)) {
        skills.push(skill);
      }
    }

    return skills;
  },

  budget: (data, errors) => {
    const raw = data.budget;

    if (raw === undefined || raw === null) {
      errors.budget = "Budget is required";
      return undefined;
    }
    if (!isPlainObject(raw)) {
      errors.budget = "Budget must contain an amount and a currency";
      return undefined;
    }

    const { amount, currency } = raw;
    let valid = true;

    if (typeof amount !== "number" || !Number.isFinite(amount)) {
      errors["budget.amount"] = "Budget amount must be a number";
      valid = false;
    } else if (
      amount < JOB_LIMITS.BUDGET_MIN ||
      amount > JOB_LIMITS.BUDGET_MAX
    ) {
      errors["budget.amount"] =
        `Budget amount must be between ${JOB_LIMITS.BUDGET_MIN} and ` +
        JOB_LIMITS.BUDGET_MAX.toLocaleString("en-US");
      valid = false;
    } else if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) {
      errors["budget.amount"] =
        "Budget amount can have at most 2 decimal places";
      valid = false;
    }

    const normalizedCurrency =
      typeof currency === "string" ? currency.trim().toUpperCase() : "";
    if (!JOB_CURRENCIES.includes(normalizedCurrency)) {
      errors["budget.currency"] =
        `Currency must be one of: ${JOB_CURRENCIES.join(", ")}`;
      valid = false;
    }

    return valid ? { amount, currency: normalizedCurrency } : undefined;
  },

  deadline: (data, errors) => {
    const raw = data.deadline;

    if (raw === undefined || raw === null || raw === "") {
      errors.deadline = "Deadline is required";
      return undefined;
    }

    const date = parseDateOnly(raw);
    if (!date) {
      errors.deadline =
        "Deadline must be a valid date in the format YYYY-MM-DD";
      return undefined;
    }
    if (!isAfterToday(date)) {
      errors.deadline = "Deadline must be a future date";
      return undefined;
    }

    const latest = addDaysUtc(startOfTodayUtc(), JOB_LIMITS.DEADLINE_MAX_DAYS);
    if (date.getTime() > latest.getTime()) {
      errors.deadline = "Deadline must be within the next 10 years";
      return undefined;
    }

    return date;
  },
};

// Validates a new job. Returns { title, description, category, skills, budget, deadline }.
export const validateCreateJob = (body) => {
  const data = isPlainObject(body) ? body : {};
  const errors = {};
  const values = {};

  for (const field of FIELD_NAMES) {
    values[field] = readers[field](data, errors);
  }

  throwIfInvalid(errors);
  return values;
};

// Validates an edit. Only the fields that were sent are checked and returned.
export const validateJobUpdate = (body) => {
  const data = isPlainObject(body) ? body : {};
  const providedFields = FIELD_NAMES.filter(
    (field) => data[field] !== undefined,
  );

  if (providedFields.length === 0) {
    throw ApiError.badRequest("Provide at least one field to update");
  }

  const errors = {};
  const values = {};

  for (const field of providedFields) {
    values[field] = readers[field](data, errors);
  }

  throwIfInvalid(errors);
  return { values, providedFields };
};

// Validates the optional ?status= filter of GET /api/jobs/mine.
export const validateMyJobsQuery = (query) => {
  const raw = query?.status;

  if (raw === undefined) {
    return { status: undefined };
  }

  if (typeof raw !== "string" || !JOB_STATUS_VALUES.includes(raw)) {
    throw ApiError.badRequest("Invalid filter", {
      status: `Status must be one of: ${JOB_STATUS_VALUES.join(", ")}`,
    });
  }

  return { status: raw };
};
