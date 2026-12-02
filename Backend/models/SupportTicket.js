import mongoose from "mongoose";

const supportTicketSchema = new mongoose.Schema({
    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
    },

    customerName: {
        type: String,
        required: true,
        trim: true,
    },

    email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
    },

    role: {
        type: String,
        enum: ["Customer", "Seller", "Admin"],
        default: "Customer",
    },

    subject: {
        type: String,
        required: true,
        trim: true,
    },

    category: {
        type: String,
        default: "General",
    },

    priority: {
        type: String,
        enum: ["Low", "Medium", "High", "Urgent"],
        default: "Medium",
    },

    status: {
        type: String,
        enum: ["Open", "In Progress", "Resolved"],
        default: "Open",
    },

    orderId: {
        type: String,
        default: "",
    },

    description: {
        type: String,
        required: true,
        trim: true,
    },

    replies: [{
        sender: {
            type: String,
            default: "Admin",
        },
        message: {
            type: String,
            required: true,
        },
        date: {
            type: Date,
            default: Date.now,
        },
    }, ],
}, {
    timestamps: true,
});

const SupportTicket = mongoose.model(
    "SupportTicket",
    supportTicketSchema
);

export default SupportTicket;