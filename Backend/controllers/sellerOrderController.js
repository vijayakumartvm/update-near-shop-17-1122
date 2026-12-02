import mongoose from "mongoose";
import Order from "../models/Order.js";
import Seller from "../models/Seller.js";

// Find the seller profile belonging to the logged-in user
const getCurrentSeller = async(userId) => {
    const seller = await Seller.findOne({ user: userId });

    if (!seller) {
        const error = new Error("Seller profile not found");
        error.statusCode = 404;
        throw error;
    }

    if (seller.status !== "approved") {
        const error = new Error("Your seller account is not approved yet");
        error.statusCode = 403;
        throw error;
    }

    return seller;
};

// Get orders belonging to the logged-in seller
export const getSellerOrders = async(req, res) => {
    try {
        const seller = await getCurrentSeller(req.user._id);

        const orders = await Order.find({
                "items.seller": seller._id,
            })
            .populate("user", "name email phone")
            .sort({ createdAt: -1 });

        // Return only this seller's products from each order
        const sellerOrders = orders.map((order) => {
            const orderObject = order.toObject();

            orderObject.items = orderObject.items.filter(
                (item) =>
                item.seller &&
                item.seller.toString() === seller._id.toString()
            );

            return orderObject;
        });

        return res.status(200).json({
            success: true,
            count: sellerOrders.length,
            orders: sellerOrders,
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Unable to fetch seller orders",
        });
    }
};

// Calculate the overall order status from all seller item statuses

const updateOverallOrderStatus = (order) => {
    const statuses = order.items.map((item) => item.sellerStatus);

    const activeStatuses = statuses.filter(
        (status) => status !== "cancelled"
    );

    if (activeStatuses.length === 0) {
        order.orderStatus = "cancelled";
        order.deliveredAt = null;
        return;
    }

    // The overall order is only delivered when every active item
    // has been delivered.
    if (activeStatuses.every((status) => status === "delivered")) {
        order.orderStatus = "delivered";
        order.deliveredAt = new Date();
        return;
    }

    order.deliveredAt = null;

    if (activeStatuses.includes("pending")) {
        order.orderStatus = "pending";
    } else if (activeStatuses.includes("accepted")) {
        order.orderStatus = "confirmed";
    } else if (activeStatuses.includes("processing")) {
        order.orderStatus = "processing";
    } else if (activeStatuses.includes("shipped")) {
        order.orderStatus = "shipped";
    }
};


// Update one product's status for this seller
export const updateSellerOrderItemStatus = async(req, res) => {
    try {
        const { orderId, itemId } = req.params;
        const { status } = req.body;

        if (!mongoose.Types.ObjectId.isValid(orderId) ||
            !mongoose.Types.ObjectId.isValid(itemId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid order or item ID",
            });
        }

        const allowedStatuses = [
            "accepted",
            "processing",
            "shipped",
            "delivered",
            "cancelled",
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order item status",
            });
        }

        const seller = await getCurrentSeller(req.user._id);

        const order = await Order.findOne({
            _id: orderId,
            "items.seller": seller._id,
        });

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found for this seller",
            });
        }

        const item = order.items.id(itemId);

        if (!item ||
            item.seller.toString() !== seller._id.toString()
        ) {
            return res.status(404).json({
                success: false,
                message: "Order item not found for this seller",
            });
        }

        item.sellerStatus = status;

        updateOverallOrderStatus(order);

        await order.save();

        return res.status(200).json({
            success: true,
            message: "Order status updated successfully",
            order,
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Unable to update order status",
        });
    }
};