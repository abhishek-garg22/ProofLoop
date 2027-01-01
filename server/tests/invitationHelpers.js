import "./setup.js";
import assert from "node:assert/strict";
import Application from "../src/models/Application.js";
import Invitation from "../src/models/Invitation.js";
import Job from "../src/models/Job.js";

// Puts an invitation straight into the database, keeping the job's pending counter in step
// for pending ones, like the real code does.
export const seedInvitation = async (
  job,
  worker,
  { status = "pending", message = "" } = {},
) => {
  const invitation = await Invitation.create({
    job: job._id,
    worker: worker._id,
    customer: job.customer,
    message,
    status,
  });

  if (status === "pending") {
    await Job.updateOne(
      { _id: job._id },
      { $inc: { pendingInvitationCount: 1 } },
    );
  }

  return invitation;
};

// The records of a job must always agree with each other. Call this after any state change:
//  - applicationCount equals the number of ACTIVE (pending or selected) applications
//  - pendingInvitationCount equals the number of pending invitations
//  - the job is "assigned" exactly when one application is selected, and that application
//    belongs to the assigned worker
export async function assertJobConsistency(jobId) {
  const job = await Job.findById(jobId);

  const [activeApplications, pendingInvitations, selectedApplications] =
    await Promise.all([
      Application.countDocuments({
        job: jobId,
        status: { $in: ["pending", "selected"] },
      }),
      Invitation.countDocuments({ job: jobId, status: "pending" }),
      Application.find({ job: jobId, status: "selected" }),
    ]);

  assert.equal(
    job.applicationCount,
    activeApplications,
    "applicationCount must equal the number of active (pending or selected) applications",
  );
  assert.equal(
    job.pendingInvitationCount,
    pendingInvitations,
    "pendingInvitationCount must equal the number of pending invitations",
  );

  if (job.status === "assigned") {
    assert.equal(
      selectedApplications.length,
      1,
      "an assigned job has exactly one selected application",
    );
    assert.equal(
      String(selectedApplications[0].worker),
      String(job.assignedWorker),
      "the selected application must belong to the assigned worker",
    );
  } else {
    assert.equal(
      selectedApplications.length,
      0,
      "only an assigned job may have a selected application",
    );
    assert.equal(
      job.assignedWorker,
      null,
      "only an assigned job has an assigned worker",
    );
  }
}
