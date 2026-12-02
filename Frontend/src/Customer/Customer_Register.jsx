
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Mail,
  LockKeyhole,
  User,
  Phone,
  Eye,
  EyeOff,
  ArrowRight,
  Leaf,
  ShieldCheck,
  KeyRound,
} from "lucide-react";

import "./Customer_Register.css";
import Common_navbar from "../components/Navbar/Common_navbar";
import Common_Footer from "../components/Footer/Common_Footer";

const API_URL = "http://localhost:5000/api";

export default function Customer_Register() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [emailOtp, setEmailOtp] = useState("");
  const [phoneOtp, setPhoneOtp] = useState("");

  const [otpStage, setOtpStage] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  };

  // STEP 1: Send registration details and request OTPs
  const handleSendOtp = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    const { name, email, phone, password, confirmPassword } = formData;

    if (!name.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Password and confirm password do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          password,
          role: "customer",
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not send OTP.");
      }

      setOtpStage(true);
      setSuccess(
        "Email OTP sent successfully! Check your inbox. Find the mobile test OTP in your backend terminal."
      );
    } catch (err) {
      setError(
        err.message ||
        "Cannot connect to the server. Please check your backend."
      );
    } finally {
      setLoading(false);
    }
  };

  // STEP 2: Verify both OTPs and create the customer account
  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!/^\d{6}$/.test(emailOtp)) {
      setError("Enter the valid 6-digit email OTP.");
      return;
    }

    if (!/^\d{6}$/.test(phoneOtp)) {
      setError("Enter the valid 6-digit mobile OTP.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/auth/verify-registration`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: formData.email.trim().toLowerCase(),
            emailOtp,
            phoneOtp,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "OTP verification failed.");
      }

      if (!data.token || data.user?.role !== "customer") {
        throw new Error("Customer account verification failed.");
      }


      if (!response.ok) {
        throw new Error(data.message || "OTP verification failed.");
      }

     

      // Registration completed. Do not log in automatically.
      setSuccess(
        "Your NearShop account has been created successfully! Please sign in."
      );

      setTimeout(() => {
        navigate("/customer/login", { replace: true });
      }, 1800);

    } catch (err) {
      setError(
        err.message ||
        "OTP verification failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ns-customer-register-page">

      <Common_navbar />

      <main className="ns-customer-register-main">

        <div className="ns-customer-register-card">

          {/* LEFT SIDE INTRODUCTION */}
          <section className="ns-customer-register-intro">

            <div className="ns-customer-register-pill">
              <Leaf size={15} />
              JOIN THE NEARSHOP FAMILY
            </div>

            <h1>
              Fresh shopping starts
              <span> with you.</span>
            </h1>

            <p>
              Create your NearShop account to discover local stores,
              shop fresh groceries, and enjoy easy home delivery.
            </p>

            <div className="ns-customer-register-points">

              <div>
                <span>✓</span>
                <p>
                  <strong>Easy registration</strong>
                  <small>Create your account in minutes</small>
                </p>
              </div>

              <div>
                <span>✓</span>
                <p>
                  <strong>Local shopping</strong>
                  <small>Discover products from nearby sellers</small>
                </p>
              </div>

              <div>
                <span>✓</span>
                <p>
                  <strong>Secure OTP verification</strong>
                  <small>Verify your email and mobile number</small>
                </p>
              </div>

            </div>

          </section>

          {/* RIGHT SIDE REGISTRATION FORM */}
          <section className="ns-customer-register-form-panel">

            <div className="ns-customer-register-heading">

              <span>YOUR NEARSHOP ACCOUNT</span>

              <h2>
                {otpStage ? "Verify Your Account" : "Create Account"}
              </h2>

              <p>
                {otpStage
                  ? "Enter the verification codes to complete registration."
                  : "Enter your details to get started."}
              </p>

            </div>

            {/* REGISTRATION DETAILS */}
            {!otpStage && (

              <form
                className="ns-customer-register-form"
                onSubmit={handleSendOtp}
              >

                <label className="ns-customer-register-field">
                  <span>Full Name</span>

                  <div className="ns-customer-register-input">
                    <User size={18} />

                    <input
                      type="text"
                      name="name"
                      placeholder="Enter your full name"
                      value={formData.name}
                      onChange={handleChange}
                      autoComplete="name"
                      required
                    />
                  </div>
                </label>

                <label className="ns-customer-register-field">
                  <span>Email Address</span>

                  <div className="ns-customer-register-input">
                    <Mail size={18} />

                    <input
                      type="email"
                      name="email"
                      placeholder="Enter your email address"
                      value={formData.email}
                      onChange={handleChange}
                      autoComplete="email"
                      required
                    />
                  </div>
                </label>

                <label className="ns-customer-register-field">
                  <span>Mobile Number</span>

                  <div className="ns-customer-register-input">
                    <Phone size={18} />

                    <input
                      type="tel"
                      name="phone"
                      placeholder="Enter 10-digit mobile number"
                      value={formData.phone}
                      onChange={handleChange}
                      maxLength={10}
                      autoComplete="tel"
                      required
                    />
                  </div>
                </label>

                <label className="ns-customer-register-field">
                  <span>Password</span>

                  <div className="ns-customer-register-input">
                    <LockKeyhole size={18} />

                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      placeholder="Create a password (minimum 8 characters)"
                      value={formData.password}
                      onChange={handleChange}
                      autoComplete="new-password"
                      required
                    />

                    <button
                      type="button"
                      className="ns-customer-register-eye"
                      onClick={() =>
                        setShowPassword((value) => !value)
                      }
                      aria-label="Toggle password visibility"
                    >
                      {showPassword
                        ? <EyeOff size={18} />
                        : <Eye size={18} />}
                    </button>
                  </div>
                </label>

                <label className="ns-customer-register-field">
                  <span>Confirm Password</span>

                  <div className="ns-customer-register-input">
                    <LockKeyhole size={18} />

                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      name="confirmPassword"
                      placeholder="Re-enter your password"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      autoComplete="new-password"
                      required
                    />

                    <button
                      type="button"
                      className="ns-customer-register-eye"
                      onClick={() =>
                        setShowConfirmPassword((value) => !value)
                      }
                      aria-label="Toggle confirm password visibility"
                    >
                      {showConfirmPassword
                        ? <EyeOff size={18} />
                        : <Eye size={18} />}
                    </button>
                  </div>
                </label>

                {error && (
                  <p className="ns-customer-register-error" role="alert">
                    {error}
                  </p>
                )}

                {success && (
                  <p className="ns-customer-register-success" role="status">
                    {success}
                  </p>
                )}

                <button
                  className="ns-customer-register-submit"
                  type="submit"
                  disabled={loading}
                >
                  <span>
                    {loading ? "Sending OTP..." : "Send Verification OTP"}
                  </span>

                  <ArrowRight size={19} />
                </button>

              </form>

            )}

            {/* OTP VERIFICATION FORM */}
            {otpStage && (

              <form
                className="ns-customer-register-form"
                onSubmit={handleVerifyOtp}
              >

                <div className="ns-customer-register-otp-info">
                  <ShieldCheck size={22} />

                  <p>
                    Verification codes sent for:
                    <strong>{formData.email}</strong>
                    <strong>Mobile: {formData.phone}</strong>
                  </p>
                </div>

                <label className="ns-customer-register-field">
                  <span>Email Verification OTP</span>

                  <div className="ns-customer-register-input">
                    <Mail size={18} />

                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Enter 6-digit email OTP"
                      value={emailOtp}
                      onChange={(event) => {
                        setEmailOtp(
                          event.target.value.replace(/\D/g, "").slice(0, 6)
                        );
                        setError("");
                      }}
                      maxLength={6}
                      autoComplete="one-time-code"
                      required
                    />
                  </div>
                </label>

                <label className="ns-customer-register-field">
                  <span>Mobile Verification OTP</span>

                  <div className="ns-customer-register-input">
                    <KeyRound size={18} />

                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Enter 6-digit mobile test OTP"
                      value={phoneOtp}
                      onChange={(event) => {
                        setPhoneOtp(
                          event.target.value.replace(/\D/g, "").slice(0, 6)
                        );
                        setError("");
                      }}
                      maxLength={6}
                      required
                    />
                  </div>
                </label>

                <p className="ns-customer-register-otp-note">
                  Email OTP is sent to your inbox. During development,
                  the mobile test OTP appears in your backend terminal.
                  It is not an SMS.
                </p>

                {error && (
                  <p className="ns-customer-register-error" role="alert">
                    {error}
                  </p>
                )}

                {success && (
                  <p className="ns-customer-register-success" role="status">
                    {success}
                  </p>
                )}

                <button
                  className="ns-customer-register-submit"
                  type="submit"
                  disabled={loading}
                >
                  <span>
                    {loading ? "Verifying..." : "Verify OTP & Create Account"}
                  </span>

                  <ShieldCheck size={19} />
                </button>

                <button
                  type="button"
                  className="ns-customer-register-back-step"
                  onClick={() => {
                    setOtpStage(false);
                    setEmailOtp("");
                    setPhoneOtp("");
                    setError("");
                    setSuccess("");
                  }}
                  disabled={loading}
                >
                  ← Back to registration details
                </button>

              </form>

            )}

            <div className="ns-customer-register-bottom">

              <p>
                Already have an account?{" "}
                <Link to="/customer/login">Sign In</Link>
              </p>

              <Link to="/" className="ns-customer-register-back">
                Continue browsing
              </Link>

            </div>

          </section>

        </div>

      </main>

      <Common_Footer />

    </div>
  );
}
