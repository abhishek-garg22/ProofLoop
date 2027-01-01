import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import Application from "../src/models/Application.js";
import Job from "../src/models/Job.js";
import { runInTransaction } from "../src/utils/transactions.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import { call, createCustomer, createWorker, seedJob } from "./jobHelpers.js";
import {
  activeApplicationCount,
  applicationBody,
  createWorkers,
  seedApplication,
  storedApplicationCount,
} from "./applicationHelpers.js";

describe("applications under concurrent requests", () => {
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

  const apply = (user) =>
    call("post", `/api/jobs/${job._id}/applications`, user, applicationBody());

  it("supports all-or-nothing transactions on this database", async () => {
    await assert.rejects(
      runInTransaction(async (session) => {
        await Job.updateOne(
          { _id: job._id },
          { $set: { title: "Changed inside a transaction" } },
          { session },
        );
        throw new Error("abort on purpose");
      }),
      /abort on purpose/,
    );
    assert.equal(
      (await Job.findById(job._id)).title,
      "Build a portfolio website",
      "the change must be rolled back",
    );

    const result = await runInTransaction(async (session) => {
      await Job.updateOne(
        { _id: job._id },
        { $set: { title: "Committed title here" } },
        { session },
      );
      return "done";
    });
    assert.equal(result, "done");
    assert.equal((await Job.findById(job._id)).title, "Committed title here");
  });

  it("lets only one of several simultaneous applications from the same worker through", async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => apply(worker)),
    );

    assert.deepEqual(
      responses.map((response) => response.status).sort(),
      [201, 409, 409, 409, 409],
    );
    assert.equal(await Application.countDocuments({ job: job._id }), 1);
    assert.equal(await storedApplicationCount(job._id), 1);
  });

  it("keeps the counter exact when several workers apply at the same time", async () => {
    const workers = await createWorkers(5);

    const responses = await Promise.all(
      workers.map((applicant) => apply(applicant)),
    );

    assert.ok(responses.every((response) => response.status === 201));
    assert.equal(await activeApplicationCount(job._id), 5);
    assert.equal(await storedApplicationCount(job._id), 5);
  });

  it("never adds an application to a job that is being closed at the same moment", async () => {
    const workers = await createWorkers(4);

    const results = await Promise.all([
      ...workers.map((applicant) => apply(applicant)),
      call("post", `/api/jobs/${job._id}/close`, customer),
    ]);

    const applyStatuses = results
      .slice(0, 4)
      .map((response) => response.status);
    assert.ok(
      applyStatuses.every((status) => status === 201 || status === 404),
      `unexpected statuses: ${applyStatuses}`,
    );
    assert.equal(results[4].status, 200);
    assert.equal((await Job.findById(job._id)).status, "cancelled");

    // Whatever the order was, the books balance.
    const succeeded = applyStatuses.filter((status) => status === 201).length;
    assert.equal(await activeApplicationCount(job._id), succeeded);
    assert.equal(await storedApplicationCount(job._id), succeeded);
  });

  it("lets only one of several simultaneous withdrawals through and lowers the counter once", async () => {
    const application = await seedApplication(job, worker);

    const responses = await Promise.all(
      Array.from({ length: 4 }, () =>
        call("post", `/api/applications/${application._id}/withdraw`, worker),
      ),
    );

    assert.deepEqual(
      responses.map((response) => response.status).sort(),
      [200, 409, 409, 409],
    );
    assert.equal(await activeApplicationCount(job._id), 0);
    assert.equal(await storedApplicationCount(job._id), 0);
  });
});
