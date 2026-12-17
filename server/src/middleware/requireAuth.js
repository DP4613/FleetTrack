import jwt from "jsonwebtoken";
import { authCookieName, getAuthSecret } from "../config/auth.js";

export function requireAuth(req, res, next) {
  const token = req.cookies?.[authCookieName];
  if (!token) {
    return res.status(401).json({ error: { message: "Authentication required." } });
  }

  try {
    const claims = jwt.verify(token, getAuthSecret(), { algorithms: ["HS256"] });
    if (typeof claims.sub !== "string" || claims.role !== "admin") {
      return res.status(401).json({ error: { message: "Invalid session." } });
    }
    req.auth = { userId: claims.sub, email: claims.email };
    next();
  } catch {
    res.status(401).json({ error: { message: "Invalid or expired session." } });
  }
}
