import express from "express";
import {
  clearRecentViews,
  getRecentViews,
  getRecommendations,
  recordProductView
} from "../controllers/recommendationController.js";
import { optionalProtect, protect } from "../middleware/authMiddleware.js";
import { databaseRequired } from "../middleware/databaseMiddleware.js";

const router = express.Router();
router.get("/", optionalProtect, getRecommendations);
router.get("/recent", protect, databaseRequired, getRecentViews);
router.post("/views", protect, databaseRequired, recordProductView);
router.delete("/recent", protect, databaseRequired, clearRecentViews);
export default router;
