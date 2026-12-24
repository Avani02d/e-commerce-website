import express from "express";
import {
  coupons,
  customers,
  exportCsv,
  inventory,
  orders,
  overview,
  products,
  revenue,
  reviews
} from "../controllers/analyticsController.js";
import { adminOnly } from "../middleware/adminMiddleware.js";
import { protect } from "../middleware/authMiddleware.js";
import { databaseRequired } from "../middleware/databaseMiddleware.js";

const router = express.Router();
router.use(protect);
router.use(databaseRequired);
router.use(adminOnly);
router.get("/overview", overview);
router.get("/orders", orders);
router.get("/revenue", revenue);
router.get("/products", products);
router.get("/inventory", inventory);
router.get("/customers", customers);
router.get("/coupons", coupons);
router.get("/reviews", reviews);
router.get("/export", exportCsv);
export default router;
