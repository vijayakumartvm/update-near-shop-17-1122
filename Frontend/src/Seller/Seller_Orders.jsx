
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./Seller_Orders.css";

const API_URL = "http://localhost:5000/api/seller-orders";

const statuses = [
  "Pending",
  "Accepted",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
];

const statusMap = {
  pending: "Pending",
  accepted: "Accepted",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const trackingSteps = [
  {
    status: "Pending",
    title: "Order Received",
    description: "The customer placed the order.",
  },
  {
    status: "Accepted",
    title: "Order Accepted",
    description: "The seller accepted the order.",
  },
  {
    status: "Processing",
    title: "Order Processing",
    description: "The seller is preparing the items.",
  },
  {
    status: "Shipped",
    title: "Out for Delivery",
    description: "The order has been dispatched.",
  },
  {
    status: "Delivered",
    title: "Order Delivered",
    description: "The order has been delivered.",
  },
];

function getToken() {
  return localStorage.getItem("nearshop-token");
}

function getOrderId(order) {
  return String(order.orderNumber || order._id || order.id || "");
}

function formatDate(date) {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "—";

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(date) {
  if (!date) return "";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "";

  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getItemStatus(item) {
  return statusMap[item.sellerStatus] || "Pending";
}

function getOrderStatus(order) {
  const itemStatuses = (order.items || []).map((item) =>
    getItemStatus(item)
  );

  if (!itemStatuses.length) return "Pending";

  if (itemStatuses.every((status) => status === "Cancelled")) {
    return "Cancelled";
  }

  const activeStatuses = itemStatuses.filter(
    (status) => status !== "Cancelled"
  );

  if (activeStatuses.every((status) => status === "Delivered")) {
    return "Delivered";
  }

  if (activeStatuses.includes("Pending")) return "Pending";
  if (activeStatuses.includes("Accepted")) return "Accepted";
  if (activeStatuses.includes("Processing")) return "Processing";
  if (activeStatuses.includes("Shipped")) return "Shipped";

  return "Processing";
}

function calculateTotal(order) {
  return (order.items || []).reduce(
    (sum, item) =>
      sum +
      Number(
        item.itemTotal ??
        Number(item.price || 0) * Number(item.quantity || 0)
      ),
    0
  );
}

function getCustomerName(order) {
  return order.user?.name || order.shippingAddress?.fullName || "Customer";
}

function getCustomerPhone(order) {
  return order.shippingAddress?.phone || order.user?.phone || "Phone not provided";
}

function getCustomerAddress(order) {
  const address = order.shippingAddress || {};

  return [
    address.addressLine,
    address.city,
    address.state,
    address.pincode,
  ]
    .filter(Boolean)
    .join(", ");
}

function getPaymentMethod(order) {
  const payment = order.paymentMethod || "";

  const labels = {
    cod: "Cash on Delivery",
    upi: "UPI",
    card: "Card",
    netbanking: "Net Banking",
    wallet: "Wallet",
  };

  return labels[payment] || payment || "—";
}

function getStatusClass(status) {
  return String(status || "Pending")
    .toLowerCase()
    .replace(/\s+/g, "-");
}

export default function Seller_Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("All");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showAccount, setShowAccount] = useState(false);
  const [notice, setNotice] = useState("");
  const [updatingItem, setUpdatingItem] = useState("");

  // Fetch real seller orders from MongoDB
  const fetchSellerOrders = async () => {
    try {
      setLoading(true);

      const token = getToken();

      if (!token) {
        throw new Error("Seller login token not found. Please login again.");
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
        throw new Error(data.message || "Unable to load seller orders");
      }

      const receivedOrders = (data.orders || []).map((order) => ({
        ...order,
        items: (order.items || []).map((item) => ({
          ...item,
          name: item.productName || "Product",
          price: Number(item.price || 0),
          quantity: Number(item.quantity || 0),
        })),
      }));

      setOrders(receivedOrders);

      // Keep an open details window in sync after refreshing
      setSelectedOrder((current) => {
        if (!current) return null;

        return (
          receivedOrders.find(
            (order) => String(order._id) === String(current._id)
          ) || null
        );
      });

      setNotice("");
    } catch (error) {
      console.error("Seller orders error:", error);
      setNotice(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSellerOrders();
  }, []);

  // Search and filters
  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();

    return orders.filter((order) => {
      const id = getOrderId(order).toLowerCase();
      const customer = getCustomerName(order).toLowerCase();
      const status = getOrderStatus(order);

      const matchesSearch =
        !query ||
        id.includes(query) ||
        customer.includes(query) ||
        (order.user?.email || "").toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "All" || status === statusFilter;

      const orderDate = new Date(order.createdAt);
      let matchesDate = true;

      if (dateFilter === "Today") {
        matchesDate =
          !Number.isNaN(orderDate.getTime()) &&
          orderDate.toDateString() === new Date().toDateString();
      }

      if (dateFilter === "Last 7 Days") {
        const today = new Date();
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(today.getDate() - 7);

        matchesDate =
          !Number.isNaN(orderDate.getTime()) &&
          orderDate >= sevenDaysAgo &&
          orderDate <= today;
      }

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [orders, search, statusFilter, dateFilter]);

  // Dashboard statistics use only this seller's items
  const totalRevenue = orders
    .filter((order) => getOrderStatus(order) === "Delivered")
    .reduce((sum, order) => sum + calculateTotal(order), 0);

  const pendingCount = orders.filter(
    (order) => getOrderStatus(order) === "Pending"
  ).length;

  const processingCount = orders.filter((order) =>
    ["Accepted", "Processing", "Shipped"].includes(getOrderStatus(order))
  ).length;

  const deliveredCount = orders.filter(
    (order) => getOrderStatus(order) === "Delivered"
  ).length;

  // Update one seller product's status in MongoDB
  const updateItemStatus = async (orderId, itemId, newStatus) => {
    try {
      const token = getToken();

      if (!token) {
        throw new Error("Login token not found. Please login again.");
      }

      const updateKey = `${orderId}-${itemId}`;
      setUpdatingItem(updateKey);
      setNotice("");

      const response = await fetch(
        `${API_URL}/${orderId}/items/${itemId}/status`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: newStatus.toLowerCase(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update order status");
      }

      // Reload from MongoDB so the page shows saved values
      await fetchSellerOrders();

      setNotice("Order item status updated successfully.");
    } catch (error) {
      console.error("Status update error:", error);
      setNotice(error.message);
    } finally {
      setUpdatingItem("");
    }
  };

  function resetFilters() {
    setSearch("");
    setStatusFilter("All");
    setDateFilter("All");
  }

  function refreshOrders() {
    fetchSellerOrders();
  }

  function handleExport() {
    const headers = [
      "Order ID",
      "Customer",
      "Date",
      "Product",
      "Quantity",
      "Item Total",
      "Payment",
      "Item Status",
    ];

    const rows = filteredOrders.flatMap((order) =>
      (order.items || []).map((item) => [
        getOrderId(order),
        getCustomerName(order),
        formatDate(order.createdAt),
        item.name,
        item.quantity,
        Number(item.itemTotal || item.price * item.quantity),
        getPaymentMethod(order),
        getItemStatus(item),
      ])
    );

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "nearshop-seller-orders.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }


  return (
    <div className="nso-page">
      <aside className="nso-sidebar">
        <Link to="/seller/dashboard" className="nso-brand">
          <span className="nso-brand-icon">🌿</span>
          <span>
            <strong>NearShop</strong>
            <small>Seller Panel</small>
          </span>
        </Link>

        <nav className="nso-navigation" aria-label="Seller navigation">
          <Link to="/seller/dashboard" className="nso-nav-link">
            <span>⌂</span> Dashboard
          </Link>

          <Link to="/seller/products" className="nso-nav-link">
            <span>▣</span> Products
          </Link>

          <Link to="/seller/orders" className="nso-nav-link active">
            <span>🛒</span> Orders
          </Link>

          <Link to="/seller/inventory" className="nso-nav-link">
            <span>▤</span> Inventory
          </Link>

          <Link to="/seller/reports" className="nso-nav-link">
            <span>₹</span> Earnings
          </Link>

          <Link to="/seller/settings" className="nso-nav-link">
            <span>⚙</span> Store Settings
          </Link>
        </nav>

        <div className="nso-sidebar-promo">
          <span>🏪</span>
          <h3>Grow your business with NearShop</h3>
          <p>Manage local orders all in one place.</p>
          <Link to="/seller/settings">Store Settings</Link>
        </div>

        <small className="nso-sidebar-footer">© 2026 NearShop</small>
      </aside>

      <main className="nso-main">
        <header className="nso-topbar">
          <div className="nso-store-profile">
            <span className="nso-store-avatar">♙</span>
            <span>
              <strong>Seller Store</strong>
              <small>Seller account</small>
            </span>
          </div>

          <div className="nso-account-menu-wrapper">
            <button
              type="button"
              className="nso-account-button"
              onClick={() => setShowAccount((value) => !value)}
              aria-expanded={showAccount}
              aria-label="Open seller account menu"
            >
              <span className="nso-store-avatar">♙</span>
              <span className="nso-account-button-text">
                <strong>Seller Account</strong>
                <small>Seller Profile</small>
              </span>
              <span className="nso-account-chevron">⌄</span>
            </button>

            {showAccount && (
              <div className="nso-account-dropdown">
                <div className="nso-account-dropdown-heading">
                  <strong>Seller Account</strong>
                  <small>Seller account</small>
                </div>

                <Link
                  to="/seller/settings"
                  onClick={() => setShowAccount(false)}
                >
                  <span>♙</span> Account & Store Settings
                </Link>

                <Link
                  to="/seller/store-setup"
                  onClick={() => setShowAccount(false)}
                >
                  <span>🏪</span> Store Profile
                </Link>

                <Link
                  to="/seller/login"
                  onClick={() => setShowAccount(false)}
                >
                  <span>⇥</span> Login Page
                </Link>
              </div>
            )}
          </div>
        </header>

        <div className="nso-content">
          <section className="nso-heading">
            <div>
              <p className="nso-eyebrow">ORDER MANAGEMENT</p>
              <h1>Customer Orders</h1>
              <p>
                Manage orders, follow delivery progress, and update
                order statuses.
              </p>
            </div>

            <div className="nso-heading-actions">
              <button
                type="button"
                className="nso-secondary-button"
                onClick={refreshOrders}
                disabled={loading}
              >
                ↻ Refresh
              </button>

              <button
                type="button"
                className="nso-primary-button"
                onClick={handleExport}
              >
                ↓ Export CSV
              </button>
            </div>
          </section>

          {notice && (
            <div className="nso-notice" role="status">
              <span>{notice}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setNotice("")}
              >
                ×
              </button>
            </div>
          )}

          <section className="nso-stats">
            <article className="nso-stat-card">
              <span className="nso-stat-icon total">▣</span>
              <div>
                <small>Total Orders</small>
                <strong>{orders.length}</strong>
                <span>Orders containing your products</span>
              </div>
            </article>

            <article className="nso-stat-card">
              <span className="nso-stat-icon pending">◷</span>
              <div>
                <small>Pending Orders</small>
                <strong>{pendingCount}</strong>
                <span>Awaiting processing</span>
              </div>
            </article>

            <article className="nso-stat-card">
              <span className="nso-stat-icon processing">↻</span>
              <div>
                <small>In Progress</small>
                <strong>{processingCount}</strong>
                <span>Accepted, processing or shipped</span>
              </div>
            </article>

            <article className="nso-stat-card">
              <span className="nso-stat-icon revenue">₹</span>
              <div>
                <small>Delivered Revenue</small>
                <strong>
                  ₹{totalRevenue.toLocaleString("en-IN")}
                </strong>
                <span>{deliveredCount} delivered orders</span>
              </div>
            </article>
          </section>

          <section className="nso-panel">
            <div className="nso-panel-heading">
              <div>
                <h2>All Orders</h2>
                <p>
                  Showing {filteredOrders.length} of {orders.length} orders
                </p>
              </div>
            </div>

            <div className="nso-filters">
              <div className="nso-search">
                <span>⌕</span>
                <input
                  type="search"
                  placeholder="Search order ID or customer..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search orders"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter by order status"
              >
                <option value="All">All Statuses</option>
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>

              <select
                value={dateFilter}
                onChange={(event) => setDateFilter(event.target.value)}
                aria-label="Filter by order date"
              >
                <option value="All">All Dates</option>
                <option value="Today">Today</option>
                <option value="Last 7 Days">Last 7 Days</option>
              </select>

              <button
                type="button"
                className="nso-reset-button"
                onClick={resetFilters}
              >
                Reset
              </button>
            </div>

            <div className="nso-table-scroll">
              <table className="nso-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Customer</th>
                    <th>Date</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="8" className="nso-empty">
                        Loading orders from MongoDB...
                      </td>
                    </tr>
                  ) : (
                    <>
                      {filteredOrders.map((order) => {
                        const status = getOrderStatus(order);

                        return (
                          <tr key={order._id}>
                            <td className="nso-order-id">
                              #{getOrderId(order)}
                            </td>

                            <td>
                              <div className="nso-customer">
                                <span className="nso-customer-avatar">♙</span>
                                <span>{getCustomerName(order)}</span>
                              </div>
                            </td>

                            <td>{formatDate(order.createdAt)}</td>

                            <td>{(order.items || []).length} types</td>

                            <td className="nso-total">
                              ₹{calculateTotal(order).toLocaleString("en-IN")}
                            </td>

                            <td>{getPaymentMethod(order)}</td>

                            <td>
                              <span
                                className={`nso-status nso-status-${getStatusClass(status)}`}
                              >
                                {status}
                              </span>
                            </td>

                            <td>
                              <button
                                type="button"
                                className="nso-view-button"
                                onClick={() => {
                                  setSelectedOrder(order);
                                  setShowAccount(false);
                                }}
                              >
                                View & Track
                              </button>
                            </td>
                          </tr>
                        );
                      })}

                      {filteredOrders.length === 0 && (
                        <tr>
                          <td colSpan="8" className="nso-empty">
                            <span>📦</span>
                            <strong>No orders found</strong>
                            <p>
                              No matching orders were returned from your
                              seller account.
                            </p>
                            <button type="button" onClick={resetFilters}>
                              Clear Filters
                            </button>
                          </td>
                        </tr>
                      )}
                    </>
                  )}
                </tbody>
              </table>
            </div>

            <div className="nso-table-footer">
              <span>{filteredOrders.length} orders displayed</span>
              <span>Order information is loaded from MongoDB.</span>
            </div>
          </section>

          <footer className="nso-footer">
            <span>© 2026 NearShop. All rights reserved.</span>
            <span>Local Stores ♥ Stronger Communities</span>
          </footer>
        </div>
      </main>

      {selectedOrder && (
        <div
          className="nso-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedOrder(null);
            }
          }}
        >
          <section
            className="nso-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="nso-modal-title"
          >
            <div className="nso-modal-heading">
              <div>
                <small>ORDER DETAILS & TRACKING</small>
                <h2 id="nso-modal-title">
                  #{getOrderId(selectedOrder)}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
              >
                ×
              </button>
            </div>

            <div className="nso-modal-customer">
              <strong>{getCustomerName(selectedOrder)}</strong>
              <span>{getCustomerPhone(selectedOrder)}</span>
              <span>
                {getCustomerAddress(selectedOrder) || "Address not provided"}
              </span>
            </div>

            <div className="nso-modal-meta">
              <span>
                Order date: {formatDate(selectedOrder.createdAt)}
              </span>
              <span>
                Payment: {getPaymentMethod(selectedOrder)}
              </span>
              <span>
                Payment status: {selectedOrder.paymentStatus || "pending"}
              </span>
            </div>

            <div className="nso-modal-section">
              <h3>Your Products in This Order</h3>

              {(selectedOrder.items || []).map((item) => {
                const itemStatus = getItemStatus(item);
                const updateKey = `${selectedOrder._id}-${item._id}`;

                return (
                  <div className="nso-modal-item" key={item._id}>
                    <div>
                      <strong>{item.name}</strong>
                      <p>
                        Quantity: {item.quantity} × ₹{item.price}
                      </p>
                      <small>
                        Item total: ₹
                        {Number(
                          item.itemTotal || item.price * item.quantity
                        ).toLocaleString("en-IN")}
                      </small>
                    </div>

                    <div className="nso-item-status-control">
                      <span
                        className={`nso-status nso-status-${getStatusClass(itemStatus)}`}
                      >
                        {itemStatus}
                      </span>

                      <select
                        value={itemStatus}
                        disabled={updatingItem === updateKey}
                        onChange={(event) =>
                          updateItemStatus(
                            selectedOrder._id,
                            item._id,
                            event.target.value
                          )
                        }
                        aria-label={`Update status for ${item.name}`}
                      >
                        {statuses
                          .filter((status) => status !== "Pending")
                          .map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                      </select>

                      {updatingItem === updateKey && (
                        <small>Saving...</small>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="nso-modal-total">
              <span>Your Products Total</span>
              <strong>
                ₹{calculateTotal(selectedOrder).toLocaleString("en-IN")}
              </strong>
            </div>

            <div className="nso-tracking">
              <div className="nso-tracking-heading">
                <h3>Delivery Tracking</h3>
                <p>
                  Current status: {getOrderStatus(selectedOrder)}
                </p>
              </div>

              {getOrderStatus(selectedOrder) === "Cancelled" ? (
                <div className="nso-tracking-cancelled">
                  <strong>✕ Order Cancelled</strong>
                  <p>This order is no longer progressing through delivery.</p>
                </div>
              ) : (
                <div className="nso-tracking-timeline">
                  {trackingSteps.map((step, index) => {
                    const currentStatus = getOrderStatus(selectedOrder);
                    const currentIndex = trackingSteps.findIndex(
                      (item) => item.status === currentStatus
                    );

                    const completed =
                      currentIndex >= 0 && index <= currentIndex;

                    const current = index === currentIndex;

                    return (
                      <div
                        className={`nso-tracking-step ${completed ? "completed" : ""
                          } ${current ? "current" : ""}`}
                        key={step.status}
                      >
                        <div className="nso-tracking-marker">
                          {completed ? "✓" : index + 1}
                        </div>

                        <div className="nso-tracking-step-content">
                          <strong>{step.title}</strong>
                          <p>{step.description}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              className="nso-modal-done"
              onClick={() => setSelectedOrder(null)}
            >
              Done
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
