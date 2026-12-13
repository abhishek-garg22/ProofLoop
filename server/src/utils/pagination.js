import ApiError from "./ApiError.js";

const readPositiveInteger = (raw, fallback, field, label, max, errors) => {
  if (raw === undefined) return fallback;

  // Query values arrive as strings (or arrays when a parameter is repeated); only plain digits are accepted.
  if (typeof raw !== "string" || !/^\d{1,7}$/.test(raw) || Number(raw) < 1) {
    errors[field] = `${label} must be a positive whole number`;
    return fallback;
  }

  const value = Number(raw);
  if (max !== undefined && value > max) {
    errors[field] = `${label} must be at most ${max}`;
    return fallback;
  }

  return value;
};

// Reads ?page= and ?limit= from a request's query. Throws a 400 for invalid values
// instead of silently guessing.
export function parsePagination(
  query = {},
  { defaultLimit = 10, maxLimit = 50 } = {},
) {
  const errors = {};

  const page = readPositiveInteger(
    query.page,
    1,
    "page",
    "Page",
    undefined,
    errors,
  );
  const limit = readPositiveInteger(
    query.limit,
    defaultLimit,
    "limit",
    "Limit",
    maxLimit,
    errors,
  );

  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest("Invalid pagination parameters", errors);
  }

  return { page, limit, skip: (page - 1) * limit };
}

export function buildPagination({ page, limit, total }) {
  const totalPages = Math.ceil(total / limit);

  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}
