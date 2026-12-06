// The ONE place where the frontend talks to the backend. Components never call fetch directly.
//
// - Paths are relative ("/api/..."). In development the Vite proxy forwards them to Express.
// - The login token lives in an httpOnly cookie. The browser attaches it automatically;
//   this code never reads, stores or sends the token itself.

// --- Error type ----------------------------------------------------------

export class ApiRequestError extends Error {
  constructor(message, { status = 0, errors = null } = {}) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status; // HTTP status code, or 0 when the server could not be reached
    this.errors = errors; // per-field messages, e.g. { email: "Please enter a valid email address" }
  }
}

// --- Low-level request ---------------------------------------------------

// Always returns { ok, status, data }, even for error statuses like 401 or 503
// (the JSON body of an error is useful). It only throws when the server cannot be reached.
async function request(path, { method = "GET", body } = {}) {
  const options = {
    method,
    credentials: "same-origin", // send the session cookie with every request
    headers: {},
  };

  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new ApiRequestError(
      "Cannot reach the server. Check your connection and try again.",
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // The response had no JSON body
  }

  return { ok: response.ok, status: response.status, data };
}

// --- Expired-session hook ------------------------------------------------

// The auth system (added in the next set) registers a function here. It is called
// whenever a normal request answers 401, meaning the session ended. The login,
// register, logout and "who am I" calls are excluded, because a 401 is expected there.
let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

// --- Request that throws on errors ---------------------------------------

// Returns the parsed JSON on success; throws an ApiRequestError otherwise.
// Use this for all features (auth now, jobs and others later).
export async function apiRequest(
  path,
  { skipUnauthorizedHandler = false, ...options } = {},
) {
  const { ok, status, data } = await request(path, options);

  if (!ok) {
    const error = new ApiRequestError(
      data?.message || `Request failed (status ${status})`,
      {
        status,
        errors: data?.errors ?? null,
      },
    );

    if (status === 401 && !skipUnauthorizedHandler && unauthorizedHandler) {
      unauthorizedHandler(error);
    }

    throw error;
  }

  return data;
}

// --- Authentication ------------------------------------------------------

// register* and login resolve with { message, user }. The cookie is set by the server.
export const registerCustomer = (fields) =>
  apiRequest("/api/auth/register/customer", {
    method: "POST",
    body: fields,
    skipUnauthorizedHandler: true,
  });

export const registerWorker = (fields) =>
  apiRequest("/api/auth/register/worker", {
    method: "POST",
    body: fields,
    skipUnauthorizedHandler: true,
  });

export const login = (credentials) =>
  apiRequest("/api/auth/login", {
    method: "POST",
    body: credentials,
    skipUnauthorizedHandler: true,
  });

export const logout = () =>
  apiRequest("/api/auth/logout", {
    method: "POST",
    skipUnauthorizedHandler: true,
  });

// Resolves with the current user, or rejects with a 401 ApiRequestError when nobody is logged in.
export async function getCurrentUser() {
  const data = await apiRequest("/api/auth/me", {
    skipUnauthorizedHandler: true,
  });
  return data.user;
}

// --- Health checks (used by the /status page) ----------------------------

// GET /api/health (API only, no database)
export async function getHealth() {
  const { ok, status, data } = await request("/api/health");
  if (!ok || !data) {
    throw new Error(`Health check failed (status ${status})`);
  }
  return data;
}

// GET /api/health/db (returns data for both 200 and 503)
export async function getDbHealth() {
  const { status, data } = await request("/api/health/db");
  if (!data) {
    throw new Error(`Database health check failed (status ${status})`);
  }
  return data;
}
