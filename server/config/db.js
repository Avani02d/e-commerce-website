import mongoose from "mongoose";

const CACHE_KEY = "__shopwiseMongoose";

function getCache() {
  if (!globalThis[CACHE_KEY]) {
    globalThis[CACHE_KEY] = { conn: null, promise: null, uri: null };
  }
  return globalThis[CACHE_KEY];
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

export function resetDatabaseCache() {
  const cache = getCache();
  cache.conn = null;
  cache.promise = null;
  cache.uri = null;
}

/**
 * Serverless-safe MongoDB connection manager.
 * - Reuses active warm connections across invocations.
 * - Deduplicates concurrent cold-start connect attempts via a shared promise.
 * - Clears failed promises so subsequent requests can recover automatically.
 * - Tunes connection pool size and disables autoIndex in serverless production.
 */
export async function connectDB({ uri = process.env.MONGO_URI } = {}) {
  if (!uri) {
    console.warn("MONGO_URI is not configured; running without MongoDB.");
    return false;
  }

  const cache = getCache();
  const isServerless = process.env.VERCEL === "1" || process.env.SERVERLESS === "true";
  const isProd = process.env.NODE_ENV === "production";

  // Reuse an already-connected Mongoose instance targeting the same URI.
  if (cache.conn && mongoose.connection.readyState === 1 && cache.uri === uri) {
    return true;
  }

  // If the connection dropped, clear stale references before reconnecting.
  if (mongoose.connection.readyState === 0 && cache.conn) {
    cache.conn = null;
    cache.promise = null;
  }

  if (!cache.promise || cache.uri !== uri) {
    cache.uri = uri;
    const options = {
      maxPoolSize: isServerless ? 5 : 10,
      minPoolSize: 0,
      maxIdleTimeMS: 30000,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      autoIndex: !(isServerless && isProd)
    };

    cache.promise = mongoose
      .connect(uri, options)
      .then((instance) => {
        cache.conn = instance;
        console.log("MongoDB connected");
        return true;
      })
      .catch((error) => {
        cache.conn = null;
        cache.promise = null;
        console.error("MongoDB connection failed:", error.message);
        return false;
      });
  }

  return cache.promise;
}
