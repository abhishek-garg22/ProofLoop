import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import Job from "../src/models/Job.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import { createCustomer, jobBody, seedJob } from "./jobHelpers.js";

describe("Job model", () => {
  let customer;

  // A valid document for Job.create (the deadline is a Date here, not a string).
  const validJob = (overrides = {}) => ({
    ...jobBody(),
    deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    customer: customer._id,
    ...overrides,
  });

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    customer = await createCustomer();
  });
  after(teardownDatabase);

  it("defaults to a draft with a first history entry", async () => {
    const job = await Job.create(validJob());

    assert.equal(job.status, "draft");
    assert.equal(job.publishedAt, null);
    assert.equal(job.statusHistory.length, 1);
    assert.equal(job.statusHistory[0].status, "draft");
    assert.equal(String(job.statusHistory[0].changedBy), String(customer._id));
    assert.ok(job.createdAt && job.updatedAt);
  });

  it("requires every core field", async () => {
    await assert.rejects(Job.create({}), (err) => {
      for (const path of [
        "customer",
        "title",
        "description",
        "category",
        "skills",
        "budget.amount",
        "budget.currency",
        "deadline",
      ]) {
        assert.ok(err.errors[path], `expected a validation error for ${path}`);
      }
      return true;
    });
  });

  it("rejects values outside the allowed lists", async () => {
    await assert.rejects(
      Job.create(validJob({ category: "plumbing" })),
      (err) => {
        assert.ok(err.errors.category);
        return true;
      },
    );

    await assert.rejects(
      Job.create(validJob({ status: "archived" })),
      (err) => {
        assert.ok(err.errors.status);
        return true;
      },
    );

    await assert.rejects(
      Job.create(validJob({ budget: { amount: 100, currency: "XYZ" } })),
      (err) => {
        assert.ok(err.errors["budget.currency"]);
        return true;
      },
    );
  });

  it("normalizes skills and enforces how many there can be", async () => {
    const job = await Job.create(validJob({ skills: ["  React ", "NODE.js"] }));
    assert.deepEqual([...job.skills], ["react", "node.js"]);

    await assert.rejects(Job.create(validJob({ skills: [] })), (err) => {
      assert.ok(err.errors.skills);
      return true;
    });

    const tooMany = Array.from({ length: 11 }, (_, index) => `skill${index}`);
    await assert.rejects(Job.create(validJob({ skills: tooMany })), (err) => {
      assert.ok(err.errors.skills);
      return true;
    });

    await assert.rejects(Job.create(validJob({ skills: ["x"] })), (err) => {
      assert.ok(err.errors["skills.0"]);
      return true;
    });
  });

  it("enforces the budget limits", async () => {
    for (const amount of [0, -5, 10_000_001]) {
      await assert.rejects(
        Job.create(validJob({ budget: { amount, currency: "USD" } })),
        (err) => {
          assert.ok(
            err.errors["budget.amount"],
            `expected an error for amount ${amount}`,
          );
          return true;
        },
      );
    }
  });

  it("does not allow the owner to change after creation", async () => {
    const job = await Job.create(validJob());
    const other = await createCustomer({ email: "other@example.com" });

    job.customer = other._id;
    await job.save();

    const stored = await Job.findById(job._id);
    assert.equal(String(stored.customer), String(customer._id));
  });

  it("has the indexes the listing queries rely on", async () => {
    const indexes = await Job.collection.indexes();
    const keys = indexes.map((index) => JSON.stringify(index.key));

    assert.ok(keys.includes('{"customer":1,"updatedAt":-1,"_id":-1}'));
    assert.ok(
      keys.includes('{"customer":1,"status":1,"updatedAt":-1,"_id":-1}'),
    );
    assert.ok(keys.includes('{"status":1,"publishedAt":-1,"_id":-1}'));
  });

  it("hides the history in public JSON and shows it to the owner", async () => {
    const job = await seedJob(customer, { status: "open" });

    const publicJson = job.toJSON();
    assert.equal(publicJson.id, String(job._id));
    assert.equal(publicJson._id, undefined);
    assert.equal(publicJson.__v, undefined);
    assert.equal(publicJson.statusHistory, undefined);
    assert.deepEqual(publicJson.customer, { id: String(customer._id) });

    const ownerJson = job.toOwnerJSON();
    assert.equal(ownerJson.statusHistory.length, 1);
    assert.equal(ownerJson.statusHistory[0].status, "open");
    assert.equal(typeof ownerJson.statusHistory[0].changedBy, "string");
  });
});
