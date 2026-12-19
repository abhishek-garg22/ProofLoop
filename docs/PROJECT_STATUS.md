# ProofLoop: Project Status

_Last updated: 2026-12-12. Phase 2 complete, including the final security review and dependency audit (Stage F)._

## Overview

ProofLoop is a MERN application (React + Vite + Tailwind, Node + Express, MongoDB Atlas + Mongoose, JWT in an httpOnly cookie + bcrypt). Setup, API reference and security details are in the root `README.md`.

## Phases

| Phase | Scope                                                                                                                 | Status      |
| ----- | --------------------------------------------------------------------------------------------------------------------- | ----------- |
| 1     | Project foundation: Vite client, Express server, MongoDB connection, health checks, status dashboard                  | Done        |
| 2     | Authentication, application shell and security hardening                                                              | Done        |
| 3     | Job management (see Phase 3 stages)                                                                                   | In progress |
| 4+    | Agreements, milestones, evidence vault, disputes, notifications, messaging, admin, profiles, scope changes, analytics | Not started |

## Phase 2 stages

| Stage | Content                                                                                                | Status |
| ----- | ------------------------------------------------------------------------------------------------------ | ------ |
| A     | Backend config, User model, error handling, test setup                                                 | Done   |
| B     | Register, login, logout, validators, rate limiting                                                     | Done   |
| C     | `authenticate`, `authorize`, `GET /api/auth/me`, API hardening (helmet, Origin check, general limiter) | Done   |
| D     | Frontend foundation: router, API layer, AuthContext, route guards                                      | Done   |
| E     | Real login, registration and dashboard UI, reusable components                                         | Done   |
| F     | Security review, dependency audit and documentation                                                    | Done   |

## Phase 3 stages (job management)

| Stage | Content                                                                                                                         | Status      |
| ----- | ------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 3A    | Job model, validation and API (create, list, details, edit, publish, close), 184 tests                                          | Done        |
| 3B    | Job frontend: customers create, edit, publish, close, list and view jobs with status history; workers browse and view open jobs | Done        |
| 3C    | Applications and invitations                                                                                                    | Not started |
| 3D    | Customer and worker project dashboards                                                                                          | Not started |
| 3E    | Search, filtering, pagination UI and final testing                                                                              | Not started |

## Test suite (184 backend tests)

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
| `job.model.test.js`      | 8     |
| `jobValidators.test.js`  | 16    |
| `jobs.create.test.js`    | 9     |
| `jobs.access.test.js`    | 7     |
| `jobs.read.test.js`      | 9     |
| `jobs.update.test.js`    | 15    |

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
- Jobs have the statuses draft, open, in_progress, completed and cancelled, with an explicit transition table (`jobConstants.js`). Closing a job sets it to cancelled. Completed and cancelled are final. Each change is recorded in the job's `statusHistory` (visible to the owner only).
- Status changes are atomic: the database update only succeeds if the job is still in the status that was checked, so simultaneous requests cannot both win (tested).
- Other customers' jobs, and jobs a worker may not see, return 404 (not 403), so job ids cannot be probed. A wrong role returns 403.
- The server ignores any status, owner, publish date or history sent by the client.
- Jobs are paginated (`?page=`, `?limit=`, default 10, maximum 50) and sorted newest first with the id as a tie-breaker.
- `/api/jobs` accepts bodies up to 32 KB (all other routes stay at 10 KB), so long descriptions in non-English scripts are not rejected.
- Frontend features follow one layout so later phases plug in without restructuring: `services/<feature>.js` (API calls), `utils/<feature>Options.js` (labels, formatting, rules), `components/<feature>/`, `pages/<role>/`. Shared, feature-neutral pieces live in `components/ui/`, `hooks/useFetch.js`, toasts and `ConfirmDialog`.
- Screens load data with `useFetch` and update themselves from the server's response after an action. A 409 or 404 on an action means the screen was stale, so it reloads. The status tab and page number live in the URL.
- Deadlines are calendar dates (UTC): the picker's minimum is tomorrow (UTC) and dates are displayed in UTC so they never shift by a day.
- The edit form locks the same fields the backend locks (open jobs: title, category and budget) and validates only the fields the user changed. Close and publish use confirmation dialogs (native `<dialog>`).
- The client linter (oxlint) enforces React's purity rule: components never call `Date`/`Math.random` directly while rendering. Time-dependent values come from helper functions.
- A development-only page, `/dev/components`, shows every shared UI component (excluded from production builds).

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

