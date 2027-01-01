import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import Job from "../src/models/Job.js";
import { canTransition } from "../src/utils/jobConstants.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import { call, createCustomer, createWorker, seedJob } from "./jobHelpers.js";
import { createWorkers } from "./applicationHelpers.js";

describe("the assigned job status", () => {
  let customer;
  let worker;
  let otherWorker;
  let assignedJob;

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    customer = await createCustomer();
    worker = await createWorker();
    [otherWorker] = await createWorkers(1);

    assignedJob = await seedJob(customer, { status: "assigned" });
    assignedJob.assignedWorker = worker._id;
    await assignedJob.save();
  });
  after(teardownDatabase);

  it("follows the transition rules", () => {
    assert.equal(canTransition("open", "assigned"), true);
    assert.equal(canTransition("assigned", "open"), true);
    assert.equal(canTransition("assigned", "in_progress"), true);
    assert.equal(canTransition("assigned", "cancelled"), true);

    assert.equal(
      canTransition("open", "in_progress"),
      false,
      "work starts only through the agreement",
    );
    assert.equal(canTransition("draft", "assigned"), false);
    assert.equal(canTransition("completed", "assigned"), false);
    assert.equal(canTransition("cancelled", "open"), false);
  });

  it("is read-only for the owner: no edit, publish or close", async () => {
    const id = String(assignedJob._id);

    const edit = await call("patch", `/api/jobs/${id}`, customer, {
      description: "A perfectly valid new description for this job.",
    });
    assert.equal(edit.status, 409);
    assert.equal(edit.body.message, "A job that is assigned cannot be edited");

    const publish = await call("post", `/api/jobs/${id}/publish`, customer);
    assert.equal(publish.status, 409);
    assert.equal(
      publish.body.message,
      "A job that is assigned cannot be published",
    );

    const close = await call("post", `/api/jobs/${id}/close`, customer);
    assert.equal(close.status, 409);
    assert.equal(close.body.message, "A job that is assigned cannot be closed");

    const stored = await Job.findById(assignedJob._id);
    assert.equal(stored.status, "assigned");
    assert.equal(stored.description, assignedJob.description);
  });

  it("is visible only to the owner and the assigned worker, and not in Find jobs", async () => {
    const id = String(assignedJob._id);

    const asAssigned = await call("get", `/api/jobs/${id}`, worker);
    assert.equal(asAssigned.status, 200);
    assert.equal(asAssigned.body.job.status, "assigned");
    assert.equal(asAssigned.body.job.assignedWorker.id, String(worker._id));
    assert.equal(asAssigned.body.job.statusHistory, undefined);

    assert.equal(
      (await call("get", `/api/jobs/${id}`, otherWorker)).status,
      404,
    );

    const browse = await call("get", "/api/jobs", worker);
    assert.ok(
      !browse.body.jobs.some((job) => job.id === id),
      "assigned jobs must not be listed for workers",
    );

    const asOwner = await call("get", `/api/jobs/${id}`, customer);
    assert.equal(asOwner.status, 200);
    assert.equal(asOwner.body.job.assignedWorker.id, String(worker._id));
    assert.ok(Array.isArray(asOwner.body.job.statusHistory));

    const mine = await call("get", "/api/jobs/mine?status=assigned", customer);
    assert.equal(mine.status, 200);
    assert.deepEqual(
      mine.body.jobs.map((job) => job.id),
      [id],
    );
  });

  it("adds the assignment fields to every job's JSON", async () => {
    const openJob = await seedJob(customer, { status: "open" });

    const response = await call("get", `/api/jobs/${openJob._id}`, worker);

    assert.equal(response.status, 200);
    assert.equal(response.body.job.assignedWorker, null);
    assert.equal(response.body.job.applicationCount, 0);
  });
});
