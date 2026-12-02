
import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  CreditCard,
  CheckCircle2,
  Clock3,
  XCircle,
  Eye,
  X,
  Download,
  Wallet,
  CircleDollarSign,
} from "lucide-react";

import "./Admin_Payments.css";

const API_URL = "http://localhost:5000/api/admin/payments";

function getAdminToken() {
  return (
    localStorage.getItem("nearshopAdminToken") ||
    localStorage.getItem("nearshop-token") ||
    localStorage.getItem("token") ||
    localStorage.getItem("adminToken")
  );
}

function normalizeStatus(value) {
  const status = String(value || "pending").toLowerCase();

  if (["completed", "paid", "success", "successful"].includes(status)) {
    return "Completed";
  }

  if (["pending", "processing", "created"].includes(status)) {
    return "Pending";
  }

  if (["failed", "failure"].includes(status)) {
    return "Failed";
  }

  if (["refunded", "refund"].includes(status)) {
    return "Refunded";
  }

  return status.charAt(0).toUpperCase() + status.slice(1);
}

function mapPayment(order) {
  return {
    id: order._id,
    transactionId: order.transactionId || "Not available",
    orderId: order.orderId || order._id,
    customer: order.customer || "Customer",
    email: order.email || "",
    method: order.method || "Not specified",
    amount: Number(order.amount || 0),
    date: order.date,
    status: normalizeStatus(order.status),
    description: order.description || "Grocery order payment",
    refundedAmount: Number(order.refundedAmount || 0),
  };
}

