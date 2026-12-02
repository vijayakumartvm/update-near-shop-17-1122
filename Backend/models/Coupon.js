import mongoose from "mongoose";

const couponSchema = new mongoose.Schema({
    code: {
        type: String,
        required: true,
        unique: true,
        uppercase: true,
        trim: true,
    },

title: {
    type: String,
    required: true,
    trim: true,
},

    description: {
        type: String,
        default: "",
        trim: true,
    },

    couponType: {
        type: String,
        enum: [
            "percentage",
            "fixed",
            "free_delivery",
            "movie_ticket",
        ],
        required: true,
    },

    appliesTo: {
        type: String,
        enum: [
            "grocery_order",
            "movie_booking",
            "both",
        ],
        default: "grocery_order",
    },

    minimumOrderAmount: {
        type: Number,
        default: 0,
        min: 0,
    },

    discountValue: {
        type: Number,
        default: 0,
        min: 0,
    },

    maximumDiscount: {
        type: Number,
        default: null,
        min: 0,
    },

    ticketReward: {
        ticketCount: {
            type: Number,
            default: 1,
            min: 1,
        },
        maximumTicketValue: {
            type: Number,
            default: 0,
            min: 0,
        },
    },

    usageLimit: {
        type: Number,
        default: null,
        min: 1,
    },

    usedCount: {
        type: Number,
        default: 0,
        min: 0,
    },

    perUserLimit: {
        type: Number,
        default: 1,
        min: 1,
    },

    validFrom: {
        type: Date,
        required: true,
    },

    validUntil: {
        type: Date,
        required: true,
    },

    isActive: {
        type: Boolean,
        default: true,
    },

    isAutoApply: {
        type: Boolean,
        default: false,
    },

    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
    },
}, {
    timestamps: true,
});

couponSchema.pre("validate", function() {
    if (this.code) {
        this.code = this.code.trim().toUpperCase();
    }

    if (
        this.validFrom &&
        this.validUntil &&
        this.validUntil <= this.validFrom
    ) {
        this.invalidate(
            "validUntil",
            "Coupon expiry must be after its start date"
        );
    }

    if (
        this.couponType === "movie_ticket" &&
        !["movie_booking", "both"].includes(this.appliesTo)
    ) {
        this.invalidate(
            "appliesTo",
            "Movie ticket coupons must apply to movie bookings"
        );
    }
});

couponSchema.index({
    isActive: 1,
    validFrom: 1,
    validUntil: 1,
});

const Coupon = mongoose.model("Coupon", couponSchema);

export default Coupon;