import "./setup.js";
import express from "express";
import cookieParser from "cookie-parser";
import User from "../src/models/User.js";
import { authenticate } from "../src/middleware/authenticate.js";
import { authorize } from "../src/middleware/authorize.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { AUTH_COOKIE_NAME, signToken } from "../src/utils/token.js";

// A tiny Express app that exists ONLY for tests. It mounts the real middleware
// on throwaway routes, so the real application stays free of fake routes.

const app = express();
app.use(cookieParser());

const sendUser = (req, res) => res.json({ user: req.user });

app.get("/any-user", authenticate, sendUser);
app.get("/customers-only", authenticate, authorize("customer"), sendUser);
app.get("/workers-only", authenticate, authorize("worker"), sendUser);
app.get("/everyone", authenticate, authorize("customer", "worker"), sendUser);

// Deliberately misconfigured: authorize without authenticate. It must fail closed.
app.get("/forgot-authenticate", authorize("customer"), sendUser);

app.use(errorHandler);

export default app;

// A Cookie header value that represents a logged-in session for `user`.
export const sessionCookieFor = (user) =>
  `${AUTH_COOKIE_NAME}=${signToken(String(user._id))}`;

// Creates one customer and one worker directly in the test database.
export const seedUsers = async () => {
  const customer = await User.create({
    name: "Asha Verma",
    email: "asha@example.com",
    password: "Password123",
    role: "customer",
  });

  const worker = await User.create({
    name: "Ravi Kumar",
    email: "ravi@example.com",
    password: "Password123",
    role: "worker",
    workerProfile: {
      phone: "+1 555 010 0123",
      city: "Sample City",
      profession: "Electrician",
      experienceYears: 5,
    },
  });

  return { customer, worker };
};
