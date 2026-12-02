import mongoose from "mongoose";
import { randomUUID } from "crypto";

import Wallet from "../models/Wallet.js";
import WalletTransaction from "../models/WalletTransaction.js";
import User from "../models/User.js";

// ADMIN: GET ALL CUSTOMER WALLETS
export const getAllWallets = async(req, res) => {
    try {
        const wallets = await Wallet.find()
            .populate("user", "name email phone role")
            .sort({ updatedAt: -1 });

        res.status(200).json({
            success: true,
            total: wallets.length,
            wallets,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

// ADMIN: ISSUE MOVIE TICKET REWARD CREDIT
export const addWalletCredit = async(req, res) => {
    const { email, amount, ticketReference, expiresOn } = req.body;

    if (!email ||
        !Number.isFinite(Number(amount)) ||
        Number(amount) <= 0
    ) {
        return res.status(400).json({
            success: false,
            message: "Valid customer email and credit amount are required.",
        });
    }

    if (!ticketReference || !ticketReference.trim()) {
        return res.status(400).json({
            success: false,
            message: "Ticket reference is required.",
        });
    }

    if (!expiresOn || Number.isNaN(new Date(expiresOn).getTime())) {
        return res.status(400).json({
            success: false,
            message: "Valid expiry date is required.",
        });
    }

    const expiryDate = new Date(`${expiresOn}T23:59:59`);

    if (expiryDate <= new Date()) {
        return res.status(400).json({
            success: false,
            message: "Credit expiry must be in the future.",
        });
    }

    const session = await mongoose.startSession();

    try {
        let savedWallet;
        let savedTransaction;

        await session.withTransaction(async() => {
            const customer = await User.findOne({
                email: email.trim().toLowerCase(),
                role: "customer",
                isActive: true,
            }).session(session);

            if (!customer) {
                throw new Error("Active customer not found with this email.");
            }

            const existingTransaction = await WalletTransaction.findOne({
                externalReference: ticketReference.trim(),
                category: "movie_reward",
                status: "completed",
            }).session(session);

            if (existingTransaction) {
                throw new Error("This ticket reference has already been credited.");
            }

            let wallet = await Wallet.findOne({
                user: customer._id,
            }).session(session);

            if (!wallet) {
                wallet = new Wallet({
                    user: customer._id,
                });
            }

            if (wallet.status !== "active") {
                throw new Error("Customer wallet is not active.");
            }

            wallet.rewardBalance += Number(amount);
            wallet.lastTransactionAt = new Date();

            await wallet.save({ session });

            const transaction = new WalletTransaction({
                user: customer._id,
                wallet: wallet._id,
                transactionType: "credit",
                balanceType: "reward",
                category: "movie_reward",
                amount: Number(amount),
                balanceAfter: wallet.rewardBalance,
                status: "completed",
                transactionReference: `MOVIE-REWARD-${randomUUID()}`,
                externalReference: ticketReference.trim(),
                expiresAt: expiryDate,
                description: "Verified movie-ticket promotional wallet credit",
                performedBy: req.user._id,
                completedAt: new Date(),
            });

            await transaction.save({ session });

            savedWallet = wallet;
            savedTransaction = transaction;
        });

        res.status(201).json({
            success: true,
            message: "Wallet credit issued successfully.",
            wallet: savedWallet,
            transaction: savedTransaction,
        });

    } catch (error) {
        console.error("Wallet credit error:", error);

        res.status(400).json({
            success: false,
            message: error.message || "Unable to issue wallet credit.",
        });
    } finally {
        await session.endSession();
    }
};

// ADMIN: GET WALLET CREDIT HISTORY
export const getWalletTransactions = async(req, res) => {
    try {
        const transactions = await WalletTransaction.find({
                category: "movie_reward",
            })
            .populate("user", "name email phone")
            .populate("wallet", "rewardBalance")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            total: transactions.length,
            transactions,
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};