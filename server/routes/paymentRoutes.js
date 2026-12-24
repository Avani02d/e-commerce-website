import express from "express";
import { createPaymentOrder, verifyPayment } from "../controllers/paymentController.js";
import { protect } from "../middleware/authMiddleware.js";
import { databaseRequired } from "../middleware/databaseMiddleware.js";

const router = express.Router();
router.use(protect);
router.use(databaseRequired);
router.post("/create-order", createPaymentOrder);
router.post("/verify", verifyPayment);
export default router;
