import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import User from "../src/models/User.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import {
  login,
  cookieValue,
  findAuthCookie,
  expectSessionCookie,
  expectNoAuthCookie,
} from "./authHelpers.js";

const INVALID_CREDENTIALS = { message: "Invalid email or password" };

// Users are created directly in the database so these tests do not depend on registration.
const seedUsers = async () => {
  await User.create({
    name: "Asha Verma",
    email: "asha@example.com",
    password: "Password123",
    role: "customer",
  });

  await User.create({
    name: "Ravi Kumar",
    email: "ravi@example.com",
    password: "Password123",
    role: "worker",
    workerProfile: {
      phone: "+1 555 010 0123",
      city: "Sample City",
      profession: "Electrician",
      experienceYears: 5,
    },
  });
};

describe("POST /api/auth/login", () => {
  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    await seedUsers();
  });
  after(teardownDatabase);

  it("logs in a customer and returns a safe user object", async () => {
    const response = await login({
      email: "asha@example.com",
      password: "Password123",
    });
    const stored = await User.findOne({ email: "asha@example.com" });

    assert.equal(response.status, 200);
    assert.equal(response.body.message, "Logged in successfully");
    assert.equal(response.body.user.email, "asha@example.com");
    assert.equal(response.body.user.role, "customer");
    assert.equal(response.body.user.id, String(stored._id));
    assert.equal(response.body.user.password, undefined);
    assert.equal(response.body.user._id, undefined);
    assert.equal(response.body.user.__v, undefined);
  });

  it("logs in a worker and includes the service provider profile", async () => {
    const response = await login({
      email: "ravi@example.com",
      password: "Password123",
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.user.role, "worker");
    assert.equal(response.body.user.workerProfile.profession, "Electrician");
    assert.equal(response.body.user.password, undefined);
  });

  it("sets an httpOnly cookie whose token identifies the user", async () => {
    const response = await login({
      email: "asha@example.com",
      password: "Password123",
    });

    expectSessionCookie(response, response.body.user.id);
  });

  it("never puts the token or the password hash in the response body", async () => {
    const response = await login({
      email: "ravi@example.com",
      password: "Password123",
    });
    const text = JSON.stringify(response.body);

    assert.ok(
      !text.includes(cookieValue(findAuthCookie(response))),
      "token leaked into body",
    );
    assert.ok(!text.includes("$2"), "a bcrypt hash leaked into the body");
    assert.ok(!/password/i.test(text), "a password field leaked into the body");
  });

  it("accepts the email in any letter case and with surrounding spaces", async () => {
    const response = await login({
      email: "  ASHA@Example.com ",
      password: "Password123",
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.user.email, "asha@example.com");
  });

  it("rejects a wrong password with 401 and no cookie", async () => {
    // Wrong password, wrong letter case (passwords are case-sensitive), trailing space
    for (const password of ["WrongPass1", "password123", "Password123 "]) {
      const response = await login({ email: "asha@example.com", password });

      assert.equal(
        response.status,
        401,
        `expected 401 for password "${password}"`,
      );
      assert.deepEqual(response.body, INVALID_CREDENTIALS);
      expectNoAuthCookie(response);
    }
  });

  it("answers an unknown email exactly like a wrong password", async () => {
    const wrongPassword = await login({
      email: "asha@example.com",
      password: "WrongPass1",
    });
    const unknownEmail = await login({
      email: "nobody@example.com",
      password: "Password123",
    });

    assert.equal(unknownEmail.status, 401);
    assert.equal(unknownEmail.status, wrongPassword.status);
    assert.deepEqual(unknownEmail.body, wrongPassword.body);
    assert.deepEqual(unknownEmail.body, INVALID_CREDENTIALS);
    expectNoAuthCookie(unknownEmail);
  });

  it("rejects missing credentials with 400 and no cookie", async () => {
    const response = await login({});

    assert.equal(response.status, 400);
    assert.equal(response.body.message, "Validation failed");
    assert.ok(response.body.errors.email);
    assert.ok(response.body.errors.password);
    expectNoAuthCookie(response);
  });

  it("rejects NoSQL operator payloads without logging anyone in", async () => {
    const payloads = [
      { email: { $gt: "" }, password: { $gt: "" } },
      { email: "asha@example.com", password: { $ne: null } },
      { email: { $ne: null }, password: "Password123" },
    ];

    for (const payload of payloads) {
      const response = await login(payload);

      assert.equal(
        response.status,
        400,
        `expected 400 for ${JSON.stringify(payload)}`,
      );
      expectNoAuthCookie(response);
    }
  });
});
