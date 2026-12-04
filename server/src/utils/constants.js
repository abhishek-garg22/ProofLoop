// Shared values used by the model, validators and middleware.

export const USER_ROLES = Object.freeze({
  CUSTOMER: "customer",
  WORKER: "worker",
});

export const ROLE_VALUES = Object.freeze(Object.values(USER_ROLES));

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 50;

// bcrypt only uses the first 72 bytes of a password, so we cap the length.
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;
