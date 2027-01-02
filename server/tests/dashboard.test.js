import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import Invitation from "../src/models/Invitation.js";
import Job from "../src/models/Job.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import { call, createCustomer, createWorker, seedJob } from "./jobHelpers.js";
import { createWorkers, seedApplication } from "./applicationHelpers.js";

const ZERO_COUNTS = {
  draft: 0,
  open: 0,
  assigned: 0,
  in_progress: 0,
  completed: 0,
  cancelled: 0,
  total: 0,
};

const setCounters = (job, applicationCount, pendingInvitationCount = 0) =>
  Job.updateOne(
    { _id: job._id },
    { $set: { applicationCount, pendingInvitationCount } },
  );

const seedAssigned = async (
  customer,
  worker,
  { status = "assigned", ...overrides } = {},
) => {
  const job = await seedJob(customer, { status, ...overrides });
  await Job.updateOne(
    { _id: job._id },
    { $set: { assignedWorker: worker._id } },
  );
  return job;
};

const assertNoPrivateData = (body) => {
  const text = JSON.stringify(body);

  assert.ok(!text.includes("@example.com"), "an email address leaked");
  assert.ok(!text.includes("+1 555"), "a phone number leaked");
  assert.ok(!/password/i.test(text), "password data leaked");
};

describe("dashboards", () => {
  let customer;
  let otherCustomer;
  let worker;
  let otherWorker;

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    customer = await createCustomer();
    otherCustomer = await createCustomer({
      name: "Olivia Other",
      email: "other@example.com",
    });
    worker = await createWorker();
    [otherWorker] = await createWorkers(1);
  });
  after(teardownDatabase);

  it("keeps each dashboard to its own role and starts at zero", async () => {
    for (const path of ["customer", "worker", "projects"]) {
      assert.equal(
        (await call("get", `/api/dashboard/${path}`)).status,
        401,
        `anonymous ${path}`,
      );
    }

    assert.equal(
      (await call("get", "/api/dashboard/customer", worker)).status,
      403,
    );
    assert.equal(
      (await call("get", "/api/dashboard/worker", customer)).status,
      403,
    );
    assert.equal(
      (await call("get", "/api/dashboard/projects", customer)).status,
      403,
    );

    const asCustomer = await call("get", "/api/dashboard/customer", customer);
    assert.equal(asCustomer.status, 200);
    assert.deepEqual(asCustomer.body, {
      counts: ZERO_COUNTS,
      pendingApplicants: 0,
      pendingInvitations: 0,
      needsAttention: [],
      projects: [],
    });

    const asWorker = await call("get", "/api/dashboard/worker", worker);
    assert.deepEqual(asWorker.body, {
      applications: { pending: 0, selected: 0, withdrawn: 0, rejected: 0 },
      pendingInvitations: 0,
      projects: { assigned: 0, in_progress: 0, completed: 0 },
      activeProjects: [],
    });
  });

  it("counts a customer's own jobs by status and sums only open-job activity", async () => {
    await seedJob(customer, { status: "draft" });
    await setCounters(await seedJob(customer, { status: "open" }), 3, 2);
    await setCounters(await seedJob(customer, { status: "open" }), 1, 0);
    // Not counted as "to review": the job is no longer open.
    await setCounters(await seedAssigned(customer, worker), 4, 1);
    await seedAssigned(customer, otherWorker, { status: "in_progress" });
    await seedJob(customer, { status: "completed" });
    await seedJob(customer, { status: "cancelled" });
    // Another customer's activity must never leak in.
    await setCounters(await seedJob(otherCustomer, { status: "open" }), 9, 9);

    const response = await call("get", "/api/dashboard/customer", customer);

    assert.equal(response.status, 200);
    assert.deepEqual(response.body.counts, {
      draft: 1,
      open: 2,
      assigned: 1,
      in_progress: 1,
      completed: 1,
      cancelled: 1,
      total: 7,
    });
    assert.equal(response.body.pendingApplicants, 4);
    assert.equal(response.body.pendingInvitations, 2);
  });

  it("lists the jobs that need attention and the active projects, without private data", async () => {
    for (let index = 1; index <= 7; index += 1) {
      await setCounters(
        await seedJob(customer, {
          status: "open",
          title: `Open job number ${index}`,
        }),
        index,
      );
    }
    await seedJob(customer, {
      status: "open",
      title: "Open with no applicants",
    });
    await seedAssigned(customer, worker, { title: "Assigned project one" });
    await seedAssigned(customer, otherWorker, {
      status: "in_progress",
      title: "In progress project",
    });
    await seedAssigned(customer, worker, {
      status: "completed",
      title: "Finished project",
    });
    await seedAssigned(otherCustomer, worker, {
      title: "Someone else's project",
    });

    const response = await call("get", "/api/dashboard/customer", customer);

    const { needsAttention, projects } = response.body;
    assert.deepEqual(
      needsAttention.map((job) => job.applicationCount),
      [7, 6, 5, 4, 3],
      "most applicants first, at most five, none without applicants",
    );
    assert.deepEqual(Object.keys(needsAttention[0]).sort(), [
      "applicationCount",
      "id",
      "status",
      "title",
      "updatedAt",
    ]);

    assert.deepEqual(projects.map((project) => project.title).sort(), [
      "Assigned project one",
      "In progress project",
    ]);
    for (const project of projects) {
      assert.deepEqual(Object.keys(project.worker).sort(), ["id", "name"]);
    }
    assertNoPrivateData(response.body);
  });

  it("summarizes a worker's applications, answerable invitations and projects", async () => {
    const open1 = await seedJob(customer, { status: "open" });
    const open2 = await seedJob(customer, { status: "open" });
    const open3 = await seedJob(customer, { status: "open" });
    const withdrawnJob = await seedJob(customer, { status: "open" });
    const selectedJob = await seedAssigned(customer, worker, {
      title: "My assigned project",
    });

    await seedApplication(open1, worker);
    await seedApplication(open2, worker);
    await seedApplication(open1, otherWorker); // someone else's application
    await seedApplication(selectedJob, worker, { status: "selected" });
    await seedApplication(withdrawnJob, worker, { status: "withdrawn" });

    // Only a pending invitation on a job that is still open can be answered.
    const cancelledJob = await seedJob(customer, { status: "cancelled" });
    const declinedJob = await seedJob(customer, { status: "open" });
    const invite = (job, status) =>
      Invitation.create({
        job: job._id,
        worker: worker._id,
        customer: customer._id,
        status,
      });
    await invite(open3, "pending");
    await invite(cancelledJob, "pending");
    await invite(declinedJob, "declined");

    await seedAssigned(customer, worker, {
      status: "in_progress",
      title: "My running project",
    });
    await seedAssigned(customer, worker, {
      status: "completed",
      title: "My finished project",
    });
    await seedAssigned(customer, otherWorker, {
      title: "Another worker's project",
    });

    const response = await call("get", "/api/dashboard/worker", worker);

    assert.equal(response.status, 200);
    assert.deepEqual(response.body.applications, {
      pending: 2,
      selected: 1,
      withdrawn: 1,
      rejected: 0,
    });
    assert.equal(response.body.pendingInvitations, 1);
    assert.deepEqual(response.body.projects, {
      assigned: 1,
      in_progress: 1,
      completed: 1,
    });

    assert.deepEqual(
      response.body.activeProjects.map((project) => project.title).sort(),
      ["My assigned project", "My running project"],
    );
    for (const project of response.body.activeProjects) {
      assert.deepEqual(project.customer, {
        id: String(customer._id),
        name: "Asha Verma",
      });
      assert.equal(project.worker, null);
    }
    assertNoPrivateData(response.body);
  });

  it("lists only the worker's own projects, with filter and pagination", async () => {
    const assigned = await seedAssigned(customer, worker, {
      title: "Project A",
    });
    const running = await seedAssigned(customer, worker, {
      status: "in_progress",
      title: "Project B",
    });
    const finished = await seedAssigned(customer, worker, {
      status: "completed",
      title: "Project C",
    });
    await seedAssigned(customer, otherWorker, { title: "Not mine" });
    const applied = await seedJob(customer, {
      status: "open",
      title: "Only applied",
    });
    await seedApplication(applied, worker);

    const all = await call("get", "/api/dashboard/projects", worker);
    assert.equal(all.status, 200);
    assert.deepEqual(
      all.body.projects.map((project) => project.id).sort(),
      [assigned, running, finished].map((job) => String(job._id)).sort(),
    );
    assert.equal(all.body.pagination.total, 3);
    assertNoPrivateData(all.body);

    const page1 = await call(
      "get",
      "/api/dashboard/projects?limit=2&page=1",
      worker,
    );
    const page2 = await call(
      "get",
      "/api/dashboard/projects?limit=2&page=2",
      worker,
    );
    assert.equal(page1.body.projects.length, 2);
    assert.equal(page2.body.projects.length, 1);
    assert.equal(page1.body.pagination.totalPages, 2);
    const ids = [...page1.body.projects, ...page2.body.projects].map(
      (project) => project.id,
    );
    assert.equal(new Set(ids).size, 3, "no project may repeat or be skipped");

    const completed = await call(
      "get",
      "/api/dashboard/projects?status=completed",
      worker,
    );
    assert.deepEqual(
      completed.body.projects.map((project) => project.title),
      ["Project C"],
    );
  });

  it("rejects invalid filters and pagination on the projects list", async () => {
    for (const query of [
      "?status=open",
      "?status=archived",
      "?status=assigned&status=completed",
      "?page=0",
      "?limit=51",
    ]) {
      const response = await call(
        "get",
        `/api/dashboard/projects${query}`,
        worker,
      );

      assert.equal(response.status, 400, `expected 400 for ${query}`);
    }
  });
});
