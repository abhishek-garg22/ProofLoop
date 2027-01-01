export const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

// True only for a 24-character hex string (the form MongoDB ids take in URLs).
export const isObjectIdString = (value) =>
  typeof value === "string" && OBJECT_ID_PATTERN.test(value);
