# ProofLoop: Project Status

_Last updated: Phase 2, Stage A_

## Overview

ProofLoop is a MERN application (React + Vite + Tailwind, Node + Express, MongoDB Atlas + Mongoose, JWT + bcrypt).

## Phases

| Phase | Scope                                                                                                   | Status      |
| ----- | ------------------------------------------------------------------------------------------------------- | ----------- |
| 1     | Project foundation: Vite client, Express server, MongoDB connection, health checks, status dashboard    | Done        |
| 2     | Authentication: customer and worker registration, login/logout, JWT, role enforcement, protected routes | In progress |
| 3+    | Job management and later modules                                                                        | Not started |

## Phase 2 stages

| Stage | Content                                                      | Status                |
| ----- | ------------------------------------------------------------ | --------------------- |
| A     | Backend config, User model, error handling, test setup       | Done                  |
| B     | Register, login, logout endpoints, validators, rate limiting | Done (80 tests pass)  |
| C     | Auth middleware, role authorization, `/api/auth/me`          | Done (120 tests pass) |
| D     | Frontend foundation: router, API layer, AuthContext          | Not started           |
| E     | Login, register and dashboard pages, protected routes        | Not started           |
| F     | Security review and final status update                      | Not started           |

## Key decisions

- JWT is stored in an httpOnly cookie (not localStorage). Token contains only the user id.
- Roles (`customer`, `worker`) are set by the server at registration and can never be changed. They are read from the database on every request.
- Passwords are hashed with bcrypt (`bcryptjs`, cost 12; cost 4 in tests only).
- Native `fetch` is used on the frontend (no Axios).
- Tests run against a separate database whose name must end in `_test`.
- Database indexes (such as the unique email index) are built explicitly after connecting (`ensureIndexes` in `db.js`), because Mongoose's automatic index build fails silently when `bufferCommands` is off and models load before the connection. A failure to build indexes stops the server.
- `authenticate` reads the session from the httpOnly cookie only (Authorization headers are ignored), loads the user and role from the database on every request, and clears stale cookies on failure. `authorize(...roles)` runs on the server after `authenticate` and fails closed.
- `GET /api/auth/me` returns the current user from the database (with a `no-store` cache header). It is the endpoint the frontend will call on startup to restore the session after a page refresh.
- Security headers are set by `helmet` on every response, including errors.
- State-changing requests (POST, PUT, PATCH, DELETE) that carry an `Origin` header must match `CLIENT_URL`, otherwise 403. Requests without an `Origin` header (curl, tests, mobile apps) are allowed, since only browsers send it. This adds to SameSite cookies as CSRF protection.
- The general API limiter, like the login and register limiters, is bypassed in test mode.
- All frontend requests go through `client/src/services/api.js` (native fetch, relative `/api` paths via the Vite proxy). Failures become `ApiRequestError` objects carrying the status and per-field errors. JavaScript never sees the session token, since it lives in an httpOnly cookie.

## Environment variables (server/.env)

| Name                  | Purpose                                                                                                   |
| --------------------- | --------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`            | development, test or production                                                                           |
| `PORT`                | API port (default 5000)                                                                                   |
| `CLIENT_URL`          | Exact origin of the frontend, without a trailing slash. Used for the CORS allow-list and the Origin check |
| `MONGO_URI`           | MongoDB Atlas connection string                                                                           |
| `MONGO_URI_TEST`      | Test database connection string (database name ends with `_test`)                                         |
| `JWT_SECRET`          | Random secret, at least 32 characters. Never commit or share it                                           |
| `JWT_EXPIRES_IN_DAYS` | Session length in days (default 7)                                                                        |

## Commands

```bash
npm run install:all   # install root, server and client dependencies
npm run dev           # run client and server together (from project root)
cd server && npm test # run backend tests
```

## Frontend routes (so far)

| Path          | Page                                                            |
| ------------- | --------------------------------------------------------------- |
| `/`           | redirects to `/status` (temporary, until the login pages exist) |
| `/status`     | health dashboard (API and database status)                      |
| anything else | "Page not found"                                                |

## Known limitations

- A stateless JWT cannot be revoked before it expires (a `tokenVersion` field could address this later).
- No email verification or password reset yet (needs an email service).
- No refresh tokens.
