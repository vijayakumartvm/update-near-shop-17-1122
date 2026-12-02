import express from "express";
import { registerUser, verifyRegistration, loginUser } from "../controllers/authController.js";

const router = express.Router();

// POST /api/auth/register — starts OTP verification
router.post("/register", registerUser);

// POST /api/auth/verify-registration — verifies email and development mobile OTP
router.post("/verify-registration", verifyRegistration);

// POST /api/auth/login — accepts email or mobile + password
router.post("/login", loginUser);

export default router;
