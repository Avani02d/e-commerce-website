import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";

export async function protect(req, res, next) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : null;

  if (!token || !process.env.JWT_SECRET) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    if (!decoded || typeof decoded.id !== "string" || !mongoose.isValidObjectId(decoded.id)) {
      return res.status(401).json({ message: "Invalid or expired token" });
    }
    let role = typeof decoded.role === "string" ? decoded.role : "user";
    if (mongoose.connection.readyState === 1) {
      const user = await User.findById(decoded.id).select("passwordChangedAt role").lean();
      // The database decides the role, not the token: a change applies at once, everywhere.
      role = user?.role || "user";
      if (user?.passwordChangedAt && typeof decoded.iat === "number" && decoded.iat * 1000 < user.passwordChangedAt.getTime() - 1000) {
        return res.status(401).json({ message: "Session expired after password reset. Please sign in again." });
      }
    }
    req.user = {
      id: decoded.id,
      email: typeof decoded.email === "string" ? decoded.email : undefined,
      role
    };
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
}

export function optionalProtect(req, _res, next) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : null;

  if (!token || !process.env.JWT_SECRET) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    if (decoded && typeof decoded.id === "string" && mongoose.isValidObjectId(decoded.id)) {
      req.user = {
        id: decoded.id,
        email: typeof decoded.email === "string" ? decoded.email : undefined,
        role: typeof decoded.role === "string" ? decoded.role : "user"
      };
    }
  } catch {
    // Guest fallback when optional token is invalid or expired.
  }
  next();
}
