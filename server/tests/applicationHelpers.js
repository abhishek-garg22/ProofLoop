import "./setup.js";
import Application from "../src/models/Application.js";
import Job from "../src/models/Job.js";
import User from "../src/models/User.js";

// A valid body for applying to a job.
export const applicationBody = (overrides = {}) => ({
  message:
    "I have built several similar websites and can deliver everything before the deadline.",
  proposedAmount: 450,
  ...overrides,
});

// Creates `count` extra workers (worker1@example.com, worker2@example.com, ...).
export const createWorkers = async (count) => {
  const workers = [];

  for (let index = 1; index <= count; index += 1) {
    workers.push(
      await User.create({
        name: `Worker ${index}`,
        email: `worker${index}@example.com`,
        password: "Password123",
        role: "worker",
        workerProfile: {
          phone: "+1 555 010 0123",
          city: "Sample City",
          profession: `Profession ${index}`,
          experienceYears: index,
        },
      }),
    );
  }

  return workers;
};

// Puts an application straight into the database, keeping the job's counter in step
// for active (pending or selected) applications, like the real code does.
export const seedApplication = async (
  job,
  worker,
  { status = "pending", ...overrides } = {},
) => {
  const application = await Application.create({
    job: job._id,
    worker: worker._id,
    message: applicationBody().message,
    status,
    ...overrides,
  });

  if (status === "pending" || status === "selected") {
    await Job.updateOne({ _id: job._id }, { $inc: { applicationCount: 1 } });
  }

  return application;
};

// The number of active applications that REALLY exist for a job...
export const activeApplicationCount = (jobId) =>
  Application.countDocuments({
    job: jobId,
    status: { $in: ["pending", "selected"] },
  });

// ...and the counter stored on the job. The two must always agree.
export const storedApplicationCount = async (jobId) =>
  (await Job.findById(jobId)).applicationCount;
