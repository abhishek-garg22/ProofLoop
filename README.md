# ProofLoop

_Every commitment has proof. Every action has a record._

A trust and accountability platform for freelance work. Customers post jobs, workers apply or are invited, and the customer selects a worker. Agreements, milestones, evidence and disputes follow in later phases.

## Features

**Accounts and sessions**

- Registration for customers and service providers (workers add phone, city, profession and optional experience).
- Login and logout with a session in an **httpOnly cookie** (the token is never readable by JavaScript). The session is restored after a refresh.
- Role-based access, enforced by the backend. The frontend only adjusts what is shown.

**Jobs (customers)**

- Create, edit, publish and close jobs, with a status history timeline. Editing follows status rules (an open job locks its title, category and budget).

**Hiring workflow (Phase 3C)**

- **Workers** browse open jobs, **apply** with a message and an optional proposed amount, **withdraw**, and apply again later.
- **Customers** review applicants (name, profession, city, experience, message and offer, never email or phone), **select** one, and can **release** the selection (the application returns to pending and its history is kept).
- **Invitations:** customers search a privacy-safe **worker directory** and invite workers (up to 10 pending per job). Workers **accept** (which sends an application), **decline**, and customers can **cancel**.
- Jobs get an **assigned** status while a worker is selected. Assigned jobs are read-only and disappear from Find jobs.

**Dashboards (Phase 3D)**

- Customers see live counts (jobs by status, applicants to review, pending invitations), the jobs that need attention, and their active projects.
- Workers see application and invitation counts, their active projects, and a paginated **My projects** page. Every figure is computed from real records.

**Application**

- Responsive UI with a shared component kit (buttons, forms, badges, toasts, confirmation dialogs, pagination) and a development-only preview at `/dev/components`.
- A public status page (`/status`) showing API and database health.

**Backend**

- Express API with validation, centralized error handling, rate limiting and security headers.
- MongoDB Atlas (free tier) through Mongoose, with unique indexes and **multi-document transactions** for every operation that changes more than one record.
- 242 automated backend tests.

## Tech stack

- **Frontend:** React, Vite, Tailwind CSS v4, React Router (native `fetch`, no Axios), oxlint
- **Backend:** Node.js, Express 5
- **Database:** MongoDB Atlas + Mongoose 9
- **Authentication:** JSON Web Tokens in an httpOnly cookie, bcrypt (`bcryptjs`)
- **Testing:** Node's built-in test runner + supertest

Everything used is free. There are no paid services.

## Project structure

```
ProofLoop/
├── package.json              root scripts (runs client and server together)
├── README.md
├── docs/PROJECT_STATUS.md    detailed status, decisions and next steps
├── client/                   React + Vite frontend
│   └── src/
│       ├── services/                api.js (base requests), jobs, applications, invitations, workers
│       ├── context/                 AuthContext, AuthProvider, ToastContext, ToastProvider
│       ├── hooks/                   useAuth, useFetch, useToast
│       ├── components/              layouts, route guards, ui/ (shared kit),
│       │                            jobs/, applications/, invitations/, workers/
│       ├── pages/                   customer/, worker/, Login, Register, Dashboard, Status, 403, 404
│       └── utils/                   validators, jobOptions, applicationOptions, errors, ...
└── server/                   Express API
    ├── .env.example          template for server/.env (placeholders only)
    ├── src/
    │   ├── server.js, app.js
    │   ├── config/           env.js (validation), db.js (connection, indexes)
    │   ├── models/           User, Job, Application, Invitation
    │   ├── controllers/      auth, health, job, application, assignment, invitation, worker
    │   ├── routes/           one file per resource (plus nested job routes)
    │   ├── middleware/       authenticate, authorize, rateLimiters, requireSameOrigin, errorHandler, notFound
    │   ├── validators/       auth, job, application, invitation, worker
    │   └── utils/            constants, transactions, pagination, dates, token, ApiError, ...
    └── tests/                236 automated tests
```

