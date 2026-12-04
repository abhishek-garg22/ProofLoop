import ApiError from "../utils/ApiError.js";
import {
  EMAIL_REGEX,
  NAME_MIN_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
} from "../utils/constants.js";

// Each validator returns a CLEAN object containing only the fields we expect
// (anything else in the request, such as "role", is ignored), or throws an
// ApiError (400) with one message per invalid field:
//   { message: "Validation failed", errors: { email: "...", password: "..." } }

const isPlainObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

// --- Field readers -------------------------------------------------------
// They record a message in `errors` and return undefined when a value is invalid.
// Rejecting non-strings also blocks NoSQL operator payloads like { "$gt": "" }.

const readText = (data, field, label, errors, { min, max } = {}) => {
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

const readEmail = (data, errors) => {
  const value = readText(data, "email", "Email", errors, { max: 254 });
  if (value === undefined) return undefined;

  const email = value.toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    errors.email = "Please enter a valid email address";
    return undefined;
  }
  return email;
};

// Passwords are never trimmed or altered: spaces can be part of a password.
const readNewPassword = (data, errors) => {
  const raw = data.password;

  if (raw === undefined || raw === null || raw === "") {
    errors.password = "Password is required";
    return undefined;
  }
  if (typeof raw !== "string") {
    errors.password = "Password must be text";
    return undefined;
  }
  if (raw.length < PASSWORD_MIN_LENGTH) {
    errors.password = `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
    return undefined;
  }
  // bcrypt only uses the first 72 BYTES, so count bytes (some characters use more than one).
  if (Buffer.byteLength(raw, "utf8") > PASSWORD_MAX_LENGTH) {
    errors.password = `Password is too long (maximum ${PASSWORD_MAX_LENGTH} characters)`;
    return undefined;
  }
  if (!/\p{L}/u.test(raw) || !/\d/.test(raw)) {
    errors.password =
      "Password must contain at least one letter and one number";
    return undefined;
  }
  return raw;
};

const readPhone = (data, errors) => {
  const value = readText(data, "phone", "Phone number", errors, { max: 25 });
  if (value === undefined) return undefined;

  const digitCount = value.replace(/\D/g, "").length;
  if (!/^\+?[\d\s\-()]+$/.test(value) || digitCount < 7 || digitCount > 15) {
    errors.phone = "Please enter a valid phone number (7 to 15 digits)";
    return undefined;
  }
  return value;
};

// Optional. Accepts a number or a numeric string (form inputs send strings).
const readExperienceYears = (data, errors) => {
  const raw = data.experienceYears;
  if (raw === undefined || raw === null || raw === "") return undefined;

  let number = NaN;
  if (typeof raw === "number") {
    number = raw;
  } else if (typeof raw === "string" && /^\d{1,2}$/.test(raw.trim())) {
    number = Number(raw.trim());
  }

  if (!Number.isInteger(number) || number < 0 || number > 60) {
    errors.experienceYears =
      "Experience must be a whole number between 0 and 60";
    return undefined;
  }
  return number;
};

// Name, email and password are shared by both registration types.
const readAccountFields = (data, errors) => ({
  name: readText(data, "name", "Name", errors, {
    min: NAME_MIN_LENGTH,
    max: NAME_MAX_LENGTH,
  }),
  email: readEmail(data, errors),
  password: readNewPassword(data, errors),
});

const throwIfInvalid = (errors) => {
  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest("Validation failed", errors);
  }
};

// --- Public validators ---------------------------------------------------

export const validateCustomerRegistration = (body) => {
  const data = isPlainObject(body) ? body : {};
  const errors = {};

  const account = readAccountFields(data, errors);

  throwIfInvalid(errors);
  return account; // { name, email, password }
};

export const validateWorkerRegistration = (body) => {
  const data = isPlainObject(body) ? body : {};
  const errors = {};

  const account = readAccountFields(data, errors);
  const phone = readPhone(data, errors);
  const city = readText(data, "city", "City", errors, { min: 2, max: 60 });
  const profession = readText(data, "profession", "Profession", errors, {
    min: 2,
    max: 60,
  });
  const experienceYears = readExperienceYears(data, errors);

  throwIfInvalid(errors);

  const workerProfile = { phone, city, profession };
  if (experienceYears !== undefined) {
    workerProfile.experienceYears = experienceYears;
  }

  return { ...account, workerProfile };
};

// Login does NOT apply password-strength rules (those are for choosing a new
// password); it only checks that usable text was sent.
export const validateLogin = (body) => {
  const data = isPlainObject(body) ? body : {};
  const errors = {};

  const email = readEmail(data, errors);

  let password;
  const rawPassword = data.password;
  if (rawPassword === undefined || rawPassword === null || rawPassword === "") {
    errors.password = "Password is required";
  } else if (typeof rawPassword !== "string") {
    errors.password = "Password must be text";
  } else {
    password = rawPassword;
  }

  throwIfInvalid(errors);
  return { email, password };
};
