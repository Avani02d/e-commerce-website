import mongoose from "mongoose";
import RateLimitCounter from "../models/RateLimitCounter.js";

/**
 * Shared MongoDB-backed store for express-rate-limit v7/v8.
 * - Uses atomic findOneAndUpdate counters across concurrent serverless instances.
 * - Expires documents automatically via MongoDB TTL index on expiresAt.
 * - Falls back cleanly to a scoped in-memory Map when MongoDB is disconnected
 *   (e.g. during database outage tests) so rate limiting never fails open.
 */
export class MongoRateLimitStore {
  constructor({ prefix = "rl", windowMs = 15 * 60 * 1000 } = {}) {
    this.prefix = prefix;
    this.windowMs = windowMs;
    this.localKeys = false;
    this.memory = new Map();
  }

  init(options) {
    if (options?.windowMs) {
      this.windowMs = options.windowMs;
    }
  }

  _fullKey(key) {
    return `${this.prefix}:${String(key).slice(0, 140)}`;
  }

  _incrementMemory(fullKey) {
    const now = Date.now();
    // Opportunistically prune expired entries if map grows.
    if (this.memory.size > 500) {
      for (const [k, entry] of this.memory.entries()) {
        if (entry.resetTime <= now) this.memory.delete(k);
      }
    }
    const existing = this.memory.get(fullKey);
    if (!existing || existing.resetTime <= now) {
      const next = { totalHits: 1, resetTime: now + this.windowMs };
      this.memory.set(fullKey, next);
      return { totalHits: next.totalHits, resetTime: new Date(next.resetTime) };
    }
    existing.totalHits += 1;
    return { totalHits: existing.totalHits, resetTime: new Date(existing.resetTime) };
  }

  async increment(key) {
    const fullKey = this._fullKey(key);
    if (mongoose.connection.readyState !== 1) {
      return this._incrementMemory(fullKey);
    }

    const now = new Date();
    const nextReset = new Date(now.getTime() + this.windowMs);

    try {
      // First try incrementing an active non-expired window.
      let doc = await RateLimitCounter.findOneAndUpdate(
        { key: fullKey, expiresAt: { $gt: now } },
        { $inc: { count: 1 } },
        { returnDocument: "after" }
      ).lean();

      if (!doc) {
        // Atomically start a fresh window if missing or already expired.
        doc = await RateLimitCounter.findOneAndUpdate(
          { key: fullKey },
          { $set: { count: 1, expiresAt: nextReset } },
          { upsert: true, returnDocument: "after" }
        ).lean();
      }

      return {
        totalHits: doc.count,
        resetTime: new Date(doc.expiresAt)
      };
    } catch (error) {
      // Handle rare concurrent upsert race (duplicate key on unique `key`).
      if (error?.code === 11000) {
        try {
          const retry = await RateLimitCounter.findOneAndUpdate(
            { key: fullKey },
            { $inc: { count: 1 } },
            { returnDocument: "after" }
          ).lean();
          if (retry) {
            return { totalHits: retry.count, resetTime: new Date(retry.expiresAt) };
          }
        } catch {
          // Fall through to in-memory fallback below.
        }
      }
      return this._incrementMemory(fullKey);
    }
  }

  async decrement(key) {
    const fullKey = this._fullKey(key);
    const existing = this.memory.get(fullKey);
    if (existing && existing.totalHits > 0) existing.totalHits -= 1;

    if (mongoose.connection.readyState !== 1) return;
    try {
      await RateLimitCounter.updateOne(
        { key: fullKey, count: { $gt: 0 } },
        { $inc: { count: -1 } }
      );
    } catch {
      // Non-fatal best-effort decrement.
    }
  }

  async resetKey(key) {
    const fullKey = this._fullKey(key);
    this.memory.delete(fullKey);
    if (mongoose.connection.readyState !== 1) return;
    try {
      await RateLimitCounter.deleteOne({ key: fullKey });
    } catch {
      // Non-fatal best-effort reset.
    }
  }
}
