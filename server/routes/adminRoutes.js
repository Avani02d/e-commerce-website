import express from "express";
import { changeRole, getCustomer, listCustomerOrders, listCustomers } from "../controllers/adminCustomerController.js";
import { dashboard, listActivity, todoCounts } from "../controllers/adminDashboardController.js";
import { adjustInventory, listInventory, listMovements } from "../controllers/adminInventoryController.js";
import { listAdminOrders, markRefunded } from "../controllers/adminOrderController.js";
import {
  arrangeImages, bulkProducts, duplicateProduct, getAdminProduct, listAdminProducts, productOptions, setProductStatus
} from "../controllers/adminProductController.js";
import { bulkReviews, listAdminReviews } from "../controllers/reviewController.js";
import { adminOnly } from "../middleware/adminMiddleware.js";
import { protect } from "../middleware/authMiddleware.js";
import { databaseRequired } from "../middleware/databaseMiddleware.js";

const router = express.Router();
// One gate for everything below.
router.use(protect, databaseRequired, adminOnly);

router.get("/dashboard", dashboard);
router.get("/todo", todoCounts);
router.get("/activity", listActivity);

router.get("/products", listAdminProducts);
router.get("/products/options", productOptions);
router.post("/products/bulk", bulkProducts);
router.get("/products/:id", getAdminProduct);
router.post("/products/:id/duplicate", duplicateProduct);
router.patch("/products/:id/status", setProductStatus);
router.put("/products/:id/images", arrangeImages);

router.get("/inventory", listInventory);
router.post("/inventory/adjust", adjustInventory);
router.get("/inventory/movements", listMovements);

router.get("/customers", listCustomers);
router.get("/customers/:id", getCustomer);
router.get("/customers/:id/orders", listCustomerOrders);
router.patch("/customers/:id/role", changeRole);

router.get("/orders", listAdminOrders);
router.post("/orders/:id/refunded", markRefunded);

router.get("/reviews", listAdminReviews);
router.post("/reviews/bulk", bulkReviews);
export default router;
