import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import User from "../src/models/User.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";

const validCustomer = () => ({
  name: "Asha Verma",
  email: "asha@example.com",
  password: "Password123",
  role: "customer",
});

const validWorker = () => ({
  name: "Ravi Kumar",
  email: "ravi@example.com",
  password: "Password123",
  role: "worker",
  workerProfile: {
    phone: "5550100123",
    city: "Sample City",
    profession: "Electrician",
    experienceYears: 5,
  },
});

describe("User model", () => {
  before(setupDatabase);
  beforeEach(clearDatabase);
  after(teardownDatabase);

  it("hashes the password before saving", async () => {
    const user = await User.create(validCustomer());
    const stored = await User.findById(user._id).select("+password");

    assert.notEqual(stored.password, "Password123");
    assert.match(stored.password, /^\$2[aby]\$/);
    assert.equal(await bcrypt.compare("Password123", stored.password), true);
  });

  it("comparePassword accepts the right password and rejects a wrong one", async () => {
    await User.create(validCustomer());
    const user = await User.findOne({ email: "asha@example.com" }).select(
      "+password",
    );

    assert.equal(await user.comparePassword("Password123"), true);
    assert.equal(await user.comparePassword("WrongPassword1"), false);
  });

  it("does not return the password by default", async () => {
    await User.create(validCustomer());
    const user = await User.findOne({ email: "asha@example.com" });

    assert.equal(user.password, undefined);
  });

  it("hides password and internal fields in JSON output", async () => {
    const user = await User.create(validCustomer());
    const json = user.toJSON();

    assert.equal(json.password, undefined);
    assert.equal(json.__v, undefined);
    assert.equal(json._id, undefined);
    assert.ok(json.id);
    assert.equal(json.email, "asha@example.com");
  });

  it("stores the email in lowercase without surrounding spaces", async () => {
    const user = await User.create({
      ...validCustomer(),
      email: "  Asha@Example.COM  ",
    });

    assert.equal(user.email, "asha@example.com");
  });

  it("rejects an invalid email format", async () => {
    await assert.rejects(
      User.create({ ...validCustomer(), email: "not-an-email" }),
      (err) => {
        assert.equal(err.name, "ValidationError");
        assert.ok(err.errors.email);
        return true;
      },
    );
  });

  it("rejects a duplicate email regardless of letter case", async () => {
    await User.create(validCustomer());

    await assert.rejects(
      User.create({ ...validCustomer(), email: "ASHA@example.com" }),
      (err) => err.code === 11000,
    );
  });

  it("rejects an invalid role", async () => {
    await assert.rejects(
      User.create({ ...validCustomer(), role: "admin" }),
      (err) => {
        assert.equal(err.name, "ValidationError");
        assert.ok(err.errors.role);
        return true;
      },
    );
  });

  it("rejects passwords that are too short or too long", async () => {
    await assert.rejects(
      User.create({ ...validCustomer(), password: "short1" }),
      (err) => {
        assert.ok(err.errors.password);
        return true;
      },
    );

    await assert.rejects(
      User.create({ ...validCustomer(), password: "a1".repeat(40) }), // 80 characters
      (err) => {
        assert.ok(err.errors.password);
        return true;
      },
    );
  });

  it("requires worker profile fields for workers", async () => {
    const { workerProfile, ...workerWithoutProfile } = validWorker();
    void workerProfile;

    await assert.rejects(User.create(workerWithoutProfile), (err) => {
      assert.equal(err.name, "ValidationError");
      assert.ok(err.errors["workerProfile.phone"]);
      assert.ok(err.errors["workerProfile.city"]);
      assert.ok(err.errors["workerProfile.profession"]);
      return true;
    });
  });

  it("allows customers without a worker profile, and workers without experience", async () => {
    const customer = await User.create(validCustomer());
    assert.equal(customer.role, "customer");

    const worker = validWorker();
    delete worker.workerProfile.experienceYears;
    const savedWorker = await User.create(worker);
    assert.equal(savedWorker.role, "worker");
    assert.equal(savedWorker.workerProfile.profession, "Electrician");
  });

  it("does not allow the role to change after creation", async () => {
    const user = await User.create(validCustomer());

    user.role = "worker";
    await user.save();

    const fresh = await User.findById(user._id);
    assert.equal(fresh.role, "customer");
  });

  it("does not re-hash the password when other fields change", async () => {
    const created = await User.create(validCustomer());

    const user = await User.findById(created._id).select("+password");
    const originalHash = user.password;

    user.name = "Asha V.";
    await user.save();

    const fresh = await User.findById(created._id).select("+password");
    assert.equal(fresh.name, "Asha V.");
    assert.equal(fresh.password, originalHash);
  });
});
