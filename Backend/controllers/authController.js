import User from "../models/User.js";
import PendingRegistration from "../models/PendingRegistration.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { sendEmailOtp } from "../services/emailService.js";

const generateToken = (user) => {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not configured");
    }

    return jwt.sign({ id: user._id, role: user.role },
        process.env.JWT_SECRET, { expiresIn: "1d" }
    );
};

const makeOtp = () => crypto.randomInt(100000, 1000000).toString();

const hashOtp = (otp) =>
    crypto.createHash("sha256").update(otp).digest("hex");

const safeEqual = (provided, storedHash) => {
    if (!/^\d{6}$/.test(String(provided || "")) || !storedHash) {
        return false;
    }

    const a = Buffer.from(hashOtp(String(provided)), "hex");
    const b = Buffer.from(storedHash, "hex");

    return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// REGISTER USER
export const registerUser = async(req, res) => {
    try {
        const { name, email, password, phone, role = "customer" } = req.body;


        if (!name ||
            !email ||
            !password ||
            !phone ||
            !name.trim() ||
            !email.trim() ||
            !phone.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Name, email, mobile number and password are required",
            });
        }


        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters",
            });
        }

        if (!["customer", "seller"].includes(role)) {
            return res.status(403).json({
                success: false,
                message: "Invalid registration role",
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const normalizedPhone = phone.replace(/\D/g, "");

        if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid 10-digit Indian mobile number",
            });
        }

        const existing = await User.findOne({
            $or: [
                { email: normalizedEmail },
                { phone: normalizedPhone },
            ],
        });

        if (existing) {
            return res.status(409).json({
                success: false,
                message: "Email or mobile number is already registered. Please sign in.",
            });
        }

        const emailOtp = makeOtp();
        const phoneOtp = makeOtp();
        const passwordHash = await bcrypt.hash(password, 12);

        await PendingRegistration.findOneAndDelete({
            email: normalizedEmail,
        });

        await PendingRegistration.create({
            name: name.trim(),
            email: normalizedEmail,
            phone: normalizedPhone,
            password: passwordHash,
            role,
            emailOtpHash: hashOtp(emailOtp),
            phoneOtpHash: hashOtp(phoneOtp),
            expiresAt: new Date(Date.now() + 10 * 60 * 1000),
            lastSentAt: new Date(),
        });

        try {
            await sendEmailOtp(normalizedEmail, emailOtp);
        } catch (mailError) {
            await PendingRegistration.deleteOne({
                email: normalizedEmail,
            });

            console.error("Email OTP delivery failed:", mailError.message);

            return res.status(503).json({
                success: false,
                message: "Email OTP could not be sent. Check Gmail SMTP settings in backend/.env.",
            });
        }

        if (process.env.NODE_ENV !== "production") {
            console.log(
                `\n[NearShop DEV MOBILE OTP] ${normalizedPhone}: ${phoneOtp}\n`
            );
        }

        return res.status(200).json({
            success: true,
            message: "Email OTP sent. Check your inbox. Mobile test OTP is printed in the backend terminal.",
            expiresInSeconds: 600,
        });

    } catch (error) {
        console.error("Registration start error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Could not start registration",
        });
    }
};

// VERIFY REGISTRATION OTP
export const verifyRegistration = async(req, res) => {
    try {
        const { email, emailOtp, phoneOtp } = req.body;

        if (!email || !emailOtp || !phoneOtp) {
            return res.status(400).json({
                success: false,
                message: "Email OTP and mobile OTP are both required",
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const pending = await PendingRegistration.findOne({
            email: normalizedEmail,
        }).select("+emailOtpHash +phoneOtpHash +password");

        if (!pending || pending.expiresAt <= new Date()) {
            if (pending) {
                await PendingRegistration.deleteOne({ _id: pending._id });
            }

            return res.status(400).json({
                success: false,
                message: "Registration OTP expired. Please register again.",
            });
        }

        if (pending.attempts >= 5) {
            await PendingRegistration.deleteOne({ _id: pending._id });

            return res.status(429).json({
                success: false,
                message: "Too many incorrect OTP attempts. Please register again.",
            });
        }

        const emailOk = safeEqual(emailOtp, pending.emailOtpHash);
        const phoneOk = safeEqual(phoneOtp, pending.phoneOtpHash);

        if (!emailOk || !phoneOk) {
            pending.attempts += 1;
            await pending.save();

            return res.status(400).json({
                success: false,
                message: "Incorrect email or mobile OTP. Please check both codes.",
            });
        }

        // IMPORTANT: Create the actual User account after OTP verification.
        const user = await User.create({
            name: pending.name,
            email: pending.email,
            phone: pending.phone,
            password: pending.password,
            role: pending.role,
            isEmailVerified: true,
            isPhoneVerified: true,
        });

        await PendingRegistration.deleteOne({
            _id: pending._id,
        });

        const token = generateToken(user);

        return res.status(201).json({
            success: true,
            message: "Your NearShop account is verified and registered successfully!",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: user.role,
            },
        });

    } catch (error) {
        if (error && error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Email or mobile number is already registered. Please sign in.",
            });
        }

        console.error("Registration verification error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Could not verify registration",
        });
    }
};

// LOGIN USER
export const loginUser = async(req, res) => {
    try {
        const { email, identity, password, role } = req.body;

        const loginId = String(identity || email || "").trim();

        if (!loginId || !password) {
            return res.status(400).json({
                success: false,
                message: "Email or mobile number and password are required",
            });
        }

        const query = loginId.includes("@") ? { email: loginId.toLowerCase() } : { phone: loginId.replace(/\D/g, "") };

        const user = await User.findOne(query).select("+password");

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({
                success: false,
                message: "Invalid email/mobile number or password",
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive",
            });
        }

        if (role && user.role !== role) {
            return res.status(403).json({
                success: false,
                message: "Please select the correct login role",
            });
        }

        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: user.role,
            },
        });

    } catch (error) {
        console.error("Login error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Login failed",
        });
    }
};