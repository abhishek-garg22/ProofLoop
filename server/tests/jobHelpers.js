import "./setup.js";
import request from "supertest";
import app from "../src/app.js";
import User from "../src/models/User.js";
import Job from "../src/models/Job.js";
import { sessionCookieFor } from "./protectedApp.js";

const DAY_MS = 24 * 60 * 60 * 1000;

// "YYYY-MM-DD" for a day `days` away from today (UTC). Negative numbers give past dates.
export const dateInDays = (days) =>
  new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);

export const createCustomer = (overrides = {}) =>
  User.create({
    name: "Asha Verma",
    email: "asha@example.com",
    password: "Password123",
    role: "customer",
    ...overrides,
  });

export const createWorker = (overrides = {}) =>
  User.create({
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
    ...overrides,
  });

// A valid request body for creating a job.
export const jobBody = (overrides = {}) => ({
  title: "Build a portfolio website",
  description:
    "I need a clean, responsive portfolio website with five pages and a contact form.",
  category: "web-development",
  skills: ["react", "tailwind css"],
  budget: { amount: 500, currency: "USD" },
  deadline: dateInDays(30),
  ...overrides,
});

// Inserts a job straight into the database (bypassing the API) in any status.
export const seedJob = async (
  customer,
  { status = "draft", publishedAt, ...overrides } = {},
) => {
  const body = jobBody(overrides);

  return Job.create({
    ...body,
    deadline: new Date(`${body.deadline}T00:00:00.000Z`),
    customer: customer._id,
    status,
    publishedAt: status === "draft" ? null : (publishedAt ?? new Date()),
  });
};

// Sends a request to the real app as `user` (or anonymously when `user` is undefined).
export const call = (method, path, user, body) => {
  const pending = request(app)[method](path);

  if (user) {
    pending.set("Cookie", sessionCookieFor(user));
  }

  return body === undefined ? pending : pending.send(body);
};

export const statusesOf = (job) =>
  job.statusHistory.map((entry) => entry.status);
