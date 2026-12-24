import express from "express";
import {
  getNotificationPreview,
  listNotifications,
  retryNotification
} from "../controllers/notificationController.js";
import { adminOnly } from "../middleware/adminMiddleware.js";
import { protect } from "../middleware/authMiddleware.js";
import { databaseRequired } from "../middleware/databaseMiddleware.js";

const router = express.Router();
router.use(protect, databaseRequired, adminOnly);
router.get("/", listNotifications);
router.get("/:id/preview", getNotificationPreview);
router.post("/:id/retry", retryNotification);
export default router;
