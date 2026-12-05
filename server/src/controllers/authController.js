import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import { USER_ROLES } from "../utils/constants.js";
import { signToken, setAuthCookie, clearAuthCookie } from "../utils/token.js";
import {
  validateCustomerRegistration,
  validateWorkerRegistration,
  validateLogin,
} from "../validators/authValidators.js";

const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password";

// A real bcrypt hash of a random value. When a login email does not exist we
// still compare against it, so "unknown email" and "wrong password" take about
// the same time and cannot be told apart by measuring response speed.
const DUMMY_HASH = bcrypt.hashSync(randomUUID(), env.bcryptRounds);

// The one and only "email already registered" response (HTTP 409).
const duplicateEmailError = () =>
  ApiError.conflict("An account with this email already exists", {
    email: "This email is already registered",
  });

// Creates a user, rejecting duplicate emails with a 409.
// `data.email` has already been trimmed and lowercased by the validators.
const createUser = async (data) => {
  // Early, friendly check (also avoids hashing a password for nothing).
  if (await User.exists({ email: data.email })) {
    throw duplicateEmailError();
  }

  try {
    return await User.create(data);
  } catch (err) {
    // The unique index on email is the real guarantee: if two requests with the
    // same email arrive at the same time, MongoDB lets only one of them in.
    if (err.code === 11000) {
      throw duplicateEmailError();
    }
    throw err;
  }
};

// Sets the httpOnly cookie and returns the user. The token itself is never
// put in the response body, and the password hash is removed by User.toJSON().
const sendAuthResponse = (res, statusCode, user, message) => {
  setAuthCookie(res, signToken(user._id));
  res.status(statusCode).json({ message, user });
};

// POST /api/auth/register/customer
export const registerCustomer = async (req, res) => {
  const { name, email, password } = validateCustomerRegistration(req.body);

  // The role is decided HERE by the server, never by the request.
  const user = await createUser({
    name,
    email,
    password,
    role: USER_ROLES.CUSTOMER,
  });

  sendAuthResponse(res, 201, user, "Account created successfully");
};

// POST /api/auth/register/worker
export const registerWorker = async (req, res) => {
  const { name, email, password, workerProfile } = validateWorkerRegistration(
    req.body,
  );

  const user = await createUser({
    name,
    email,
    password,
    role: USER_ROLES.WORKER,
    workerProfile,
  });

  sendAuthResponse(
    res,
    201,
    user,
    "Service provider account created successfully",
  );
};

// POST /api/auth/login
export const login = async (req, res) => {
  const { email, password } = validateLogin(req.body);

  const user = await User.findOne({ email }).select("+password");

  let passwordMatches = false;
  if (user) {
    passwordMatches = await user.comparePassword(password);
  } else {
    await bcrypt.compare(password, DUMMY_HASH); // keep timing similar
  }

  // Same message for "no such email" and "wrong password" (prevents account enumeration)
  if (!user || !passwordMatches) {
    throw ApiError.unauthorized(INVALID_CREDENTIALS_MESSAGE);
  }

  sendAuthResponse(res, 200, user, "Logged in successfully");
};

// POST /api/auth/logout
export const logout = (req, res) => {
  clearAuthCookie(res);
  res.status(200).json({ message: "Logged out successfully" });
};

// GET /api/auth/me  (protected: the route runs the authenticate middleware first)
//
// authenticate has already verified the cookie and loaded this user from MongoDB,
// so there is nothing more to look up. The password hash is never loaded, and the
// token is never included in the response.
export const getMe = (req, res) => {
  // This is personal data: tell browsers and proxies not to keep a copy.
  res.set("Cache-Control", "no-store");
  res.status(200).json({ user: req.user });
};
