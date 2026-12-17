import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import AdminUser from "../models/adminUser.js";
import {
  authCookieMaxAgeMs,
  authCookieName,
  getAuthSecret,
  getCookieOptions
} from "../config/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { InputError } from "../validators/input.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const dummyPasswordHashPromise = bcrypt.hash("fleettrack-invalid-login-dummy", 12);

export function validateLogin(req, res, next) {
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return next(new InputError("Request body must be a JSON object."));
  }
  const keys = Object.keys(body);
  if (keys.some((key) => key !== "email" && key !== "password")) {
    return next(new InputError("Login accepts only email and password."));
  }
  if (typeof body.email !== "string" || !emailPattern.test(body.email.trim())) {
    return next(new InputError("A valid email is required."));
  }
  if (typeof body.password !== "string" || body.password.length < 1 || body.password.length > 200) {
    return next(new InputError("A valid password is required."));
  }
  req.loginCredentials = {
    email: body.email.trim().toLowerCase(),
    password: body.password
  };
  next();
}

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.loginCredentials;
  const user = await AdminUser.findOne({ email }).select("+passwordHash");
  const passwordMatches = await bcrypt.compare(
    password,
    user?.passwordHash || (await dummyPasswordHashPromise)
  );
  const matches = Boolean(user) && passwordMatches;

  if (!matches) {
    return res.status(401).json({ error: { message: "Invalid email or password." } });
  }

  const token = jwt.sign(
    { email: user.email, role: "admin" },
    getAuthSecret(),
    {
      algorithm: "HS256",
      subject: user.id,
      expiresIn: "8h"
    }
  );
  res.cookie(authCookieName, token, getCookieOptions());
  res.json({ data: { user: { id: user.id, email: user.email } } });
});

export const logout = (req, res) => {
  res.clearCookie(authCookieName, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/"
  });
  res.status(204).end();
};

export const currentSession = asyncHandler(async (req, res) => {
  const user = await AdminUser.findById(req.auth.userId).select("email");
  if (!user) {
    return res.status(401).json({ error: { message: "Invalid session." } });
  }
  res.json({ data: { user: { id: user.id, email: user.email } } });
});

export function validateAuthConfiguration() {
  getAuthSecret();
}
