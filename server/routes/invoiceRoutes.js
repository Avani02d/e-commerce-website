import express from "express";
import { downloadOrderPdf } from "../controllers/invoiceController.js";
import { protect } from "../middleware/authMiddleware.js";
import { databaseRequired } from "../middleware/databaseMiddleware.js";

const router = express.Router();
router.get("/:id/pdf", protect, databaseRequired, downloadOrderPdf);
export default router;
