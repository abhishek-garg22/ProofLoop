import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import {
  call,
  createCustomer,
  createWorker,
  dateInDays,
  seedJob,
} from "./jobHelpers.js";

describe("job search, filters and sorting", () => {
  let customer;
  let otherCustomer;
  let worker;

  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    customer = await createCustomer();
    otherCustomer = await createCustomer({
      name: "Olivia Other",
      email: "other@example.com",
    });
    worker = await createWorker();
  });
  after(teardownDatabase);

  const open = (overrides = {}) =>
    seedJob(customer, { status: "open", ...overrides });
  const browse = (query = "") => call("get", `/api/jobs${query}`, worker);
  const mine = (query = "") => call("get", `/api/jobs/mine${query}`, customer);
  const titlesOf = (response) => response.body.jobs.map((job) => job.title);
  const sortedTitlesOf = (response) => titlesOf(response).sort();
  const q = (text) => `?q=${encodeURIComponent(text)}`;

  it("searches title, description and skills safely, and only among open jobs", async () => {
    await open({
      title: "React dashboard build",
      description: "Charts and tables for monthly sales data.",
      skills: ["react"],
    });
    await open({
      title: "Bakery logo design",
      description: "A modern logo for my bakery on React Street.",
      skills: ["illustrator"],
      category: "design",
    });
    await open({
      title: "WordPress contact fix",
      description: "Fix the contact form plugin on my site.",
      skills: ["php", "react native"],
    });
    await open({
      title: "Hindi brochure translation",
      description: "Translate a short brochure into Hindi please.",
      skills: ["translation"],
    });
    await open({
      title: "C++ firmware developer",
      description: "Embedded firmware work for a small device.",
      skills: ["c++"],
    });
    // Matching jobs that workers must never see.
    await seedJob(customer, { status: "draft", title: "Secret react draft" });
    await seedJob(customer, {
      status: "assigned",
      title: "Assigned react job",
    });

    const expected = [
      "Bakery logo design",
      "React dashboard build",
      "WordPress contact fix",
    ];
    assert.deepEqual(sortedTitlesOf(await browse(q("react"))), expected);
    assert.deepEqual(
      sortedTitlesOf(await browse(q("REACT"))),
      expected,
      "case-insensitive",
    );
    assert.deepEqual(titlesOf(await browse(q("react dashboard"))), [
      "React dashboard build",
    ]);
    assert.deepEqual(titlesOf(await browse(q("c++"))), [
      "C++ firmware developer",
    ]);

    // Special characters are plain text, never a broken or greedy pattern.
    const dotStar = await browse(q(".*"));
    assert.equal(dotStar.status, 200);
    assert.deepEqual(titlesOf(dotStar), []);
    const bracket = await browse(q("("));
    assert.equal(bracket.status, 200);
    assert.deepEqual(titlesOf(bracket), []);

    // Whitespace-only search means no search.
    assert.equal((await browse(q("   "))).body.pagination.total, 5);
  });

  it("filters by category, currency, budget range and skill, and rejects invalid filters", async () => {
    const job = (title, category, amount, currency, skills) =>
      open({ title, category, budget: { amount, currency }, skills });

    await job("Job J1", "web-development", 100, "USD", ["react"]);
    await job("Job J2", "web-development", 500, "USD", ["react", "node.js"]);
    await job("Job J3", "design", 500, "USD", ["figma"]);
    await job("Job J4", "web-development", 500, "EUR", ["react"]);
    await job("Job J5", "design", 90000, "INR", ["figma"]);

    const titles = async (query) => sortedTitlesOf(await browse(query));

    assert.deepEqual(await titles("?category=design"), ["Job J3", "Job J5"]);
    assert.deepEqual(await titles("?currency=USD"), [
      "Job J1",
      "Job J2",
      "Job J3",
    ]);
    assert.deepEqual(
      await titles("?currency=usd&minBudget=100&maxBudget=500"),
      ["Job J1", "Job J2", "Job J3"],
    );
    assert.deepEqual(await titles("?currency=USD&minBudget=101"), [
      "Job J2",
      "Job J3",
    ]);
    assert.deepEqual(await titles("?currency=USD&maxBudget=499"), ["Job J1"]);
    assert.deepEqual(await titles("?skill=node.js"), ["Job J2"]);
    assert.deepEqual(await titles("?skill=REACT"), [
      "Job J1",
      "Job J2",
      "Job J4",
    ]);
    assert.deepEqual(
      await titles("?category=web-development&currency=USD&minBudget=200"),
      ["Job J2"],
    );

    const bad = [
      ["?minBudget=100", "currency"],
      ["?sort=budget_high", "currency"],
      ["?currency=USD&minBudget=500&maxBudget=100", "maxBudget"],
      ["?currency=XYZ", "currency"],
      ["?category=plumbing", "category"],
      ["?currency=USD&minBudget=abc", "minBudget"],
      ["?currency=USD&minBudget=-5", "minBudget"],
      ["?currency=USD&maxBudget=10000001", "maxBudget"],
      ["?skill=bad!skill", "skill"],
      ["?skill=x", "skill"],
      [`?q=${"x".repeat(101)}`, "q"],
      ["?q=a&q=b", "q"],
      ["?category=design&category=marketing", "category"],
      ["?sort=cheapest", "sort"],
    ];
    for (const [query, field] of bad) {
      const response = await browse(query);

      assert.equal(response.status, 400, `expected 400 for ${query}`);
      assert.ok(
        response.body.errors[field],
        `expected an error for ${field} in ${query}`,
      );
    }

    // Unknown parameters are ignored.
    assert.equal((await browse("?unknown=1")).body.pagination.total, 5);
  });

  it("sorts by newest, deadline and budget, with budget sorts tied to a currency", async () => {
    const job = (title, amount, currency, deadlineDays, published) =>
      open({
        title,
        budget: { amount, currency },
        deadline: dateInDays(deadlineDays),
        publishedAt: new Date(published),
      });

    await job("Job A", 300, "USD", 30, "2026-01-01T00:00:00Z");
    await job("Job B", 100, "USD", 10, "2026-01-03T00:00:00Z");
    await job("Job C", 200, "USD", 40, "2026-01-02T00:00:00Z");
    await job("Job D", 1000, "EUR", 20, "2026-01-04T00:00:00Z");

    assert.deepEqual(
      titlesOf(await browse()),
      ["Job D", "Job B", "Job C", "Job A"],
      "default is newest",
    );
    assert.deepEqual(titlesOf(await browse("?sort=newest")), [
      "Job D",
      "Job B",
      "Job C",
      "Job A",
    ]);
    assert.deepEqual(titlesOf(await browse("?sort=deadline")), [
      "Job B",
      "Job D",
      "Job A",
      "Job C",
    ]);
    assert.deepEqual(titlesOf(await browse("?sort=budget_high&currency=USD")), [
      "Job A",
      "Job C",
      "Job B",
    ]);
    assert.deepEqual(titlesOf(await browse("?sort=budget_low&currency=USD")), [
      "Job B",
      "Job C",
      "Job A",
    ]);

    const withoutCurrency = await browse("?sort=budget_low");
    assert.equal(withoutCurrency.status, 400);
  });

  it("paginates filtered results consistently", async () => {
    for (let index = 1; index <= 12; index += 1) {
      await open({ title: `Design job ${index}`, category: "design" });
    }
    for (let index = 1; index <= 5; index += 1) {
      await open({ title: `Other job ${index}`, category: "marketing" });
    }

    const pages = [];
    for (const page of [1, 2, 3]) {
      pages.push(await browse(`?category=design&limit=5&page=${page}`));
    }

    assert.deepEqual(
      pages.map((response) => response.body.jobs.length),
      [5, 5, 2],
    );
    assert.equal(pages[0].body.pagination.total, 12);
    assert.equal(pages[0].body.pagination.totalPages, 3);
    assert.equal(pages[2].body.pagination.hasNextPage, false);

    const ids = pages.flatMap((response) =>
      response.body.jobs.map((item) => item.id),
    );
    assert.equal(new Set(ids).size, 12, "no job may repeat or be skipped");
    assert.ok(
      pages.every((response) =>
        response.body.jobs.every((item) => item.category === "design"),
      ),
    );
  });

  it("never shows non-open jobs or private data through search", async () => {
    for (const status of [
      "draft",
      "assigned",
      "in_progress",
      "completed",
      "cancelled",
    ]) {
      await seedJob(customer, {
        status,
        title: `Hidden secret ${status}`,
        skills: ["secret"],
      });
    }
    await open({ title: "Visible secret job", skills: ["secret"] });

    for (const query of [q("secret"), "?skill=secret"]) {
      const response = await browse(query);

      assert.deepEqual(titlesOf(response), ["Visible secret job"]);
      assert.equal(response.body.jobs[0].statusHistory, undefined);
      assert.ok(
        !JSON.stringify(response.body).includes("@example.com"),
        "an email address leaked",
      );
    }

    assert.equal((await call("get", "/api/jobs", customer)).status, 403);
    assert.equal((await call("get", "/api/jobs")).status, 401);
  });

  it("searches, filters and sorts only the customer's own jobs", async () => {
    const own = (title, overrides = {}) =>
      seedJob(customer, { title, ...overrides });

    await own("Website redesign", { status: "draft", deadline: dateInDays(5) });
    await own("Website hosting setup", {
      status: "open",
      deadline: dateInDays(1),
      description: "Set up hosting and a domain for the site.",
    });
    await own("Logo work", {
      status: "cancelled",
      category: "design",
      deadline: dateInDays(3),
      description: "Create a new brand mark and a colour palette.",
    });
    await own("zebra task", {
      status: "open",
      deadline: dateInDays(2),
      description: "Something about a website in the description.",
    });
    await seedJob(otherCustomer, {
      status: "open",
      title: "Website for someone else",
    });

    assert.deepEqual(
      (await mine(q("website"))).body.jobs.map((job) => job.title).sort(),
      ["Website hosting setup", "Website redesign", "zebra task"],
      "title and description, own jobs only",
    );
    assert.deepEqual(
      (await mine(`${q("website")}&status=open`)).body.jobs
        .map((job) => job.title)
        .sort(),
      ["Website hosting setup", "zebra task"],
    );
    assert.deepEqual(titlesOf(await mine("?category=design")), ["Logo work"]);

    assert.deepEqual(titlesOf(await mine("?sort=title")), [
      "Logo work",
      "Website hosting setup",
      "Website redesign",
      "zebra task",
    ]);
    assert.deepEqual(titlesOf(await mine("?sort=deadline")), [
      "Website hosting setup",
      "zebra task",
      "Logo work",
      "Website redesign",
    ]);

    for (const query of [
      "?sort=cheapest",
      "?category=plumbing",
      `?q=${"x".repeat(101)}`,
      "?q=a&q=b",
      "?status=archived",
    ]) {
      assert.equal(
        (await mine(query)).status,
        400,
        `expected 400 for ${query}`,
      );
    }
    assert.equal((await call("get", "/api/jobs/mine", worker)).status, 403);
  });
});
