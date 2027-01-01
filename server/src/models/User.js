import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import {
  USER_ROLES,
  ROLE_VALUES,
  EMAIL_REGEX,
  NAME_MIN_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
} from "../utils/constants.js";

// Used by the conditional "required" rules below (needs a normal function for `this`).
function isWorker() {
  return this.role === USER_ROLES.WORKER;
}

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [
        NAME_MIN_LENGTH,
        `Name must be at least ${NAME_MIN_LENGTH} characters`,
      ],
      maxlength: [
        NAME_MAX_LENGTH,
        `Name must be at most ${NAME_MAX_LENGTH} characters`,
      ],
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [254, "Email is too long"],
      match: [EMAIL_REGEX, "Please provide a valid email address"],
    },

    // Stored as a bcrypt hash. Never returned by queries unless explicitly
    // requested with .select("+password").
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [
        PASSWORD_MIN_LENGTH,
        `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
      ],
      maxlength: [
        PASSWORD_MAX_LENGTH,
        `Password must be at most ${PASSWORD_MAX_LENGTH} characters`,
      ],
      select: false,
    },

    // Set once at registration by the server, and can never be changed afterwards.
    role: {
      type: String,
      required: [true, "Role is required"],
      enum: { values: ROLE_VALUES, message: "Role must be customer or worker" },
      immutable: true,
    },

    // Only used by workers (service providers).
    workerProfile: {
      phone: {
        type: String,
        trim: true,
        required: [isWorker, "Phone number is required for service providers"],
      },
      city: {
        type: String,
        trim: true,
        required: [isWorker, "City is required for service providers"],
      },
      profession: {
        type: String,
        trim: true,
        required: [isWorker, "Profession is required for service providers"],
      },
      experienceYears: {
        type: Number,
        min: [0, "Experience cannot be negative"],
        max: [60, "Experience must be 60 years or less"],
      },
    },
  },
  { timestamps: true },
);

// Hash the password only when it is new or has been changed.
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, env.bcryptRounds);
});

// Compare a plain-text password with the stored hash.
// The user must have been loaded with .select("+password").
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.password) {
    throw new Error(
      'Password not loaded. Query the user with .select("+password")',
    );
  }
  return bcrypt.compare(candidatePassword, this.password);
};

// Clean JSON output: expose "id", hide the password hash and internal fields.
userSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.password;
    return ret;
  },
});

// The worker directory lists workers sorted by name.
userSchema.index({ role: 1, name: 1, _id: 1 });

const User = mongoose.model("User", userSchema);

export default User;
