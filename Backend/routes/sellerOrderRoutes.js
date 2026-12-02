import express from "express";

import {
    getSellerOrders,
    updateSellerOrderItemStatus,
} from "../controllers/sellerOrderController.js";

import {
    protect,
    authorize,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Only logged-in sellers can access these routes
router.use(protect, authorize("seller"));

// Get orders belonging to the logged-in seller
router.get("/", getSellerOrders);

// Update the status of one product in an order
router.patch(
    "/:orderId/items/:itemId/status",
    updateSellerOrderItemStatus
);

export default router;