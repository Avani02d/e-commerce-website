import mongoose from "mongoose";
import User from "../models/User.js";

export async function adminOnly(req, res, next) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
  }

  if (mongoose.connection.readyState === 1) {
    const user = await User.findById(req.user.id).select("role").lean();
    if (!user || user.role !== "admin") {
      return res.status(403).json({ message: "Admin access required" });
    }
  }

  next();
}
