import "./setup.js";
import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import app from "../src/app.js";
import { env } from "../src/config/env.js";
import User from "../src/models/User.js";
import { apiLimiter } from "../src/middleware/rateLimiters.js";
import { setupDatabase, clearDatabase, teardownDatabase } from "./helpers.js";
import { seedUsers } from "./protectedApp.js";
import { customerBody } from "./authHelpers.js";

const TRUSTED_ORIGIN = new URL(env.clientUrl).origin;
const EVIL_ORIGIN = "https://evil.example";
const ORIGIN_BLOCKED = { message: "Request origin is not allowed" };

describe("security", () => {
  before(setupDatabase);
  beforeEach(async () => {
    await clearDatabase();
    await seedUsers(); // one customer (asha@example.com) and one worker
  });
  after(teardownDatabase);

  describe("security headers (helmet)", () => {
    it("sets the standard security headers and hides X-Powered-By", async () => {
      const response = await request(app).get("/api/health");

      assert.equal(response.status, 200);
      assert.equal(response.headers["x-content-type-options"], "nosniff");
      assert.ok(response.headers["x-frame-options"], "missing X-Frame-Options");
      assert.ok(response.headers["referrer-policy"], "missing Referrer-Policy");
      assert.ok(
        response.headers["content-security-policy"],
        "missing Content-Security-Policy",
      );
      assert.ok(
        response.headers["strict-transport-security"],
        "missing Strict-Transport-Security",
      );
      assert.equal(response.headers["x-powered-by"], undefined);
    });

    it("also sets them on error responses", async () => {
      const notFound = await request(app).get("/api/does-not-exist");
      assert.equal(notFound.status, 404);
      assert.equal(notFound.headers["x-content-type-options"], "nosniff");

      const unauthorized = await request(app).get("/api/auth/me");
      assert.equal(unauthorized.status, 401);
      assert.equal(unauthorized.headers["x-content-type-options"], "nosniff");
    });
  });

  describe("Origin check", () => {
    it("allows state-changing requests from the trusted origin", async () => {
      const response = await request(app)
        .post("/api/auth/logout")
        .set("Origin", TRUSTED_ORIGIN);

      assert.equal(response.status, 200);
    });

    it("allows state-changing requests that carry no Origin header (curl, tools, tests)", async () => {
      const response = await request(app).post("/api/auth/logout");

      assert.equal(response.status, 200);
    });

    it("blocks state-changing requests from any other origin with 403", async () => {
      const flippedScheme = TRUSTED_ORIGIN.startsWith("https://")
        ? TRUSTED_ORIGIN.replace("https://", "http://")
        : TRUSTED_ORIGIN.replace("http://", "https://");

      const badOrigins = [
        EVIL_ORIGIN,
        "null",
        `${TRUSTED_ORIGIN}.evil.example`, // look-alike domain
        flippedScheme, // same host, different scheme
      ];

      for (const origin of badOrigins) {
        const response = await request(app)
          .post("/api/auth/logout")
          .set("Origin", origin);

        assert.equal(
          response.status,
          403,
          `expected 403 for Origin: ${origin}`,
        );
        assert.deepEqual(response.body, ORIGIN_BLOCKED);
      }
    });

    it("stops registration and login from another origin before they do anything", async () => {
      const usersBefore = await User.countDocuments();

      const registration = await request(app)
        .post("/api/auth/register/customer")
        .set("Origin", EVIL_ORIGIN)
        .send(customerBody({ email: "new@example.com" }));

      assert.equal(registration.status, 403);
      assert.equal(await User.countDocuments(), usersBefore);
      assert.equal(await User.findOne({ email: "new@example.com" }), null);

      const loginAttempt = await request(app)
        .post("/api/auth/login")
        .set("Origin", EVIL_ORIGIN)
        .send({ email: "asha@example.com", password: "Password123" }); // correct credentials

      assert.equal(loginAttempt.status, 403);
      assert.equal(
        loginAttempt.headers["set-cookie"],
        undefined,
        "no session may be created",
      );
    });

    it("checks every state-changing method, not only POST", async () => {
      for (const method of ["put", "patch", "delete"]) {
        const blocked = await request(app)
          [method]("/api/anything")
          .set("Origin", EVIL_ORIGIN);
        assert.equal(
          blocked.status,
          403,
          `${method.toUpperCase()} from a foreign origin`,
        );

        const trusted = await request(app)
          [method]("/api/anything")
          .set("Origin", TRUSTED_ORIGIN);
        assert.equal(
          trusted.status,
          404,
          `${method.toUpperCase()} from the trusted origin`,
        );
      }
    });

    it("does not block read-only requests", async () => {
      const response = await request(app)
        .get("/api/health")
        .set("Origin", EVIL_ORIGIN);

      assert.equal(response.status, 200);
    });
  });

  describe("CORS", () => {
    it("only ever grants access to the configured origin", async () => {
      const response = await request(app)
        .get("/api/health")
        .set("Origin", EVIL_ORIGIN);

      assert.equal(
        response.headers["access-control-allow-origin"],
        env.clientUrl,
      );
      assert.equal(
        response.headers["access-control-allow-credentials"],
        "true",
      );
    });

    it("answers browser preflight requests", async () => {
      const response = await request(app)
        .options("/api/auth/login")
        .set("Origin", TRUSTED_ORIGIN)
        .set("Access-Control-Request-Method", "POST")
        .set("Access-Control-Request-Headers", "content-type");

      assert.equal(response.status, 204);
      assert.equal(
        response.headers["access-control-allow-origin"],
        env.clientUrl,
      );
      assert.match(response.headers["access-control-allow-methods"], /POST/);
    });
  });

  describe("general API rate limiter", () => {
    it("is bypassed in test mode so automated tests are never throttled", async () => {
      const miniApp = express();
      miniApp.get("/limited", apiLimiter, (req, res) => res.json({ ok: true }));
      const server = miniApp.listen(0);

      try {
        // The real limit is 300, so a limiter that was NOT bypassed would block request 301.
        for (let i = 0; i < 320; i += 1) {
          const response = await request(server).get("/limited");
          assert.equal(
            response.status,
            200,
            `request ${i + 1} should not be limited`,
          );
        }
      } finally {
        server.close();
      }
    });
  });
});
