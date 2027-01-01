# ProofLoop: Project Status

_Last updated: 2026-12-31. Phase 3C complete (applications and hiring workflow)._

## Overview

ProofLoop is a MERN application (React + Vite + Tailwind, Node + Express, MongoDB Atlas + Mongoose, JWT in an httpOnly cookie + bcrypt): a trust and accountability platform for freelance work. Setup, API reference and security details are in the root `README.md`.

## Phases

| Phase   | Scope                                                                                                                                     | Status                        |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| 1       | Foundation: client, server, MongoDB, health checks                                                                                        | Done                          |
| 2       | Authentication, application shell, security hardening                                                                                     | Done                          |
| 3       | Job management: jobs, applications and invitations, dashboards, search                                                                    | In progress (3A, 3B, 3C done) |
| 4       | Agreements                                                                                                                                | Not started                   |
| 5 to 11 | Milestones, evidence vault, disputes, notifications and messaging, admin and analytics, profiles and reviews, scope changes, finalization | Not started                   |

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

| Stage | Content                                                                                                                                  | Status      |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 3A    | Job model and API (create, list, details, edit, publish, close), ownership and status rules                                              | Done        |
| 3B    | Job frontend: customer create, edit, publish, close, list, details and history; worker browse and details; shared UI kit                 | Done        |
| 3C    | Applications, withdrawals, worker selection and release, invitations, worker directory, `assigned` status, worker and customer frontends | Done        |
| 3D    | Customer and worker project dashboards                                                                                                   | Not started |
| 3E    | Search, filtering, pagination UI and final job-module testing                                                                            | Not started |

### Phase 3C in detail

| Set | Delivered                                                                                                                                                                                          |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `assigned` job status and transition table, Application model, apply, my applications, withdraw, applicants list, transaction helper                                                               |
| 2   | Select and release, Invitation model with send, list, accept, decline and cancel, worker directory                                                                                                 |
| 3   | Worker frontend: Apply panel with invitation banner, My applications, Invitations, navigation; `?job=` filter on my invitations                                                                    |
| 4   | Customer frontend: applicants, select and release, selected-worker card, sent invitations, invite page with directory search, status history for the assigned state, applicant counts on job cards |

## Data model (jobs and hiring)

| Record          | Key fields and rules                                                                                                                                                                                 |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Job**         | status `draft`, `open`, `assigned`, `in_progress`, `completed`, `cancelled`; `assignedWorker`; `applicationCount` (active applications only); `pendingInvitationCount`; append-only `statusHistory`  |
| **Application** | one per worker per job (unique index); status `pending`, `selected`, `withdrawn`, `rejected` (reserved for Phase 4); `source` (direct or invitation); `proposedAmount` optional; append-only history |
| **Invitation**  | one per worker per job (unique index); status `pending`, `accepted`, `declined`, `cancelled`; optional message; append-only history                                                                  |

Job transitions: `draft to open or cancelled`, `open to assigned or cancelled`, `assigned to open (release), in_progress (Phase 4) or cancelled`, `in_progress to completed or cancelled`. Completed and cancelled are final. There is no direct `open to in_progress`.

## Test suite (184 backend tests)

| File                     | Tests                                                                                    |
| ------------------------ | ---------------------------------------------------------------------------------------- | --- |
| `user.model.test.js`     | 13                                                                                       |
| `token.test.js`          | 11                                                                                       |
| `validators.test.js`     | 18                                                                                       |
| `rateLimiters.test.js`   | 3                                                                                        |
| `duplicateEmail.test.js` | 8                                                                                        |
| `auth.register.test.js`  | 13                                                                                       |
| `auth.login.test.js`     | 9                                                                                        |
| `auth.logout.test.js`    | 5                                                                                        |
| `authenticate.test.js`   | 9                                                                                        |
| `authorize.test.js`      | 8                                                                                        |
| `auth.me.test.js`        | 12                                                                                       |
| `security.test.js`       | 11                                                                                       |
| `job.model.test.js`      | 8                                                                                        |
| `jobValidators.test.js`  | 16                                                                                       |
| `jobs.create.test.js`    | 9                                                                                        |
| `jobs.access.test.js`    | 7                                                                                        |
| `jobs.read.test.js`      | 9                                                                                        |
| `jobs.update.test.js`    | 15                                                                                       |
| Phase 3C applications    | `applications.apply`, `applications.manage`, `applications.concurrency`, `jobs.assigned` | 23  |
| Phase 3C hiring          | `assignment`, `invitations`, `workers.directory`, `invitations.filter`                   | 29  |

The frontend is verified with a manual checklist, `npm run build` and `npm run lint`.

## Dependency audit (2026-12-12)

