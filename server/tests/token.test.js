import "./setup.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { env } from "../src/config/env.js";
import {
  AUTH_COOKIE_NAME,
  signToken,
  verifyToken,
  getAuthCookieOptions,
  setAuthCookie,
  clearAuthCookie,
} from "../src/utils/token.js";

const USER_ID = "64b7f0c2a1b2c3d4e5f60718";
const SECONDS_PER_DAY = 24 * 60 * 60;

const base64url = (object) =>
  Buffer.from(JSON.stringify(object)).toString("base64url");
const nowInSeconds = () => Math.floor(Date.now() / 1000);

describe("token utilities", () => {
  it("signs a token that verifies back to the same user id", () => {
    const token = signToken(USER_ID);

    assert.equal(typeof token, "string");
    assert.equal(token.split(".").length, 3);
    assert.equal(verifyToken(token).sub, USER_ID);
  });

  it("puts only the user id and standard claims in the token", () => {
    const payload = verifyToken(signToken(USER_ID));

    assert.deepEqual(Object.keys(payload).sort(), ["exp", "iat", "iss", "sub"]);
  });

  it("expires after JWT_EXPIRES_IN_DAYS", () => {
    const payload = verifyToken(signToken(USER_ID));

    assert.equal(
      payload.exp - payload.iat,
      env.jwtExpiresInDays * SECONDS_PER_DAY,
    );
  });

  it("rejects a token whose payload was tampered with", () => {
    const token = signToken(USER_ID);
    const [header, payload, signature] = token.split(".");
    const original = JSON.parse(Buffer.from(payload, "base64url").toString());
    const forgedPayload = base64url({ ...original, sub: "someone-else" });

    assert.throws(() =>
      verifyToken([header, forgedPayload, signature].join(".")),
    );
  });

  it("rejects a token signed with a different secret", () => {
    const token = jwt.sign({ sub: USER_ID }, "x".repeat(40), {
      issuer: "proofloop",
    });

    assert.throws(() => verifyToken(token));
  });

  it("rejects an expired token", () => {
    const token = jwt.sign(
      { sub: USER_ID, exp: nowInSeconds() - 60 },
      env.jwtSecret,
      {
        issuer: "proofloop",
      },
    );

    assert.throws(() => verifyToken(token), { name: "TokenExpiredError" });
  });

  it("rejects an unsigned (alg: none) token", () => {
    const token = [
      base64url({ alg: "none", typ: "JWT" }),
      base64url({ sub: USER_ID, iss: "proofloop" }),
      "",
    ].join(".");

    assert.throws(() => verifyToken(token));
  });

  it("rejects a token from a different issuer", () => {
    const token = jwt.sign({ sub: USER_ID }, env.jwtSecret, {
      issuer: "someone-else",
    });

    assert.throws(() => verifyToken(token));
  });

  it("rejects garbage input", () => {
    assert.throws(() => verifyToken("not-a-token"));
    assert.throws(() => verifyToken(""));
  });

  it("builds httpOnly, SameSite=Lax cookie options", () => {
    const options = getAuthCookieOptions();

    assert.equal(options.httpOnly, true);
    assert.equal(options.sameSite, "lax");
    assert.equal(options.path, "/");
    assert.equal(options.secure, false); // only true in production
    assert.equal(options.maxAge, env.jwtExpiresInDays * SECONDS_PER_DAY * 1000);
  });

  it("sets and clears the cookie under the auth cookie name", () => {
    const calls = [];
    const fakeRes = {
      cookie: (...args) => calls.push(["cookie", ...args]),
      clearCookie: (...args) => calls.push(["clearCookie", ...args]),
    };

    setAuthCookie(fakeRes, "abc");
    clearAuthCookie(fakeRes);

    assert.equal(calls[0][0], "cookie");
    assert.equal(calls[0][1], AUTH_COOKIE_NAME);
    assert.equal(calls[0][2], "abc");
    assert.equal(calls[0][3].httpOnly, true);

    assert.equal(calls[1][0], "clearCookie");
    assert.equal(calls[1][1], AUTH_COOKIE_NAME);
    assert.equal(calls[1][2].httpOnly, true);
    assert.equal(calls[1][2].maxAge, undefined);
  });
});
