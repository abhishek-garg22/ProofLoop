import "./setup.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import ApiError from "../src/utils/ApiError.js";
import {
  validateCustomerRegistration,
  validateWorkerRegistration,
  validateLogin,
} from "../src/validators/authValidators.js";

const customerBody = () => ({
  name: "Asha Verma",
  email: "asha@example.com",
  password: "Password123",
});

const workerBody = () => ({
  name: "Ravi Kumar",
  email: "ravi@example.com",
  password: "Password123",
  phone: "+1 555 010 0123",
  city: "Sample City",
  profession: "Electrician",
  experienceYears: 5,
});

// Runs `fn`, expects it to throw a 400 ApiError, and returns the per-field errors.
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

describe("validateCustomerRegistration", () => {
  it("accepts valid input and returns cleaned values", () => {
    const result = validateCustomerRegistration({
      name: "  Asha Verma ",
      email: "  ASHA@Example.com ",
      password: "Password123",
    });

    assert.deepEqual(result, {
      name: "Asha Verma",
      email: "asha@example.com",
      password: "Password123",
    });
  });

  it("ignores role and any other unexpected fields", () => {
    const result = validateCustomerRegistration({
      ...customerBody(),
      role: "admin",
      isAdmin: true,
      workerProfile: { phone: "5550100123" },
    });

    assert.deepEqual(Object.keys(result).sort(), ["email", "name", "password"]);
  });

  it("reports every missing field", () => {
    const errors = getValidationErrors(() => validateCustomerRegistration({}));
    assert.ok(errors.name);
    assert.ok(errors.email);
    assert.ok(errors.password);

    const noBody = getValidationErrors(() =>
      validateCustomerRegistration(undefined),
    );
    assert.ok(noBody.name && noBody.email && noBody.password);
  });

  it("rejects non-text values such as NoSQL operators", () => {
    const errors = getValidationErrors(() =>
      validateCustomerRegistration({
        name: { $gt: "" },
        email: { $ne: null },
        password: ["Password123"],
      }),
    );

    assert.ok(errors.name);
    assert.ok(errors.email);
    assert.ok(errors.password);
  });

  it("rejects invalid email addresses", () => {
    const badEmails = ["plain", "a@b", "a b@c.com", `${"x".repeat(250)}@a.com`];

    for (const email of badEmails) {
      const errors = getValidationErrors(() =>
        validateCustomerRegistration({ ...customerBody(), email }),
      );
      assert.ok(errors.email, `expected an email error for "${email}"`);
    }
  });

  it("enforces name length", () => {
    for (const name of ["A", "  A  ", "A".repeat(51)]) {
      const errors = getValidationErrors(() =>
        validateCustomerRegistration({ ...customerBody(), name }),
      );
      assert.ok(errors.name, `expected a name error for "${name}"`);
    }
  });

  it("enforces password length and content", () => {
    for (const password of ["short1", "abcdefgh", "12345678", "        "]) {
      const errors = getValidationErrors(() =>
        validateCustomerRegistration({ ...customerBody(), password }),
      );
      assert.ok(errors.password, `expected a password error for "${password}"`);
    }
  });

  it("measures the maximum password length in bytes", () => {
    const exactly72 = `a1${"x".repeat(70)}`;
    const tooLong73 = `a1${"x".repeat(71)}`;
    const multiByte73Bytes = `${"\u00e9".repeat(36)}1`; // 37 characters but 73 bytes

    assert.equal(
      validateCustomerRegistration({ ...customerBody(), password: exactly72 })
        .password,
      exactly72,
    );

    for (const password of [tooLong73, multiByte73Bytes]) {
      const errors = getValidationErrors(() =>
        validateCustomerRegistration({ ...customerBody(), password }),
      );
      assert.ok(errors.password);
    }
  });

  it("does not trim the password", () => {
    const result = validateCustomerRegistration({
      ...customerBody(),
      password: " Password123 ",
    });

    assert.equal(result.password, " Password123 ");
  });
});

