import mongoose from "mongoose";
import {
  JOB_CATEGORIES,
  JOB_CURRENCIES,
  JOB_LIMITS,
  JOB_STATUSES,
  JOB_STATUS_VALUES,
} from "../utils/jobConstants.js";

// One entry per status change: who changed it, when, and to what.
const statusChangeSchema = new mongoose.Schema(
  {
    status: { type: String, enum: [...JOB_STATUS_VALUES], required: true },
    changedAt: { type: Date, required: true },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { _id: false },
);

const jobSchema = new mongoose.Schema(
  {
    // The customer who owns the job. Set once at creation, never changed.
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Customer is required"],
      immutable: true,
    },

    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      minlength: [
        JOB_LIMITS.TITLE_MIN,
        `Title must be at least ${JOB_LIMITS.TITLE_MIN} characters`,
      ],
      maxlength: [
        JOB_LIMITS.TITLE_MAX,
        `Title must be at most ${JOB_LIMITS.TITLE_MAX} characters`,
      ],
    },

    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      minlength: [
        JOB_LIMITS.DESCRIPTION_MIN,
        `Description must be at least ${JOB_LIMITS.DESCRIPTION_MIN} characters`,
      ],
      maxlength: [
        JOB_LIMITS.DESCRIPTION_MAX,
        `Description must be at most ${JOB_LIMITS.DESCRIPTION_MAX} characters`,
      ],
    },

    category: {
      type: String,
      required: [true, "Category is required"],
      enum: {
        values: [...JOB_CATEGORIES],
        message: "Please choose a valid category",
      },
    },

    skills: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          minlength: JOB_LIMITS.SKILL_MIN,
          maxlength: JOB_LIMITS.SKILL_MAX,
        },
      ],
      default: undefined,
      required: [true, "At least one skill is required"],
      validate: {
        validator: (skills) =>
          skills.length >= 1 && skills.length <= JOB_LIMITS.SKILLS_MAX,
        message: `A job needs 1 to ${JOB_LIMITS.SKILLS_MAX} skills`,
      },
    },

    budget: {
      amount: {
        type: Number,
        required: [true, "Budget amount is required"],
        min: [
          JOB_LIMITS.BUDGET_MIN,
          `Budget amount must be at least ${JOB_LIMITS.BUDGET_MIN}`,
        ],
        max: [JOB_LIMITS.BUDGET_MAX, "Budget amount is too large"],
      },
      currency: {
        type: String,
        required: [true, "Currency is required"],
        enum: {
          values: [...JOB_CURRENCIES],
          message: "Please choose a valid currency",
        },
      },
    },

    deadline: { type: Date, required: [true, "Deadline is required"] },

    status: {
      type: String,
      required: true,
      enum: { values: [...JOB_STATUS_VALUES], message: "Invalid job status" },
      default: JOB_STATUSES.DRAFT,
    },

    // Set when the job is published; null while it is a draft.
    publishedAt: { type: Date, default: null },

    // The worker the customer selected (set while the job is assigned or later); null otherwise.
    assignedWorker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // How many applications are currently ACTIVE (pending or selected; withdrawn ones do not
    // count). Kept up to date inside the same transaction as every application change.
    applicationCount: { type: Number, default: 0, min: 0 },

    // How many invitations are currently pending. Also used to enforce the per-job limit.
    pendingInvitationCount: { type: Number, default: 0, min: 0 },

    statusHistory: { type: [statusChangeSchema], default: [] },
  },
  { timestamps: true },
);

// Every job starts its history with one entry, whichever code created it.
jobSchema.pre("validate", async function () {
  if (this.isNew && this.statusHistory.length === 0) {
    this.statusHistory.push({
      status: this.status,
      changedAt: new Date(),
      changedBy: this.customer,
    });
  }
});

// Indexes (built by ensureIndexes() at startup):
// owner's job list, with and without a status filter; public browsing of open jobs.
jobSchema.index({ customer: 1, updatedAt: -1, _id: -1 });
jobSchema.index({ customer: 1, status: 1, updatedAt: -1, _id: -1 });
jobSchema.index({ status: 1, publishedAt: -1, _id: -1 });
// Worker's assigned projects (dashboard and My projects).
jobSchema.index({ assignedWorker: 1, status: 1, updatedAt: -1, _id: -1 });
// Find jobs: category filter, deadline sort, and budget filter/sort within one currency.
jobSchema.index({ status: 1, category: 1, publishedAt: -1, _id: -1 });
jobSchema.index({ status: 1, deadline: 1, _id: -1 });
jobSchema.index({
  status: 1,
  "budget.currency": 1,
  "budget.amount": -1,
  _id: -1,
});

// A reference to a user as { id } (or { id, name } when the user was loaded too).
const toUserRef = (value) => {
  if (mongoose.isObjectIdOrHexString(value)) {
    return { id: String(value) };
  }
  return { id: String(value.id ?? value._id), name: value.name };
};

// Public JSON: a clean id, small user objects, NO status history and no invitation counter.
jobSchema.set("toJSON", {
  transform: (doc, ret) => {
    if (ret._id) {
      ret.id = ret._id.toString();
      delete ret._id;
    }
    delete ret.__v;
    delete ret.statusHistory;
    delete ret.pendingInvitationCount;

    if (ret.customer) {
      ret.customer = toUserRef(ret.customer);
    }
    if (ret.assignedWorker) {
      ret.assignedWorker = toUserRef(ret.assignedWorker);
    }

    return ret;
  },
});

// What the owning customer sees: the public JSON plus the status history and the invitation counter.
jobSchema.methods.toOwnerJSON = function () {
  const json = this.toJSON();

  json.pendingInvitationCount = this.pendingInvitationCount ?? 0;
  json.statusHistory = (this.statusHistory ?? []).map((entry) => ({
    status: entry.status,
    changedAt: entry.changedAt,
    changedBy: String(entry.changedBy),
  }));

  return json;
};

const Job = mongoose.model("Job", jobSchema);

export default Job;
