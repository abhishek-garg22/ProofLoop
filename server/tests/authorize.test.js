import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import ApiError from "../src/utils/ApiError.js";
import { authorize } from "../src/middleware/authorize.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import protectedApp, { sessionCookieFor, seedUsers } from "./protectedApp.js";

// Runs a middleware with a fake request and reports what it passed to next().
const run = (middleware, req) => {
  const result = { called: false, error: undefined };

  middleware(req, {}, (error) => {
    result.called = true;
    result.error = error;
  });

  return result;
};

const getAs = (path, cookie) => {
  const call = request(protectedApp).get(path);
  return cookie ? call.set("Cookie", cookie) : call;
};

const FORBIDDEN = {
  message: "You do not have permission to perform this action",
};

describe("authorize middleware", () => {
  let users;

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    users = await seedUsers();
  });
  after(teardownDatabase);

  it("lets a user through when their role is allowed", () => {
    const result = run(authorize("customer"), { user: { role: "customer" } });

    assert.equal(result.called, true);
    assert.equal(result.error, undefined);
  });

  it("rejects a user whose role is not allowed with 403", () => {
    const result = run(authorize("worker"), { user: { role: "customer" } });

    assert.equal(result.called, true);
    assert.ok(result.error instanceof ApiError);
    assert.equal(result.error.statusCode, 403);
  });

  it("supports several allowed roles", () => {
    const middleware = authorize("customer", "worker");

    assert.equal(
      run(middleware, { user: { role: "customer" } }).error,
      undefined,
    );
    assert.equal(
      run(middleware, { user: { role: "worker" } }).error,
      undefined,
    );
    assert.equal(
      run(middleware, { user: { role: "somethingElse" } }).error.statusCode,
      403,
    );
  });

  it("answers 401 when no user is attached", () => {
    const result = run(authorize("customer"), {});

    assert.ok(result.error instanceof ApiError);
    assert.equal(result.error.statusCode, 401);
  });

  it("refuses to be set up with no roles or an unknown role", () => {
    assert.throws(() => authorize(), /at least one role/);
    assert.throws(() => authorize("admin"), /unknown role/);
    assert.throws(() => authorize("customer", "wrker"), /wrker/);
  });

  it("enforces roles on real requests", async () => {
    const cases = [
      ["customer", "/customers-only", 200],
      ["customer", "/workers-only", 403],
      ["customer", "/everyone", 200],
      ["worker", "/customers-only", 403],
      ["worker", "/workers-only", 200],
      ["worker", "/everyone", 200],
    ];

    for (const [role, path, expectedStatus] of cases) {
      const response = await getAs(path, sessionCookieFor(users[role]));

      assert.equal(
        response.status,
        expectedStatus,
        `${role} requesting ${path}`,
      );
    }
  });

  it("answers anonymous visitors with 401 and wrong-role users with a 403 that reveals nothing", async () => {
    for (const path of ["/customers-only", "/workers-only", "/everyone"]) {
      assert.equal(
        (await getAs(path)).status,
        401,
        `anonymous request to ${path}`,
      );
    }

    const forbidden = await getAs(
      "/workers-only",
      sessionCookieFor(users.customer),
    );
    assert.equal(forbidden.status, 403);
    assert.deepEqual(forbidden.body, FORBIDDEN);
  });

  it("fails closed with 401 when authorize is used without authenticate", async () => {
    // Even a perfectly valid customer session must not get through a misconfigured route.
    const response = await getAs(
      "/forgot-authenticate",
      sessionCookieFor(users.customer),
    );

    assert.equal(response.status, 401);
  });
});
