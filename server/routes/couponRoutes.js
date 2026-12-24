import express from "express";
import {
  createCouponAdmin,
  listCouponsAdmin,
  toggleCouponAdmin,
  updateCouponAdmin,
  validateCoupon
} from "../controllers/couponController.js";
import { adminOnly } from "../middleware/adminMiddleware.js";
import { protect } from "../middleware/authMiddleware.js";
import { databaseRequired } from "../middleware/databaseMiddleware.js";

const router = express.Router();
router.use(protect);
router.use(databaseRequired);
router.post("/validate", validateCoupon);
router.get("/admin", adminOnly, listCouponsAdmin);
router.post("/admin", adminOnly, createCouponAdmin);
router.put("/admin/:id", adminOnly, updateCouponAdmin);
router.patch("/admin/:id/toggle", adminOnly, toggleCouponAdmin);
export default router;
