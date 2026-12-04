import { env } from "../config/env.js";
import ApiError from "../utils/ApiError.js";

const isErrorStatus = (value) =>
  Number.isInteger(value) && value >= 400 && value <= 599;

// Central error handler: every error ends up here and is returned as JSON.
// Express identifies error handlers by their 4 parameters, so keep `next`.
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode;
  let message = err.message || "Server error";
  let errors;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    errors = err.errors ?? undefined;
  } else if (err.name === "ValidationError" && err.errors) {
    // Mongoose validation: one message per field
    statusCode = 400;
    message = "Validation failed";
    errors = Object.fromEntries(
      Object.entries(err.errors).map(([field, fieldError]) => [
        field,
        fieldError.message,
      ]),
    );
  } else if (err.code === 11000) {
    // MongoDB duplicate key (e.g. email already registered)
    statusCode = 409;
    const field = Object.keys(err.keyPattern ?? {})[0] ?? "value";
    message = `A record with this ${field} already exists`;
    errors = { [field]: `This ${field} is already in use` };
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid value for ${err.path}`;
  } else if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Malformed JSON in request body";
  } else if (err.type === "entity.too.large") {
    statusCode = 413;
    message = "Request body is too large";
  } else if (isErrorStatus(err.status)) {
    statusCode = err.status;
  } else if (isErrorStatus(err.statusCode)) {
    statusCode = err.statusCode;
  } else {
    // Falls back to the status set earlier (e.g. 404 from notFound), else 500
    statusCode = isErrorStatus(res.statusCode) ? res.statusCode : 500;
  }

  if (statusCode >= 500) {
    console.error(err);
    if (env.isProduction) {
      message = "Internal server error";
    }
  }

  res.status(statusCode).json({
    message,
    ...(errors && { errors }),
    ...(!env.isProduction && statusCode >= 500 && { stack: err.stack }),
  });
};
