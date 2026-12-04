import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/app.js";
import User from "../src/models/User.js";
import { ensureIndexes } from "../src/config/db.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";

const customerBody = (overrides = {}) => ({
  name: "Asha Verma",
  email: "asha@example.com",
  password: "Password123",
  ...overrides,
});

const workerBody = (overrides = {}) => ({
  name: "Asha Worker",
  email: "asha@example.com",
  password: "Password123",
  phone: "+1 555 010 0123",
  city: "Sample City",
  profession: "Electrician",
  ...overrides,
});

const registerCustomer = (body) =>
  request(app).post("/api/auth/register/customer").send(body);
const registerWorker = (body) =>
  request(app).post("/api/auth/register/worker").send(body);

const DUPLICATE_RESPONSE = {
  message: "An account with this email already exists",
  errors: { email: "This email is already registered" },
};

const getEmailIndex = async () => {
  const indexes = await User.collection.indexes();
  return indexes.find((index) => index.name === "email_1");
};

describe("duplicate email protection", () => {
  before(setupDatabase);
  beforeEach(clearDatabase);
  after(teardownDatabase);

  it("registers the first account and never returns the password", async () => {
    const response = await registerCustomer(customerBody());

    assert.equal(response.status, 201);
    assert.equal(response.body.user.email, "asha@example.com");
    assert.equal(response.body.user.role, "customer");
    assert.equal(response.body.user.password, undefined);
  });

  it("rejects an exact duplicate with 409 and the standard error body", async () => {
    await registerCustomer(customerBody());

    const response = await registerCustomer(
      customerBody({ name: "Asha Duplicate" }),
    );

    assert.equal(response.status, 409);
    assert.deepEqual(response.body, DUPLICATE_RESPONSE);
    assert.equal(await User.countDocuments(), 1);
  });

  it("rejects the same email in a different case or with surrounding spaces", async () => {
    await registerCustomer(customerBody());

    for (const email of [
      "ASHA@example.com",
      "Asha@Example.COM",
      "  asha@example.com  ",
    ]) {
      const response = await registerCustomer(
        customerBody({ name: "Asha Duplicate", email }),
      );

      assert.equal(response.status, 409, `expected 409 for "${email}"`);
      assert.deepEqual(response.body, DUPLICATE_RESPONSE);
    }

    assert.equal(await User.countDocuments(), 1);
  });

  it("rejects a duplicate across account types, in both directions", async () => {
    await registerCustomer(customerBody());
    const workerAfterCustomer = await registerWorker(
      workerBody({ email: "ASHA@example.com" }),
    );
    assert.equal(workerAfterCustomer.status, 409);
    assert.deepEqual(workerAfterCustomer.body, DUPLICATE_RESPONSE);

    await clearDatabase();

    await registerWorker(workerBody());
    const customerAfterWorker = await registerCustomer(
      customerBody({ email: "ASHA@example.com" }),
    );
    assert.equal(customerAfterWorker.status, 409);
    assert.deepEqual(customerAfterWorker.body, DUPLICATE_RESPONSE);

    assert.equal(await User.countDocuments(), 1);
  });

  it("stores the email trimmed and in lowercase", async () => {
    const response = await registerCustomer(
      customerBody({ email: "  ASHA@Example.COM  " }),
    );
    assert.equal(response.status, 201);

    const users = await User.find();
    assert.equal(users.length, 1);
    assert.equal(users[0].email, "asha@example.com");
  });

  it("lets only one account through when registrations arrive at the same time", async () => {
    // 8 simultaneous requests: customers and workers, mixed email capitalisation
    const responses = await Promise.all(
      Array.from({ length: 8 }, (_, i) => {
        const email = i % 2 === 0 ? "asha@example.com" : "ASHA@EXAMPLE.COM";
        return i % 4 < 2
          ? registerCustomer(customerBody({ name: `Asha ${i}`, email }))
          : registerWorker(workerBody({ name: `Asha ${i}`, email }));
      }),
    );

    const created = responses.filter((response) => response.status === 201);
    const conflicts = responses.filter((response) => response.status === 409);

    assert.equal(created.length, 1, "exactly one registration should succeed");
    assert.equal(
      conflicts.length,
      7,
      "every other registration should get a 409",
    );
    for (const response of conflicts) {
      assert.deepEqual(response.body, DUPLICATE_RESPONSE);
    }
    assert.equal(await User.countDocuments(), 1);
  });

  it("enforces uniqueness in the database itself, bypassing the API", async () => {
    const document = {
      name: "Raw Insert",
      email: "raw@example.com",
      password: "x",
      role: "customer",
    };

    await User.collection.insertOne({ ...document });

    await assert.rejects(
      User.collection.insertOne({ ...document }),
      (err) => err.code === 11000,
    );
  });

  it("ensureIndexes recreates a missing unique email index", async () => {
    await User.collection.dropIndex("email_1");
    assert.equal(await getEmailIndex(), undefined);

    await ensureIndexes();

    const index = await getEmailIndex();
    assert.ok(index, "email_1 index should exist again");
    assert.equal(index.unique, true);
    assert.deepEqual(index.key, { email: 1 });
  });
});
