import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { verifyGoogleIdToken } from "../services/googleAuthService.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createToken(user) {
  if (!process.env.JWT_SECRET) {
    const error = new Error("Authentication service is not configured");
    error.statusCode = 503;
    throw error;
  }
  return jwt.sign(
    { id: user._id.toString(), email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { algorithm: "HS256", expiresIn: "7d" }
  );
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    authProvider: user.authProvider || "local",
    googleLinked: Boolean(user.googleSub),
    emailVerified: Boolean(user.emailVerified),
    createdAt: user.createdAt
  };
}

export function getAuthProviders(_req, res) {
  const googleClientId = process.env.GOOGLE_CLIENT_ID || "";
  res.json({
    local: true,
    googleEnabled: Boolean(googleClientId),
    googleClientId: googleClientId || null
  });
}

export async function register(req, res) {
  const { name, email, password } = req.body || {};
  if (typeof name !== "string" || typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ message: "Name, email, and password are required" });
  }

  const trimmedName = name.trim();
  const normalizedEmail = email.toLowerCase().trim();

  if (!trimmedName || trimmedName.length > 80) {
    return res.status(400).json({ message: "Name must be between 1 and 80 characters" });
  }
  if (!EMAIL_PATTERN.test(normalizedEmail) || normalizedEmail.length > 254) {
    return res.status(400).json({ message: "Please provide a valid email address" });
  }
  if (password.length < 8 || password.length > 128) {
    return res.status(400).json({ message: "Password must be between 8 and 128 characters" });
  }

  if (await User.exists({ email: normalizedEmail })) {
    return res.status(409).json({ message: "Email is already registered" });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    name: trimmedName,
    email: normalizedEmail,
    password: passwordHash,
    role: "user",
    authProvider: "local"
  });
  res.status(201).json({ user: publicUser(user), token: createToken(user) });
}

export async function login(req, res) {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select("+password");
  if (!user || !user.password || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: "Invalid email or password" });
  }
  res.json({ user: publicUser(user), token: createToken(user) });
}

export async function googleSignIn(req, res) {
  let identity;
  try {
    identity = await verifyGoogleIdToken(req.body?.idToken);
  } catch (error) {
    return res.status(error.statusCode || 401).json({ message: error.message });
  }

  // Primary lookup strictly by immutable Google subject identifier.
  let user = await User.findOne({ googleSub: identity.sub });
  if (user) {
    return res.json({ user: publicUser(user), token: createToken(user) });
  }

  // NEVER auto-link an existing password-based account merely because email matches.
  const existingByEmail = await User.findOne({ email: identity.email });
  if (existingByEmail) {
    return res.status(409).json({
      message: "An account with this email already exists. Please sign in with your password to link Google securely."
    });
  }

  // Always create new OAuth accounts as normal "user" — never admin.
  user = await User.create({
    name: identity.name,
    email: identity.email,
    role: "user",
    authProvider: "google",
    googleSub: identity.sub,
    emailVerified: true
  });
  res.status(201).json({ user: publicUser(user), token: createToken(user) });
}

export async function linkGoogleAccount(req, res) {
  let identity;
  try {
    identity = await verifyGoogleIdToken(req.body?.idToken);
  } catch (error) {
    return res.status(error.statusCode || 401).json({ message: error.message });
  }

  const conflict = await User.findOne({ googleSub: identity.sub });
  if (conflict && conflict._id.toString() !== req.user.id) {
    return res.status(409).json({ message: "This Google account is already linked to another Shopwise+ user" });
  }

  const user = await User.findById(req.user.id).select("+password");
  if (!user) return res.status(404).json({ message: "User not found" });
  if (user.email !== identity.email) {
    return res.status(400).json({ message: "Google account email must match your signed-in account email to link" });
  }

  user.googleSub = identity.sub;
  user.emailVerified = true;
  user.authProvider = user.password ? "both" : "google";
  await user.save();

  res.json({ user: publicUser(user), token: createToken(user) });
}

export async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json({ user: publicUser(user) });
}
