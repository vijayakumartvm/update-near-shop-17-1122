import express from "express";

import {
    getAdminDashboard,
    getAdminCustomers,
    updateCustomerStatus
} from "../controllers/adminController.js";

import {
    protect,
    authorize
} from "../middleware/authMiddleware.js";
import {
    // Keep your existing controller imports
    getAdminPayments,
} from "../controllers/adminController.js";
import {
    getAdminSupportTickets,
    updateAdminSupportTicket,
} from "../controllers/supportController.js";

const router = express.Router();

// Admin Dashboard
// ADMIN: GET ALL PAYMENT RECORDS
router.get(
    "/payments",
    protect,
    authorize("admin"),
    getAdminPayments
);

// Get all support tickets
router.get(
    "/support",
    protect,
    authorize("admin"),
    getAdminSupportTickets
);

// Update ticket status or send admin reply
router.patch(
    "/support/:id",
    protect,
    authorize("admin"),
    updateAdminSupportTicket
);

// Get all customers
router.get(
    "/customers",
    protect,
    authorize("admin"),
    getAdminCustomers
);

// Block or reactivate customer
router.patch(
    "/customers/:id/status",
    protect,
    authorize("admin"),
    updateCustomerStatus
);

export default router;