describe("validateWorkerRegistration", () => {
  it("accepts a valid worker and nests the worker profile", () => {
    const result = validateWorkerRegistration(workerBody());

    assert.deepEqual(result, {
      name: "Ravi Kumar",
      email: "ravi@example.com",
      password: "Password123",
      workerProfile: {
        phone: "+1 555 010 0123",
        city: "Sample City",
        profession: "Electrician",
        experienceYears: 5,
      },
    });
  });

  it("treats experience as optional and accepts numeric strings", () => {
    const fromString = validateWorkerRegistration({
      ...workerBody(),
      experienceYears: "7",
    });
    assert.equal(fromString.workerProfile.experienceYears, 7);

    const zero = validateWorkerRegistration({
      ...workerBody(),
      experienceYears: 0,
    });
    assert.equal(zero.workerProfile.experienceYears, 0);

    const { experienceYears, ...withoutExperience } = workerBody();
    void experienceYears;
    const omitted = validateWorkerRegistration(withoutExperience);
    assert.equal("experienceYears" in omitted.workerProfile, false);

    const empty = validateWorkerRegistration({
      ...workerBody(),
      experienceYears: "",
    });
    assert.equal("experienceYears" in empty.workerProfile, false);
  });

  it("requires phone, city and profession", () => {
    const { phone, city, profession, ...accountOnly } = workerBody();
    void phone;
    void city;
    void profession;

    const errors = getValidationErrors(() =>
      validateWorkerRegistration(accountOnly),
    );
    assert.ok(errors.phone);
    assert.ok(errors.city);
    assert.ok(errors.profession);
  });

  it("rejects invalid phone numbers", () => {
    for (const phone of [
      "abc",
      "12345",
      "1".repeat(16),
      "555-010-0123 ext 9",
    ]) {
      const errors = getValidationErrors(() =>
        validateWorkerRegistration({ ...workerBody(), phone }),
      );
      assert.ok(errors.phone, `expected a phone error for "${phone}"`);
    }

    // Common formats are accepted
    const result = validateWorkerRegistration({
      ...workerBody(),
      phone: "(555) 010-0123",
    });
    assert.equal(result.workerProfile.phone, "(555) 010-0123");
  });

  it("rejects invalid experience values", () => {
    for (const experienceYears of [-1, 61, 2.5, "abc", "1e2", "-3", true, {}]) {
      const errors = getValidationErrors(() =>
        validateWorkerRegistration({ ...workerBody(), experienceYears }),
      );
      assert.ok(
        errors.experienceYears,
        `expected an experience error for ${JSON.stringify(experienceYears)}`,
      );
    }
  });

  it("still validates the account fields", () => {
    const errors = getValidationErrors(() =>
      validateWorkerRegistration({
        ...workerBody(),
        name: undefined,
        password: "short",
      }),
    );

    assert.ok(errors.name);
    assert.ok(errors.password);
  });
});

describe("validateLogin", () => {
  it("normalises the email and leaves the password untouched", () => {
    const result = validateLogin({
      email: " ASHA@Example.com ",
      password: " Password123 ",
    });
    assert.deepEqual(result, {
      email: "asha@example.com",
      password: " Password123 ",
    });

    // Password-strength rules apply only when choosing a password, not when logging in
    assert.equal(
      validateLogin({ email: "asha@example.com", password: "x" }).password,
      "x",
    );
  });

  it("requires email and password", () => {
    const errors = getValidationErrors(() => validateLogin({}));

    assert.ok(errors.email);
    assert.ok(errors.password);
  });

  it("rejects non-text values", () => {
    const errors = getValidationErrors(() =>
      validateLogin({ email: { $gt: "" }, password: { $gt: "" } }),
    );

    assert.ok(errors.email);
    assert.ok(errors.password);
  });
});
