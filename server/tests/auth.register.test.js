import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import request from "supertest";
import app from "../src/app.js";
import User from "../src/models/User.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import {
  customerBody,
  workerBody,
  registerCustomer,
  registerWorker,
  cookieValue,
  findAuthCookie,
  expectSessionCookie,
  expectNoAuthCookie,
} from "./authHelpers.js";

describe("registration API", () => {
  before(setupDatabase);
  beforeEach(clearDatabase);
  after(teardownDatabase);

  describe("POST /api/auth/register/customer", () => {
    it("creates a customer account and returns a safe user object", async () => {
      const response = await registerCustomer(
        customerBody({ email: "  Asha@Example.COM  " }),
      );

      assert.equal(response.status, 201);
      assert.equal(response.body.message, "Account created successfully");

      const { user } = response.body;
      assert.equal(user.name, "Asha Verma");
      assert.equal(user.email, "asha@example.com");
      assert.equal(user.role, "customer");
      assert.ok(user.id);
      assert.ok(user.createdAt);
      assert.equal(user.password, undefined);
      assert.equal(user._id, undefined);
      assert.equal(user.__v, undefined);
      assert.ok(
        !user.workerProfile || Object.keys(user.workerProfile).length === 0,
      );

      assert.equal(await User.countDocuments(), 1);
    });

    it("logs the new user in with a secure httpOnly cookie", async () => {
      const response = await registerCustomer(customerBody());

      expectSessionCookie(response, response.body.user.id);
    });

    it("never puts the token or the password in the response body", async () => {
      const response = await registerCustomer(customerBody());
      const text = JSON.stringify(response.body);

      assert.ok(
        !text.includes(cookieValue(findAuthCookie(response))),
        "token leaked into body",
      );
      assert.ok(!text.includes("$2"), "a bcrypt hash leaked into the body");
      assert.ok(
        !text.includes("Password123"),
        "the plain password leaked into the body",
      );
    });

    it("stores only a bcrypt hash of the password", async () => {
      await registerCustomer(customerBody());

      const stored = await User.findOne({ email: "asha@example.com" }).select(
        "+password",
      );

      assert.notEqual(stored.password, "Password123");
      assert.match(stored.password, /^\$2[aby]\$/);
      assert.equal(await bcrypt.compare("Password123", stored.password), true);
    });

    it("ignores role and other privileged fields sent by the client", async () => {
      for (const [index, role] of ["worker", "admin"].entries()) {
        const email = `injected${index}@example.com`;

        const response = await registerCustomer({
          ...customerBody({ email }),
          role,
          isAdmin: true,
          workerProfile: {
            phone: "5550100123",
            city: "Elsewhere",
            profession: "Plumber",
          },
        });

        assert.equal(response.status, 201);
        assert.equal(response.body.user.role, "customer");

        const stored = await User.findOne({ email }).lean();
        assert.equal(stored.role, "customer");
        assert.equal(stored.isAdmin, undefined);
        assert.equal(Object.keys(stored.workerProfile ?? {}).length, 0);
      }
    });

    it("rejects invalid input with 400 and per-field errors, creating nothing", async () => {
      const response = await registerCustomer({
        name: "A",
        email: "nope",
        password: "short",
      });

      assert.equal(response.status, 400);
      assert.equal(response.body.message, "Validation failed");
      assert.ok(response.body.errors.name);
      assert.ok(response.body.errors.email);
      assert.ok(response.body.errors.password);

      expectNoAuthCookie(response);
      assert.equal(await User.countDocuments(), 0);
    });

    it("rejects a missing body and malformed JSON with 400", async () => {
      const noBody = await request(app).post("/api/auth/register/customer");
      assert.equal(noBody.status, 400);
      assert.ok(noBody.body.errors.name);
      assert.ok(noBody.body.errors.email);
      assert.ok(noBody.body.errors.password);

      const malformed = await request(app)
        .post("/api/auth/register/customer")
        .set("Content-Type", "application/json")
        .send("{bad");
      assert.equal(malformed.status, 400);
      assert.deepEqual(malformed.body, {
        message: "Malformed JSON in request body",
      });

      assert.equal(await User.countDocuments(), 0);
    });

    it("rejects NoSQL operator payloads", async () => {
      const payloads = [
        customerBody({ email: { $gt: "" } }),
        customerBody({ name: { $ne: null } }),
        customerBody({ password: { $ne: null } }),
      ];

      for (const payload of payloads) {
        const response = await registerCustomer(payload);

        assert.equal(response.status, 400);
        assert.equal(response.body.message, "Validation failed");
      }

      assert.equal(await User.countDocuments(), 0);
    });

    it("rejects oversized request bodies with 413", async () => {
      const response = await registerCustomer(
        customerBody({ name: "x".repeat(11_000) }),
      );

      assert.equal(response.status, 413);
      assert.deepEqual(response.body, { message: "Request body is too large" });
      assert.equal(await User.countDocuments(), 0);
    });
  });

  describe("POST /api/auth/register/worker", () => {
    it("creates a service provider with a profile and logs them in", async () => {
      const response = await registerWorker(workerBody());

      assert.equal(response.status, 201);
      assert.equal(
        response.body.message,
        "Service provider account created successfully",
      );

      const { user } = response.body;
      assert.equal(user.role, "worker");
      assert.equal(user.email, "ravi@example.com");
      assert.equal(user.password, undefined);
      assert.deepEqual(user.workerProfile, {
        phone: "+1 555 010 0123",
        city: "Sample City",
        profession: "Electrician",
        experienceYears: 5,
      });

      expectSessionCookie(response, user.id);
    });

    it("rejects missing or invalid worker fields with 400, creating nothing", async () => {
      const { phone, city, profession, ...accountOnly } = workerBody();
      void phone;
      void city;
      void profession;

      const missing = await registerWorker(accountOnly);
      assert.equal(missing.status, 400);
      assert.ok(missing.body.errors.phone);
      assert.ok(missing.body.errors.city);
      assert.ok(missing.body.errors.profession);
      expectNoAuthCookie(missing);

      const invalid = await registerWorker(
        workerBody({
          phone: "abc",
          city: "",
          profession: "E",
          experienceYears: 99,
        }),
      );
      assert.equal(invalid.status, 400);
      assert.ok(invalid.body.errors.phone);
      assert.ok(invalid.body.errors.city);
      assert.ok(invalid.body.errors.profession);
      assert.ok(invalid.body.errors.experienceYears);

      assert.equal(await User.countDocuments(), 0);
    });

    it("treats experience as optional and accepts a numeric string", async () => {
      const fromString = await registerWorker(
        workerBody({ email: "w1@example.com", experienceYears: "7" }),
      );
      assert.equal(fromString.status, 201);
      assert.equal(fromString.body.user.workerProfile.experienceYears, 7);

      const { experienceYears, ...withoutExperience } = workerBody({
        email: "w2@example.com",
      });
      void experienceYears;

      const omitted = await registerWorker(withoutExperience);
      assert.equal(omitted.status, 201);
      assert.equal(omitted.body.user.workerProfile.experienceYears, undefined);
    });

    it("ignores a role sent by the client", async () => {
      const response = await registerWorker({
        ...workerBody(),
        role: "customer",
        isAdmin: true,
      });

      assert.equal(response.status, 201);
      assert.equal(response.body.user.role, "worker");

      const stored = await User.findOne({ email: "ravi@example.com" }).lean();
      assert.equal(stored.role, "worker");
      assert.equal(stored.isAdmin, undefined);
    });
  });
});
