import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import Job from "../src/models/Job.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import {
  call,
  createCustomer,
  createWorker,
  jobBody,
  seedJob,
} from "./jobHelpers.js";

const MISSING_ID = "507f1f77bcf86cd799439011"; // a valid id that matches nothing

describe("job access control", () => {
  let owner;
  let otherCustomer;
  let worker;
  let draftJob;
  let openJob;

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    owner = await createCustomer();
    otherCustomer = await createCustomer({
      name: "Olivia Other",
      email: "other@example.com",
    });
    worker = await createWorker();
    draftJob = await seedJob(owner, { status: "draft" });
    openJob = await seedJob(owner, { status: "open" });
  });
  after(teardownDatabase);

  it("requires login for every job endpoint", async () => {
    const id = String(openJob._id);
    const endpoints = [
      ["post", "/api/jobs", jobBody()],
      ["get", "/api/jobs"],
      ["get", "/api/jobs/mine"],
      ["get", `/api/jobs/${id}`],
      ["patch", `/api/jobs/${id}`, { title: "Changed title here" }],
      ["post", `/api/jobs/${id}/publish`],
      ["post", `/api/jobs/${id}/close`],
    ];

    for (const [method, path, body] of endpoints) {
      const response = await call(method, path, undefined, body);

      assert.equal(response.status, 401, `${method.toUpperCase()} ${path}`);
    }
  });

  it("keeps workers out of the customer-only endpoints", async () => {
    const draftId = String(draftJob._id);
    const openId = String(openJob._id);
    const endpoints = [
      ["post", "/api/jobs", jobBody()],
      ["get", "/api/jobs/mine"],
      ["patch", `/api/jobs/${draftId}`, { title: "Changed title here" }],
      ["post", `/api/jobs/${draftId}/publish`],
      ["post", `/api/jobs/${openId}/close`],
    ];

    for (const [method, path, body] of endpoints) {
      const response = await call(method, path, worker, body);

      assert.equal(response.status, 403, `${method.toUpperCase()} ${path}`);
    }

    assert.equal(await Job.countDocuments(), 2);
    assert.equal((await Job.findById(draftJob._id)).status, "draft");
    assert.equal(
      (await Job.findById(draftJob._id)).title,
      "Build a portfolio website",
    );
    assert.equal((await Job.findById(openJob._id)).status, "open");
  });

  it("keeps customers out of the worker marketplace listing", async () => {
    const response = await call("get", "/api/jobs", owner);

    assert.equal(response.status, 403);
  });

  it("makes another customer's jobs invisible and untouchable (404)", async () => {
    for (const job of [draftJob, openJob]) {
      const id = String(job._id);

      assert.equal(
        (await call("get", `/api/jobs/${id}`, otherCustomer)).status,
        404,
      );
      assert.equal(
        (
          await call("patch", `/api/jobs/${id}`, otherCustomer, {
            description: "Replaced by someone else entirely.",
          })
        ).status,
        404,
      );
      assert.equal(
        (await call("post", `/api/jobs/${id}/publish`, otherCustomer)).status,
        404,
      );
      assert.equal(
        (await call("post", `/api/jobs/${id}/close`, otherCustomer)).status,
        404,
      );
    }

    const draft = await Job.findById(draftJob._id);
    const open = await Job.findById(openJob._id);
    assert.equal(draft.status, "draft");
    assert.equal(open.status, "open");
    assert.equal(
      open.description,
      "I need a clean, responsive portfolio website with five pages and a contact form.",
    );
  });

  it("shows workers open jobs only", async () => {
    const visibility = {
      draft: 404,
      open: 200,
      in_progress: 404,
      completed: 404,
      cancelled: 404,
    };

    for (const [status, expected] of Object.entries(visibility)) {
      const job = await seedJob(owner, { status });
      const response = await call("get", `/api/jobs/${job._id}`, worker);

      assert.equal(response.status, expected, `worker viewing a ${status} job`);
    }
  });

  it("answers malformed job ids with 404", async () => {
    for (const id of ["not-an-id", "123", "zzzzzzzzzzzzzzzzzzzzzzzz"]) {
      assert.equal(
        (await call("get", `/api/jobs/${id}`, owner)).status,
        404,
        `GET ${id}`,
      );
      assert.equal(
        (await call("get", `/api/jobs/${id}`, worker)).status,
        404,
        `worker GET ${id}`,
      );
      assert.equal(
        (
          await call("patch", `/api/jobs/${id}`, owner, {
            title: "Changed title here",
          })
        ).status,
        404,
      );
      assert.equal(
        (await call("post", `/api/jobs/${id}/publish`, owner)).status,
        404,
      );
      assert.equal(
        (await call("post", `/api/jobs/${id}/close`, owner)).status,
        404,
      );
    }
  });

  it("answers ids that do not exist with 404", async () => {
    assert.equal(
      (await call("get", `/api/jobs/${MISSING_ID}`, owner)).status,
      404,
    );
    assert.equal(
      (await call("get", `/api/jobs/${MISSING_ID}`, worker)).status,
      404,
    );
    assert.equal(
      (
        await call("patch", `/api/jobs/${MISSING_ID}`, owner, {
          title: "Changed title here",
        })
      ).status,
      404,
    );
    assert.equal(
      (await call("post", `/api/jobs/${MISSING_ID}/publish`, owner)).status,
      404,
    );
    assert.equal(
      (await call("post", `/api/jobs/${MISSING_ID}/close`, owner)).status,
      404,
    );
  });
});
