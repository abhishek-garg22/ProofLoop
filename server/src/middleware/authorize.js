import ApiError from "../utils/ApiError.js";
import { ROLE_VALUES } from "../utils/constants.js";

// Answers the question "is this user allowed to do this?"
//
// Usage (always AFTER authenticate):
//   router.get("/something", authenticate, authorize("worker"), handler);
//   router.get("/shared",    authenticate, authorize("customer", "worker"), handler);
//
// This runs on the SERVER, so it cannot be bypassed by editing frontend code.
export const authorize = (...allowedRoles) => {
  // Mistakes in how a route is set up should fail loudly when the server starts,
  // not silently let people in (or lock everyone out) later.
  if (allowedRoles.length === 0) {
    throw new Error("authorize() needs at least one role");
  }

  const unknownRoles = allowedRoles.filter(
    (role) => !ROLE_VALUES.includes(role),
  );
  if (unknownRoles.length > 0) {
    throw new Error(
      `authorize() received unknown role(s): ${unknownRoles.join(", ")}`,
    );
  }

  return (req, res, next) => {
    // No user attached means authenticate did not run: fail closed.
    if (!req.user) {
      return next(ApiError.unauthorized());
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(ApiError.forbidden());
    }

    next();
  };
};
