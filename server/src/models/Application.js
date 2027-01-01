import mongoose from "mongoose";
import {
  APPLICATION_LIMITS,
  APPLICATION_SOURCES,
  APPLICATION_STATUSES,
  APPLICATION_STATUS_VALUES,
} from "../utils/applicationConstants.js";

// One entry per status change. History is only ever appended to, never rewritten.
const statusChangeSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: [...APPLICATION_STATUS_VALUES],
      required: true,
    },
    changedAt: { type: Date, required: true },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { _id: false },
);

const applicationSchema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: [true, "Job is required"],
      immutable: true,
    },

    worker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Worker is required"],
      immutable: true,
    },

    message: {
      type: String,
      required: [true, "Message is required"],
      trim: true,
      minlength: [
        APPLICATION_LIMITS.MESSAGE_MIN,
        `Message must be at least ${APPLICATION_LIMITS.MESSAGE_MIN} characters`,
      ],
      maxlength: [
        APPLICATION_LIMITS.MESSAGE_MAX,
        `Message must be at most ${APPLICATION_LIMITS.MESSAGE_MAX} characters`,
      ],
    },

    // Optional, in the job's currency.
    proposedAmount: {
      type: Number,
      min: [APPLICATION_LIMITS.AMOUNT_MIN, "Proposed amount is too small"],
      max: [APPLICATION_LIMITS.AMOUNT_MAX, "Proposed amount is too large"],
      default: null,
    },

    // How the application came about. Set once.
    source: {
      type: String,
      enum: [...APPLICATION_SOURCES],
      default: "direct",
      immutable: true,
    },

    status: {
      type: String,
      required: true,
      enum: {
        values: [...APPLICATION_STATUS_VALUES],
        message: "Invalid application status",
      },
      default: APPLICATION_STATUSES.PENDING,
    },

    statusHistory: { type: [statusChangeSchema], default: [] },
  },
  { timestamps: true },
);

// Every application starts its history with one entry, whichever code created it.
applicationSchema.pre("validate", async function () {
  if (this.isNew && this.statusHistory.length === 0) {
    this.statusHistory.push({
      status: this.status,
      changedAt: new Date(),
      changedBy: this.worker,
    });
  }
});

// A worker can have only ONE application per job (a withdrawn one is re-used).
applicationSchema.index({ job: 1, worker: 1 }, { unique: true });
// "My applications", with and without a status filter.
applicationSchema.index({ worker: 1, updatedAt: -1, _id: -1 });
applicationSchema.index({ worker: 1, status: 1, updatedAt: -1, _id: -1 });
// Applicants for a job, with and without a status filter.
applicationSchema.index({ job: 1, createdAt: -1, _id: -1 });
applicationSchema.index({ job: 1, status: 1, createdAt: -1, _id: -1 });

// The public facts about a worker that a customer may see. Never email or phone.
const toWorkerRef = (worker) => {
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

applicationSchema.set("toJSON", {
  transform: (doc, ret) => {
    if (ret._id) {
      ret.id = ret._id.toString();
      delete ret._id;
    }
    delete ret.__v;

    if (ret.worker) {
      ret.worker = toWorkerRef(ret.worker);
    }
    if (ret.job && mongoose.isObjectIdOrHexString(ret.job)) {
      ret.job = String(ret.job);
    }
    if (ret.statusHistory) {
      ret.statusHistory = ret.statusHistory.map((entry) => ({
        status: entry.status,
        changedAt: entry.changedAt,
        changedBy: String(entry.changedBy),
      }));
    }

    return ret;
  },
});

const Application = mongoose.model("Application", applicationSchema);

export default Application;
