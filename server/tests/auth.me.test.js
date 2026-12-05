import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import request from "supertest";
import app from "../src/app.js";
import { env } from "../src/config/env.js";
import User from "../src/models/User.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import { sessionCookieFor, seedUsers } from "./protectedApp.js";
import {
  AUTH_COOKIE_NAME,
  customerBody,
  registerCustomer,
  login,
  logout,
  findAuthCookie,
  cookieValue,
  cookieHeaderFor,
} from "./authHelpers.js";

const UNAUTHENTICATED = { message: "Authentication required" };

const getMe = (cookie) => {
  const call = request(app).get("/api/auth/me");
  return cookie ? call.set("Cookie", cookie) : call;
};

// The server must tell the browser to delete a cookie it no longer trusts.
const expectCookieCleared = (response) => {
  const cookie = findAuthCookie(response);

  assert.ok(cookie, "expected the stale auth cookie to be cleared");
  assert.equal(cookieValue(cookie), "");
};

describe("GET /api/auth/me", () => {
  let customer;
  let worker;

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    ({ customer, worker } = await seedUsers());
  });
  after(teardownDatabase);

  it("returns the customer's own profile", async () => {
    const response = await getMe(sessionCookieFor(customer));

    assert.equal(response.status, 200);
    assert.deepEqual(Object.keys(response.body), ["user"]);

    const { user } = response.body;
    assert.equal(user.id, String(customer._id));
    assert.equal(user.name, "Asha Verma");
    assert.equal(user.email, "asha@example.com");
    assert.equal(user.role, "customer");
    assert.ok(user.createdAt);
    assert.ok(user.updatedAt);
    assert.ok(
      !user.workerProfile || Object.keys(user.workerProfile).length === 0,
    );
  });

  it("returns the worker's own profile including service provider details", async () => {
    const response = await getMe(sessionCookieFor(worker));

    assert.equal(response.status, 200);

    const { user } = response.body;
    assert.equal(user.id, String(worker._id));
    assert.equal(user.name, "Ravi Kumar");
    assert.equal(user.email, "ravi@example.com");
    assert.equal(user.role, "worker");
    assert.deepEqual(user.workerProfile, {
      phone: "+1 555 010 0123",
      city: "Sample City",
      profession: "Electrician",
      experienceYears: 5,
    });
  });

  it("never exposes the password hash, internal fields or the token", async () => {
    const cookie = sessionCookieFor(worker);
    const token = cookie.slice(`${AUTH_COOKIE_NAME}=`.length);

    const response = await getMe(cookie);
    const text = JSON.stringify(response.body);

    assert.equal(response.status, 200);
    for (const hidden of ["password", "_id", "__v"]) {
      assert.equal(
        response.body.user[hidden],
        undefined,
        `"${hidden}" must not be exposed`,
      );
    }
    assert.ok(!text.includes("$2"), "a bcrypt hash leaked into the body");
    assert.ok(!text.includes(token), "the token leaked into the body");
    assert.equal(
      response.headers["set-cookie"],
      undefined,
      "/me must not issue or refresh a cookie",
    );
  });

  it("returns each user's own data and nobody else's", async () => {
    const asCustomer = await getMe(sessionCookieFor(customer));
    const asWorker = await getMe(sessionCookieFor(worker));

    assert.equal(asCustomer.body.user.email, "asha@example.com");
    assert.ok(!JSON.stringify(asCustomer.body).includes("ravi@example.com"));

    assert.equal(asWorker.body.user.email, "ravi@example.com");
    assert.ok(!JSON.stringify(asWorker.body).includes("asha@example.com"));
  });

  it("tells browsers not to cache the response", async () => {
    const response = await getMe(sessionCookieFor(customer));

    assert.match(response.headers["cache-control"], /no-store/);
  });

  it("answers 401 when there is no session cookie", async () => {
    const response = await getMe();

    assert.equal(response.status, 401);
    assert.deepEqual(response.body, UNAUTHENTICATED);
  });

  it("answers 401 and clears the cookie for an invalid token", async () => {
    const wrongSecret = jwt.sign(
      { sub: String(customer._id) },
      "x".repeat(40),
      {
        issuer: "proofloop",
      },
    );

    for (const token of ["garbage", wrongSecret]) {
      const response = await getMe(`${AUTH_COOKIE_NAME}=${token}`);

      assert.equal(response.status, 401);
      assert.deepEqual(response.body, UNAUTHENTICATED);
      expectCookieCleared(response);
    }
  });

  it("answers 401 with a friendly message for an expired session", async () => {
    const expired = jwt.sign(
      { sub: String(customer._id), exp: Math.floor(Date.now() / 1000) - 60 },
      env.jwtSecret,
      { issuer: "proofloop" },
    );

    const response = await getMe(`${AUTH_COOKIE_NAME}=${expired}`);

    assert.equal(response.status, 401);
    assert.deepEqual(response.body, {
      message: "Your session has expired. Please log in again.",
    });
    expectCookieCleared(response);
  });

  it("answers 401 once the account has been deleted", async () => {
    const cookie = sessionCookieFor(customer);
    assert.equal((await getMe(cookie)).status, 200);

    await User.deleteOne({ _id: customer._id });

    const response = await getMe(cookie);
    assert.equal(response.status, 401);
    assert.deepEqual(response.body, UNAUTHENTICATED);
    expectCookieCleared(response);
  });

  it("ignores an Authorization header and accepts the cookie only", async () => {
    const token = cookieValueFor(customer);

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 401);
    assert.deepEqual(response.body, UNAUTHENTICATED);
  });

  it("reflects profile changes immediately because it reads the database", async () => {
    const cookie = sessionCookieFor(customer);
    assert.equal((await getMe(cookie)).body.user.name, "Asha Verma");

    await User.updateOne({ _id: customer._id }, { name: "Asha V." });

    assert.equal((await getMe(cookie)).body.user.name, "Asha V.");
  });

  it("supports the full lifecycle: register, /me, log out, log in again", async () => {
    const email = "lifecycle@example.com";

    const registered = await registerCustomer(customerBody({ email }));
    assert.equal(registered.status, 201);

    const me = await getMe(cookieHeaderFor(registered));
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, email);

    const loggedOut = await logout(cookieHeaderFor(registered));
    assert.equal(loggedOut.status, 200);

    // After logout the browser has deleted the cookie, so the next request has none.
    const afterLogout = await getMe();
    assert.equal(afterLogout.status, 401);

    const loggedIn = await login({ email, password: "Password123" });
    assert.equal(loggedIn.status, 200);

    const meAgain = await getMe(cookieHeaderFor(loggedIn));
    assert.equal(meAgain.status, 200);
    assert.equal(meAgain.body.user.id, registered.body.user.id);
  });
});

// The raw token for a user (used to prove that a Bearer header is not accepted).
function cookieValueFor(user) {
  return sessionCookieFor(user).slice(`${AUTH_COOKIE_NAME}=`.length);
}
