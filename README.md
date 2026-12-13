# ProofLoop

A full-stack MERN application with secure authentication for two account types: **customers** and **service providers**. The authentication system, the application shell and the security hardening are complete. Job management and other features are planned for later phases.

## Features

**Accounts and sessions**

- Registration for customers and service providers (service providers add phone, city, profession and optional experience).
- Login and logout with a session stored in an **httpOnly cookie** (the token is never readable by JavaScript).
- The session is restored after a page refresh.
- Role-based access: the backend enforces roles; the frontend only adjusts what is shown.

**Application**

- Responsive login, registration and dashboard pages with validation and clear error messages.
- Protected routes, an app layout with navigation and logout, and a friendly "session expired" notice.
- A public status page (`/status`) showing API and database health.

**Backend**

- Express API with request validation, centralized error handling, rate limiting and security headers.
- MongoDB Atlas (free tier) through Mongoose, with a unique index on email.
- 120 automated backend tests.

## Tech stack

- **Frontend:** React, Vite, Tailwind CSS v4, React Router (native `fetch`, no Axios)
- **Backend:** Node.js, Express 5
- **Database:** MongoDB Atlas + Mongoose 9
- **Authentication:** JSON Web Tokens in an httpOnly cookie, passwords hashed with bcrypt (`bcryptjs`)
- **Testing:** Node's built-in test runner + supertest

Everything used is free. There are no paid services.

## Project structure

```
ProofLoop/
├── package.json              root scripts (runs client and server together)
├── README.md
├── docs/PROJECT_STATUS.md    detailed project status and decisions
├── client/                   React + Vite frontend
│   ├── index.html
│   ├── vite.config.js        dev server + proxy of /api to the backend
│   └── src/
│       ├── main.jsx, App.jsx, index.css
│       ├── services/api.js          the only place that talks to the backend
│       ├── context/                 AuthContext.js, AuthProvider.jsx
│       ├── hooks/useAuth.js
│       ├── components/              layouts, route guards, ui/ (Button, FormField, Alert, Spinner)
│       ├── pages/                   Login, Register, Dashboard, Status, role areas, 403, 404
│       └── utils/                   validators.js, errors.js
└── server/                   Express API
    ├── .env.example          template for server/.env (placeholders only)
    ├── src/
    │   ├── server.js, app.js
    │   ├── config/           env.js (validation), db.js (connection, indexes)
    │   ├── controllers/      authController.js, healthController.js
    │   ├── middleware/       authenticate, authorize, rateLimiters, requireSameOrigin, errorHandler, notFound
    │   ├── models/User.js
    │   ├── routes/           authRoutes.js, healthRoutes.js
    │   ├── utils/            ApiError.js, constants.js, token.js
    │   └── validators/authValidators.js
    └── tests/                120 automated tests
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
2. Under **Database Access**, create a database user. Use a password without special characters, or URL-encode them.
3. Under **Network Access**, add **your current IP address**. Avoid `0.0.0.0/0`.
4. Under **Connect > Drivers**, copy the connection string and put the database name `proofloop` before the `?`.
5. Make a second string for tests, identical except that the database name is `proofloop_test`.

### 3. Configure the server

```powershell
Copy-Item server\.env.example server\.env
```

Edit `server/.env` and fill in the values (see the table below). Generate a secret for `JWT_SECRET` with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Never commit `server/.env`. It is already listed in `.gitignore`.

### 4. Run the application

```powershell
npm run dev
```

- Frontend: **http://localhost:5173** (use exactly this address)
- API: http://localhost:5000
- Status page: http://localhost:5173/status

The server log should show `MongoDB connected` and `Indexes ready for "users"`. Restart the server after editing `server/.env`.

## Scripts

| Command (from the project root)             | What it does                                  |
| ------------------------------------------- | --------------------------------------------- |
| `npm run install:all`                       | Installs root, server and client dependencies |
| `npm run dev`                               | Runs the client and the server together       |
| `npm run dev:server` / `npm run dev:client` | Runs only one of them                         |
| `npm run build`                             | Builds the frontend for production            |
| `npm start`                                 | Starts the API without auto-restart           |
| `cd server; npm test`                       | Runs the 120 backend tests                    |
| `cd client; npm run lint`                   | Lints the frontend                            |

## Environment variables (`server/.env`)

| Name                  | Purpose                                                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`            | `development`, `test` or `production`                                                                                        |
| `PORT`                | API port (default 5000)                                                                                                      |
| `CLIENT_URL`          | Exact origin of the frontend, without a trailing slash (default `http://localhost:5173`). Used for CORS and the Origin check |
| `MONGO_URI`           | Atlas connection string (database `proofloop`)                                                                               |
| `MONGO_URI_TEST`      | Atlas connection string for tests. The database name **must end with `_test`**, otherwise tests refuse to run                |
| `JWT_SECRET`          | Random secret of at least 32 characters. Keep it private                                                                     |
| `JWT_EXPIRES_IN_DAYS` | Session length in days (default 7)                                                                                           |

The server validates these at startup and exits with a clear message if something is missing or still a placeholder.

## API reference

Errors always look like `{ "message": "...", "errors": { "field": "..." } }` (`errors` appears only for field problems).

