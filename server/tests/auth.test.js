import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import AdminUser from "../src/models/adminUser.js";
import {
  authCookieName,
  authCookieMaxAgeMs,
  getAuthSecret,
  getCookieOptions,
  isPlaceholderValue
} from "../src/config/auth.js";
import {
  currentSession,
  login,
  logout,
  validateLogin
} from "../src/controllers/authController.js";
import { requireAuth } from "../src/middleware/requireAuth.js";

function runMiddleware(middleware, req) {
  let error;
  middleware(req, {}, (nextError) => {
    error = nextError;
  });
  return error;
}

function responseDouble() {
  return {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    cookie(name, value, options) {
      this.cookieValue = { name, value, options };
      return this;
    },
    clearCookie(name, options) {
      this.clearedCookie = { name, options };
      return this;
    },
    end() {
      this.ended = true;
      return this;
    }
  };
}

test("login validation accepts normalized email and rejects malformed input", () => {
  const req = { body: { email: " ADMIN@EXAMPLE.COM ", password: "passphrase" } };
  assert.equal(runMiddleware(validateLogin, req), undefined);
  assert.deepEqual(req.loginCredentials, {
    email: "admin@example.com",
    password: "passphrase"
  });

  assert.match(
    runMiddleware(validateLogin, { body: { email: "bad", password: "pass" } }).message,
    /valid email/
  );
  assert.match(
    runMiddleware(validateLogin, { body: { email: "a@b.com", password: "pass", role: "admin" } }).message,
    /only email and password/
  );
  assert.match(
    runMiddleware(validateLogin, { body: [] }).message,
    /JSON object/
  );
});

test("auth cookie is HTTP-only, strict same-site, and secure in production", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";

  assert.deepEqual(getCookieOptions(), {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/",
    maxAge: authCookieMaxAgeMs
  });

  if (originalNodeEnv === undefined) {
    delete process.env.NODE_ENV;
  } else {
    process.env.NODE_ENV = originalNodeEnv;
  }
});

test("auth configuration rejects the example JWT placeholder", () => {
  const originalSecret = process.env.AUTH_TOKEN_SECRET;
  process.env.AUTH_TOKEN_SECRET = "replace-with-at-least-32-random-characters";
  assert.throws(getAuthSecret, /non-placeholder value/);
  assert.equal(isPlaceholderValue("replace-with-a-unique-password"), true);
  assert.equal(isPlaceholderValue("real-random-secret-value"), false);
  if (originalSecret === undefined) {
    delete process.env.AUTH_TOKEN_SECRET;
  } else {
    process.env.AUTH_TOKEN_SECRET = originalSecret;
  }
});

test("requireAuth rejects absent and invalid cookies", () => {
  const noCookieResponse = responseDouble();
  requireAuth({ cookies: {} }, noCookieResponse, () => assert.fail("must reject"));
  assert.equal(noCookieResponse.statusCode, 401);

  process.env.AUTH_TOKEN_SECRET = "a".repeat(32);
  const invalidResponse = responseDouble();
  requireAuth(
    { cookies: { [authCookieName]: "not-a-jwt" } },
    invalidResponse,
    () => assert.fail("must reject")
  );
  assert.equal(invalidResponse.statusCode, 401);
});

test("requireAuth accepts a signed admin session", () => {
  process.env.AUTH_TOKEN_SECRET = "b".repeat(32);
  const token = jwt.sign(
    { email: "admin@example.com", role: "admin" },
    getAuthSecret(),
    { subject: "0123456789abcdef01234567", expiresIn: "1h" }
  );
  const req = { cookies: { [authCookieName]: token } };

  assert.equal(runMiddleware(requireAuth, req), undefined);
  assert.deepEqual(req.auth, {
    userId: "0123456789abcdef01234567",
    email: "admin@example.com"
  });
});

test("login sets an expiring cookie and returns only safe user fields", async (t) => {
  process.env.AUTH_TOKEN_SECRET = "c".repeat(32);
  t.mock.method(AdminUser, "findOne", () => ({
    select: async () => ({
      id: "0123456789abcdef01234567",
      email: "admin@example.com",
      passwordHash: "hashed-password"
    })
  }));
  t.mock.method(bcrypt, "compare", async () => true);
  const res = responseDouble();

  await login(
    { loginCredentials: { email: "admin@example.com", password: "secret" } },
    res,
    (error) => {
      throw error;
    }
  );

  assert.equal(res.cookieValue.name, authCookieName);
  assert.equal(res.cookieValue.options.httpOnly, true);
  assert.equal(res.cookieValue.options.sameSite, "strict");
  assert.deepEqual(res.body, {
    data: {
      user: { id: "0123456789abcdef01234567", email: "admin@example.com" }
    }
  });
  assert.equal("passwordHash" in res.body.data.user, false);
});

test("login compares unknown users against a dummy bcrypt hash", async (t) => {
  t.mock.method(AdminUser, "findOne", () => ({
    select: async () => null
  }));
  let comparedHash;
  t.mock.method(bcrypt, "compare", async (_password, passwordHash) => {
    comparedHash = passwordHash;
    return false;
  });
  const res = responseDouble();

  await login(
    { loginCredentials: { email: "missing@example.com", password: "secret" } },
    res,
    (error) => {
      throw error;
    }
  );

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { error: { message: "Invalid email or password." } });
  assert.match(comparedHash, /^\$2[aby]\$/);
});

test("logout clears the session cookie with matching path and security flags", () => {
  const res = responseDouble();
  logout({}, res);

  assert.equal(res.statusCode, 204);
  assert.equal(res.clearedCookie.name, authCookieName);
  assert.deepEqual(res.clearedCookie.options, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/"
  });
});

test("current session returns only the authenticated admin profile", async (t) => {
  t.mock.method(AdminUser, "findById", () => ({
    select: async () => ({ id: "admin-id", email: "admin@example.com" })
  }));
  const res = responseDouble();

  await currentSession(
    { auth: { userId: "admin-id" } },
    res,
    (error) => {
      throw error;
    }
  );

  assert.deepEqual(res.body, {
    data: { user: { id: "admin-id", email: "admin@example.com" } }
  });
});
