import Order from "../models/Order.js";
import User from "../models/User.js";
import Seller from "../models/Seller.js";
import Product from "../models/Product.js";



// ADMIN DASHBOARD SUMMARY
export const getAdminDashboard = async(req, res) => {
    try {
        const yearStart = new Date(new Date().getFullYear(), 0, 1);

        const [
            totalCustomers,
            totalSellers,
            activeSellers,
            totalProducts,
            totalOrders,
            pendingSellers,
            revenueResult,
            orderStatus,
            recentOrders,
            monthlySales,
            pendingSellerApplications,
        ] = await Promise.all([
            User.countDocuments({ role: "customer" }),

            Seller.countDocuments(),

            Seller.countDocuments({ status: "approved" }),

            Product.countDocuments(),

            Order.countDocuments(),

            Seller.countDocuments({ status: "pending" }),

            Order.aggregate([{
                    $match: {
                        orderStatus: { $nin: ["cancelled", "Cancelled"] },
                    },
                },
                {
                    $group: {
                        _id: null,
                        revenue: { $sum: "$totalAmount" },
                    },
                },
            ]),

            Order.aggregate([{
                $group: {
                    _id: "$orderStatus",
                    count: { $sum: 1 },
                },
            }, ]),

            Order.find()
            .sort({ createdAt: -1 })
            .limit(5)
            .populate("user", "name email"),

            Order.aggregate([{
                    $match: {
                        createdAt: { $gte: yearStart },
                        orderStatus: { $nin: ["cancelled", "Cancelled"] },
                    },
                },
                {
                    $group: {
                        _id: { month: { $month: "$createdAt" } },
                        revenue: { $sum: "$totalAmount" },
                    },
                },
                {
                    $sort: { "_id.month": 1 },
                },
            ]),

            Seller.find({ status: "pending" })
            .sort({ createdAt: -1 })
            .limit(4)
            .populate("user", "name email"),
        ]);

        const revenue =
            revenueResult.length > 0 ? revenueResult[0].revenue : 0;

        return res.status(200).json({
            success: true,

            statistics: {
                totalCustomers,
                totalSellers,
                activeSellers,
                totalProducts,
                totalOrders,
                pendingSellers,
                revenue,
            },

            orderStatus,
            recentOrders,
            monthlySales,
            pendingSellerApplications,
        });
    } catch (error) {
        console.error("Admin Dashboard Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load admin dashboard",
        });
    }
}; // GET ALL CUSTOMERS
export const getAdminCustomers = async(req, res) => {
    try {
        // Get only customer accounts
        const customers = await User.find({
                role: "customer"
            })
            .select("-password")
            .sort({ createdAt: -1 })
            .lean();

        // Calculate order count and spending for each customer
        const orderStats = await Order.aggregate([{
                $match: {
                    orderStatus: { $ne: "cancelled" }
                }
            },
            {
                $group: {
                    _id: "$user",
                    totalOrders: { $sum: 1 },
                    totalSpent: { $sum: "$totalAmount" }
                }
            }
        ]);

        // Create a lookup for order statistics
        const statsMap = new Map(
            orderStats.map((item) => [
                String(item._id),
                {
                    orders: item.totalOrders,
                    spent: item.totalSpent
                }
            ])
        );

        // Combine customer details with order statistics
        const customerList = customers.map((customer) => {
            const stats = statsMap.get(String(customer._id)) || {
                orders: 0,
                spent: 0
            };

            return {
                _id: customer._id,
                name: customer.name,
                email: customer.email,
                phone: customer.phone || "",
                isActive: customer.isActive,
                isEmailVerified: customer.isEmailVerified,
                isPhoneVerified: customer.isPhoneVerified,
                createdAt: customer.createdAt,
                orders: stats.orders,
                spent: stats.spent
            };
        });

        return res.status(200).json({
            success: true,
            count: customerList.length,
            customers: customerList
        });

    } catch (error) {
        console.error("Admin customers error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch customers",
            error: error.message
        });
    }
};


// BLOCK OR REACTIVATE CUSTOMER
export const updateCustomerStatus = async(req, res) => {
    try {
        const { id } = req.params;
        const { isActive } = req.body;

        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid account status"
            });
        }

        const customer = await User.findOneAndUpdate({
            _id: id,
            role: "customer"
        }, {
            $set: { isActive }
        }, {
            new: true,
            runValidators: true
        }).select("-password");

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "Customer not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: `Customer ${isActive ? "activated" : "blocked"} successfully`,
            customer
        });

    } catch (error) {
        console.error("Update customer status error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update customer status",
            error: error.message
        });
    }
}; // GET ALL PAYMENT RECORDS FOR ADMIN
export const getAdminPayments = async(req, res) => {
    try {
        const orders = await Order.find()
            .populate("user", "name email")
            .sort({ createdAt: -1 })
            .lean();

        const payments = orders.map((order) => ({
            _id: order._id,
            transactionId: order.transactionId || "",
            orderId: order.orderNumber || String(order._id),

            customer:
                (order.user && order.user.name) ||
                (order.shippingAddress && order.shippingAddress.fullName) ||
                "Customer",

            email: (order.user && order.user.email) || "",

            method: order.paymentMethod || "",
            amount: Number(order.totalAmount || 0),
            date: order.createdAt,
            status: order.paymentStatus || "pending",
            description: "Grocery order payment",
            refundedAmount: 0,
        }));
        return res.status(200).json({
            success: true,
            total: payments.length,
            payments,
        });
    } catch (error) {
        console.error("Admin payments error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load payment records.",
            error: error.message,
        });
    }
};