| Method | Path                          | Access         | Notes                                                               |
| ------ | ----------------------------- | -------------- | ------------------------------------------------------------------- |
| GET    | `/api/health`                 | public         | API status (does not touch the database)                            |
| GET    | `/api/health/db`              | public         | Database connectivity (503 if unreachable)                          |
| POST   | `/api/auth/register/customer` | public         | `name`, `email`, `password`. Logs the user in                       |
| POST   | `/api/auth/register/worker`   | public         | Same plus `phone`, `city`, `profession`, optional `experienceYears` |
| POST   | `/api/auth/login`             | public         | `email`, `password`. Sets the session cookie                        |
| POST   | `/api/auth/logout`            | public         | Clears the cookie                                                   |
| GET    | `/api/auth/me`                | logged-in user | Returns the current user                                            |

Rate limits (per IP address): registration 20 per hour, login 10 failed attempts per 15 minutes, and the whole API 300 requests per 15 minutes.

## Frontend routes

| Path                  | Page                                        | Access                   |
| --------------------- | ------------------------------------------- | ------------------------ |
| `/`                   | redirects to `/dashboard` or `/login`       | public                   |
| `/login`, `/register` | forms                                       | logged-out visitors only |
| `/dashboard`          | profile overview                            | any logged-in user       |
| `/customer`           | customer area (placeholder content)         | customers only           |
| `/worker`             | service provider area (placeholder content) | service providers only   |
| `/status`             | health dashboard                            | public                   |

## How authentication works

1. Registering or logging in makes the server set an httpOnly cookie containing a signed token that holds only the user id.
2. The browser sends the cookie automatically. In development, Vite proxies `/api` so the app and API are same-origin.
3. On every protected request, `authenticate` verifies the token and loads the user and role from MongoDB. Deleted users and role changes take effect immediately.
4. `authorize(...roles)` rejects the wrong role with 403. The frontend guards only decide what to display.
5. On page load, the frontend calls `GET /api/auth/me` to restore the session.

## Security measures

| Area             | Measure                                                                                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Passwords        | bcrypt, cost 12; hash never returned; passwords need 8 or more characters with a letter and a number                                      |
| Session          | httpOnly cookie, `SameSite=Lax`, `Secure` in production, signed HS256 token with issuer and expiry checks; nothing stored in localStorage |
| Authorization    | Role set by the server and immutable; enforced by backend middleware; fails closed                                                        |
| CSRF             | SameSite cookies, JSON-only bodies, POST-only logout, Origin check on all state-changing requests                                         |
| Input            | Whitelisted fields, type checks that block NoSQL operator payloads, 10 kb body limit                                                      |
| Enumeration      | Identical login errors with equalized timing                                                                                              |
| Abuse            | Rate limits on login, registration and the whole API                                                                                      |
| Headers and CORS | helmet on every response; CORS only for `CLIENT_URL`                                                                                      |
| Errors           | Generic messages for unexpected errors in production; no stack traces                                                                     |
| Data integrity   | Unique email index built at startup; a failure to build it stops the server                                                               |
| Secrets          | `.env` ignored by Git; startup validation of secrets                                                                                      |

## Testing

```powershell
cd server
npm test
```

- 120 tests cover the model, tokens, validators, rate limiters, duplicate-email protection, registration, login, logout, `authenticate`, `authorize`, `/me` and the security layer.
- Tests run against a separate `_test` database and refuse to run against any other.
- The frontend is verified with a manual checklist plus `npm run build` and `npm run lint`.

## Dependency audit

Last audit: **December 2026**. `npm audit` reports **0 vulnerabilities** for both `server` and `client`. The server uses Mongoose 9 (with MongoDB driver 7.9 or newer) because advisories published in December 2026 for older drivers had no fix on Mongoose 8. Re-run `npm audit` in each folder periodically, and never use `npm audit fix --force`. Review breaking upgrades against their migration guide and run the tests first.

## Known limitations

- **No server-side session revocation:** logging out clears the browser's cookie, but a token someone already copied stays valid until it expires. Deleted users are rejected immediately. A future fix needs a version claim in the token.
- **No email verification or password reset:** these need an email service.
- **Login throttling is per IP and in memory:** it doesn't stop an attack spread over many addresses, resets on restart, and isn't shared between servers.
- **Public health endpoints** reveal the environment name, database name, uptime and database latency. Restrict them before real deployment.
- **Registration reveals whether an email is registered.**
- **Password policy** has no check against common or breached passwords.
- **No automated frontend tests** (manual checklist only).
- The customer and service provider areas are placeholders.

## Deployment checklist (not yet deployed)

- Serve everything over **HTTPS** and set `NODE_ENV=production` (this turns on the `Secure` cookie).
- Behind a reverse proxy, add `app.set("trust proxy", 1)` in `server/src/app.js`, or all visitors share one IP for rate limiting.
- Set `CLIENT_URL` to the exact public origin of the site, and serve the frontend and API from the same site.
- Add security headers (CSP, frame protections) on the frontend host.
- Use a new strong `JWT_SECRET` (changing it logs everyone out) and restrict Atlas Network Access to the server's address.

## Troubleshooting

- **`403 Request origin is not allowed`:** open the app at exactly `http://localhost:5173`, or update `CLIENT_URL` and restart the server.
- **`429` responses:** a rate limit was hit. Restart the dev server to reset the counters, or wait.
- **Server exits with `Invalid environment configuration`:** the message lists which `server/.env` values to fix.
- **Server exits with `Failed to create database indexes`:** usually duplicate emails already exist in `users`. Remove the duplicates and restart.
- **`MongoServerSelectionError`:** your IP isn't in Atlas Network Access, or the connection string is wrong.
- **Tests refuse to start:** `MONGO_URI_TEST` must be set and its database name must end with `_test`.
