import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import { call, createCustomer, createWorker, seedJob } from "./jobHelpers.js";
import { seedApplication } from "./applicationHelpers.js";
import { seedInvitation } from "./invitationHelpers.js";

describe("worker directory", () => {
  let customer;
  let otherCustomer;
  let ravi;
  let anna;
  let ben;

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    customer = await createCustomer();
    otherCustomer = await createCustomer({
      name: "Olivia Other",
      email: "other@example.com",
    });
    ravi = await createWorker(); // Ravi Kumar, Electrician, Sample City
    anna = await createWorker({
      name: "Anna Fischer",
      email: "anna@example.com",
      workerProfile: {
        phone: "+1 555 010 0199",
        city: "Berlin",
        profession: "Graphic Designer",
        experienceYears: 7,
      },
    });
    ben = await createWorker({
      name: "Ben O'Neil",
      email: "ben@example.com",
      workerProfile: {
        phone: "+1 555 010 0188",
        city: "Dublin",
        profession: "Plumber",
        experienceYears: 3,
      },
    });
  });
  after(teardownDatabase);

  const list = (query = "", user = customer) =>
    call("get", `/api/workers${query}`, user);

  it("is for customers, lists only workers, and never exposes contact details", async () => {
    assert.equal((await list("", ravi)).status, 403);
    assert.equal((await call("get", "/api/workers")).status, 401);

    const response = await list();

    assert.equal(response.status, 200);
    assert.deepEqual(
      response.body.workers.map((item) => item.name),
      ["Anna Fischer", "Ben O'Neil", "Ravi Kumar"],
    );
    for (const item of response.body.workers) {
      assert.deepEqual(Object.keys(item).sort(), [
        "city",
        "experienceYears",
        "id",
        "name",
        "profession",
      ]);
    }
    const text = JSON.stringify(response.body);
    assert.ok(!text.includes("@example.com"), "an email address leaked");
    assert.ok(!text.includes("+1 555"), "a phone number leaked");
    assert.ok(!text.includes("Asha Verma"), "customers must not be listed");
    assert.equal(response.body.pagination.total, 3);

    const page2 = await list("?limit=2&page=2");
    assert.equal(page2.body.workers.length, 1);
    assert.equal(page2.body.pagination.totalPages, 2);
  });

  it("searches by name, profession and city, and treats the text literally", async () => {
    const names = async (text) =>
      (await list(`?search=${encodeURIComponent(text)}`)).body.workers.map(
        (item) => item.name,
      );

    assert.deepEqual(await names("anna"), ["Anna Fischer"]); // name, any letter case
    assert.deepEqual(await names("PLUMB"), ["Ben O'Neil"]); // profession
    assert.deepEqual(await names("berlin"), ["Anna Fischer"]); // city
    assert.deepEqual(await names("sample"), ["Ravi Kumar"]);

    // Regular-expression characters are just characters, never a pattern
    assert.deepEqual(await names(".*"), []);
    assert.deepEqual(await names("[a-z]"), []);
    assert.deepEqual(await names("("), []);

    assert.equal((await list(`?search=${"x".repeat(51)}`)).status, 400);
    assert.equal((await list("?search=a&search=b")).status, 400);
  });

  it("shows each worker's invitation and application status for one of my jobs", async () => {
    const job = await seedJob(customer, { status: "open" });
    await seedApplication(job, ravi);
    await seedInvitation(job, anna);

    const response = await list(`?jobId=${job._id}`);

    assert.equal(response.status, 200);
    const byName = Object.fromEntries(
      response.body.workers.map((item) => [item.name, item]),
    );
    assert.equal(byName["Ravi Kumar"].application, "pending");
    assert.equal(byName["Ravi Kumar"].invitation, null);
    assert.equal(byName["Anna Fischer"].invitation, "pending");
    assert.equal(byName["Anna Fischer"].application, null);
    assert.equal(byName["Ben O'Neil"].application, null);
    assert.equal(byName["Ben O'Neil"].invitation, null);

    // Without a job there are no such fields.
    const plain = await list();
    assert.equal("application" in plain.body.workers[0], false);

    assert.equal(
      (await list(`?jobId=${job._id}`, otherCustomer)).status,
      404,
      "someone else's job",
    );
    assert.equal((await list("?jobId=507f1f77bcf86cd799439011")).status, 404);
    assert.equal((await list("?jobId=abc")).status, 400);
  });
});