## Getting started

### Prerequisites

- Node.js **20.19 or newer** (or 22.12 or newer) and npm
- Git
- A free [MongoDB Atlas](https://www.mongodb.com/atlas) account

### 1. Install dependencies

```powershell
npm run install:all
```

### 2. Set up MongoDB Atlas (free tier)

1. Create a project and a free **M0** cluster.
2. Under **Database Access**, create a database user (a password without special characters, or URL-encode them).
3. Under **Network Access**, add **your current IP address**. Avoid `0.0.0.0/0`.
4. Under **Connect > Drivers**, copy the connection string and put the database name `proofloop` before the `?`.
5. Make a second string for tests, identical except that the database name is `proofloop_test`.

Transactions need a replica set. Atlas free clusters are one, and the test suite includes a check that proves transactions roll back on your database.

### 3. Configure the server

```powershell
Copy-Item server\.env.example server\.env
```

Edit `server/.env` (see the table below). Generate `JWT_SECRET` with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Never commit `server/.env` (it is in `.gitignore`).

### 4. Run the application

```powershell
npm run dev
```

- Frontend: **http://localhost:5173** (use exactly this address)
- API: http://localhost:5000
- Status page: http://localhost:5173/status

The server log should show `MongoDB connected` and an `Indexes ready for ...` line per collection. Restart the server after editing `server/.env`.

## Scripts

| Command (from the project root)             | What it does                                  |
| ------------------------------------------- | --------------------------------------------- |
| `npm run install:all`                       | Installs root, server and client dependencies |
| `npm run dev`                               | Runs the client and the server together       |
| `npm run dev:server` / `npm run dev:client` | Runs only one of them                         |
| `npm run build`                             | Builds the frontend for production            |
| `npm start`                                 | Starts the API without auto-restart           |
| `cd server; npm test`                       | Runs the backend tests                        |
| `cd client; npm run lint`                   | Lints the frontend (oxlint)                   |

## Environment variables (`server/.env`)

| Name                  | Purpose                                                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`            | `development`, `test` or `production`                                                                                        |
| `PORT`                | API port (default 5000)                                                                                                      |
| `CLIENT_URL`          | Exact origin of the frontend, without a trailing slash (default `http://localhost:5173`). Used for CORS and the Origin check |
| `MONGO_URI`           | Atlas connection string (database `proofloop`)                                                                               |
| `MONGO_URI_TEST`      | Atlas connection string for tests. The database name **must end with `_test`**                                               |
| `JWT_SECRET`          | Random secret of at least 32 characters. Keep it private                                                                     |
| `JWT_EXPIRES_IN_DAYS` | Session length in days (default 7)                                                                                           |

The server validates these at startup and exits with a clear message if something is missing or still a placeholder.

## API reference

Errors always look like `{ "message": "...", "errors": { "field": "..." } }` (`errors` only for field problems). Lists are paginated with `?page=` and `?limit=` (default 10, maximum 50) and return `{ items, pagination }`. A wrong role returns 403. Someone else's record returns 404.

**Health and authentication**

| Method | Path                                                                          | Access                |
| ------ | ----------------------------------------------------------------------------- | --------------------- |
| GET    | `/api/health`, `/api/health/db`                                               | public                |
| POST   | `/api/auth/register/customer`, `/api/auth/register/worker`, `/api/auth/login` | public (rate-limited) |
| POST   | `/api/auth/logout`                                                            | public                |
| GET    | `/api/auth/me`                                                                | logged in             |

**Jobs**

| Method | Path                                          | Access                                                                               |
| ------ | --------------------------------------------- | ------------------------------------------------------------------------------------ |
| POST   | `/api/jobs`                                   | customer: create a draft                                                             |
| GET    | `/api/jobs`                                   | worker: open jobs, newest first                                                      |
| GET    | `/api/jobs/mine?status=`                      | customer: own jobs                                                                   |
| GET    | `/api/jobs/:id`                               | owner (any status, with history), or a worker (open jobs, or a job assigned to them) |
| PATCH  | `/api/jobs/:id`                               | owner: edit (draft: all fields; open: description, skills, deadline)                 |
| POST   | `/api/jobs/:id/publish`, `/close`, `/release` | owner: draft to open, draft or open to cancelled, assigned back to open              |

**Applications**

| Method | Path                                    | Access                                        |
| ------ | --------------------------------------- | --------------------------------------------- |
| POST   | `/api/jobs/:jobId/applications`         | worker: apply (open jobs only)                |
| GET    | `/api/jobs/:jobId/applications?status=` | owner: applicants                             |
| GET    | `/api/applications/mine?status=&job=`   | worker: my applications, with a job summary   |
| POST   | `/api/applications/:id/withdraw`        | worker (pending only)                         |
| POST   | `/api/applications/:id/select`          | owner: select an applicant (open to assigned) |

**Invitations and worker directory**

| Method | Path                                      | Access                                                                   |
| ------ | ----------------------------------------- | ------------------------------------------------------------------------ |
| POST   | `/api/jobs/:jobId/invitations`            | owner: invite a worker (maximum 10 pending per job)                      |
| GET    | `/api/jobs/:jobId/invitations?status=`    | owner: invitations sent                                                  |
| GET    | `/api/invitations/mine?status=&job=`      | worker: my invitations                                                   |
| POST   | `/api/invitations/:id/accept`, `/decline` | worker                                                                   |
| POST   | `/api/invitations/:id/cancel`             | owner                                                                    |
| GET    | `/api/workers?search=&jobId=`             | customer: directory of workers (name, profession, city, experience only) |

### Dashboards

| Method | Path                      | Who      | Purpose                                                                                                |
| ------ | ------------------------- | -------- | ------------------------------------------------------------------------------------------------------ |
| GET    | `/api/dashboard/customer` | customer | Job counts by status, applicants to review, pending invitations, needs-attention list, active projects |
| GET    | `/api/dashboard/worker`   | worker   | Application counts, answerable invitations, project counts, active projects                            |
| GET    | `/api/dashboard/projects` | worker   | Jobs assigned to the worker; `?status=assigned\|in_progress\|completed`, paginated                     |

Rate limits (per IP): registration 20 per hour, login 10 failed attempts per 15 minutes, the whole API 300 requests per 15 minutes.

## Frontend routes

| Path                                                   | Page                                                                                    | Access                  |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------- | ----------------------- |
| `/`                                                    | redirects to `/dashboard` or `/login`                                                   | public                  |
| `/login`, `/register`                                  | forms                                                                                   | logged-out visitors     |
| `/dashboard`                                           | profile overview with role shortcuts                                                    | any logged-in user      |
| `/customer/jobs`, `/customer/jobs/new`                 | my jobs (status tabs), post a job                                                       | customers               |
| `/customer/jobs/:id`                                   | job details: edit, publish, close, applicants, select and release, invitations, history | customers (owner)       |
| `/customer/jobs/:id/edit`, `/customer/jobs/:id/invite` | edit form, invite workers                                                               | customers (owner)       |
| `/worker/jobs`, `/worker/jobs/:id`                     | find jobs; job details with the apply panel                                             | service providers       |
| `/worker/applications`, `/worker/invitations`          | my applications, my invitations                                                         | service providers       |
| `/status`                                              | health dashboard                                                                        | public                  |
| `/dev/components`                                      | shared component preview                                                                | development builds only |

## How the hiring workflow behaves

```
draft -> open -> assigned -> (agreement: Phase 4) -> in_progress -> completed
            ^        |
            +-release+        draft or open -> cancelled (close)
```

- **Select** (job open to assigned, application pending to selected) and **release** (assigned to open, selected back to pending) each change two records in **one transaction**. Release appends to the history, so it reads `pending, selected, pending`.
- **Accepting an invitation** creates the application (or re-activates a withdrawn one). If the worker already applied, nothing is duplicated.
- `applicationCount` on a job counts only **active** applications (pending or selected). Withdrawn ones are excluded.
- Pending invitations stay pending while a job is closed or assigned. They cannot be accepted until the job is open again, but can still be declined or cancelled.
- A worker can be invited only if they have no active application, and only once per job.

## Security measures

| Area               | Measure                                                                                                                                       |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Passwords          | bcrypt (cost 12); 8 or more characters with a letter and a number                                                                             |
| Session            | httpOnly cookie, `SameSite=Lax`, `Secure` in production, signed HS256 token; nothing stored in localStorage                                   |
| Authorization      | Roles set by the server and immutable; enforced by middleware; ownership checks return 404                                                    |
| Data integrity     | Unique indexes (email, one application and one invitation per worker per job), atomic status changes, transactions, counters checked by tests |
| Privacy            | The worker directory and applicant lists never expose email or phone                                                                          |
| CSRF               | SameSite cookies, JSON-only bodies, POST-only state changes, Origin check                                                                     |
| Input              | Whitelisted fields, type checks that block NoSQL operator payloads, escaped directory search, body limits                                     |
| Abuse              | Rate limits on login, registration and the whole API; a cap of 10 pending invitations per job                                                 |
| Headers and errors | helmet on every response; generic messages for unexpected errors in production                                                                |
| Secrets            | `.env` ignored by Git; startup validation                                                                                                     |

## Testing

```powershell
cd server
npm test
```

- **236 backend tests** across authentication, security, jobs, applications, selection, invitations and the worker directory. Concurrency tests check that simultaneous requests cannot break the records, and a shared check verifies that a job's counters match its real applications and invitations.
- Tests run against a separate `_test` database and refuse to run against any other.
- The frontend is verified with `npm run build`, `npm run lint` and manual checklists. There are no automated frontend tests yet.

## Dependency audit

Last audit: **2026-12-12**, 0 vulnerabilities in `server` and `client` (after upgrading Mongoose to 9.x). No dependencies were added since. Re-run `npm audit` in each folder before any deployment, and never use `npm audit fix --force`.

## Known limitations

- **Selecting a worker does not start the work.** Agreements (Phase 4) will move an assigned job to in progress. The `rejected` application status exists but is not used yet.
- No notifications, messaging, reviews or admin tools yet. Invitations are found on the Invitations page.
- No search or filtering on Find jobs yet, and no project dashboards (next phase steps).
- No server-side session revocation: a copied token stays valid until it expires.
- No email verification or password reset (needs an email service).
- Login throttling is per IP and in memory (it resets on restart and is not shared between servers).
- The public health endpoints reveal the environment name, database name, uptime and latency.
- No automated frontend tests.

## Deployment checklist (not yet deployed)

- Serve over **HTTPS** and set `NODE_ENV=production` (turns on the `Secure` cookie).
- Behind a reverse proxy, add `app.set("trust proxy", 1)` in `server/src/app.js`.
- Set `CLIENT_URL` to the exact public origin, and serve the frontend and API from the same site.
- Add security headers (CSP, frame protections) on the frontend host.
- Use a new strong `JWT_SECRET` and restrict Atlas Network Access to the server's address.

## Troubleshooting

- **`403 Request origin is not allowed`:** open the app at exactly `http://localhost:5173`, or update `CLIENT_URL` and restart the server.
- **`429` responses:** a rate limit was hit. Restart the dev server to reset it, or wait.
- **Server exits with `Invalid environment configuration`:** the message lists which `server/.env` values to fix.
- **Server exits with `Failed to create database indexes`:** usually duplicate data in a collection with a new unique index. Remove the duplicates and restart.
- **Tests refuse to start:** `MONGO_URI_TEST` must be set and its database name must end with `_test`.
- **A transaction test fails:** the database must be a replica set (an Atlas cluster is).
