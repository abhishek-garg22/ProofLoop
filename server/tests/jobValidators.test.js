import "./setup.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import ApiError from "../src/utils/ApiError.js";
import { JOB_CATEGORIES } from "../src/utils/jobConstants.js";
import { buildPagination, parsePagination } from "../src/utils/pagination.js";
import {
  validateCreateJob,
  validateJobUpdate,
  validateMyJobsQuery,
} from "../src/validators/jobValidators.js";

const dateInDays = (days) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

const validBody = (overrides = {}) => ({
  title: "Build a portfolio website",
  description:
    "I need a clean, responsive portfolio website with five pages and a contact form.",
  category: "web-development",
  skills: ["react", "tailwind css"],
  budget: { amount: 500, currency: "USD" },
  deadline: dateInDays(30),
  ...overrides,
});

// Runs `fn`, expects a 400 ApiError, and returns its per-field errors.
const getValidationErrors = (fn) => {
  try {
    fn();
  } catch (err) {
    assert.ok(err instanceof ApiError, "expected an ApiError");
    assert.equal(err.statusCode, 400);
    return err.errors;
  }
  return assert.fail("Expected validation to fail, but it passed");
};

describe("validateCreateJob", () => {
  it("accepts a valid job and returns cleaned values", () => {
    const body = validBody({
      title: "  Build a portfolio website  ",
      skills: [" React ", "react", "Tailwind CSS"],
      budget: { amount: 19.99, currency: "usd" },
    });

    const result = validateCreateJob(body);

    assert.equal(result.title, "Build a portfolio website");
    assert.deepEqual(result.skills, ["react", "tailwind css"]);
    assert.deepEqual(result.budget, { amount: 19.99, currency: "USD" });
    assert.ok(result.deadline instanceof Date);
    assert.equal(result.deadline.toISOString().slice(0, 10), body.deadline);
    assert.deepEqual(Object.keys(result), [
      "title",
      "description",
      "category",
      "skills",
      "budget",
      "deadline",
    ]);
  });

  it("ignores server-controlled and unknown fields", () => {
    const result = validateCreateJob(
      validBody({
        status: "open",
        customer: "507f1f77bcf86cd799439011",
        publishedAt: new Date().toISOString(),
        statusHistory: [{ status: "completed" }],
        isFeatured: true,
      }),
    );

    assert.deepEqual(Object.keys(result), [
      "title",
      "description",
      "category",
      "skills",
      "budget",
      "deadline",
    ]);
  });

  it("reports every missing field", () => {
    for (const body of [{}, undefined, []]) {
      const errors = getValidationErrors(() => validateCreateJob(body));

      for (const field of [
        "title",
        "description",
        "category",
        "skills",
        "budget",
        "deadline",
      ]) {
        assert.ok(errors[field], `expected an error for ${field}`);
      }
    }
  });

  it("enforces title and description length", () => {
    for (const title of ["Test", "a".repeat(121)]) {
      assert.ok(
        getValidationErrors(() => validateCreateJob(validBody({ title })))
          .title,
      );
    }

    for (const description of ["x".repeat(19), "x".repeat(5001)]) {
      assert.ok(
        getValidationErrors(() => validateCreateJob(validBody({ description })))
          .description,
      );
    }
  });

  it("accepts only known categories", () => {
    for (const category of ["plumbing", "", 42, ["design"]]) {
      assert.ok(
        getValidationErrors(() => validateCreateJob(validBody({ category })))
          .category,
      );
    }

    for (const category of JOB_CATEGORIES) {
      assert.equal(
        validateCreateJob(validBody({ category })).category,
        category,
      );
    }
  });

  it("validates skills", () => {
    const bad = [
      "react",
      [],
      Array.from({ length: 11 }, (_, index) => `skill${index}`),
      ["x"],
      ["a".repeat(31)],
      ["bad!skill"],
      [123],
      [{ $ne: null }],
    ];

    for (const skills of bad) {
      assert.ok(
        getValidationErrors(() => validateCreateJob(validBody({ skills })))
          .skills,
        `expected an error for ${JSON.stringify(skills)}`,
      );
    }

    const special = ["c++", "c#", "node.js", "ci/cd", "ui-ux"];
    assert.deepEqual(
      validateCreateJob(validBody({ skills: special })).skills,
      special,
    );
  });

  it("validates the budget", () => {
    const badAmounts = ["500", 0, -5, 10_000_001, 10.005, null];
    for (const amount of badAmounts) {
      const errors = getValidationErrors(() =>
        validateCreateJob(validBody({ budget: { amount, currency: "USD" } })),
      );
      assert.ok(
        errors["budget.amount"],
        `expected an amount error for ${JSON.stringify(amount)}`,
      );
    }

    for (const currency of ["XYZ", "", undefined, 5]) {
      const errors = getValidationErrors(() =>
        validateCreateJob(validBody({ budget: { amount: 100, currency } })),
      );
      assert.ok(errors["budget.currency"]);
    }

    for (const budget of [undefined, "500", [500], null]) {
      assert.ok(
        getValidationErrors(() => validateCreateJob(validBody({ budget })))
          .budget,
      );
    }

    for (const amount of [1, 99.5, 10_000_000]) {
      const result = validateCreateJob(
        validBody({ budget: { amount, currency: "EUR" } }),
      );
      assert.deepEqual(result.budget, { amount, currency: "EUR" });
    }
  });

  it("validates the deadline", () => {
    const bad = [
      20270101,
      "2027/01/01",
      "01-01-2027",
      "2027-02-30",
      "2027-13-01",
      "tomorrow",
      dateInDays(0), // today is not enough
      dateInDays(-1),
      dateInDays(3651), // more than 10 years away
    ];

    for (const deadline of bad) {
      assert.ok(
        getValidationErrors(() => validateCreateJob(validBody({ deadline })))
          .deadline,
        `expected a deadline error for ${JSON.stringify(deadline)}`,
      );
    }

    for (const deadline of [dateInDays(1), dateInDays(3650)]) {
      assert.ok(
        validateCreateJob(validBody({ deadline })).deadline instanceof Date,
      );
    }
  });

  it("rejects NoSQL operator payloads in every field", () => {
    for (const field of [
      "title",
      "description",
      "category",
      "skills",
      "budget",
      "deadline",
    ]) {
      const errors = getValidationErrors(() =>
        validateCreateJob(validBody({ [field]: { $gt: "" } })),
      );
      const expectedKey = field === "budget" ? "budget.amount" : field;

      assert.ok(errors[expectedKey], `expected an error for ${field}`);
    }
  });
});

