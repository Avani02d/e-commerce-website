import { createApp } from "../server/app.js";
import { connectDB } from "../server/config/db.js";
import { validateEnv } from "../server/config/env.js";

let cachedApp = null;
let envValidated = false;
let envInitError = null;

function ensureInitialized() {
  if (!envValidated) {
    try {
      validateEnv();
      envInitError = null;
    } catch (error) {
      envInitError = error;
      console.error("[vercel] Environment validation failed:", error.message);
    } finally {
      envValidated = true;
    }
  }

  if (!cachedApp && !envInitError) {
    cachedApp = createApp({ serveClientDist: false });
  }
}

export default async function handler(req, res) {
  ensureInitialized();

  if (envInitError) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify({ message: "Server configuration error" }));
    return;
  }

  // Reuses warm connection or shared in-flight connect promise; safely returns
  // false on outage so Express databaseRequired middleware responds with HTTP 503.
  await connectDB();

  return cachedApp(req, res);
}
