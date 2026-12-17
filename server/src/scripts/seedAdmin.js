import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { connectToDatabase } from "../config/database.js";
import { getAuthSecret, isPlaceholderValue } from "../config/auth.js";
import AdminUser from "../models/adminUser.js";

dotenv.config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

try {
  getAuthSecret();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("ADMIN_EMAIL must be a valid email address.");
  }
  if (/^(?:example|test)\./i.test(email.split("@")[1]) || email.endsWith("@localhost")) {
    throw new Error("ADMIN_EMAIL must not use a placeholder domain.");
  }
  if (!password || password.length < 12 || password.length > 200 || isPlaceholderValue(password)) {
    throw new Error("ADMIN_PASSWORD must contain 12 to 200 characters.");
  }

  await connectToDatabase();
  if (await AdminUser.exists({})) {
    throw new Error("An administrator already exists; refusing to replace credentials.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await AdminUser.create({ email, passwordHash });
  console.log(`Administrator ${email} created.`);
} catch (error) {
  const message =
    error.message.startsWith("AUTH_TOKEN_SECRET") ||
    error.message.startsWith("ADMIN_EMAIL") ||
    error.message.startsWith("ADMIN_PASSWORD") ||
    error.message.startsWith("An administrator already exists")
      ? error.message
      : "Failed to provision administrator. Check server configuration and database availability.";
  console.error(message);
  process.exitCode = 1;
} finally {
  const mongoose = await import("mongoose");
  await mongoose.default.disconnect();
}
