import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import Application from "../src/models/Application.js";
import Job from "../src/models/Job.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import { call, createCustomer, createWorker, seedJob } from "./jobHelpers.js";
import {
  activeApplicationCount,
  applicationBody,
  storedApplicationCount,
} from "./applicationHelpers.js";

describe("applying to a job", () => {
  let customer;
  let worker;
  let job;

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    customer = await createCustomer();
    worker = await createWorker();
    job = await seedJob(customer, { status: "open" });
  });
  after(teardownDatabase);

  const apply = (user, body, jobId = job._id) =>
    call("post", `/api/jobs/${jobId}/applications`, user, body);

  it("lets a worker apply to an open job", async () => {
    const response = await apply(worker, applicationBody());

    assert.equal(response.status, 201);
    const { application } = response.body;
    assert.equal(application.status, "pending");
    assert.equal(application.source, "direct");
    assert.equal(application.proposedAmount, 450);
    assert.equal(application.job, String(job._id));
    assert.equal(application.worker.id, String(worker._id));
    assert.deepEqual(
      application.statusHistory.map((entry) => entry.status),
      ["pending"],
    );
    assert.equal(application.statusHistory[0].changedBy, String(worker._id));

    assert.equal(await storedApplicationCount(job._id), 1);
    assert.equal(await activeApplicationCount(job._id), 1);
  });

  it("ignores status, worker, job and source sent by the client", async () => {
    const otherJob = await seedJob(customer, { status: "open" });

    const response = await apply(worker, {
      ...applicationBody(),
      status: "selected",
      worker: String(customer._id),
      job: String(otherJob._id),
      source: "invitation",
    });

    assert.equal(response.status, 201);
    assert.equal(response.body.application.status, "pending");
    assert.equal(response.body.application.worker.id, String(worker._id));
    assert.equal(response.body.application.job, String(job._id));
    assert.equal(response.body.application.source, "direct");
    assert.equal(await Application.countDocuments({ job: otherJob._id }), 0);
  });

  it("rejects invalid input and creates nothing", async () => {
    const cases = [
      [{}, "message"],
      [[], "message"],
      [applicationBody({ message: "too short" }), "message"],
      [applicationBody({ message: "x".repeat(2001) }), "message"],
      [applicationBody({ message: { $gt: "" } }), "message"],
      [applicationBody({ proposedAmount: "450" }), "proposedAmount"],
      [applicationBody({ proposedAmount: -5 }), "proposedAmount"],
      [applicationBody({ proposedAmount: 10_000_001 }), "proposedAmount"],
      [applicationBody({ proposedAmount: 10.005 }), "proposedAmount"],
      [applicationBody({ proposedAmount: { $gt: 0 } }), "proposedAmount"],
    ];

    for (const [body, field] of cases) {
      const response = await apply(worker, body);

      assert.equal(
        response.status,
        400,
        `expected 400 for ${JSON.stringify(body)}`,
      );
      assert.ok(response.body.errors[field], `expected an error for ${field}`);
    }

    assert.equal(await Application.countDocuments(), 0);
    assert.equal(await storedApplicationCount(job._id), 0);
  });

  it("treats the proposed amount as optional", async () => {
    const response = await apply(worker, {
      message: applicationBody().message,
    });

    assert.equal(response.status, 201);
    assert.equal(response.body.application.proposedAmount, null);
  });

  it("is for logged-in workers only", async () => {
    const anonymous = await apply(undefined, applicationBody());
    assert.equal(anonymous.status, 401);

    const asCustomer = await apply(customer, applicationBody());
    assert.equal(asCustomer.status, 403);

    assert.equal(await Application.countDocuments(), 0);
  });

  it("only accepts applications for open jobs, and hides every other job (404)", async () => {
    const unavailable = [];
    for (const status of [
      "draft",
      "assigned",
      "in_progress",
      "completed",
      "cancelled",
    ]) {
      unavailable.push(await seedJob(customer, { status }));
    }

    for (const other of unavailable) {
      const response = await apply(worker, applicationBody(), other._id);

      assert.equal(response.status, 404, `applying to a ${other.status} job`);
    }

    for (const id of ["507f1f77bcf86cd799439011", "not-an-id"]) {
      assert.equal(
        (await apply(worker, applicationBody(), id)).status,
        404,
        `job id ${id}`,
      );
    }

    assert.equal(await Application.countDocuments(), 0);
    for (const other of unavailable) {
      assert.equal(await storedApplicationCount(other._id), 0);
    }
  });

  it("refuses a second application to the same job", async () => {
    const first = await apply(worker, applicationBody());
    const second = await apply(worker, applicationBody());

    assert.equal(first.status, 201);
    assert.equal(second.status, 409);
    assert.equal(second.body.message, "You have already applied to this job");
    assert.equal(await Application.countDocuments(), 1);
    assert.equal(await storedApplicationCount(job._id), 1);
  });

  it("re-uses the same application when a worker applies again after withdrawing", async () => {
    const first = await apply(worker, applicationBody());
    const id = first.body.application.id;
    assert.equal(
      (await call("post", `/api/applications/${id}/withdraw`, worker)).status,
      200,
    );

    const again = await apply(
      worker,
      applicationBody({
        message: "Here is my updated and improved proposal for the job.",
      }),
    );

    assert.equal(again.status, 201);
    assert.equal(again.body.application.id, id);
    assert.equal(again.body.application.status, "pending");
    assert.equal(
      again.body.application.message,
      "Here is my updated and improved proposal for the job.",
    );
    assert.deepEqual(
      again.body.application.statusHistory.map((entry) => entry.status),
      ["pending", "withdrawn", "pending"],
    );

    assert.equal(await Application.countDocuments(), 1);
    assert.equal(await storedApplicationCount(job._id), 1);
    assert.equal(
      (await Job.findById(job._id)).applicationCount,
      await activeApplicationCount(job._id),
    );
  });
});
