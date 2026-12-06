import { env } from "../config/env.js";
import ApiError from "../utils/ApiError.js";

// Requests that only READ data are not checked.
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// The one website allowed to send state-changing requests (your frontend),
// reduced to the exact "scheme://host:port" form that browsers send.
const TRUSTED_ORIGIN = new URL(env.clientUrl).origin;

// Defence against cross-site request forgery (CSRF), on top of SameSite cookies.
//
// Browsers add an "Origin" header to requests that change data (POST, PUT, PATCH,
// DELETE) and websites cannot fake it. If it names any site other than ours, the
// request is refused. Requests with NO Origin header come from tools such as curl,
// PowerShell, automated tests or mobile apps, not from a forged web page, so they
// are allowed.
export const requireSameOrigin = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const origin = req.get("Origin");

  if (origin === undefined) {
    return next();
  }

  if (origin !== TRUSTED_ORIGIN) {
    return next(ApiError.forbidden("Request origin is not allowed"));
  }

  next();
};
