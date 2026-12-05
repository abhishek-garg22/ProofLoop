import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import request from "supertest";
import { env } from "../src/config/env.js";
import User from "../src/models/User.js";
import { AUTH_COOKIE_NAME, signToken } from "../src/utils/token.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import protectedApp, { sessionCookieFor, seedUsers } from "./protectedApp.js";
import { findAuthCookie, cookieValue } from "./authHelpers.js";

const UNAUTHENTICATED = { message: "Authentication required" };

const base64url = (object) =>
  Buffer.from(JSON.stringify(object)).toString("base64url");

const getAs = (path, cookie) => {
  const call = request(protectedApp).get(path);
  return cookie ? call.set("Cookie", cookie) : call;
};

// The server must tell the browser to delete a cookie it no longer trusts.
const expectCookieCleared = (response) => {
  const cookie = findAuthCookie(response);

  assert.ok(cookie, "expected the stale auth cookie to be cleared");
  assert.equal(cookieValue(cookie), "");
};

describe("authenticate middleware", () => {
  let customer;
  let worker;

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    ({ customer, worker } = await seedUsers());
  });
  after(teardownDatabase);

  it("accepts a valid session cookie and attaches the user", async () => {
    const response = await getAs("/any-user", sessionCookieFor(customer));

    assert.equal(response.status, 200);
    assert.equal(response.body.user.id, String(customer._id));
    assert.equal(response.body.user.email, "asha@example.com");
    assert.equal(response.body.user.role, "customer");
    assert.equal(response.body.user.password, undefined);
  });

  it("rejects a request without a cookie with 401", async () => {
    const response = await getAs("/any-user");

    assert.equal(response.status, 401);
    assert.deepEqual(response.body, UNAUTHENTICATED);
    assert.equal(findAuthCookie(response), undefined); // nothing to clear
  });

  it("rejects garbage, tampered and wrongly signed tokens with 401 and clears the cookie", async () => {
    const userId = String(customer._id);
    const [header, payload, signature] = signToken(userId).split(".");
    const original = JSON.parse(Buffer.from(payload, "base64url").toString());

    const badTokens = {
      garbage: "garbage",
      "tampered payload": [
        header,
        base64url({ ...original, sub: "000000000000000000000000" }),
        signature,
      ].join("."),
      "wrong secret": jwt.sign({ sub: userId }, "x".repeat(40), {
        issuer: "proofloop",
      }),
      "wrong issuer": jwt.sign({ sub: userId }, env.jwtSecret, {
        issuer: "someone-else",
      }),
      "unsigned (alg none)": [
        base64url({ alg: "none", typ: "JWT" }),
        base64url({ sub: userId, iss: "proofloop" }),
        "",
      ].join("."),
    };

    for (const [label, token] of Object.entries(badTokens)) {
      const response = await getAs("/any-user", `${AUTH_COOKIE_NAME}=${token}`);

      assert.equal(response.status, 401, `expected 401 for: ${label}`);
      assert.deepEqual(
        response.body,
        UNAUTHENTICATED,
        `unexpected body for: ${label}`,
      );
      expectCookieCleared(response);
    }
  });

  it("rejects an expired token with a clear message and clears the cookie", async () => {
    const expired = jwt.sign(
      { sub: String(customer._id), exp: Math.floor(Date.now() / 1000) - 60 },
      env.jwtSecret,
      { issuer: "proofloop" },
    );

    const response = await getAs("/any-user", `${AUTH_COOKIE_NAME}=${expired}`);

    assert.equal(response.status, 401);
    assert.deepEqual(response.body, {
      message: "Your session has expired. Please log in again.",
    });
    expectCookieCleared(response);
  });

  it("rejects a valid token whose user no longer exists", async () => {
    const cookie = sessionCookieFor(customer);
    await User.deleteOne({ _id: customer._id });

    const response = await getAs("/any-user", cookie);

    assert.equal(response.status, 401);
    assert.deepEqual(response.body, UNAUTHENTICATED);
    expectCookieCleared(response);
  });

  it("rejects a signed token that carries an invalid user id", async () => {
    const token = jwt.sign({ sub: "not-an-id" }, env.jwtSecret, {
      issuer: "proofloop",
    });

    const response = await getAs("/any-user", `${AUTH_COOKIE_NAME}=${token}`);

    assert.equal(response.status, 401);
    assert.deepEqual(response.body, UNAUTHENTICATED);
    expectCookieCleared(response);
  });

  it("reads the role from the database on every request", async () => {
    const cookie = sessionCookieFor(customer);

    assert.equal((await getAs("/customers-only", cookie)).status, 200);

    // Change the role directly in the database, bypassing the model's protection.
    await User.collection.updateOne(
      { _id: customer._id },
      { $set: { role: "worker" } },
    );

    // The same, still-valid token now reflects the new role immediately.
    assert.equal((await getAs("/customers-only", cookie)).status, 403);
    assert.equal((await getAs("/workers-only", cookie)).status, 200);
  });

  it("ignores an Authorization header and accepts the cookie only", async () => {
    const token = signToken(String(customer._id));

    const response = await request(protectedApp)
      .get("/any-user")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 401);
    assert.deepEqual(response.body, UNAUTHENTICATED);
  });

  it("identifies the right user for each token", async () => {
    const asCustomer = await getAs("/any-user", sessionCookieFor(customer));
    const asWorker = await getAs("/any-user", sessionCookieFor(worker));

    assert.equal(asCustomer.body.user.id, String(customer._id));
    assert.equal(asCustomer.body.user.role, "customer");
    assert.equal(asWorker.body.user.id, String(worker._id));
    assert.equal(asWorker.body.user.role, "worker");
    assert.equal(asWorker.body.user.workerProfile.profession, "Electrician");
  });
});
