import "./setup.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import {
  createRateLimiter,
  loginLimiter,
  registerLimiter,
} from "../src/middleware/rateLimiters.js";
import { errorHandler } from "../src/middleware/errorHandler.js";

// A tiny app with one rate-limited route, to test limiters in isolation.
const buildApp = (limiter) => {
  const app = express();
  app.post("/limited", limiter, (req, res) => res.json({ ok: true }));
  app.use(errorHandler);
  return app;
};

describe("rate limiters", () => {
  it("allows requests up to the limit, then answers 429 with a JSON message", async () => {
    const app = buildApp(
      createRateLimiter({ windowMs: 60_000, limit: 2, message: "Slow down" }),
    );

    assert.equal((await request(app).post("/limited")).status, 200);
    assert.equal((await request(app).post("/limited")).status, 200);

    const blocked = await request(app).post("/limited");
    assert.equal(blocked.status, 429);
    assert.deepEqual(blocked.body, { message: "Slow down" });
  });

  it("tells blocked clients how many seconds to wait", async () => {
    const app = buildApp(
      createRateLimiter({ windowMs: 60_000, limit: 1, message: "Slow down" }),
    );

    await request(app).post("/limited");
    const blocked = await request(app).post("/limited");

    const retryAfter = Number(blocked.headers["retry-after"]);
    assert.equal(blocked.status, 429);
    assert.ok(
      retryAfter >= 1 && retryAfter <= 60,
      `unexpected Retry-After: ${retryAfter}`,
    );
  });

  it("does not limit the real login and register limiters in test mode", async () => {
    for (const limiter of [loginLimiter, registerLimiter]) {
      const app = buildApp(limiter);

      for (let i = 0; i < 25; i += 1) {
        const response = await request(app).post("/limited");
        assert.equal(
          response.status,
          200,
          `request ${i + 1} should not be limited`,
        );
      }
    }
  });
});