function money(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function exportCsv(rows) {
  const columns = [
    "transactionId",
    "orderId",
    "customer",
    "email",
    "method",
    "amount",
    "date",
    "status",
    "refundedAmount",
  ];

  const escapeCsv = (value) =>
    `"${String(value ?? "").replace(/"/g, '""')}"`;

  const csv = [
    columns.join(","),
    ...rows.map((row) =>
      columns.map((column) => escapeCsv(row[column])).join(",")
    ),
  ].join("\r\n");

  const blob = new Blob(["\uFEFF", csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "nearshop-payments.csv";

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

export default function Admin_Payments() {
  const [payments, setPayments] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [methodFilter, setMethodFilter] = useState("All");
  const [selectedPayment, setSelectedPayment] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // FETCH REAL PAYMENT RECORDS FROM MONGODB
  useEffect(() => {
    const fetchPayments = async () => {
      try {
        setLoading(true);
        setError("");

        const token = getAdminToken();

        if (!token) {
          throw new Error(
            "Admin login token not found. Please log in again."
          );
        }

        const response = await fetch(API_URL, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load payment records."
          );
        }

        const records = Array.isArray(data.payments)
          ? data.payments.map(mapPayment)
          : [];

        setPayments(records);
      } catch (err) {
        console.error("Admin payments error:", err);
        setError(err.message || "Unable to load payment records.");
      } finally {
        setLoading(false);
      }
    };

    fetchPayments();
  }, []);

  // SEARCH AND FILTER
  const filteredPayments = useMemo(() => {
    const query = search.trim().toLowerCase();

    return payments.filter((payment) => {
      const matchesSearch =
        String(payment.transactionId).toLowerCase().includes(query) ||
        String(payment.orderId).toLowerCase().includes(query) ||
        String(payment.customer).toLowerCase().includes(query) ||
        String(payment.email).toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "All" || payment.status === statusFilter;

      const matchesMethod =
        methodFilter === "All" || payment.method === methodFilter;

      return matchesSearch && matchesStatus && matchesMethod;
    });
  }, [payments, search, statusFilter, methodFilter]);

  // PAYMENT SUMMARY
  const completedAmount = payments
    .filter((payment) => payment.status === "Completed")
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

  const pendingAmount = payments
    .filter((payment) => payment.status === "Pending")
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

  const refundedAmount = payments.reduce(
    (sum, payment) => sum + Number(payment.refundedAmount || 0),
    0
  );

  const completedCount = payments.filter(
    (payment) => payment.status === "Completed"
  ).length;

  const pendingCount = payments.filter(
    (payment) => payment.status === "Pending"
  ).length;

  const failedCount = payments.filter(
    (payment) => payment.status === "Failed"
  ).length;

  function clearFilters() {
    setSearch("");
    setStatusFilter("All");
    setMethodFilter("All");
  }

  return (
    <div className="apm-page">
      {/* PAGE HEADING */}
      <div className="apm-heading">
        <div>
          <p className="apm-eyebrow">FINANCE & TRANSACTIONS</p>

          <h1>Payments</h1>

          <p className="apm-subtitle">
            Review customer payments and transaction records from your orders.
          </p>
        </div>

        <div className="apm-heading-actions">
          <button
            type="button"
            className="apm-primary-btn"
            onClick={() => exportCsv(filteredPayments)}
            disabled={filteredPayments.length === 0}
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </div>

      {/* NOTIFICATION */}
      {notice && (
        <div className="apm-notice" role="status">
          <CheckCircle2 size={17} />

          <span>{notice}</span>

          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* ERROR MESSAGE */}
      {error && (
        <div className="apm-notice" role="alert">
          <XCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {/* PAYMENT SUMMARY */}
      <div className="apm-stat-grid">
        <div className="apm-stat-card">
          <div className="apm-stat-icon apm-green">
            <CircleDollarSign size={22} />
          </div>

          <div>
            <p>Completed payments</p>
            <h2>{money(completedAmount)}</h2>
            <span>{completedCount} successful transactions</span>
          </div>
        </div>

        <div className="apm-stat-card">
          <div className="apm-stat-icon apm-orange">
            <Clock3 size={22} />
          </div>

          <div>
            <p>Pending payments</p>
            <h2>{money(pendingAmount)}</h2>
            <span>{pendingCount} awaiting confirmation</span>
          </div>
        </div>

        <div className="apm-stat-card">
          <div className="apm-stat-icon apm-blue">
            <Wallet size={22} />
          </div>

          <div>
            <p>Refunded amount</p>
            <h2>{money(refundedAmount)}</h2>
            <span>Recorded refund amounts</span>
          </div>
        </div>

        <div className="apm-stat-card">
          <div className="apm-stat-icon apm-red">
            <XCircle size={22} />
          </div>

          <div>
            <p>Failed payments</p>
            <h2>{failedCount}</h2>
            <span>Transactions not completed</span>
          </div>
        </div>
      </div>

      {/* TRANSACTION HISTORY */}
      <section className="apm-panel">
        <div className="apm-panel-header">
          <div>
            <h2>Transaction history</h2>

            <p>
              Search and review payment records from your database.
            </p>
          </div>

          <span className="apm-count-pill">
            {filteredPayments.length} records
          </span>
        </div>

        {/* SEARCH AND FILTERS */}
        <div className="apm-toolbar">
          <div className="apm-search">
            <Search size={18} />

            <input
              type="search"
              placeholder="Search transaction, order, customer..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search payment records"
            />
          </div>

          <select
            className="apm-filter"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter payment status"
          >
            <option value="All">All statuses</option>
            <option value="Completed">Completed</option>
            <option value="Pending">Pending</option>
            <option value="Failed">Failed</option>
            <option value="Refunded">Refunded</option>
          </select>

          <select
            className="apm-filter"
            value={methodFilter}
            onChange={(event) => setMethodFilter(event.target.value)}
            aria-label="Filter payment method"
          >
            <option value="All">All methods</option>
            <option value="UPI">UPI</option>
            <option value="Credit Card">Credit Card</option>
            <option value="Debit Card">Debit Card</option>
            <option value="Net Banking">Net Banking</option>
            <option value="Wallet">Wallet</option>
            <option value="COD">COD</option>
          </select>
        </div>

        {/* PAYMENT TABLE */}
        <div className="apm-table-wrap">
          <table className="apm-table">
            <thead>
              <tr>
                <th>Transaction</th>
                <th>Customer</th>
                <th>Payment method</th>
                <th>Amount</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7">
                    <div className="apm-empty">
                      <Clock3 size={30} />
                      <h3>Loading payments...</h3>
                      <p>Please wait while payment records are loaded.</p>
                    </div>
                  </td>
                </tr>
              ) : filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan="7">
                    <div className="apm-empty">
                      <CreditCard size={30} />

                      <h3>
                        {error
                          ? "Unable to load transactions"
                          : "No transactions found"}
                      </h3>

                      <p>
                        {error
                          ? "Check your backend server and admin login."
                          : "Try another search term or clear the filters."}
                      </p>

                      {!error && (
                        <button
                          type="button"
                          className="apm-secondary-btn"
                          onClick={clearFilters}
                        >
                          Clear filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredPayments.map((payment) => (
                  <tr key={payment.id}>
                    <td>
                      <div className="apm-transaction">
                        <div className="apm-transaction-icon">
                          <CreditCard size={18} />
                        </div>

                        <div>
                          <strong>{payment.transactionId}</strong>
                          <span>Order: {payment.orderId}</span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="apm-customer">
                        <strong>{payment.customer}</strong>
                        <span>{payment.email}</span>
                      </div>
                    </td>

                    <td>
                      <span className="apm-method">
                        <Wallet size={15} />
                        {payment.method}
                      </span>
                    </td>

                    <td>
                      <strong className="apm-amount">
                        {money(payment.amount)}
                      </strong>

                      {payment.refundedAmount > 0 && (
                        <small className="apm-refund-hint">
                          Refunded: {money(payment.refundedAmount)}
                        </small>
                      )}
                    </td>

                    <td className="apm-date">
                      {formatDate(payment.date)}
                    </td>

                    <td>
                      <span
                        className={`apm-status apm-status-${payment.status.toLowerCase()}`}
                      >
                        <span />
                        {payment.status}
                      </span>
                    </td>

                    <td>
                      <div className="apm-row-actions">
                        <button
                          type="button"
                          className="apm-icon-btn"
                          onClick={() => setSelectedPayment(payment)}
                          title="View payment details"
                          aria-label={`View ${payment.transactionId}`}
                        >
                          <Eye size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <p className="apm-demo-note">
          <CheckCircle2 size={15} />
          Payment records are retrieved from your order database. Actual
          gateway settlements and refunds require payment gateway integration.
        </p>
      </section>

      {/* PAYMENT DETAILS POPUP */}
      {selectedPayment && (
        <div
          className="apm-modal-backdrop"
          onMouseDown={() => setSelectedPayment(null)}
        >
          <section
            className="apm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="apm-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="apm-modal-header">
              <div>
                <p className="apm-eyebrow">TRANSACTION DETAILS</p>

                <h2 id="apm-modal-title">Payment information</h2>
              </div>

              <button
                className="apm-modal-close"
                type="button"
                onClick={() => setSelectedPayment(null)}
                aria-label="Close payment details"
              >
                <X size={19} />
              </button>
            </div>

            <div className="apm-modal-amount">
              <div className="apm-modal-payment-icon">
                <CreditCard size={24} />
              </div>

              <p>Transaction amount</p>

              <h3>{money(selectedPayment.amount)}</h3>

              <span
                className={`apm-status apm-status-${selectedPayment.status.toLowerCase()}`}
              >
                <span />
                {selectedPayment.status}
              </span>
            </div>

            <div className="apm-detail-list">
              <div>
                <span>Transaction ID</span>
                <strong>{selectedPayment.transactionId}</strong>
              </div>

              <div>
                <span>Order ID</span>
                <strong>{selectedPayment.orderId}</strong>
              </div>

              <div>
                <span>Customer</span>
                <strong>{selectedPayment.customer}</strong>
              </div>

              <div>
                <span>Email</span>
                <strong>{selectedPayment.email || "—"}</strong>
              </div>

              <div>
                <span>Payment method</span>
                <strong>{selectedPayment.method}</strong>
              </div>

              <div>
                <span>Transaction date</span>
                <strong>{formatDate(selectedPayment.date)}</strong>
              </div>

              <div>
                <span>Description</span>
                <strong>{selectedPayment.description}</strong>
              </div>

              <div>
                <span>Refund amount</span>
                <strong>{money(selectedPayment.refundedAmount)}</strong>
              </div>
            </div>

            <div className="apm-modal-warning">
              <Clock3 size={16} />
              Payment information is displayed from your order records.
              Refund processing requires a connected payment gateway.
            </div>

            <div className="apm-modal-actions">
              <button
                type="button"
                className="apm-primary-btn"
                onClick={() => setSelectedPayment(null)}
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
