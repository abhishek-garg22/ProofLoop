import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const AUTH_COOKIE_NAME = "proofloop_token";

const TOKEN_ISSUER = "proofloop";
const SECONDS_PER_DAY = 24 * 60 * 60;

// --- JWT ---------------------------------------------------------------

// The token carries ONLY the user id ("sub"). Role and other details are
// always read from the database, so a token can never grant or keep a stale role.
export const signToken = (userId) =>
  jwt.sign({ sub: String(userId) }, env.jwtSecret, {
    algorithm: "HS256",
    issuer: TOKEN_ISSUER,
    expiresIn: env.jwtExpiresInDays * SECONDS_PER_DAY,
  });

// Returns the decoded payload, or throws (invalid signature, expired, wrong
// issuer, unsigned...). The algorithm is pinned to HS256 on purpose.
export const verifyToken = (token) =>
  jwt.verify(token, env.jwtSecret, {
    algorithms: ["HS256"],
    issuer: TOKEN_ISSUER,
  });

// --- Cookie ------------------------------------------------------------

const baseCookieOptions = () => ({
  httpOnly: true, // JavaScript in the browser cannot read the token
  secure: env.isProduction, // HTTPS only in production
  sameSite: "lax", // not sent on cross-site POST requests
  path: "/",
});

export const getAuthCookieOptions = () => ({
  ...baseCookieOptions(),
  maxAge: env.jwtExpiresInDays * SECONDS_PER_DAY * 1000, // milliseconds
});

export const setAuthCookie = (res, token) => {
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
};

// The attributes (path, secure, sameSite...) must match those used when the
// cookie was set, otherwise the browser keeps the old cookie.
export const clearAuthCookie = (res) => {
  res.clearCookie(AUTH_COOKIE_NAME, baseCookieOptions());
};
