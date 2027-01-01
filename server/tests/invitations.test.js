import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import Application from "../src/models/Application.js";
import Invitation from "../src/models/Invitation.js";
import Job from "../src/models/Job.js";
import { DEFAULT_ACCEPT_MESSAGE } from "../src/utils/invitationConstants.js";
import { validateApplication } from "../src/validators/applicationValidators.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import { call, createCustomer, createWorker, seedJob } from "./jobHelpers.js";
import {
  applicationBody,
  createWorkers,
  seedApplication,
} from "./applicationHelpers.js";
import { assertJobConsistency, seedInvitation } from "./invitationHelpers.js";

describe("invitations", () => {
  let customer;
  let otherCustomer;
  let worker;
  let workers;
  let job;

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    customer = await createCustomer();
    otherCustomer = await createCustomer({
      name: "Olivia Other",
      email: "other@example.com",
    });
    worker = await createWorker();
    workers = await createWorkers(12);
    job = await seedJob(customer, { status: "open" });
  });
  after(teardownDatabase);

  const invite = (user, workerId, extra = {}, jobId = job._id) =>
    call("post", `/api/jobs/${jobId}/invitations`, user, {
      workerId: String(workerId),
      ...extra,
    });
  const respond = (action, user, id, body) =>
    call("post", `/api/invitations/${id}/${action}`, user, body);
  const storedJob = (id = job._id) => Job.findById(id);
  const history = (document) =>
    document.statusHistory.map((entry) => entry.status);

  describe("sending", () => {
    it("invites a worker, cleans the message and ignores fields the client must not control", async () => {
      const response = await invite(customer, workers[0]._id, {
        message: "  We would love to work with you on this.  ",
        status: "accepted",
        customer: String(otherCustomer._id),
        job: "507f1f77bcf86cd799439011",
      });

      assert.equal(response.status, 201);
      const { invitation } = response.body;
      assert.equal(invitation.status, "pending");
      assert.equal(
        invitation.message,
        "We would love to work with you on this.",
      );
      assert.equal(invitation.customer, String(customer._id));
      assert.equal(invitation.job, String(job._id));
      assert.deepEqual(invitation.worker, {
        id: String(workers[0]._id),
        name: "Worker 1",
        profession: "Profession 1",
        city: "Sample City",
        experienceYears: 1,
      });
      assert.deepEqual(history(invitation), ["pending"]);
      assert.equal(invitation.statusHistory[0].changedBy, String(customer._id));

      const text = JSON.stringify(response.body);
      assert.ok(!text.includes("@example.com"), "an email address leaked");
      assert.ok(!text.includes("+1 555"), "a phone number leaked");

      assert.equal((await storedJob()).pendingInvitationCount, 1);
      await assertJobConsistency(job._id);
    });

    it("validates the input and rejects unknown workers", async () => {
      const bad = [
        [{}, "workerId"],
        [{ workerId: "abc" }, "workerId"],
        [{ workerId: { $gt: "" } }, "workerId"],
        [
          { workerId: String(workers[0]._id), message: "x".repeat(501) },
          "message",
        ],
        [{ workerId: String(workers[0]._id), message: { $gt: "" } }, "message"],
      ];

      for (const [body, field] of bad) {
        const response = await call(
          "post",
          `/api/jobs/${job._id}/invitations`,
          customer,
          body,
        );

        assert.equal(
          response.status,
          400,
          `expected 400 for ${JSON.stringify(body)}`,
        );
        assert.ok(
          response.body.errors[field],
          `expected an error for ${field}`,
        );
      }

      assert.equal(
        (await invite(customer, customer._id)).status,
        404,
        "a customer cannot be invited",
      );
      assert.equal(
        (await invite(customer, "507f1f77bcf86cd799439011")).status,
        404,
      );

      assert.equal(await Invitation.countDocuments(), 0);
      assert.equal((await storedJob()).pendingInvitationCount, 0);
    });

    it("applies the rules: open jobs only, no duplicates, no workers who already applied", async () => {
      for (const status of [
        "draft",
        "assigned",
        "in_progress",
        "completed",
        "cancelled",
      ]) {
        const other = await seedJob(customer, { status });
        const response = await invite(customer, workers[0]._id, {}, other._id);

        assert.equal(response.status, 409, `inviting to a ${status} job`);
        assert.equal(
          response.body.message,
          `A job that is ${status.replace("_", " ")} cannot receive invitations`,
        );
        assert.equal((await storedJob(other._id)).pendingInvitationCount, 0);
      }

      assert.equal((await invite(customer, workers[0]._id)).status, 201);
      const duplicate = await invite(customer, workers[0]._id);
      assert.equal(duplicate.status, 409);
      assert.equal(
        duplicate.body.message,
        "This worker has already been invited to this job",
      );

      await seedApplication(job, workers[1]); // already applied: cannot be invited
      const applied = await invite(customer, workers[1]._id);
      assert.equal(applied.status, 409);
      assert.equal(
        applied.body.message,
        "This worker has already applied to this job",
      );

      await seedApplication(job, workers[2], { status: "withdrawn" }); // withdrew: may be invited
      assert.equal((await invite(customer, workers[2]._id)).status, 201);

      assert.equal(await Invitation.countDocuments({ job: job._id }), 2);
      await assertJobConsistency(job._id); // the refused duplicate left no trace
    });

    it("enforces roles and ownership", async () => {
      assert.equal((await invite(worker, workers[0]._id)).status, 403);
      assert.equal((await invite(undefined, workers[0]._id)).status, 401);
      assert.equal((await invite(otherCustomer, workers[0]._id)).status, 404);
      assert.equal(
        (await invite(customer, workers[0]._id, {}, "not-an-id")).status,
        404,
      );
      assert.equal(
        (await invite(customer, workers[0]._id, {}, "507f1f77bcf86cd799439011"))
          .status,
        404,
      );

      assert.equal(await Invitation.countDocuments(), 0);
    });

    it("allows at most 10 pending invitations per job", async () => {
      const ids = [];
      for (const invited of workers.slice(0, 10)) {
        const response = await invite(customer, invited._id);

        assert.equal(response.status, 201);
        ids.push(response.body.invitation.id);
      }

      const refused = await invite(customer, workers[10]._id);
      assert.equal(refused.status, 409);
      assert.equal(
        refused.body.message,
        "You can have at most 10 pending invitations for a job",
      );

      // Cancelling one frees a place.
      assert.equal((await respond("cancel", customer, ids[0])).status, 200);
      assert.equal((await invite(customer, workers[10]._id)).status, 201);

      assert.equal((await storedJob()).pendingInvitationCount, 10);
      await assertJobConsistency(job._id);
    });

    it("never exceeds the limit when many invitations arrive at once", async () => {
      const responses = await Promise.all(
        workers.map((invited) => invite(customer, invited._id)),
      );
      const statuses = responses.map((response) => response.status);

      assert.equal(statuses.filter((status) => status === 201).length, 10);
      assert.equal(statuses.filter((status) => status === 409).length, 2);
      assert.equal(
        await Invitation.countDocuments({ job: job._id, status: "pending" }),
        10,
      );
      await assertJobConsistency(job._id);

      // The same worker invited several times at once: only one invitation exists.
      const second = await seedJob(customer, { status: "open" });
      const repeated = await Promise.all(
        Array.from({ length: 5 }, () =>
          invite(customer, worker._id, {}, second._id),
        ),
      );
      assert.deepEqual(
        repeated.map((response) => response.status).sort(),
        [201, 409, 409, 409, 409],
      );
      await assertJobConsistency(second._id);
    });
  });

  describe("listing", () => {
    it("lets the owner list sent invitations, with filters, and nobody else", async () => {
      const pending = await seedInvitation(job, workers[0], {
        message: "Hello there",
      });
      const declined = await seedInvitation(job, workers[1], {
        status: "declined",
      });
      const cancelled = await seedInvitation(job, workers[2], {
        status: "cancelled",
      });

      const all = await call(
        "get",
        `/api/jobs/${job._id}/invitations`,
        customer,
      );

      assert.equal(all.status, 200);
      assert.deepEqual(
        all.body.invitations.map((item) => item.id),
        [String(cancelled._id), String(declined._id), String(pending._id)],
      );
      assert.equal(all.body.invitations[2].worker.name, "Worker 1");
      assert.equal(all.body.pagination.total, 3);
      const text = JSON.stringify(all.body);
      assert.ok(
        !text.includes("@example.com") && !text.includes("+1 555"),
        "contact details leaked",
      );

      const onlyPending = await call(
        "get",
        `/api/jobs/${job._id}/invitations?status=pending`,
        customer,
      );
      assert.deepEqual(
        onlyPending.body.invitations.map((item) => item.id),
        [String(pending._id)],
      );

      const paged = await call(
        "get",
        `/api/jobs/${job._id}/invitations?limit=2&page=2`,
        customer,
      );
      assert.equal(paged.body.invitations.length, 1);

      assert.equal(
        (
          await call(
            "get",
            `/api/jobs/${job._id}/invitations?status=archived`,
            customer,
          )
        ).status,
        400,
      );
      assert.equal(
        (await call("get", `/api/jobs/${job._id}/invitations`, otherCustomer))
          .status,
        404,
      );
      assert.equal(
        (await call("get", `/api/jobs/${job._id}/invitations`, worker)).status,
        403,
      );
      assert.equal(
        (await call("get", `/api/jobs/${job._id}/invitations`)).status,
        401,
      );
    });

    it("lets a worker list only their own invitations, with a job summary", async () => {
      const mine = await seedInvitation(job, worker);
      await seedInvitation(job, workers[0]); // someone else's
      const closedJob = await seedJob(otherCustomer, { status: "cancelled" });
      const mineClosed = await seedInvitation(closedJob, worker, {
        status: "declined",
      });

      const response = await call("get", "/api/invitations/mine", worker);

      assert.equal(response.status, 200);
      assert.deepEqual(
        response.body.invitations.map((item) => item.id),
        [String(mineClosed._id), String(mine._id)],
      );

      const [closedItem, openItem] = response.body.invitations;
      assert.equal(openItem.job.title, "Build a portfolio website");
      assert.equal(openItem.job.status, "open");
      assert.deepEqual(openItem.job.customer, {
        id: String(customer._id),
        name: "Asha Verma",
      });
      assert.equal(closedItem.job.status, "cancelled");
      assert.equal(closedItem.job.customer.name, "Olivia Other");
      assert.ok(
        !JSON.stringify(response.body).includes("@example.com"),
        "an email address leaked",
      );

      const pendingOnly = await call(
        "get",
        "/api/invitations/mine?status=pending",
        worker,
      );
      assert.deepEqual(
        pendingOnly.body.invitations.map((item) => item.id),
        [String(mine._id)],
      );

      assert.equal(
        (await call("get", "/api/invitations/mine?status=archived", worker))
          .status,
        400,
      );
      assert.equal(
        (await call("get", "/api/invitations/mine", customer)).status,
        403,
      );
      assert.equal((await call("get", "/api/invitations/mine")).status, 401);
    });
  });

  describe("responding", () => {
    it("accepting creates an application, with the default message when none is given", async () => {
      const invitation = await seedInvitation(job, worker);

      const response = await respond("accept", worker, invitation._id); // no body at all

      assert.equal(response.status, 200);
      assert.equal(response.body.invitation.status, "accepted");
      assert.deepEqual(history(response.body.invitation), [
        "pending",
        "accepted",
      ]);
      assert.equal(
        response.body.invitation.statusHistory[1].changedBy,
        String(worker._id),
      );

      const { application } = response.body;
      assert.equal(application.status, "pending");
      assert.equal(application.source, "invitation");
      assert.equal(application.message, DEFAULT_ACCEPT_MESSAGE);
      assert.equal(application.proposedAmount, null);
      assert.deepEqual(history(application), ["pending"]);

      const stored = await storedJob();
      assert.equal(stored.applicationCount, 1);
      assert.equal(stored.pendingInvitationCount, 0);
      await assertJobConsistency(job._id);

      // The default message must satisfy the application rules (20 to 2000 characters).
      assert.doesNotThrow(() =>
        validateApplication({ message: DEFAULT_ACCEPT_MESSAGE }),
      );
      assert.ok(
        DEFAULT_ACCEPT_MESSAGE.length >= 20 &&
          DEFAULT_ACCEPT_MESSAGE.length <= 2000,
      );
    });

    it("validates an acceptance without changing anything, and stores a valid custom one", async () => {
      const invitation = await seedInvitation(job, worker);

      const bad = [
        { message: "too short" },
        { message: "x".repeat(2001) },
        { message: { $gt: "" } },
        { proposedAmount: -1 },
        { proposedAmount: "450" },
      ];
      for (const body of bad) {
        const response = await respond("accept", worker, invitation._id, body);

        assert.equal(
          response.status,
          400,
          `expected 400 for ${JSON.stringify(body)}`,
        );
      }

      assert.equal(
        (await Invitation.findById(invitation._id)).status,
        "pending",
      );
      assert.equal(await Application.countDocuments({ job: job._id }), 0);
      await assertJobConsistency(job._id);

      const ok = await respond("accept", worker, invitation._id, {
        message:
          "Happy to help, and I can start next week with the first draft.",
        proposedAmount: 420.5,
      });
      assert.equal(ok.status, 200);
      assert.equal(
        ok.body.application.message,
        "Happy to help, and I can start next week with the first draft.",
      );
      assert.equal(ok.body.application.proposedAmount, 420.5);
      await assertJobConsistency(job._id);
    });

    it("re-activates a withdrawn application instead of creating a second one", async () => {
      const applied = await call(
        "post",
        `/api/jobs/${job._id}/applications`,
        worker,
        applicationBody(),
      );
      const applicationId = applied.body.application.id;
      assert.equal(
        (
          await call(
            "post",
            `/api/applications/${applicationId}/withdraw`,
            worker,
          )
        ).status,
        200,
      );
      assert.equal((await storedJob()).applicationCount, 0);

      const invited = await invite(customer, worker._id);
      assert.equal(invited.status, 201, "someone who withdrew can be invited");

      const accepted = await respond(
        "accept",
        worker,
        invited.body.invitation.id,
      );

      assert.equal(accepted.status, 200);
      assert.equal(accepted.body.application.id, applicationId);
      assert.equal(accepted.body.application.status, "pending");
      assert.deepEqual(history(accepted.body.application), [
        "pending",
        "withdrawn",
        "pending",
      ]);
      assert.equal(await Application.countDocuments({ job: job._id }), 1);
      assert.equal((await storedJob()).applicationCount, 1);
      await assertJobConsistency(job._id);
    });

    it("merges with an application the worker already made: no duplicate, no count drift", async () => {
      const invitation = await seedInvitation(job, worker); // invited first...
      const applied = await call(
        "post",
        `/api/jobs/${job._id}/applications`,
        worker,
        applicationBody(),
      );
      assert.equal(applied.status, 201); // ...then applied on their own

      const accepted = await respond("accept", worker, invitation._id);

      assert.equal(accepted.status, 200);
      assert.equal(accepted.body.invitation.status, "accepted");
      assert.equal(accepted.body.application.id, applied.body.application.id);
      assert.equal(accepted.body.application.source, "direct");
      assert.equal(await Application.countDocuments({ job: job._id }), 1);

      const stored = await storedJob();
      assert.equal(stored.applicationCount, 1);
      assert.equal(stored.pendingInvitationCount, 0);
      await assertJobConsistency(job._id);
    });

    it("refuses to accept when the job is not open, and changes nothing", async () => {
      for (const status of ["cancelled", "assigned"]) {
        const other = await seedJob(customer, { status });
        const invitation = await seedInvitation(other, worker);

        const response = await respond("accept", worker, invitation._id);

        assert.equal(response.status, 409, `accepting for a ${status} job`);
        assert.equal(
          response.body.message,
          `A job that is ${status} cannot accept invitations`,
        );
        assert.equal(
          (await Invitation.findById(invitation._id)).status,
          "pending",
        );
        assert.equal(await Application.countDocuments({ job: other._id }), 0);
        assert.equal(
          (await storedJob(other._id)).pendingInvitationCount,
          1,
          "the counter must be unchanged",
        );
      }
    });

    it("declines and cancels, in any job status, and refuses to answer twice", async () => {
      const first = await seedInvitation(job, worker);

      const declined = await respond("decline", worker, first._id);
      assert.equal(declined.status, 200);
      assert.equal(declined.body.invitation.status, "declined");
      assert.equal((await storedJob()).pendingInvitationCount, 0);

      const again = await respond("decline", worker, first._id);
      assert.equal(again.status, 409);
      assert.equal(
        again.body.message,
        "An invitation that is declined cannot be declined",
      );
      assert.equal((await respond("accept", worker, first._id)).status, 409);

      // Declining works even when the job has been closed.
      const closedJob = await seedJob(customer, { status: "cancelled" });
      const onClosed = await seedInvitation(closedJob, worker);
      assert.equal(
        (await respond("decline", worker, onClosed._id)).status,
        200,
      );

      // The customer cancels a pending invitation; after that it can no longer be accepted.
      const toCancel = await seedInvitation(job, workers[0]);
      const cancelled = await respond("cancel", customer, toCancel._id);
      assert.equal(cancelled.status, 200);
      assert.equal(cancelled.body.invitation.status, "cancelled");
      assert.equal(
        (await respond("cancel", customer, toCancel._id)).status,
        409,
      );
      const lateAccept = await respond("accept", workers[0], toCancel._id);
      assert.equal(lateAccept.status, 409);
      assert.equal(
        lateAccept.body.message,
        "An invitation that is cancelled cannot be accepted",
      );

      await assertJobConsistency(job._id);
      await assertJobConsistency(closedJob._id);
    });

    it("lets only the right person answer an invitation", async () => {
      const invitation = await seedInvitation(job, worker);
      const id = invitation._id;

      for (const action of ["accept", "decline"]) {
        assert.equal(
          (await respond(action, workers[0], id)).status,
          404,
          `${action} by another worker`,
        );
        assert.equal(
          (await respond(action, customer, id)).status,
          403,
          `${action} by a customer`,
        );
        assert.equal((await respond(action, undefined, id)).status, 401);
        assert.equal((await respond(action, worker, "not-an-id")).status, 404);
      }

      assert.equal((await respond("cancel", worker, id)).status, 403);
      assert.equal((await respond("cancel", otherCustomer, id)).status, 404);
      assert.equal((await respond("cancel", undefined, id)).status, 401);

      assert.equal((await Invitation.findById(id)).status, "pending");
      await assertJobConsistency(job._id);
    });

    it("keeps the records consistent when answers collide", async () => {
      // The same invitation accepted several times at once
      const invitation = await seedInvitation(job, worker);
      const results = await Promise.all(
        Array.from({ length: 4 }, () =>
          respond("accept", worker, invitation._id),
        ),
      );
      assert.deepEqual(
        results.map((response) => response.status).sort(),
        [200, 409, 409, 409],
      );
      assert.equal(await Application.countDocuments({ job: job._id }), 1);
      await assertJobConsistency(job._id);

      // Accepting at the same moment as the customer cancels: exactly one of them wins
      const second = await seedJob(customer, { status: "open" });
      const toRace = await seedInvitation(second, workers[0]);
      const [accept, cancel] = await Promise.all([
        respond("accept", workers[0], toRace._id),
        respond("cancel", customer, toRace._id),
      ]);
      assert.deepEqual([accept.status, cancel.status].sort(), [200, 409]);
      await assertJobConsistency(second._id);

      // Accepting at the same moment as the job is closed: the books balance either way
      const third = await seedJob(customer, { status: "open" });
      const toClose = await seedInvitation(third, workers[1]);
      const [acceptResult, closeResult] = await Promise.all([
        respond("accept", workers[1], toClose._id),
        call("post", `/api/jobs/${third._id}/close`, customer),
      ]);
      assert.equal(closeResult.status, 200);
      assert.ok([200, 409].includes(acceptResult.status));
      await assertJobConsistency(third._id);
    });
  });
});
