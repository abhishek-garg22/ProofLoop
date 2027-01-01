import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import Application from "../src/models/Application.js";
import Job from "../src/models/Job.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import { call, createCustomer, createWorker, seedJob } from "./jobHelpers.js";
import { createWorkers, seedApplication } from "./applicationHelpers.js";
import { assertJobConsistency } from "./invitationHelpers.js";

describe("selecting and releasing a worker", () => {
  let customer;
  let otherCustomer;
  let worker;
  let others;
  let job;
  let appRavi;
  let appOne;
  let appTwo;

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    customer = await createCustomer();
    otherCustomer = await createCustomer({
      name: "Olivia Other",
      email: "other@example.com",
    });
    worker = await createWorker();
    others = await createWorkers(3);

    job = await seedJob(customer, { status: "open" });
    appRavi = await seedApplication(job, worker);
    appOne = await seedApplication(job, others[0]);
    appTwo = await seedApplication(job, others[1]);
  });
  after(teardownDatabase);

  const select = (user, id) =>
    call("post", `/api/applications/${id}/select`, user);
  const release = (user, id = job._id) =>
    call("post", `/api/jobs/${id}/release`, user);
  const history = (document) =>
    document.statusHistory.map((entry) => entry.status);

  it("selects an applicant: the job is assigned and the others stay pending", async () => {
    const response = await select(customer, appRavi._id);

    assert.equal(response.status, 200);
    const { job: assigned, application } = response.body;
    assert.equal(assigned.status, "assigned");
    assert.equal(assigned.assignedWorker.id, String(worker._id));
    assert.equal(assigned.assignedWorker.name, "Ravi Kumar");
    assert.deepEqual(history(assigned), ["open", "assigned"]);
    assert.equal(application.status, "selected");
    assert.deepEqual(history(application), ["pending", "selected"]);
    assert.equal(application.statusHistory[1].changedBy, String(customer._id));

    assert.equal((await Application.findById(appOne._id)).status, "pending");
    assert.equal((await Application.findById(appTwo._id)).status, "pending");
    await assertJobConsistency(job._id);

    // Who can see the assigned job now
    assert.equal(
      (await call("get", `/api/jobs/${job._id}`, worker)).status,
      200,
    );
    assert.equal(
      (await call("get", `/api/jobs/${job._id}`, others[0])).status,
      404,
    );
    const browse = await call("get", "/api/jobs", worker);
    assert.ok(!browse.body.jobs.some((item) => item.id === String(job._id)));
  });

  it("enforces roles and ownership, and ignores anything the client sends", async () => {
    assert.equal((await select(worker, appRavi._id)).status, 403);
    assert.equal((await select(undefined, appRavi._id)).status, 401);
    assert.equal((await select(otherCustomer, appRavi._id)).status, 404);
    for (const id of ["not-an-id", "507f1f77bcf86cd799439011"]) {
      assert.equal(
        (await select(customer, id)).status,
        404,
        `application id ${id}`,
      );
    }

    assert.equal((await Job.findById(job._id)).status, "open");
    await assertJobConsistency(job._id);

    // The worker is decided by WHICH application is selected, never by the request body.
    const sneaky = await call(
      "post",
      `/api/applications/${appOne._id}/select`,
      customer,
      {
        workerId: String(worker._id),
        status: "pending",
      },
    );
    assert.equal(sneaky.status, 200);
    assert.equal(sneaky.body.job.assignedWorker.id, String(others[0]._id));
    await assertJobConsistency(job._id);
  });

  it("refuses illegal selections, and a failed step undoes the other (atomicity)", async () => {
    // A withdrawn application cannot be selected. The job step runs FIRST, so this proves
    // that the job change is rolled back when the application step fails.
    const withdrawn = await seedApplication(job, others[2], {
      status: "withdrawn",
    });
    const refused = await select(customer, withdrawn._id);

    assert.equal(refused.status, 409);
    assert.equal(
      refused.body.message,
      "An application that is withdrawn cannot be selected",
    );
    const afterRefusal = await Job.findById(job._id);
    assert.equal(afterRefusal.status, "open");
    assert.equal(afterRefusal.assignedWorker, null);
    assert.equal(afterRefusal.statusHistory.length, 1);
    await assertJobConsistency(job._id);

    // Once a worker is selected, no other application can be selected.
    assert.equal((await select(customer, appRavi._id)).status, 200);
    const second = await select(customer, appOne._id);
    assert.equal(second.status, 409);
    assert.equal(
      second.body.message,
      "A job that is assigned cannot have a worker selected",
    );
    assert.equal((await Application.findById(appOne._id)).status, "pending");

    assert.equal((await select(customer, appRavi._id)).status, 409);
    await assertJobConsistency(job._id);
  });

  it("releases the worker: the application returns to pending with its history intact", async () => {
    await select(customer, appRavi._id);
    const publishedAt = (await Job.findById(job._id)).publishedAt;

    const response = await release(customer);

    assert.equal(response.status, 200);
    const { job: reopened, application } = response.body;
    assert.equal(reopened.status, "open");
    assert.equal(reopened.assignedWorker, null);
    assert.deepEqual(history(reopened), ["open", "assigned", "open"]);
    assert.equal(application.status, "pending");
    assert.deepEqual(history(application), ["pending", "selected", "pending"]);
    assert.equal(application.worker.id, String(worker._id));
    assert.equal(
      (await Job.findById(job._id)).publishedAt.getTime(),
      publishedAt.getTime(),
    );
    await assertJobConsistency(job._id);

    // Everything works again: another applicant can now be selected.
    const again = await select(customer, appOne._id);
    assert.equal(again.status, 200);
    assert.equal(again.body.job.assignedWorker.id, String(others[0]._id));
    await assertJobConsistency(job._id);
  });

  it("only releases assigned jobs, for their owner", async () => {
    const notAssigned = await release(customer);
    assert.equal(notAssigned.status, 409);
    assert.equal(
      notAssigned.body.message,
      "A job that is open cannot be released",
    );

    await select(customer, appRavi._id);

    assert.equal((await release(worker)).status, 403);
    assert.equal((await release(undefined)).status, 401);
    assert.equal((await release(otherCustomer)).status, 404);
    for (const id of ["not-an-id", "507f1f77bcf86cd799439011"]) {
      assert.equal((await release(customer, id)).status, 404, `job id ${id}`);
    }

    // An assigned job cannot be closed or edited either: release comes first.
    const close = await call("post", `/api/jobs/${job._id}/close`, customer);
    assert.equal(close.status, 409);
    assert.equal(close.body.message, "A job that is assigned cannot be closed");

    assert.equal((await Job.findById(job._id)).status, "assigned");
    await assertJobConsistency(job._id);
  });

  it("aborts a release completely when the data is inconsistent", async () => {
    // Assigned, but with no selected application: this should never happen.
    const broken = await seedJob(customer, { status: "assigned" });
    broken.assignedWorker = worker._id;
    await broken.save();

    const response = await release(customer, broken._id);

    assert.equal(response.status, 500);
    const stored = await Job.findById(broken._id);
    assert.equal(
      stored.status,
      "assigned",
      "the job change must have been rolled back",
    );
    assert.equal(String(stored.assignedWorker), String(worker._id));
    assert.equal(stored.statusHistory.length, 1);
  });

  it("lets only one of several simultaneous selections win", async () => {
    const responses = await Promise.all(
      [appRavi, appOne, appTwo].map((application) =>
        select(customer, application._id),
      ),
    );

    assert.deepEqual(
      responses.map((response) => response.status).sort(),
      [200, 409, 409],
    );

    const winner = responses.find((response) => response.status === 200);
    const stored = await Job.findById(job._id);
    assert.equal(stored.status, "assigned");
    assert.equal(
      String(stored.assignedWorker),
      winner.body.application.worker.id,
    );
    await assertJobConsistency(job._id);
  });

  it("handles duplicate select and release requests safely", async () => {
    const selections = await Promise.all(
      Array.from({ length: 4 }, () => select(customer, appRavi._id)),
    );
    assert.deepEqual(
      selections.map((response) => response.status).sort(),
      [200, 409, 409, 409],
    );
    await assertJobConsistency(job._id);

    const releases = await Promise.all(
      Array.from({ length: 4 }, () => release(customer)),
    );
    assert.deepEqual(
      releases.map((response) => response.status).sort(),
      [200, 409, 409, 409],
    );

    const application = await Application.findById(appRavi._id);
    assert.deepEqual(history(application), ["pending", "selected", "pending"]);
    assert.deepEqual(history(await Job.findById(job._id)), [
      "open",
      "assigned",
      "open",
    ]);
    await assertJobConsistency(job._id);
  });

  it("settles a race between selecting and closing: exactly one wins", async () => {
    const results = await Promise.all([
      select(customer, appRavi._id),
      call("post", `/api/jobs/${job._id}/close`, customer),
    ]);

    assert.deepEqual(
      results.map((response) => response.status).sort(),
      [200, 409],
    );
    assert.ok(
      ["assigned", "cancelled"].includes((await Job.findById(job._id)).status),
    );
    await assertJobConsistency(job._id);
  });
});