| Method | Path                          | Access                                                               |
| ------ | ----------------------------- | -------------------------------------------------------------------- |
| GET    | `/api/health`                 | public                                                               |
| GET    | `/api/health/db`              | public                                                               |
| POST   | `/api/auth/register/customer` | public, rate-limited (20/hour per IP)                                |
| POST   | `/api/auth/register/worker`   | public, rate-limited (20/hour per IP)                                |
| POST   | `/api/auth/login`             | public, rate-limited (10 failed attempts / 15 min per IP)            |
| POST   | `/api/auth/logout`            | public (clears the cookie)                                           |
| GET    | `/api/auth/me`                | any logged-in user (customer or worker)                              |
| POST   | `/api/jobs`                   | customers: create a draft job                                        |
| GET    | `/api/jobs`                   | workers: browse open jobs (paginated)                                |
| GET    | `/api/jobs/mine`              | customers: own jobs, optional `?status=` (paginated)                 |
| GET    | `/api/jobs/:id`               | owner (any status, with history) or worker (open jobs only)          |
| PATCH  | `/api/jobs/:id`               | owner: edit (draft: all fields; open: description, skills, deadline) |
| POST   | `/api/jobs/:id/publish`       | owner: draft to open                                                 |
| POST   | `/api/jobs/:id/close`         | owner: draft or open to cancelled                                    |

All `/api` routes are also covered by a general rate limit of 300 requests per 15 minutes per IP address.

## Frontend routes

| Path                      | Page                                                         | Access                                                   |
| ------------------------- | ------------------------------------------------------------ | -------------------------------------------------------- |
| `/`                       | redirects to `/dashboard` when logged in, otherwise `/login` | public                                                   |
| `/login`, `/register`     | forms                                                        | logged-out visitors only; logged-in users are redirected |
| `/dashboard`              | profile overview with role-specific shortcuts                | any logged-in user                                       |
| `/customer`               | redirects to `/customer/jobs`                                | customers                                                |
| `/customer/jobs`          | My jobs: status tabs, cards, pagination                      | customers                                                |
| `/customer/jobs/new`      | Post a job (saved as a draft)                                | customers                                                |
| `/customer/jobs/:id`      | Job details: edit, publish, close, status history            | customers (owner)                                        |
| `/customer/jobs/:id/edit` | Edit job (fields locked by status)                           | customers (owner)                                        |
| `/worker`                 | redirects to `/worker/jobs`                                  | service providers                                        |
| `/worker/jobs`            | Find jobs: open jobs, newest first, pagination               | service providers                                        |
| `/worker/jobs/:id`        | Job details (open jobs only)                                 | service providers                                        |
| `/status`                 | health dashboard (API and database status)                   | public                                                   |
| `/dev/components`         | shared component preview                                     | development builds only                                  |
| anything else             | "Page not found"                                             | public                                                   |

## Known limitations

- A stateless JWT cannot be revoked before it expires (a `tokenVersion` claim could address this; it would require changing the token tests).
- No email verification or password reset (needs an email service).
- Rate limits are kept in memory per server process, counted per IP address. They reset on restart, and a shared store (for example Redis) would be needed for multiple servers. There is no per-account lockout.
- The public health endpoints reveal the environment name, database name, uptime and latency.
- Registration reveals whether an email address is already registered.
- No check of passwords against common or breached lists.
- There are no automated frontend tests (the backend has 120).
- Workers can browse jobs but cannot apply yet (Phase 3C). There is no search or filtering yet (Phase 3E), and My jobs shows no per-status counts.

## Next steps

- Phase 3: job management and other modules (not planned in detail yet).
- Before any deployment, follow the deployment checklist in `README.md`.
