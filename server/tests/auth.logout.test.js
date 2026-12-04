import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/app.js";
import User from "../src/models/User.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import {
  AUTH_COOKIE_NAME,
  customerBody,
  registerCustomer,
  login,
  logout,
  findAuthCookie,
  cookieValue,
  cookieHeaderFor,
  hasCookieFlag,
  getCookieAttribute,
  expectSessionCookie,
} from "./authHelpers.js";

// Checks that the response tells the browser to delete the auth cookie.
const expectClearedCookie = (response) => {
  const cookie = findAuthCookie(response);

  assert.ok(cookie, "expected a Set-Cookie header that clears the auth cookie");
  assert.equal(
    cookieValue(cookie),
    "",
    "cleared cookie must have an empty value",
  );
  assert.equal(hasCookieFlag(cookie, "HttpOnly"), true);
  assert.equal(getCookieAttribute(cookie, "SameSite")?.toLowerCase(), "lax");
  assert.equal(getCookieAttribute(cookie, "Path"), "/");

  const expires = new Date(getCookieAttribute(cookie, "Expires"));
  assert.ok(
    expires.getTime() < Date.now(),
    "cleared cookie must already be expired",
  );
};

describe("POST /api/auth/logout", () => {
  before(setupDatabase);
  beforeEach(clearDatabase);
  after(teardownDatabase);

  it("responds 200 and clears the auth cookie", async () => {
    const response = await logout();

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { message: "Logged out successfully" });
    expectClearedCookie(response);
  });

  it("works without a session or with an invalid cookie", async () => {
    const withGarbage = await logout(`${AUTH_COOKIE_NAME}=garbage`);

    assert.equal(withGarbage.status, 200);
    expectClearedCookie(withGarbage);
  });

  it("clears the cookie after a real login", async () => {
    await User.create({
      name: "Asha Verma",
      email: "asha@example.com",
      password: "Password123",
      role: "customer",
    });

    const loginResponse = await login({
      email: "asha@example.com",
      password: "Password123",
    });
    assert.equal(loginResponse.status, 200);

    const logoutResponse = await logout(cookieHeaderFor(loginResponse));

    assert.equal(logoutResponse.status, 200);
    expectClearedCookie(logoutResponse);
  });

  it("only accepts POST", async () => {
    const response = await request(app).get("/api/auth/logout");

    assert.equal(response.status, 404);
    assert.equal(
      response.body.message,
      "Route not found: GET /api/auth/logout",
    );
  });

  it("supports the full lifecycle: register, log out, log in again", async () => {
    const registered = await registerCustomer(customerBody());
    assert.equal(registered.status, 201);
    expectSessionCookie(registered, registered.body.user.id);

    const loggedOut = await logout(cookieHeaderFor(registered));
    assert.equal(loggedOut.status, 200);
    expectClearedCookie(loggedOut);

    const loggedIn = await login({
      email: "asha@example.com",
      password: "Password123",
    });
    assert.equal(loggedIn.status, 200);
    expectSessionCookie(loggedIn, registered.body.user.id);
  });
});
