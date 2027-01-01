import mongoose from "mongoose";

// The public facts about a worker that a customer may see. Never email or phone.
// Works for an id or for a user loaded with at least the fields below.
export const toWorkerRef = (worker) => {
  if (mongoose.isObjectIdOrHexString(worker)) {
    return { id: String(worker) };
  }

  return {
    id: String(worker.id ?? worker._id),
    name: worker.name,
    profession: worker.workerProfile?.profession,
    city: worker.workerProfile?.city,
    experienceYears: worker.workerProfile?.experienceYears,
  };
};

// The fields to load when a worker is shown to a customer.
export const WORKER_PUBLIC_FIELDS =
  "name workerProfile.profession workerProfile.city workerProfile.experienceYears";
