import express from "express";

import {
    getAllWallets,
    addWalletCredit,
    getWalletTransactions,
} from "../controllers/walletController.js";

import {
    protect,
    authorize,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Admin: Get all customer wallets
router.get(
    "/",
    protect,
    authorize("admin"),
    getAllWallets
);

// Admin: Add promotional credit
router.post(
    "/credit",
    protect,
    authorize("admin"),
    addWalletCredit
);

// Admin: Get wallet transaction history
router.get(
    "/transactions",
    protect,
    authorize("admin"),
    getWalletTransactions
);

export default router;