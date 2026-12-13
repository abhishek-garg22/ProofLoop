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
  seedJob,
  statusesOf,
} from "./jobHelpers.js";

describe("changing jobs", () => {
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

  describe("PATCH /api/jobs/:id", () => {
    it("lets the owner edit every field of a draft", async () => {
      const job = await seedJob(customer);
      const changes = {
        title: "Build a booking website",
        description:
          "A completely new description that is long enough to pass validation.",
        category: "design",
        skills: ["Figma", "ui/ux"],
        budget: { amount: 750.5, currency: "EUR" },
        deadline: dateInDays(60),
      };

      const response = await call(
        "patch",
        `/api/jobs/${job._id}`,
        customer,
        changes,
      );

      assert.equal(response.status, 200);
      const updated = response.body.job;
      assert.equal(updated.title, changes.title);
      assert.equal(updated.description, changes.description);
      assert.equal(updated.category, "design");
      assert.deepEqual(updated.skills, ["figma", "ui/ux"]);
      assert.deepEqual(updated.budget, { amount: 750.5, currency: "EUR" });
      assert.equal(updated.deadline.slice(0, 10), changes.deadline);
      assert.equal(updated.status, "draft");
      assert.equal(updated.statusHistory.length, 1);
      assert.deepEqual(updated.customer, {
        id: String(customer._id),
        name: "Asha Verma",
      });

      const stored = await Job.findById(job._id);
      assert.equal(stored.title, changes.title);
      assert.equal(stored.budget.amount, 750.5);
    });

    it("changes only the fields that were sent", async () => {
      const job = await seedJob(customer);

      const response = await call("patch", `/api/jobs/${job._id}`, customer, {
        description:
          "Only the description changes, everything else stays as it was.",
      });

      assert.equal(response.status, 200);
      assert.equal(
        response.body.job.description,
        "Only the description changes, everything else stays as it was.",
      );
      assert.equal(response.body.job.title, "Build a portfolio website");
      assert.deepEqual(response.body.job.budget, {
        amount: 500,
        currency: "USD",
      });
      assert.deepEqual(response.body.job.skills, ["react", "tailwind css"]);
    });

    it("limits what can be edited once a job is open", async () => {
      const job = await seedJob(customer, { status: "open" });
      const patch = (body) =>
        call("patch", `/api/jobs/${job._id}`, customer, body);

      const allowed = await patch({
        description: "An updated description that is long enough to be valid.",
        skills: ["vue"],
        deadline: dateInDays(45),
      });
      assert.equal(allowed.status, 200);
      assert.deepEqual(allowed.body.job.skills, ["vue"]);

      const lockedChanges = [
        { title: "A different title here" },
        { category: "design" },
        { budget: { amount: 1, currency: "USD" } },
      ];
      for (const change of lockedChanges) {
        const response = await patch(change);

        assert.equal(response.status, 409);
        assert.equal(
          response.body.message,
          "Some fields cannot be changed while the job is open",
        );
        assert.ok(response.body.errors[Object.keys(change)[0]]);
      }

      // A request mixing allowed and locked fields is rejected as a whole.
      const mixed = await patch({
        description: "Another valid description for this open job.",
        title: "A different title here",
      });
      assert.equal(mixed.status, 409);

      const stored = await Job.findById(job._id);
      assert.equal(stored.title, "Build a portfolio website");
      assert.equal(
        stored.description,
        "An updated description that is long enough to be valid.",
      );
    });

    it("does not edit jobs that are in progress, completed or cancelled", async () => {
      for (const status of ["in_progress", "completed", "cancelled"]) {
        const job = await seedJob(customer, { status });

        const response = await call("patch", `/api/jobs/${job._id}`, customer, {
          description: "A perfectly valid new description for this job.",
        });

        assert.equal(response.status, 409, `editing a ${status} job`);
        assert.equal(
          response.body.message,
          `A job that is ${status.replace("_", " ")} cannot be edited`,
        );
        assert.equal(
          (await Job.findById(job._id)).title,
          "Build a portfolio website",
        );
      }
    });

    it("validates edits and ignores server-controlled fields", async () => {
      const job = await seedJob(customer);
      const patch = (body) =>
        call("patch", `/api/jobs/${job._id}`, customer, body);

      const invalid = await patch({ title: "x" });
      assert.equal(invalid.status, 400);
      assert.ok(invalid.body.errors.title);

      const empty = await patch({});
      assert.equal(empty.status, 400);
      assert.equal(empty.body.message, "Provide at least one field to update");

      const onlyUnknown = await patch({
        status: "completed",
        customer: String(otherCustomer._id),
      });
      assert.equal(onlyUnknown.status, 400);
      assert.equal(
        onlyUnknown.body.message,
        "Provide at least one field to update",
      );

      const mixed = await patch({
        title: "A valid new title",
        status: "completed",
        customer: String(otherCustomer._id),
      });
      assert.equal(mixed.status, 200);
      assert.equal(mixed.body.job.title, "A valid new title");
      assert.equal(mixed.body.job.status, "draft");
      assert.equal(mixed.body.job.customer.id, String(customer._id));
    });

    it("rejects moving the deadline into the past", async () => {
      const job = await seedJob(customer, { status: "open" });
      const before = (await Job.findById(job._id)).deadline.toISOString();

      const response = await call("patch", `/api/jobs/${job._id}`, customer, {
        deadline: dateInDays(-1),
      });

      assert.equal(response.status, 400);
      assert.ok(response.body.errors.deadline);
      assert.equal(
        (await Job.findById(job._id)).deadline.toISOString(),
        before,
      );
    });
  });

  describe("POST /api/jobs/:id/publish", () => {
    it("publishes a draft and records the change", async () => {
      const job = await seedJob(customer);

      const response = await call(
        "post",
        `/api/jobs/${job._id}/publish`,
        customer,
      );

      assert.equal(response.status, 200);
      assert.equal(response.body.job.status, "open");
      assert.ok(response.body.job.publishedAt);
      assert.deepEqual(
        response.body.job.statusHistory.map((entry) => entry.status),
        ["draft", "open"],
      );
      assert.equal(
        response.body.job.statusHistory[1].changedBy,
        String(customer._id),
      );

      // Workers can now see it, both in the list and by id.
      const list = await call("get", "/api/jobs", worker);
      assert.deepEqual(
        list.body.jobs.map((item) => item.id),
        [String(job._id)],
      );
      assert.equal(
        (await call("get", `/api/jobs/${job._id}`, worker)).status,
        200,
      );
    });

    it("refuses to publish the same job twice", async () => {
      const job = await seedJob(customer);

      const first = await call(
        "post",
        `/api/jobs/${job._id}/publish`,
        customer,
      );
      const second = await call(
        "post",
        `/api/jobs/${job._id}/publish`,
        customer,
      );

      assert.equal(first.status, 200);
      assert.equal(second.status, 409);
      assert.equal(
        second.body.message,
        "A job that is open cannot be published",
      );
      assert.deepEqual(statusesOf(await Job.findById(job._id)), [
        "draft",
        "open",
      ]);
    });

    it("needs a future deadline to publish", async () => {
      const job = await seedJob(customer);
      await Job.collection.updateOne(
        { _id: job._id },
        { $set: { deadline: new Date("2020-01-01T00:00:00.000Z") } },
      );

      const response = await call(
        "post",
        `/api/jobs/${job._id}/publish`,
        customer,
      );

      assert.equal(response.status, 400);
      assert.ok(response.body.errors.deadline);
      assert.equal((await Job.findById(job._id)).status, "draft");
    });

    it("cannot publish jobs that are not drafts", async () => {
      for (const status of ["open", "in_progress", "completed", "cancelled"]) {
        const job = await seedJob(customer, { status });

        const response = await call(
          "post",
          `/api/jobs/${job._id}/publish`,
          customer,
        );

        assert.equal(response.status, 409, `publishing a ${status} job`);
        assert.equal(
          response.body.message,
          `A job that is ${status.replace("_", " ")} cannot be published`,
        );
        assert.equal((await Job.findById(job._id)).status, status);
      }
    });

    it("lets only one of several simultaneous publish requests win", async () => {
      const job = await seedJob(customer);

      const responses = await Promise.all(
        Array.from({ length: 6 }, () =>
          call("post", `/api/jobs/${job._id}/publish`, customer),
        ),
      );

      const statuses = responses.map((response) => response.status).sort();
      assert.deepEqual(statuses, [200, 409, 409, 409, 409, 409]);

      const stored = await Job.findById(job._id);
      assert.equal(stored.status, "open");
      assert.deepEqual(statusesOf(stored), ["draft", "open"]);
    });
  });

  describe("POST /api/jobs/:id/close", () => {
    it("closes an open job and hides it from workers", async () => {
      const created = await call("post", "/api/jobs", customer, jobBody());
      const id = created.body.job.id;
      assert.equal(
        (await call("post", `/api/jobs/${id}/publish`, customer)).status,
        200,
      );

      const response = await call("post", `/api/jobs/${id}/close`, customer);

      assert.equal(response.status, 200);
      assert.equal(response.body.job.status, "cancelled");
      assert.deepEqual(
        response.body.job.statusHistory.map((entry) => entry.status),
        ["draft", "open", "cancelled"],
      );

      assert.equal((await call("get", `/api/jobs/${id}`, worker)).status, 404);
      const list = await call("get", "/api/jobs", worker);
      assert.ok(!list.body.jobs.some((job) => job.id === id));

      // The owner still sees it.
      assert.equal(
        (await call("get", `/api/jobs/${id}`, customer)).body.job.status,
        "cancelled",
      );
    });

    it("discards a draft by closing it", async () => {
      const job = await seedJob(customer);

      const response = await call(
        "post",
        `/api/jobs/${job._id}/close`,
        customer,
      );

      assert.equal(response.status, 200);
      assert.equal(response.body.job.status, "cancelled");
      assert.deepEqual(statusesOf(await Job.findById(job._id)), [
        "draft",
        "cancelled",
      ]);
    });

    it("cannot close jobs that are closed, in progress or completed", async () => {
      for (const status of ["cancelled", "in_progress", "completed"]) {
        const job = await seedJob(customer, { status });

        const response = await call(
          "post",
          `/api/jobs/${job._id}/close`,
          customer,
        );

        assert.equal(response.status, 409, `closing a ${status} job`);
        assert.equal(
          response.body.message,
          `A job that is ${status.replace("_", " ")} cannot be closed`,
        );
        assert.equal((await Job.findById(job._id)).status, status);
      }
    });

    it("lets only one of several simultaneous close requests win", async () => {
      const job = await seedJob(customer, { status: "open" });

      const responses = await Promise.all(
        Array.from({ length: 5 }, () =>
          call("post", `/api/jobs/${job._id}/close`, customer),
        ),
      );

      const statuses = responses.map((response) => response.status).sort();
      assert.deepEqual(statuses, [200, 409, 409, 409, 409]);

      const stored = await Job.findById(job._id);
      assert.equal(stored.status, "cancelled");
      assert.deepEqual(statusesOf(stored), ["open", "cancelled"]);
    });
  });
});
