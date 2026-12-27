import express from "express";
import {
  compareProducts,
  countProductView,
  createProduct,
  deleteProduct,
  getProduct,
  listProducts,
  searchProducts,
  similarProducts,
  updateProduct
} from "../controllers/productController.js";
import { createReview, listProductReviews } from "../controllers/reviewController.js";
import { protect } from "../middleware/authMiddleware.js";
import { adminOnly } from "../middleware/adminMiddleware.js";
import { databaseRequired } from "../middleware/databaseMiddleware.js";

const router = express.Router();
router.get("/", listProducts);
router.get("/search", searchProducts);
router.post("/compare", compareProducts);
router.post("/:id/view", databaseRequired, countProductView);
router.get("/:id/similar", similarProducts);
router.get("/:productId/reviews", databaseRequired, listProductReviews);
router.post("/:productId/reviews", protect, databaseRequired, createReview);
router.get("/:id", getProduct);
router.post("/", protect, databaseRequired, adminOnly, createProduct);
router.put("/:id", protect, databaseRequired, adminOnly, updateProduct);
router.delete("/:id", protect, databaseRequired, adminOnly, deleteProduct);
export default router;
