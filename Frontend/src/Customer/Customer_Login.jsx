
import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  Leaf,
  Phone,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

import "./Customer_Login.css";
import Common_navbar from "../components/Navbar/Common_navbar";
import Common_Footer from "../components/Footer/Common_Footer";

const API_URL = "http://localhost:5000/api";

export default function Customer_Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const loginValue = identity.trim().toLowerCase();

    if (!loginValue || !password.trim()) {
      setError("Please enter your email/mobile number and password.");
      return;
    }

    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginValue);
    const isPhone = /^[6-9]\d{9}$/.test(loginValue);

    if (!isEmail && !isPhone) {
      setError("Enter a valid email address or 10-digit Indian mobile number.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: isEmail ? loginValue : "",
          phone: isPhone ? loginValue : "",
          identity: loginValue,
          password,
          role: "customer",
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed. Please check your details.");
      }

      if (!data.token || data.user?.role !== "customer") {
        throw new Error("Customer login could not be verified.");
      }

      localStorage.setItem("nearshop-token", data.token);
      localStorage.setItem("nearshopCustomerToken", data.token);
      localStorage.setItem(
        "nearshopCustomerUser",
        JSON.stringify(data.user)
      );
      localStorage.setItem("nearshopCustomerLoggedIn", "true");

      if (rememberMe) {
        localStorage.setItem("nearshopCustomerRemember", "true");
      } else {
        localStorage.removeItem("nearshopCustomerRemember");
      }

      setSuccess("Login successful! Welcome back to NearShop.");

      const destination = location.state?.from || "/Customer_Home";

      setTimeout(() => {
        navigate(destination, { replace: true });
      }, 1200);
    } catch (err) {
      setError(
        err.message ||
          "Cannot connect to NearShop. Please check that the backend is running."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ns-customer-login-page">
      <Common_navbar />

      <main className="ns-customer-login-main">
        <div className="ns-customer-login-card">
          <section className="ns-customer-login-intro">
            <div className="ns-customer-login-pill">
              <Leaf size={15} />
              FRESHNESS AT YOUR DOORSTEP
            </div>

            <h1>
              Welcome back to <span>fresh shopping.</span>
            </h1>

            <p>
              Sign in to explore your local stores, shop fresh groceries, and
              track your orders in one place.
            </p>

            <div className="ns-customer-login-points">
              <div>
                <span>✓</span>
                <p>
                  <strong>Local stores</strong>
                  <small>Shop from sellers around you</small>
                </p>
              </div>

              <div>
                <span>✓</span>
                <p>
                  <strong>Easy ordering</strong>
                  <small>Your cart and orders in one place</small>
                </p>
              </div>

              <div>
                <span>✓</span>
                <p>
                  <strong>Fresh delivery</strong>
                  <small>Groceries delivered to your doorstep</small>
                </p>
              </div>
            </div>
          </section>

          <section className="ns-customer-login-form-panel">
            <div className="ns-customer-login-heading">
              <span>YOUR NEARSHOP ACCOUNT</span>
              <h2>Customer Sign In</h2>
              <p>Enter your account details to continue.</p>
            </div>

            <form
              className="ns-customer-login-form"
              onSubmit={handleSubmit}
            >
              <label className="ns-customer-login-field">
                <span>Email Address or Mobile Number</span>

                <div className="ns-customer-login-input">
                  {identity.includes("@") ? (
                    <Mail size={18} />
                  ) : (
                    <Phone size={18} />
                  )}

                  <input
                    type="text"
                    name="identity"
                    autoComplete="username"
                    placeholder="Enter email or mobile number"
                    value={identity}
                    onChange={(e) => {
                      setIdentity(e.target.value);
                      setError("");
                      setSuccess("");
                    }}
                    required
                  />
                </div>
              </label>

              <label className="ns-customer-login-field">
                <span>Password</span>

                <div className="ns-customer-login-input">
                  <LockKeyhole size={18} />

                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError("");
                      setSuccess("");
                    }}
                    required
                  />

                  <button
                    type="button"
                    className="ns-customer-login-eye"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </label>

              <div className="ns-customer-login-options">
                <label>
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  Remember me
                </label>

                <span>Customer account</span>
              </div>

              {error && (
                <div className="ns-customer-login-error" role="alert">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="ns-customer-login-success" role="status">
                  <CheckCircle size={18} />
                  <span>{success}</span>
                </div>
              )}

              <button
                className="ns-customer-login-submit"
                type="submit"
                disabled={loading}
              >
                <span>{loading ? "Signing in..." : "Sign In"}</span>
                <ArrowRight size={19} />
              </button>
            </form>

            <div className="ns-customer-login-bottom">
              <p>
                New to NearShop?{" "}
                <Link to="/customer/register">Create an account</Link>
              </p>

              <Link to="/" className="ns-customer-login-back">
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
