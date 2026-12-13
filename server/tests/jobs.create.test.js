import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import Job from "../src/models/Job.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import {
  call,
  createCustomer,
  createWorker,
  dateInDays,
  jobBody,
} from "./jobHelpers.js";

describe("POST /api/jobs", () => {
  let customer;
  let otherCustomer;
  let worker;

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    customer = await createCustomer();
    otherCustomer = await createCustomer({
      name: "Olivia Other",
      email: "other@example.com",
    });
    worker = await createWorker();
  });
  after(teardownDatabase);

  it("creates a draft job owned by the logged-in customer", async () => {
    const body = jobBody();
    const response = await call("post", "/api/jobs", customer, body);

    assert.equal(response.status, 201);

    const { job } = response.body;
    assert.ok(job.id && job.createdAt && job.updatedAt);
    assert.equal(job.title, "Build a portfolio website");
    assert.equal(job.category, "web-development");
    assert.deepEqual(job.skills, ["react", "tailwind css"]);
    assert.deepEqual(job.budget, { amount: 500, currency: "USD" });
    assert.equal(job.deadline.slice(0, 10), body.deadline);
    assert.equal(job.status, "draft");
    assert.equal(job.publishedAt, null);
    assert.deepEqual(job.customer, {
      id: String(customer._id),
      name: "Asha Verma",
    });

    assert.equal(job.statusHistory.length, 1);
    assert.equal(job.statusHistory[0].status, "draft");
    assert.equal(job.statusHistory[0].changedBy, String(customer._id));

    assert.equal(await Job.countDocuments(), 1);
  });

  it("ignores status, owner and other server-controlled fields sent by the client", async () => {
    const response = await call("post", "/api/jobs", customer, {
      ...jobBody(),
      status: "open",
      customer: String(otherCustomer._id),
      publishedAt: new Date().toISOString(),
      statusHistory: [{ status: "completed" }],
      isFeatured: true,
    });

    assert.equal(response.status, 201);
    assert.equal(response.body.job.status, "draft");
    assert.equal(response.body.job.customer.id, String(customer._id));
    assert.equal(response.body.job.publishedAt, null);
    assert.equal(response.body.job.statusHistory.length, 1);

    const stored = await Job.findById(response.body.job.id).lean();
    assert.equal(stored.isFeatured, undefined);
    assert.equal(String(stored.customer), String(customer._id));
  });

  it("cleans up the input", async () => {
    const response = await call(
      "post",
      "/api/jobs",
      customer,
      jobBody({
        title: "   Build a portfolio website   ",
        skills: ["  React ", "REACT", "Node.JS"],
        budget: { amount: 250.75, currency: "usd" },
      }),
    );

    assert.equal(response.status, 201);
    assert.equal(response.body.job.title, "Build a portfolio website");
    assert.deepEqual(response.body.job.skills, ["react", "node.js"]);
    assert.deepEqual(response.body.job.budget, {
      amount: 250.75,
      currency: "USD",
    });
  });

  it("rejects invalid input with 400 and per-field errors, creating nothing", async () => {
    const response = await call("post", "/api/jobs", customer, {
      title: "Hi",
      description: "short",
      category: "plumbing",
      skills: [],
      budget: { amount: -1, currency: "XYZ" },
      deadline: "nope",
    });

    assert.equal(response.status, 400);
    assert.equal(response.body.message, "Validation failed");
    for (const field of [
      "title",
      "description",
      "category",
      "skills",
      "budget.amount",
      "budget.currency",
      "deadline",
    ]) {
      assert.ok(response.body.errors[field], `expected an error for ${field}`);
    }

    assert.equal(await Job.countDocuments(), 0);
  });

  it("rejects past, current and impossible deadlines", async () => {
    for (const deadline of [dateInDays(-1), dateInDays(0), "2027-02-30"]) {
      const response = await call(
        "post",
        "/api/jobs",
        customer,
        jobBody({ deadline }),
      );

      assert.equal(
        response.status,
        400,
        `expected 400 for deadline ${deadline}`,
      );
      assert.ok(response.body.errors.deadline);
    }

    assert.equal(await Job.countDocuments(), 0);
  });

  it("rejects wrongly typed values, NoSQL operators and non-object bodies", async () => {
    const payloads = [
      jobBody({ title: { $gt: "" } }),
      jobBody({ budget: "500" }),
      jobBody({ skills: "react" }),
      jobBody({ category: ["web-development"] }),
      jobBody({ deadline: 20270101 }),
      [],
    ];

    for (const payload of payloads) {
      const response = await call("post", "/api/jobs", customer, payload);

      assert.equal(
        response.status,
        400,
        `expected 400 for ${JSON.stringify(payload)}`,
      );
    }

    assert.equal(await Job.countDocuments(), 0);
  });

  it("is for customers only", async () => {
    const asWorker = await call("post", "/api/jobs", worker, jobBody());
    assert.equal(asWorker.status, 403);
    assert.deepEqual(asWorker.body, {
      message: "You do not have permission to perform this action",
    });

    const anonymous = await call("post", "/api/jobs", undefined, jobBody());
    assert.equal(anonymous.status, 401);

    assert.equal(await Job.countDocuments(), 0);
  });

  it("accepts long non-English descriptions and rejects oversized bodies", async () => {
    // 5,000 characters of Devanagari text is about 15,000 bytes: above the 10 KB global limit.
    const description = "\u0928".repeat(5000);
    const accepted = await call(
      "post",
      "/api/jobs",
      customer,
      jobBody({ description }),
    );

    assert.equal(accepted.status, 201);
    assert.equal(accepted.body.job.description.length, 5000);

    const tooBig = await call(
      "post",
      "/api/jobs",
      customer,
      jobBody({ description: "x".repeat(40_000) }),
    );

    assert.equal(tooBig.status, 413);
    assert.deepEqual(tooBig.body, { message: "Request body is too large" });
  });

  it("never exposes email addresses or password data", async () => {
    const response = await call("post", "/api/jobs", customer, jobBody());
    const text = JSON.stringify(response.body);

    assert.ok(!text.includes("@example.com"), "an email address leaked");
    assert.ok(!/password/i.test(text), "password data leaked");
  });
});
