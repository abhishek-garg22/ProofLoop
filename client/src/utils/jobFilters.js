import { JOB_CATEGORIES, JOB_CURRENCIES } from "./jobOptions";

// Reading, writing and checking the search/filter/sort settings kept in the page URL.
// The rules mirror the server (server/src/validators/jobQueryValidators.js).
// Two variants: "browse" (workers, Find jobs) and "mine" (customers, My jobs).

export const SEARCH_MAX_LENGTH = 100;

export const BROWSE_SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "deadline", label: "Deadline: soonest" },
  { value: "budget_high", label: "Budget: high to low" },
  { value: "budget_low", label: "Budget: low to high" },
];

export const MY_JOBS_SORTS = [
  { value: "updated", label: "Recently updated" },
  { value: "newest", label: "Newest first" },
  { value: "deadline", label: "Deadline: soonest" },
  { value: "title", label: "Title: A to Z" },
];

const DEFAULTS = {
  browse: {
    q: "",
    category: "",
    currency: "",
    minBudget: "",
    maxBudget: "",
    skill: "",
    sort: "newest",
  },
  mine: { q: "", category: "", sort: "updated" },
};
const SORTS = { browse: BROWSE_SORTS, mine: MY_JOBS_SORTS };

const BUDGET_SORTS = ["budget_high", "budget_low"];
const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;
const SKILL_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} .+#/-]*$/u;
const BUDGET_MAX = 10_000_000;

const isValidSkill = (skill) =>
  skill.length >= 2 && skill.length <= 30 && SKILL_PATTERN.test(skill);

export const getSorts = (variant) => SORTS[variant];

// URL parameters -> a clean filter object. Anything invalid or hand-edited is dropped.
export function readFilters(params, variant) {
  const values = { ...DEFAULTS[variant] };
  const text = (key) => (params.get(key) ?? "").trim();

  values.q = text("q").slice(0, SEARCH_MAX_LENGTH);

  const category = text("category");
  if (JOB_CATEGORIES.some((item) => item.value === category))
    values.category = category;

  const sort = text("sort");
  if (SORTS[variant].some((item) => item.value === sort)) values.sort = sort;

  if (variant === "browse") {
    const currency = text("currency").toUpperCase();
    if (JOB_CURRENCIES.some((item) => item.value === currency))
      values.currency = currency;

    const skill = text("skill").toLowerCase();
    if (isValidSkill(skill)) values.skill = skill;

    if (values.currency) {
      const minBudget = text("minBudget");
      const maxBudget = text("maxBudget");
      if (AMOUNT_PATTERN.test(minBudget) && Number(minBudget) <= BUDGET_MAX)
        values.minBudget = minBudget;
      if (AMOUNT_PATTERN.test(maxBudget) && Number(maxBudget) <= BUDGET_MAX)
        values.maxBudget = maxBudget;
    } else if (BUDGET_SORTS.includes(values.sort)) {
      values.sort = DEFAULTS.browse.sort; // budget sorting needs a currency
    }
  }

  return values;
}

// Filter object -> URL parameters, leaving out empty values and defaults.
export function filtersToParams(values, variant) {
  const defaults = DEFAULTS[variant];
  const params = new URLSearchParams();

  for (const key of Object.keys(defaults)) {
    const value = values[key];
    if (value && value !== defaults[key]) params.set(key, value);
  }

  return params;
}

export const hasActiveFilters = (values, variant) =>
  Array.from(filtersToParams(values, variant).keys()).length > 0;

// Checks the filter form before it is applied. Returns { field: "message" }.
export function validateFilterForm(values, variant) {
  const errors = {};

  if (values.q.length > SEARCH_MAX_LENGTH) {
    errors.q = `Search must be at most ${SEARCH_MAX_LENGTH} characters`;
  }

  if (variant === "browse") {
    if (values.skill && !isValidSkill(values.skill.toLowerCase())) {
      errors.skill = "Use 2 to 30 letters, numbers, spaces or . + # / -";
    }

    for (const [key, label] of [
      ["minBudget", "Minimum"],
      ["maxBudget", "Maximum"],
    ]) {
      const value = values[key];
      if (
        value &&
        (!AMOUNT_PATTERN.test(value) || Number(value) > BUDGET_MAX)
      ) {
        errors[key] =
          `${label} must be a number up to ${BUDGET_MAX.toLocaleString("en-US")}`;
      }
    }

    const usesBudget =
      values.minBudget ||
      values.maxBudget ||
      BUDGET_SORTS.includes(values.sort);
    if (usesBudget && !values.currency) {
      errors.currency = "Choose a currency to filter or sort by budget";
    }

    if (
      !errors.minBudget &&
      !errors.maxBudget &&
      values.minBudget &&
      values.maxBudget &&
      Number(values.minBudget) > Number(values.maxBudget)
    ) {
      errors.maxBudget = "Maximum must not be below the minimum";
    }
  }

  return errors;
}