describe("validateJobUpdate", () => {
  it("returns only the fields that were provided", () => {
    const { values, providedFields } = validateJobUpdate({
      title: " A brand new title ",
      status: "open",
      customer: "507f1f77bcf86cd799439011",
    });

    assert.deepEqual(values, { title: "A brand new title" });
    assert.deepEqual(providedFields, ["title"]);
  });

  it("requires at least one updatable field", () => {
    for (const body of [{}, { status: "open" }, undefined, []]) {
      assert.throws(
        () => validateJobUpdate(body),
        (err) => {
          assert.ok(err instanceof ApiError);
          assert.equal(err.statusCode, 400);
          assert.equal(err.message, "Provide at least one field to update");
          return true;
        },
      );
    }
  });

  it("validates only the provided fields", () => {
    const titleErrors = getValidationErrors(() =>
      validateJobUpdate({ title: "x" }),
    );
    assert.deepEqual(Object.keys(titleErrors), ["title"]);

    const budgetErrors = getValidationErrors(() =>
      validateJobUpdate({ budget: { amount: 5 } }),
    );
    assert.ok(budgetErrors["budget.currency"]);

    const nullErrors = getValidationErrors(() =>
      validateJobUpdate({ description: null }),
    );
    assert.ok(nullErrors.description);
  });
});

describe("pagination helpers", () => {
  it("applies defaults and accepts valid values", () => {
    assert.deepEqual(parsePagination({}), { page: 1, limit: 10, skip: 0 });
    assert.deepEqual(parsePagination({ page: "3", limit: "20" }), {
      page: 3,
      limit: 20,
      skip: 40,
    });
    assert.deepEqual(parsePagination({ limit: "50" }), {
      page: 1,
      limit: 50,
      skip: 0,
    });
  });

  it("rejects invalid values", () => {
    const badPages = ["0", "-1", "abc", "1.5", "", ["1", "2"]];
    for (const page of badPages) {
      assert.ok(getValidationErrors(() => parsePagination({ page })).page);
    }

    for (const limit of ["0", "51", "abc", ["5", "10"]]) {
      assert.ok(getValidationErrors(() => parsePagination({ limit })).limit);
    }
  });

  it("builds pagination metadata", () => {
    assert.deepEqual(buildPagination({ page: 3, limit: 10, total: 25 }), {
      page: 3,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNextPage: false,
      hasPreviousPage: true,
    });

    assert.equal(
      buildPagination({ page: 1, limit: 10, total: 25 }).hasNextPage,
      true,
    );

    const empty = buildPagination({ page: 1, limit: 10, total: 0 });
    assert.equal(empty.totalPages, 0);
    assert.equal(empty.hasNextPage, false);
  });
});

describe("validateMyJobsQuery", () => {
  it("accepts a valid status filter or none, and rejects anything else", () => {
    assert.deepEqual(validateMyJobsQuery({}), { status: undefined });
    assert.deepEqual(validateMyJobsQuery({ status: "open" }), {
      status: "open",
    });

    for (const status of ["archived", ["open", "draft"], ""]) {
      assert.ok(
        getValidationErrors(() => validateMyJobsQuery({ status })).status,
      );
    }
  });
});
