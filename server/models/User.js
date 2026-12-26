import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: {
      type: String,
      minlength: 8,
      select: false,
      required() {
        return this.authProvider !== "google";
      }
    },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    authProvider: { type: String, enum: ["local", "google", "both"], default: "local" },
    googleSub: { type: String, sparse: true, unique: true },
    emailVerified: { type: Boolean, default: false },
    passwordChangedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", userSchema);
