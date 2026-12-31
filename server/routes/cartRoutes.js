import express from "express";
import { addToCart, clearCart, getCart, removeFromCart, updateCartItem } from "../controllers/cartController.js";
import { protect } from "../middleware/authMiddleware.js";
import { databaseRequired } from "../middleware/databaseMiddleware.js";

/** Two overlapping changes to one cart can collide. The second one then starts again from the saved cart. */
const retried = (handler) => async (req, res) => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await handler(req, res);
    } catch (error) {
      const collided = error.name === "VersionError" || error.name === "DocumentNotFoundError" || error.code === 11000;
      if (!collided || res.headersSent || attempt === 5) throw error;
    }
  }
};

const router = express.Router();
router.use(protect);
router.use(databaseRequired);
router.get("/", getCart);
router.post("/items", retried(addToCart));
router.put("/items/:productId", retried(updateCartItem));
router.delete("/items/:productId", retried(removeFromCart));
router.delete("/", clearCart);
export default router;
