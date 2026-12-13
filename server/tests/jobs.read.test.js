import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import { call, createCustomer, createWorker, seedJob } from "./jobHelpers.js";

describe("reading jobs", () => {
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

  describe("GET /api/jobs (workers browsing open jobs)", () => {
    it("lists only open jobs, newest published first", async () => {
      const older = await seedJob(customer, {
        status: "open",
        title: "Older open job here",
        publishedAt: new Date("2026-01-01T00:00:00Z"),
      });
      const newer = await seedJob(otherCustomer, {
        status: "open",
        title: "Newer open job here",
        publishedAt: new Date("2026-02-01T00:00:00Z"),
      });
      for (const status of ["draft", "in_progress", "completed", "cancelled"]) {
        await seedJob(customer, { status });
      }

      const response = await call("get", "/api/jobs", worker);

      assert.equal(response.status, 200);
      assert.deepEqual(
        response.body.jobs.map((job) => job.id),
        [String(newer._id), String(older._id)],
      );
      assert.equal(response.body.pagination.total, 2);
    });

    it("shows safe public data only", async () => {
      await seedJob(customer, { status: "open" });

      const response = await call("get", "/api/jobs", worker);
      const [job] = response.body.jobs;

      assert.equal(job.statusHistory, undefined);
      assert.deepEqual(job.customer, {
        id: String(customer._id),
        name: "Asha Verma",
      });
      assert.equal(job.status, "open");
      assert.ok(job.publishedAt);
      assert.ok(
        !JSON.stringify(response.body).includes("@example.com"),
        "an email address leaked",
      );
    });

    it("paginates consistently across pages", async () => {
      for (let index = 0; index < 25; index += 1) {
        await seedJob(customer, {
          status: "open",
          title: `Open job number ${index + 1}`,
          publishedAt: new Date(Date.UTC(2026, 0, 1, 0, index)),
        });
      }

      const page1 = await call("get", "/api/jobs?page=1", worker);
      assert.equal(page1.status, 200);
      assert.equal(page1.body.jobs.length, 10);
      assert.equal(page1.body.jobs[0].title, "Open job number 25");
      assert.deepEqual(page1.body.pagination, {
        page: 1,
        limit: 10,
        total: 25,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: false,
      });

      const page2 = await call("get", "/api/jobs?page=2", worker);
      const page3 = await call("get", "/api/jobs?page=3", worker);
      assert.equal(page2.body.jobs.length, 10);
      assert.equal(page3.body.jobs.length, 5);
      assert.equal(page3.body.pagination.hasNextPage, false);
      assert.equal(page3.body.pagination.hasPreviousPage, true);

      const everyId = [
        ...page1.body.jobs,
        ...page2.body.jobs,
        ...page3.body.jobs,
      ].map((job) => job.id);
      assert.equal(
        new Set(everyId).size,
        25,
        "no job may appear twice or be skipped",
      );

      const beyond = await call("get", "/api/jobs?page=4", worker);
      assert.equal(beyond.status, 200);
      assert.equal(beyond.body.jobs.length, 0);
      assert.equal(beyond.body.pagination.page, 4);

      const small = await call("get", "/api/jobs?limit=5&page=5", worker);
      assert.equal(small.body.jobs.length, 5);
      assert.equal(small.body.pagination.totalPages, 5);
    });

    it("rejects invalid pagination parameters with 400", async () => {
      const queries = [
        ["?page=0", "page"],
        ["?page=abc", "page"],
        ["?limit=0", "limit"],
        ["?limit=51", "limit"],
        ["?page=1&page=2", "page"],
      ];

      for (const [query, field] of queries) {
        const response = await call("get", `/api/jobs${query}`, worker);

        assert.equal(response.status, 400, `expected 400 for ${query}`);
        assert.ok(
          response.body.errors[field],
          `expected an error for ${field}`,
        );
      }
    });
  });

  describe("GET /api/jobs/mine (a customer's own jobs)", () => {
    it("returns only the customer's own jobs, in every status, most recently updated first", async () => {
      const created = [];
      for (const status of ["draft", "open", "in_progress", "cancelled"]) {
        created.push(await seedJob(customer, { status }));
      }
      const foreign = await seedJob(otherCustomer, { status: "open" });

      const response = await call("get", "/api/jobs/mine", customer);

      assert.equal(response.status, 200);
      const ids = response.body.jobs.map((job) => job.id);
      assert.deepEqual(ids, created.map((job) => String(job._id)).reverse());
      assert.ok(!ids.includes(String(foreign._id)));
      assert.deepEqual(response.body.jobs.map((job) => job.status).sort(), [
        "cancelled",
        "draft",
        "in_progress",
        "open",
      ]);
      assert.equal(response.body.pagination.total, 4);
    });

    it("filters by status and rejects unknown statuses", async () => {
      await seedJob(customer, { status: "draft" });
      await seedJob(customer, { status: "open" });
      await seedJob(customer, { status: "open" });

      const open = await call("get", "/api/jobs/mine?status=open", customer);
      assert.equal(open.status, 200);
      assert.equal(open.body.jobs.length, 2);
      assert.ok(open.body.jobs.every((job) => job.status === "open"));

      const none = await call(
        "get",
        "/api/jobs/mine?status=completed",
        customer,
      );
      assert.equal(none.body.jobs.length, 0);
      assert.equal(none.body.pagination.total, 0);

      const invalid = await call(
        "get",
        "/api/jobs/mine?status=archived",
        customer,
      );
      assert.equal(invalid.status, 400);
      assert.ok(invalid.body.errors.status);
    });

    it("paginates and reports totals", async () => {
      for (let index = 0; index < 5; index += 1) {
        await seedJob(customer, {
          status: "draft",
          title: `Draft job number ${index + 1}`,
        });
      }

      const response = await call(
        "get",
        "/api/jobs/mine?limit=2&page=3",
        customer,
      );

      assert.equal(response.status, 200);
      assert.equal(response.body.jobs.length, 1);
      assert.deepEqual(response.body.pagination, {
        page: 3,
        limit: 2,
        total: 5,
        totalPages: 3,
        hasNextPage: false,
        hasPreviousPage: true,
      });
    });
  });

  describe("GET /api/jobs/:id", () => {
    it("shows the owner a job of any status together with its history", async () => {
      for (const status of ["draft", "cancelled"]) {
        const job = await seedJob(customer, { status });
        const response = await call("get", `/api/jobs/${job._id}`, customer);

        assert.equal(response.status, 200, `owner viewing a ${status} job`);
        assert.equal(response.body.job.status, status);
        assert.equal(response.body.job.statusHistory.length, 1);
        assert.equal(response.body.job.statusHistory[0].status, status);
        assert.deepEqual(response.body.job.customer, {
          id: String(customer._id),
          name: "Asha Verma",
        });
      }
    });

    it("shows a worker the public view of an open job", async () => {
      const job = await seedJob(customer, { status: "open" });

      const response = await call("get", `/api/jobs/${job._id}`, worker);

      assert.equal(response.status, 200);
      assert.equal(response.body.job.id, String(job._id));
      assert.equal(response.body.job.statusHistory, undefined);
      assert.deepEqual(response.body.job.customer, {
        id: String(customer._id),
        name: "Asha Verma",
      });
      assert.ok(
        !JSON.stringify(response.body).includes("@example.com"),
        "an email address leaked",
      );
    });
  });
});
