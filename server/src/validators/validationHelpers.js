import ApiError from "../utils/ApiError.js";

export const isPlainObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

// Reads a required text field: trimmed, with length limits. Records a message in
// `errors` and returns undefined when invalid. Rejecting non-strings also blocks
// NoSQL operator payloads such as { "$gt": "" }.
export const readText = (data, field, label, errors, { min, max } = {}) => {
  const raw = data[field];

  if (raw === undefined || raw === null) {
    errors[field] = `${label} is required`;
    return undefined;
  }
  if (typeof raw !== "string") {
    errors[field] = `${label} must be text`;
    return undefined;
  }

  const value = raw.trim();
  if (value === "") {
    errors[field] = `${label} is required`;
    return undefined;
  }
  if (min && value.length < min) {
    errors[field] = `${label} must be at least ${min} characters`;
    return undefined;
  }
  if (max && value.length > max) {
    errors[field] = `${label} must be at most ${max} characters`;
    return undefined;
  }

  return value;
};

export const throwIfInvalid = (errors) => {
  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest("Validation failed", errors);
  }
};
