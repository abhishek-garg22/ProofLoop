import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import ApiError from "../utils/ApiError.js";

// Generic factory. Blocked requests are passed to our central errorHandler,
// so a 429 looks like every other error: { "message": "..." }.
// A "Retry-After" header (in seconds) is added automatically.
export const createRateLimiter = ({ windowMs, limit, message, ...options }) =>
  rateLimit({
    standardHeaders: "draft-7",
    legacyHeaders: false,
    ...options,
    windowMs,
    limit,
    handler: (req, res, next) => next(new ApiError(429, message)),
  });

// Automated tests make many requests from one address, so the real limiters
// are switched off when NODE_ENV=test (the factory above is tested directly).
const skipInTests = () => env.isTest;

// Limits are counted per IP address, in memory (they reset when the server restarts).
const MINUTE = 60 * 1000;

// Creating accounts: 20 per hour per IP.
export const registerLimiter = createRateLimiter({
  windowMs: 60 * MINUTE,
  limit: 20,
  message:
    "Too many accounts created from this network. Please try again later.",
  skip: skipInTests,
});

// Logging in: 10 FAILED attempts per 15 minutes per IP.
// Successful logins are not counted, so normal users are never locked out.
export const loginLimiter = createRateLimiter({
  windowMs: 15 * MINUTE,
  limit: 10,
  skipSuccessfulRequests: true,
  message: "Too many login attempts. Please try again in a few minutes.",
  skip: skipInTests,
});

// General limit for the whole API: 300 requests per 15 minutes per IP.
// This is a safety net against scripts hammering the server. A person using the app
// stays far below it. The stricter login and register limits above still apply on top.
export const apiLimiter = createRateLimiter({
  windowMs: 15 * MINUTE,
  limit: 300,
  message: "Too many requests. Please slow down and try again shortly.",
  skip: skipInTests,
});
