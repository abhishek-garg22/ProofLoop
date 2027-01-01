import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import Application from "../src/models/Application.js";
import Job from "../src/models/Job.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import { call, createCustomer, createWorker, seedJob } from "./jobHelpers.js";
import {
  activeApplicationCount,
  createWorkers,
  seedApplication,
  storedApplicationCount,
} from "./applicationHelpers.js";

describe("managing applications", () => {
  let customer;
  let otherCustomer;
  let worker;
  let otherWorkers;

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    customer = await createCustomer();
    otherCustomer = await createCustomer({
      name: "Olivia Other",
      email: "other@example.com",
    });
    worker = await createWorker();
    otherWorkers = await createWorkers(2);
  });
  after(teardownDatabase);

  describe("GET /api/applications/mine", () => {
    it("lists only my applications, with a job summary, and supports filters", async () => {
      const openJob = await seedJob(customer, { status: "open" });
      const assignedJob = await seedJob(customer, { status: "assigned" });
      assignedJob.assignedWorker = worker._id;
      await assignedJob.save();

      const pending = await seedApplication(openJob, worker);
      const selected = await seedApplication(assignedJob, worker, {
        status: "selected",
      });
      await seedApplication(openJob, otherWorkers[0]); // someone else's application

      const response = await call("get", "/api/applications/mine", worker);

      assert.equal(response.status, 200);
      assert.deepEqual(
        response.body.applications.map((application) => application.id),
        [String(selected._id), String(pending._id)], // most recently updated first
      );
      assert.ok(
        response.body.applications.every(
          (application) => application.worker.id === String(worker._id),
        ),
      );
      assert.equal(response.body.pagination.total, 2);

      const [selectedItem, pendingItem] = response.body.applications;
      assert.equal(selectedItem.job.status, "assigned");
      assert.equal(selectedItem.job.assignedToMe, true);
      assert.deepEqual(pendingItem.job.customer, {
        id: String(customer._id),
        name: "Asha Verma",
      });
      assert.equal(pendingItem.job.assignedToMe, false);
      assert.deepEqual(pendingItem.job.budget, {
        amount: 500,
        currency: "USD",
      });
      assert.ok(
        !JSON.stringify(response.body).includes("@example.com"),
        "an email address leaked",
      );

      const byStatus = await call(
        "get",
        "/api/applications/mine?status=pending",
        worker,
      );
      assert.deepEqual(
        byStatus.body.applications.map((item) => item.id),
        [String(pending._id)],
      );

      const byJob = await call(
        "get",
        `/api/applications/mine?job=${assignedJob._id}`,
        worker,
      );
      assert.deepEqual(
        byJob.body.applications.map((item) => item.id),
        [String(selected._id)],
      );

      assert.equal(
        (await call("get", "/api/applications/mine?status=archived", worker))
          .status,
        400,
      );
      assert.equal(
        (await call("get", "/api/applications/mine?job=abc", worker)).status,
        400,
      );
      assert.equal(
        (await call("get", "/api/applications/mine", customer)).status,
        403,
      );
      assert.equal((await call("get", "/api/applications/mine")).status, 401);
    });
  });

  describe("POST /api/applications/:id/withdraw", () => {
    it("withdraws a pending application, keeps the history and lowers the counter", async () => {
      const job = await seedJob(customer, { status: "open" });
      const application = await seedApplication(job, worker);

      const first = await call(
        "post",
        `/api/applications/${application._id}/withdraw`,
        worker,
      );

      assert.equal(first.status, 200);
      assert.equal(first.body.application.status, "withdrawn");
      assert.deepEqual(
        first.body.application.statusHistory.map((entry) => entry.status),
        ["pending", "withdrawn"],
      );
      assert.equal(await storedApplicationCount(job._id), 0);

      const second = await call(
        "post",
        `/api/applications/${application._id}/withdraw`,
        worker,
      );
      assert.equal(second.status, 409);
      assert.equal(
        second.body.message,
        "An application that is withdrawn cannot be withdrawn",
      );
      assert.equal(await storedApplicationCount(job._id), 0);
    });

    it("refuses selected applications, other people's applications and the wrong roles", async () => {
      const job = await seedJob(customer, { status: "open" });
      const mine = await seedApplication(job, worker, { status: "selected" });
      const theirs = await seedApplication(job, otherWorkers[0]);

      const selected = await call(
        "post",
        `/api/applications/${mine._id}/withdraw`,
        worker,
      );
      assert.equal(selected.status, 409);
      assert.equal(
        selected.body.message,
        "An application that is selected cannot be withdrawn",
      );
      assert.equal((await Application.findById(mine._id)).status, "selected");

      assert.equal(
        (await call("post", `/api/applications/${theirs._id}/withdraw`, worker))
          .status,
        404,
      );
      assert.equal((await Application.findById(theirs._id)).status, "pending");

      assert.equal(
        (
          await call(
            "post",
            `/api/applications/${theirs._id}/withdraw`,
            customer,
          )
        ).status,
        403,
      );
      assert.equal(
        (await call("post", `/api/applications/${theirs._id}/withdraw`)).status,
        401,
      );

      for (const id of ["not-an-id", "507f1f77bcf86cd799439011"]) {
        assert.equal(
          (await call("post", `/api/applications/${id}/withdraw`, worker))
            .status,
          404,
        );
      }

      assert.equal(
        await storedApplicationCount(job._id),
        await activeApplicationCount(job._id),
      );
    });

    it("still works after the job was closed, and never lets the counter go below zero", async () => {
      const job = await seedJob(customer, { status: "cancelled" });
      const application = await seedApplication(job, worker);
      await Job.updateOne({ _id: job._id }, { $set: { applicationCount: 0 } }); // counter already at zero

      const response = await call(
        "post",
        `/api/applications/${application._id}/withdraw`,
        worker,
      );

      assert.equal(response.status, 200);
      assert.equal(await storedApplicationCount(job._id), 0);
    });
  });

  describe("GET /api/jobs/:jobId/applications (the owner's applicants)", () => {
    it("shows applicants with public facts only, newest first, with filters and paging", async () => {
      const job = await seedJob(customer, { status: "open" });
      const first = await seedApplication(job, worker);
      const second = await seedApplication(job, otherWorkers[0], {
        status: "withdrawn",
      });
      const third = await seedApplication(job, otherWorkers[1], {
        status: "selected",
      });

      const response = await call(
        "get",
        `/api/jobs/${job._id}/applications`,
        customer,
      );

      assert.equal(response.status, 200);
      assert.deepEqual(
        response.body.applications.map((item) => item.id),
        [String(third._id), String(second._id), String(first._id)],
      );

      const [item] = response.body.applications;
      assert.deepEqual(item.worker, {
        id: String(otherWorkers[1]._id),
        name: "Worker 2",
        profession: "Profession 2",
        city: "Sample City",
        experienceYears: 2,
      });
      assert.equal(item.message.length > 0, true);

      const text = JSON.stringify(response.body);
      assert.ok(!text.includes("@example.com"), "an email address leaked");
      assert.ok(!text.includes("+1 555"), "a phone number leaked");

      const pendingOnly = await call(
        "get",
        `/api/jobs/${job._id}/applications?status=pending`,
        customer,
      );
      assert.deepEqual(
        pendingOnly.body.applications.map((entry) => entry.id),
        [String(first._id)],
      );

      const paged = await call(
        "get",
        `/api/jobs/${job._id}/applications?limit=2&page=2`,
        customer,
      );
      assert.equal(paged.body.applications.length, 1);
      assert.equal(paged.body.pagination.total, 3);
      assert.equal(paged.body.pagination.hasNextPage, false);
    });

    it("is private to the job's owner", async () => {
      const job = await seedJob(customer, { status: "open" });
      const empty = await call(
        "get",
        `/api/jobs/${job._id}/applications`,
        customer,
      );
      assert.equal(empty.status, 200);
      assert.deepEqual(empty.body.applications, []);
      assert.equal(empty.body.pagination.total, 0);

      assert.equal(
        (await call("get", `/api/jobs/${job._id}/applications`, otherCustomer))
          .status,
        404,
      );
      assert.equal(
        (await call("get", `/api/jobs/${job._id}/applications`, worker)).status,
        403,
      );
      assert.equal(
        (await call("get", `/api/jobs/${job._id}/applications`)).status,
        401,
      );

      for (const id of ["not-an-id", "507f1f77bcf86cd799439011"]) {
        assert.equal(
          (await call("get", `/api/jobs/${id}/applications`, customer)).status,
          404,
        );
      }
    });
  });
});
