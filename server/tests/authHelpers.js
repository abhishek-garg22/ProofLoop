import "./setup.js";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/app.js";
import { env } from "../src/config/env.js";
import { AUTH_COOKIE_NAME, verifyToken } from "../src/utils/token.js";

export { AUTH_COOKIE_NAME };

const SECONDS_PER_DAY = 24 * 60 * 60;

// --- Request bodies -------------------------------------------------------

export const customerBody = (overrides = {}) => ({
  name: "Asha Verma",
  email: "asha@example.com",
  password: "Password123",
  ...overrides,
});

export const workerBody = (overrides = {}) => ({
  name: "Ravi Kumar",
  email: "ravi@example.com",
  password: "Password123",
  phone: "+1 555 010 0123",
  city: "Sample City",
  profession: "Electrician",
  experienceYears: 5,
  ...overrides,
});

// --- API calls (through the real Express app) -----------------------------

export const registerCustomer = (body) =>
  request(app).post("/api/auth/register/customer").send(body);

export const registerWorker = (body) =>
  request(app).post("/api/auth/register/worker").send(body);

export const login = (body) => request(app).post("/api/auth/login").send(body);

// Pass a Cookie header value (see cookieHeaderFor) to log out "as" a session.
export const logout = (cookieHeader) => {
  const call = request(app).post("/api/auth/logout");
  return cookieHeader ? call.set("Cookie", cookieHeader) : call;
};

// --- Cookie helpers -------------------------------------------------------

const toArray = (value) =>
  Array.isArray(value) ? value : value ? [value] : [];

// The full Set-Cookie line for our auth cookie, or undefined if it was not set.
export const findAuthCookie = (response) =>
  toArray(response.headers["set-cookie"]).find((cookie) =>
    cookie.startsWith(`${AUTH_COOKIE_NAME}=`),
  );

export const cookieValue = (setCookie) =>
  setCookie.split(";")[0].slice(AUTH_COOKIE_NAME.length + 1);

export const hasCookieFlag = (setCookie, flag) =>
  setCookie
    .split(";")
    .map((part) => part.trim().toLowerCase())
    .includes(flag.toLowerCase());

export const getCookieAttribute = (setCookie, name) => {
  const prefix = `${name.toLowerCase()}=`;
  const part = setCookie
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.toLowerCase().startsWith(prefix));
  return part?.slice(prefix.length);
};

// A Cookie request header that replays the cookie received in `response`.
export const cookieHeaderFor = (response) =>
  `${AUTH_COOKIE_NAME}=${cookieValue(findAuthCookie(response))}`;

// --- Assertions shared by several test files ------------------------------

// Checks the cookie is a proper session cookie for `expectedUserId`.
export const expectSessionCookie = (response, expectedUserId) => {
  const cookie = findAuthCookie(response);

  assert.ok(cookie, "expected the auth cookie to be set");
  assert.equal(
    hasCookieFlag(cookie, "HttpOnly"),
    true,
    "cookie must be HttpOnly",
  );
  assert.equal(
    hasCookieFlag(cookie, "Secure"),
    false,
    "Secure is only used in production",
  );
  assert.equal(getCookieAttribute(cookie, "SameSite")?.toLowerCase(), "lax");
  assert.equal(getCookieAttribute(cookie, "Path"), "/");
  assert.equal(
    getCookieAttribute(cookie, "Max-Age"),
    String(env.jwtExpiresInDays * SECONDS_PER_DAY),
  );
  assert.equal(verifyToken(cookieValue(cookie)).sub, expectedUserId);

  return cookie;
};

export const expectNoAuthCookie = (response) => {
  assert.equal(
    findAuthCookie(response),
    undefined,
    "no auth cookie should be set",
  );
};
