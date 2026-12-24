import express from "express";
import {
  deleteProductImage,
  getUploadStatus,
  setPrimaryProductImage,
  uploadProductImage
} from "../controllers/uploadController.js";
import { adminOnly } from "../middleware/adminMiddleware.js";
import { protect } from "../middleware/authMiddleware.js";
import { databaseRequired } from "../middleware/databaseMiddleware.js";
import { MAX_IMAGE_BYTES } from "../services/imageStorageService.js";

const router = express.Router();
router.use(protect, databaseRequired, adminOnly);

router.get("/status", getUploadStatus);
router.post(
  "/products/:productId/images",
  express.raw({
    type: ["image/jpeg", "image/png", "image/webp", "image/svg+xml", "application/octet-stream", "*/*"],
    limit: MAX_IMAGE_BYTES + 512 * 1024
  }),
  uploadProductImage
);
router.patch("/products/:productId/images/:imageId/primary", setPrimaryProductImage);
router.delete("/products/:productId/images/:imageId", deleteProductImage);

export default router;
