# ProofLoop: Project Status

_Last updated: 2026-12-12. Phase 2 complete, including the final security review and dependency audit (Stage F)._

## Overview

ProofLoop is a MERN application (React + Vite + Tailwind, Node + Express, MongoDB Atlas + Mongoose, JWT in an httpOnly cookie + bcrypt). Setup, API reference and security details are in the root `README.md`.

## Phases

| Phase | Scope                                                                                                | Status      |
| ----- | ---------------------------------------------------------------------------------------------------- | ----------- |
| 1     | Project foundation: Vite client, Express server, MongoDB connection, health checks, status dashboard | Done        |
| 2     | Authentication, application shell and security hardening                                             | Done        |
| 3+    | Job management and later modules                                                                     | Not started |

## Phase 2 stages

| Stage | Content                                                                                                | Status |
| ----- | ------------------------------------------------------------------------------------------------------ | ------ |
| A     | Backend config, User model, error handling, test setup                                                 | Done   |
| B     | Register, login, logout, validators, rate limiting                                                     | Done   |
| C     | `authenticate`, `authorize`, `GET /api/auth/me`, API hardening (helmet, Origin check, general limiter) | Done   |
| D     | Frontend foundation: router, API layer, AuthContext, route guards                                      | Done   |
| E     | Real login, registration and dashboard UI, reusable components                                         | Done   |
| F     | Security review, dependency audit and documentation                                                    | Done   |

## Test suite (120 backend tests)

| File                     | Tests |
| ------------------------ | ----- |
| `user.model.test.js`     | 13    |
| `token.test.js`          | 11    |
| `validators.test.js`     | 18    |
| `rateLimiters.test.js`   | 3     |
| `duplicateEmail.test.js` | 8     |
| `auth.register.test.js`  | 13    |
| `auth.login.test.js`     | 9     |
| `auth.logout.test.js`    | 5     |
| `authenticate.test.js`   | 9     |
| `authorize.test.js`      | 8     |
| `auth.me.test.js`        | 12    |
| `security.test.js`       | 11    |

The frontend is verified with a manual checklist, `npm run build` and `npm run lint`.

## Dependency audit (2026-12-12)

- `client`: 0 vulnerabilities.
- `server`: critical advisories were found in the MongoDB Node.js driver bundled with Mongoose 8 (SRV validation, operation-timeout reply mix-up, OIDC host check). Only the SRV advisory applied in principle, because we use an Atlas `mongodb+srv://` string. The fixes exist only in driver 7.x, so Mongoose was upgraded to 9.13.x with a targeted `npm install` (not `npm audit fix --force`) after checking the Mongoose 9 migration guide against our code. After the upgrade: 0 vulnerabilities, all 120 tests pass, and the app runs normally.

## Key decisions

- The JWT lives in an httpOnly cookie (never localStorage) and contains only the user id. Roles are read from the database on every request.
- Roles (`customer`, `worker`) are set by the server at registration and can never be changed.
- Passwords are hashed with `bcryptjs` (cost 12; cost 4 in tests only).
- Native `fetch` is used on the frontend (no Axios). Everything goes through `client/src/services/api.js`.
- Tests run against a separate database whose name must end in `_test`.
- Database indexes (such as the unique email index) are built explicitly after connecting (`ensureIndexes` in `db.js`), because Mongoose's automatic build fails silently when `bufferCommands` is off and models load before the connection. A failure to build indexes stops the server.
- `authenticate` reads the session from the cookie only (Authorization headers are ignored) and clears stale cookies. `authorize(...roles)` runs on the server after it and fails closed.
- `GET /api/auth/me` returns the current user with a `no-store` cache header. The frontend calls it on startup to restore the session.
- Security headers come from `helmet`. State-changing requests that carry an `Origin` header must match `CLIENT_URL` (requests without one, such as curl and tests, are allowed).
- The login, register and general API limiters are bypassed in test mode.
- The frontend keeps only the user object in memory (`AuthProvider`). Route guards control what is displayed; the backend enforces access. A 401 on a normal API call ends the local session and shows "Your session has expired".
- The UI uses Tailwind only (brand color tokens in `index.css`) with reusable components in `components/ui/`. Forms validate in the browser first (`utils/validators.js`, mirroring the server rules) and then show the server's per-field errors (`utils/errors.js`).
- Dependency fixes are targeted and tested. `npm audit fix --force` is never used.

## Environment variables (`server/.env`)

| Name                  | Purpose                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------ |
| `NODE_ENV`            | development, test or production                                                            |
| `PORT`                | API port (default 5000)                                                                    |
| `CLIENT_URL`          | Exact origin of the frontend, without a trailing slash. Used for CORS and the Origin check |
| `MONGO_URI`           | MongoDB Atlas connection string                                                            |
| `MONGO_URI_TEST`      | Test database connection string (database name ends with `_test`)                          |
| `JWT_SECRET`          | Random secret, at least 32 characters. Never commit or share it                            |
| `JWT_EXPIRES_IN_DAYS` | Session length in days (default 7)                                                         |

## Commands

```powershell
npm run install:all      # install root, server and client dependencies
npm run dev              # run client and server together (from the project root)
cd server; npm test      # run the 120 backend tests
cd client; npm run build # build the frontend
cd client; npm run lint  # lint the frontend
```

## API endpoints

| Method | Path                          | Access                                                    |
| ------ | ----------------------------- | --------------------------------------------------------- |
| GET    | `/api/health`                 | public                                                    |
| GET    | `/api/health/db`              | public                                                    |
| POST   | `/api/auth/register/customer` | public, rate-limited (20/hour per IP)                     |
| POST   | `/api/auth/register/worker`   | public, rate-limited (20/hour per IP)                     |
| POST   | `/api/auth/login`             | public, rate-limited (10 failed attempts / 15 min per IP) |
| POST   | `/api/auth/logout`            | public (clears the cookie)                                |
| GET    | `/api/auth/me`                | any logged-in user (customer or worker)                   |

All `/api` routes are also covered by a general rate limit of 300 requests per 15 minutes per IP address.

## Frontend routes

| Path          | Page                                                         | Access                                                   |
| ------------- | ------------------------------------------------------------ | -------------------------------------------------------- |
| `/`           | redirects to `/dashboard` when logged in, otherwise `/login` | public                                                   |
| `/login`      | login form                                                   | logged-out visitors only; logged-in users are redirected |
| `/register`   | registration form (customer or service provider)             | logged-out visitors only                                 |
| `/dashboard`  | profile overview                                             | any logged-in user                                       |
| `/customer`   | customer area (placeholder content)                          | customers only                                           |
| `/worker`     | service provider area (placeholder content)                  | service providers only                                   |
| `/status`     | health dashboard (API and database status)                   | public                                                   |
| anything else | "Page not found"                                             | public                                                   |

## Known limitations

- A stateless JWT cannot be revoked before it expires (a `tokenVersion` claim could address this; it would require changing the token tests).
- No email verification or password reset (needs an email service).
- Rate limits are kept in memory per server process, counted per IP address. They reset on restart, and a shared store (for example Redis) would be needed for multiple servers. There is no per-account lockout.
- The public health endpoints reveal the environment name, database name, uptime and latency.
- Registration reveals whether an email address is already registered.
- No check of passwords against common or breached lists.
- There are no automated frontend tests (the backend has 120).
- The customer and worker areas contain placeholder content.

## Next steps

- Phase 3: job management and other modules (not planned in detail yet).
- Before any deployment, follow the deployment checklist in `README.md`.