Last run 2026-12-12: 0 vulnerabilities in `server` and `client`. Mongoose was upgraded to 9.x with a targeted, tested upgrade (older MongoDB drivers had advisories with no fix on Mongoose 8). No dependencies were added since. Re-run before any deployment. `npm audit fix --force` is never used.

## Key decisions

**Security and sessions**

- The JWT lives in an httpOnly cookie (never localStorage) and contains only the user id. Roles are re-read from the database on every request, and set by the server at registration.
- `authenticate` reads the cookie only. Security headers via helmet, an Origin check on state-changing requests, and per-IP rate limits (bypassed in test mode).
- Someone else's job, application or invitation returns 404, so ids cannot be probed. A wrong role returns 403.

**Data integrity (Phase 3)**

- Every operation that changes more than one record runs in **one MongoDB transaction** (`runInTransaction`): apply and re-apply, withdraw, select, release, send and accept invitations, decline and cancel. Each transaction also writes the job document, so concurrent requests on one job serialize. The test suite proves transactions roll back on Atlas.
- Job status changes are atomic (the database update carries the expected status). Unique indexes prevent duplicate applications and invitations.
- Selection is reversible until the agreement phase: **release** returns the selected application to pending, appending to its history. Other applicants stay pending meanwhile.
- **Accepting an invitation** creates the application, re-activates a withdrawn one, or merges with an existing active one (no duplicate, no counter drift). The default message is validated by the same rules as any application message.
- Pending invitations stay pending when a job is closed or assigned; they cannot be accepted until the job is open again, but can be declined or cancelled. At most 10 pending invitations per job, enforced atomically.
- Indexes are built explicitly at startup (`ensureIndexes`), and a failure stops the server.
- The worker directory returns only name, profession, city and experience (never email or phone), and escapes search text. Directory annotations per job show applied and invited status.

**Frontend**

- Features follow one layout: `services/<feature>.js`, `utils/<feature>Options.js`, `components/<feature>/`, `pages/<role>/`. Shared, feature-neutral pieces live in `components/ui/`, `hooks/useFetch.js`, toasts and `ConfirmDialog`.
- Screens load data with `useFetch` and update from the server's response after an action. A 409 or 404 on an action means the screen was stale, so it reloads. Status tabs and page numbers live in the URL.
- What a worker sees is derived from the job's current state (for example a pending application on a job given to someone else shows "On hold"). Accept is disabled, with the reason, when a job is no longer open.
- Deadlines are calendar dates in UTC. The client linter (oxlint) enforces React's purity rule, so time-dependent values come from helper functions.
- Forms validate in the browser first (mirroring the server rules) and then show the server's per-field errors. The server remains the authority.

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

| Path                                                   | Page                                                              | Access                   |
| ------------------------------------------------------ | ----------------------------------------------------------------- | ------------------------ |
| `/`                                                    | redirects to `/dashboard` when logged in, otherwise `/login`      | public                   |
| `/login`, `/register`                                  | forms                                                             | logged-out visitors only |
| `/dashboard`                                           | profile overview with role-specific shortcuts                     | any logged-in user       |
| `/customer/jobs`, `/customer/jobs/new`                 | my jobs (status tabs), post a job                                 | customers                |
| `/customer/jobs/:id`                                   | job details, applicants, select and release, invitations, history | customers (owner)        |
| `/customer/jobs/:id/edit`, `/customer/jobs/:id/invite` | edit form, invite workers                                         | customers (owner)        |
| `/worker/jobs`, `/worker/jobs/:id`                     | find jobs, job details with the apply panel                       | service providers        |
| `/worker/applications`, `/worker/invitations`          | my applications, my invitations                                   | service providers        |
| `/status`                                              | health dashboard                                                  | public                   |
| `/dev/components`                                      | shared component preview                                          | development builds only  |

## Known limitations

- Selecting a worker does not start the work yet. Agreements (Phase 4) move an assigned job to in progress, and the `rejected` application status is reserved for that phase.
- No notifications, messaging, reviews or admin tools (later phases). Invitations are found on the Invitations page, with no unread indicator.
- No search or filtering on Find jobs, no project dashboards, and My jobs shows no per-status counts (3D and 3E).
- A stateless JWT cannot be revoked before it expires (a `tokenVersion` claim could address this).
- No email verification or password reset (needs an email service).
- Rate limits are in memory per server process, counted per IP, with no per-account lockout.
- The public health endpoints reveal the environment name, database name, uptime and latency.
- Registration reveals whether an email is already registered. No check against breached passwords.
- No automated frontend tests (the backend has 236).

## Next steps

1. **3D:** customer and worker project dashboards (assigned projects, counts from real records).
2. **3E:** search, filtering and sorting for jobs, pagination polish, final testing of the job module.
3. **Phase 4:** agreements (scope, deliverables, budget, dates, acceptance by both sides, versioning), which start the project.
4. Before any deployment, follow the deployment checklist in `README.md`.
