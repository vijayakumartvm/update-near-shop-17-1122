import mongoose from "mongoose";

const pendingRegistrationSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ["customer", "seller"], default: "customer" },
    emailOtpHash: { type: String, required: true, select: false },
    phoneOtpHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true, expires: 0 },
    attempts: { type: Number, default: 0 },
    lastSentAt: { type: Date, default: Date.now },
}, { timestamps: true });

export default mongoose.model("PendingRegistration", pendingRegistrationSchema);
