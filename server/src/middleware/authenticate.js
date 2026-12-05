import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import {
  AUTH_COOKIE_NAME,
  verifyToken,
  clearAuthCookie,
} from "../utils/token.js";

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

// Answers the question "who is making this request?"
//
// - Reads the JWT from the httpOnly cookie ONLY (an Authorization header is ignored).
// - Verifies the token, then loads the user from MongoDB on EVERY request, so a
//   deleted account or a changed role takes effect immediately.
// - On success, attaches the user as req.user (the password hash is never loaded).
// - On any problem, answers 401 and clears the stale cookie so the browser stops sending it.
export const authenticate = async (req, res, next) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  if (!token) {
    throw ApiError.unauthorized();
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    clearAuthCookie(res);

    if (err.name === "TokenExpiredError") {
      throw ApiError.unauthorized(
        "Your session has expired. Please log in again.",
      );
    }
    throw ApiError.unauthorized(); // same generic message for every other kind of bad token
  }

  if (typeof payload.sub !== "string" || !OBJECT_ID_PATTERN.test(payload.sub)) {
    clearAuthCookie(res);
    throw ApiError.unauthorized();
  }

  const user = await User.findById(payload.sub);

  if (!user) {
    clearAuthCookie(res); // the account no longer exists
    throw ApiError.unauthorized();
  }

  req.user = user;
  next();
};
