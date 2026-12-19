// These rules mirror the server's (server/src/validators/authValidators.js) so mistakes
// are caught before anything is sent. This is a convenience only: the server always
// validates again. If a rule changes on the server, change it here too.

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_BYTES = 72; // bcrypt only uses the first 72 bytes

const isBlank = (value) => typeof value !== "string" || value.trim() === "";

// Exported so other forms (such as the job form) use the same rule for required text.
export function checkText(value, label, { min, max } = {}) {
  if (isBlank(value)) return `${label} is required`;

  const length = value.trim().length;
  if (min && length < min) return `${label} must be at least ${min} characters`;
  if (max && length > max) return `${label} must be at most ${max} characters`;
  return "";
}

function checkEmail(value) {
  const error = checkText(value, "Email", { max: 254 });
  if (error) return error;

  return EMAIL_REGEX.test(value.trim().toLowerCase())
    ? ""
    : "Please enter a valid email address";
}

function checkNewPassword(value) {
  if (!value) return "Password is required";
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
  }
  if (new TextEncoder().encode(value).length > PASSWORD_MAX_BYTES) {
    return `Password is too long (maximum ${PASSWORD_MAX_BYTES} characters)`;
  }
  if (!/\p{L}/u.test(value) || !/\d/.test(value)) {
    return "Password must contain at least one letter and one number";
  }
  return "";
}

function checkPhone(value) {
  const error = checkText(value, "Phone number", { max: 25 });
  if (error) return error;

  const digitCount = value.replace(/\D/g, "").length;
  if (
    !/^\+?[\d\s\-()]+$/.test(value.trim()) ||
    digitCount < 7 ||
    digitCount > 15
  ) {
    return "Please enter a valid phone number (7 to 15 digits)";
  }
  return "";
}

// Optional: an empty value is fine.
function checkExperience(value) {
  const text = typeof value === "string" ? value.trim() : "";
  if (text === "") return "";

  if (!/^\d{1,2}$/.test(text) || Number(text) > 60) {
    return "Experience must be a whole number between 0 and 60";
  }
  return "";
}

// Keeps only the fields that actually have an error message.
const compact = (errors) =>
  Object.fromEntries(Object.entries(errors).filter(([, message]) => message));

// Every validate function returns { fieldName: "message" } for the invalid fields only.
export function validateLoginForm({ email, password }) {
  return compact({
    email: checkEmail(email),
    password: password ? "" : "Password is required",
  });
}

export function validateRegistrationForm(values, accountType) {
  const errors = {
    name: checkText(values.name, "Name", { min: 2, max: 50 }),
    email: checkEmail(values.email),
    password: checkNewPassword(values.password),
    confirmPassword:
      values.confirmPassword === values.password
        ? ""
        : "Passwords do not match",
  };

  if (accountType === "worker") {
    errors.phone = checkPhone(values.phone);
    errors.city = checkText(values.city, "City", { min: 2, max: 60 });
    errors.profession = checkText(values.profession, "Profession", {
      min: 2,
      max: 60,
    });
    errors.experienceYears = checkExperience(values.experienceYears);
  }

  return compact(errors);
}
