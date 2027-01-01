import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import { call, createCustomer, createWorker, seedJob } from "./jobHelpers.js";
import { createWorkers } from "./applicationHelpers.js";
import { seedInvitation } from "./invitationHelpers.js";

describe("filtering my invitations by job", () => {
  let customer;
  let worker;
  let other;

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    customer = await createCustomer();
    worker = await createWorker();
    [other] = await createWorkers(1);
  });
  after(teardownDatabase);

  it("returns only my invitation for that job, and validates the id", async () => {
    const jobOne = await seedJob(customer, { status: "open" });
    const jobTwo = await seedJob(customer, { status: "open" });
    const mine = await seedInvitation(jobOne, worker);
    await seedInvitation(jobTwo, worker);
    await seedInvitation(jobOne, other); // someone else's invitation to the same job

    const filtered = await call(
      "get",
      `/api/invitations/mine?job=${jobOne._id}`,
      worker,
    );
    assert.equal(filtered.status, 200);
    assert.deepEqual(
      filtered.body.invitations.map((item) => item.id),
      [String(mine._id)],
    );

    const withStatus = await call(
      "get",
      `/api/invitations/mine?job=${jobOne._id}&status=declined`,
      worker,
    );
    assert.deepEqual(withStatus.body.invitations, []);

    const invalid = await call("get", "/api/invitations/mine?job=abc", worker);
    assert.equal(invalid.status, 400);
    assert.ok(invalid.body.errors.job);
  });
});
