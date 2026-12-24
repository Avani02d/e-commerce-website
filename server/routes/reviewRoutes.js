import express from "express";
import {
  deleteReview,
  listAllReviewsAdmin,
  listMyReviews,
  moderateReview,
  updateReview
} from "../controllers/reviewController.js";
import { adminOnly } from "../middleware/adminMiddleware.js";
import { protect } from "../middleware/authMiddleware.js";
import { databaseRequired } from "../middleware/databaseMiddleware.js";

const router = express.Router();
router.use(protect);
router.use(databaseRequired);
router.get("/mine", listMyReviews);
router.get("/admin", adminOnly, listAllReviewsAdmin);
router.patch("/admin/:id/status", adminOnly, moderateReview);
router.put("/:id", updateReview);
router.delete("/:id", deleteReview);
export default router;
