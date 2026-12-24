import "dotenv/config";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { connectDB } from "./config/db.js";
import { validateEnv } from "./config/env.js";
import { processPendingNotifications } from "./services/notificationService.js";
import { releaseExpiredOrders } from "./services/reservationService.js";

const { port } = validateEnv();
const app = createApp();
const SWEEP_INTERVAL_MS = 5 * 60 * 1000;

connectDB().finally(() => {
  releaseExpiredOrders().catch((error) => console.error("[reservation] Initial sweep failed:", error.message));
  processPendingNotifications().catch((error) => console.error("[notification] Initial sweep failed:", error.message));
  const sweeper = setInterval(() => {
    releaseExpiredOrders().catch((error) => console.error("[reservation] Sweep failed:", error.message));
  }, SWEEP_INTERVAL_MS);
  sweeper.unref();

  const server = app.listen(port, () => {
    console.log(`E-commerce API running on http://localhost:${port}`);
  });

  async function shutdown(signal) {
    console.log(`${signal} received; closing server and database connection`);
    clearInterval(sweeper);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  }

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
});
