import mongoose from "mongoose";
import {
  INVITATION_LIMITS,
  INVITATION_STATUSES,
  INVITATION_STATUS_VALUES,
} from "../utils/invitationConstants.js";
import { toWorkerRef } from "../utils/userRefs.js";

// One entry per status change. History is only ever appended to.
const statusChangeSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: [...INVITATION_STATUS_VALUES],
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

const invitationSchema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: [true, "Job is required"],
      immutable: true,
    },

    // The invited worker.
    worker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Worker is required"],
      immutable: true,
    },

    // The customer who owns the job and sent the invitation.
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Customer is required"],
      immutable: true,
    },

    message: {
      type: String,
      trim: true,
      maxlength: [
        INVITATION_LIMITS.MESSAGE_MAX,
        `Message must be at most ${INVITATION_LIMITS.MESSAGE_MAX} characters`,
      ],
      default: "",
    },

    status: {
      type: String,
      required: true,
      enum: {
        values: [...INVITATION_STATUS_VALUES],
        message: "Invalid invitation status",
      },
      default: INVITATION_STATUSES.PENDING,
    },

    statusHistory: { type: [statusChangeSchema], default: [] },
  },
  { timestamps: true },
);

// Every invitation starts its history with one entry, whichever code created it.
invitationSchema.pre("validate", async function () {
  if (this.isNew && this.statusHistory.length === 0) {
    this.statusHistory.push({
      status: this.status,
      changedAt: new Date(),
      changedBy: this.customer,
    });
  }
});

// A worker can be invited to a job only ONCE.
invitationSchema.index({ job: 1, worker: 1 }, { unique: true });
// "My invitations", with and without a status filter.
invitationSchema.index({ worker: 1, updatedAt: -1, _id: -1 });
invitationSchema.index({ worker: 1, status: 1, updatedAt: -1, _id: -1 });
// Invitations sent for a job, with and without a status filter.
invitationSchema.index({ job: 1, createdAt: -1, _id: -1 });
invitationSchema.index({ job: 1, status: 1, createdAt: -1, _id: -1 });

invitationSchema.set("toJSON", {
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
    if (ret.customer && mongoose.isObjectIdOrHexString(ret.customer)) {
      ret.customer = String(ret.customer);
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

const Invitation = mongoose.model("Invitation", invitationSchema);

export default Invitation;
