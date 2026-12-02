
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./Seller_Reports.css";

const API_URL = "http://localhost:5000/api";

const reportPeriods = [
  { label: "Last 7 Days", days: 7 },
  { label: "Last 30 Days", days: 30 },
  { label: "Last 90 Days", days: 90 },
];

function getToken() {
  return localStorage.getItem("nearshop-token");
}

function formatMoney(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getOrderDate(order) {
  const date = new Date(order.date || order.createdAt);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getOrderId(order) {
  return String(order.id || order.orderId || order._id || "—");
}

function getItemStatus(item) {
  return String(
    item.status || item.orderStatus || item.itemStatus || "Pending"
  ).toLowerCase();
}

function getItemTotal(item) {
  if (item.itemTotal !== undefined && item.itemTotal !== null) {
    return Number(item.itemTotal) || 0;
  }

  return (
    Number(item.price || item.product?.price || 0) *
    Number(item.quantity || 0)
  );
}

function getOrderTotal(order) {
  return Number(order.total || 0);
}

function getDeliveredRevenue(order) {
  return Number(order.deliveredRevenue || 0);
}

function getCustomerName(order) {
  if (typeof order.customer === "string") return order.customer;

  return (
    order.customer?.name ||
    order.customer?.fullName ||
    order.user?.name ||
    order.user?.fullName ||
    order.shippingAddress?.name ||
    "Customer"
  );
}

function getProductName(item) {
  if (typeof item.product === "string") {
    return item.productName || item.name || "Product";
  }

  return (
    item.product?.name ||
    item.productName ||
    item.name ||
    "Product"
  );
}

function getProductId(item) {
  if (typeof item.product === "string") return item.product;

  return item.product?._id || item.productId || item._id || "";
}

function normalizeOrders(rawOrders) {
  if (!Array.isArray(rawOrders)) return [];

  return rawOrders.map((order) => {
    const items = Array.isArray(order.items) ? order.items : [];

    const sellerTotal = items.reduce(
      (sum, item) => sum + getItemTotal(item),
      0
    );

    const deliveredItems = items.filter(
      (item) => getItemStatus(item) === "delivered"
    );

    const deliveredRevenue = deliveredItems.reduce(
      (sum, item) => sum + getItemTotal(item),
      0
    );

    const statuses = items.map((item) => getItemStatus(item));

    let status = "Pending";

    if (statuses.length && statuses.every((value) => value === "delivered")) {
      status = "Delivered";
    } else if (statuses.length && statuses.every((value) => value === "cancelled")) {
      status = "Cancelled";
    } else if (statuses.includes("shipped")) {
      status = "Shipped";
    } else if (statuses.includes("packed")) {
      status = "Packed";
    } else if (statuses.includes("processing")) {
      status = "Processing";
    } else if (statuses.includes("accepted")) {
      status = "Accepted";
    } else if (statuses.includes("delivered")) {
      status = "Partially Delivered";
    }

    return {
      ...order,
      id: getOrderId(order),
      customer: getCustomerName(order),
      date: order.createdAt || order.date,
      items,
      total: sellerTotal,
      deliveredRevenue,
      status,
    };
  });
}

async function fetchSellerData(endpoint, token) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Unable to load ${endpoint}`);
  }

  return data;
}

function SalesChart({ orders, days }) {
  const buckets = useMemo(() => {
    const now = new Date();
    const start = new Date(now);

    start.setDate(now.getDate() - days + 1);
    start.setHours(0, 0, 0, 0);

    const bucketCount = 7;
    const bucketWidth = (days * 24 * 60 * 60 * 1000) / bucketCount;

    const result = Array.from({ length: bucketCount }, (_, index) => ({
      start: new Date(start.getTime() + index * bucketWidth),
      revenue: 0,
    }));

    orders.forEach((order) => {
      const date = getOrderDate(order);

      if (!date || date < start || date > now) return;

      const index = Math.min(
        bucketCount - 1,
        Math.floor((date.getTime() - start.getTime()) / bucketWidth)
      );

      result[index].revenue += getDeliveredRevenue(order);
    });

    return result;
  }, [orders, days]);

  const maximum = Math.max(...buckets.map((item) => item.revenue), 100);
  const chartWidth = 620;
  const chartHeight = 220;
  const left = 44;
  const right = 12;
  const top = 15;
  const bottom = 43;
  const plotWidth = chartWidth - left - right;
  const plotHeight = chartHeight - top - bottom;
  const barGap = 18;
  const barWidth = (plotWidth - barGap * 6) / 7;

  return (
    <div className="nsr-chart-wrap">
      <svg
        className="nsr-chart"
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        role="img"
        aria-label="Delivered sales revenue chart for the selected period"
      >
        {[0, 1, 2, 3].map((index) => {
          const y = top + (plotHeight / 3) * index;
          const amount = maximum * (1 - index / 3);

          return (
            <g key={index}>
              <line
                x1={left}
                y1={y}
                x2={chartWidth - right}
                y2={y}
                className="nsr-chart-grid"
              />
              <text
                x={left - 8}
                y={y + 4}
                textAnchor="end"
                className="nsr-chart-label"
              >
                {amount >= 1000
                  ? `${(amount / 1000).toFixed(1)}k`
                  : Math.round(amount)}
              </text>
            </g>
          );
        })}

        {buckets.map((bucket, index) => {
          const height = (bucket.revenue / maximum) * plotHeight;
          const x = left + index * (barWidth + barGap);
          const y = top + plotHeight - height;

          return (
            <g key={bucket.start.toISOString()}>
              <title>
                {formatDate(bucket.start)}: {formatMoney(bucket.revenue)}
              </title>

              <rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(height, 2)}
                rx="5"
                className="nsr-chart-bar"
              />

              <text
                x={x + barWidth / 2}
                y={chartHeight - 15}
                textAnchor="middle"
                className="nsr-chart-label"
              >
                {bucket.start.toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                })}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="nsr-chart-legend">
        <span />
        Delivered revenue
      </div>
    </div>
  );
}

export default function Seller_Reports() {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [period, setPeriod] = useState("Last 7 Days");
  const [search, setSearch] = useState("");
  const [showAccount, setShowAccount] = useState(false);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const days =
    reportPeriods.find((item) => item.label === period)?.days || 7;

  const loadReports = useCallback(async () => {
    const token = getToken();

    if (!token) {
      setError("Your seller session has expired. Please log in again.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const [ordersData, productsData] = await Promise.all([
        fetchSellerData("/seller-orders", token),
        fetchSellerData("/products/my-products", token),
      ]);

      const rawOrders =
        ordersData.orders ||
        ordersData.data?.orders ||
        (Array.isArray(ordersData) ? ordersData : []);

      const rawProducts =
        productsData.products ||
        productsData.data?.products ||
        (Array.isArray(productsData) ? productsData : []);

      setOrders(normalizeOrders(rawOrders));
      setProducts(rawProducts);
    } catch (err) {
      console.error("Seller reports error:", err);
      setError(err.message || "Unable to load seller reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const rangeOrders = useMemo(() => {
    const now = new Date();
    const start = new Date(now);

    start.setDate(now.getDate() - days + 1);
    start.setHours(0, 0, 0, 0);

    return orders.filter((order) => {
      const date = getOrderDate(order);
      return date && date >= start && date <= now;
    });
  }, [orders, days]);

  const deliveredOrders = rangeOrders.filter(
    (order) => order.deliveredRevenue > 0
  );

  const revenue = deliveredOrders.reduce(
    (sum, order) => sum + getDeliveredRevenue(order),
    0
  );

  const averageOrderValue = deliveredOrders.length
    ? revenue / deliveredOrders.length
    : 0;

  const pendingOrders = rangeOrders.filter((order) =>
    ["Pending", "Accepted", "Processing", "Packed", "Shipped"].includes(
      order.status
    )
  ).length;

  const topProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    const salesMap = new Map();

    orders.forEach((order) => {
      (order.items || []).forEach((item) => {
        if (getItemStatus(item) !== "delivered") return;

        const productId = getProductId(item);
        const productName = getProductName(item);
        const key = productId || productName.toLowerCase();

        const current = salesMap.get(key) || {
          sold: 0,
          revenue: 0,
          name: productName,
        };

        current.sold += Number(item.quantity || 0);
        current.revenue += getItemTotal(item);
        salesMap.set(key, current);
      });
    });

    return products
      .map((product) => {
        const id = String(product._id || product.id || "");
        const name = product.name || "Unnamed Product";

        const sales =
          salesMap.get(id) ||
          salesMap.get(name.toLowerCase()) ||
          { sold: 0, revenue: 0 };

        return {
          ...product,
          id,
          name,
          sold: sales.sold,
          salesRevenue: sales.revenue,
        };
      })
      .filter((product) => product.name.toLowerCase().includes(query))
      .sort((a, b) => Number(b.sold) - Number(a.sold))
      .slice(0, 5);
  }, [products, orders, search]);

  const recentOrders = useMemo(() => {
    return [...rangeOrders]
      .filter((order) =>
        `${getOrderId(order)} ${order.customer || ""}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      )
      .sort(
        (a, b) =>
          (getOrderDate(b)?.getTime() || 0) -
          (getOrderDate(a)?.getTime() || 0)
      )
      .slice(0, 8);
  }, [rangeOrders, search]);

  function refreshReports() {
    loadReports();
    setNotice("Reports refreshed from your seller account.");
  }

  function exportReport() {
    const header = [
      "Order ID",
      "Customer",
      "Date",
      "Seller Order Total",
      "Delivered Revenue",
      "Status",
    ];

    const rows = recentOrders.map((order) => [
      getOrderId(order),
      order.customer || "",
      formatDate(order.date || order.createdAt),
      getOrderTotal(order),
      getDeliveredRevenue(order),
      order.status || "",
    ]);

    const csv = [header, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "nearshop-sales-report.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);
  }

  return (
    <div className="nsr-page">
      <aside className="nsr-sidebar">
        <Link to="/seller/dashboard" className="nsr-brand">
          <span className="nsr-brand-icon">🌿</span>
          <span>
            <strong>NearShop</strong>
            <small>Seller Panel</small>
          </span>
        </Link>

        <nav className="nsr-navigation" aria-label="Seller navigation">
          <Link to="/seller/dashboard" className="nsr-nav-link">
            <span>⌂</span> Dashboard
          </Link>
          <Link to="/seller/products" className="nsr-nav-link">
            <span>▣</span> Products
          </Link>
          <Link to="/seller/orders" className="nsr-nav-link">
            <span>🛒</span> Orders
          </Link>
          <Link to="/seller/inventory" className="nsr-nav-link">
            <span>▤</span> Inventory
          </Link>
          <Link to="/seller/reports" className="nsr-nav-link active">
            <span>₹</span> Reports
          </Link>
          <Link to="/seller/settings" className="nsr-nav-link">
            <span>⚙</span> Store Settings
          </Link>
        </nav>

        <div className="nsr-promo">
          <span>📈</span>
          <h3>Understand your store performance</h3>
          <p>Review sales, orders, and best-selling products.</p>
          <Link to="/seller/products">Manage Products</Link>
        </div>

        <small className="nsr-sidebar-footer">© 2026 NearShop</small>
      </aside>

      <main className="nsr-main">
        <header className="nsr-topbar">
          <div className="nsr-store-profile">
            <span className="nsr-avatar">♙</span>
            <span>
              <strong>Fresh Basket Store</strong>
              <small>Seller account</small>
            </span>
          </div>

          <div className="nsr-account-menu-wrapper">
            <button
              type="button"
              className="nsr-account-button"
              onClick={() => setShowAccount((value) => !value)}
              aria-expanded={showAccount}
            >
              <span className="nsr-avatar">♙</span>
              <span className="nsr-account-copy">
                <strong>Fresh Basket Store</strong>
                <small>Seller Profile</small>
              </span>
              <span>⌄</span>
            </button>

            {showAccount && (
              <div className="nsr-account-dropdown">
                <strong>Fresh Basket Store</strong>
                <Link
                  to="/seller/settings"
                  onClick={() => setShowAccount(false)}
                >
                  Account & Store Settings
                </Link>
                <Link
                  to="/seller/store-setup"
                  onClick={() => setShowAccount(false)}
                >
                  Store Profile
                </Link>
                <Link
                  to="/seller/login"
                  onClick={() => setShowAccount(false)}
                >
                  Login Page
                </Link>
              </div>
            )}
          </div>
        </header>

        <div className="nsr-content">
          <section className="nsr-heading">
            <div>
              <p className="nsr-eyebrow">BUSINESS ANALYTICS</p>
              <h1>Sales Reports</h1>
              <p>
                Understand revenue, order performance, and popular products.
              </p>
            </div>

            <div className="nsr-heading-actions">
              <select
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
                aria-label="Select reporting period"
              >
                {reportPeriods.map((item) => (
                  <option key={item.label} value={item.label}>
                    {item.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className="nsr-primary-button"
                onClick={exportReport}
                disabled={loading}
              >
                ↓ Export CSV
              </button>
            </div>
          </section>

          {notice && (
            <div className="nsr-notice" role="status">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice("")}
                aria-label="Dismiss notice"
              >
                ×
              </button>
            </div>
          )}

          {error && (
            <div className="nsr-notice" role="alert">
              <span>{error}</span>
              <button type="button" onClick={loadReports}>
                Retry
              </button>
            </div>
          )}

          <div className="nsr-refresh-row">
            <span>
              Reporting period: <strong>{period}</strong>. Revenue counts
              delivered seller items only.
            </span>
            <button type="button" onClick={refreshReports} disabled={loading}>
              ↻ {loading ? "Loading..." : "Refresh Reports"}
            </button>
          </div>

          {loading ? (
            <div className="nsr-empty">Loading your seller reports...</div>
          ) : (
            <>
              <section className="nsr-stats">
                <article className="nsr-stat-card">
                  <span className="nsr-stat-icon green">₹</span>
                  <div>
                    <small>Delivered Revenue</small>
                    <strong>{formatMoney(revenue)}</strong>
                    <span>For the selected period</span>
                  </div>
                </article>

                <article className="nsr-stat-card">
                  <span className="nsr-stat-icon blue">▣</span>
                  <div>
                    <small>Total Orders</small>
                    <strong>{rangeOrders.length}</strong>
                    <span>Orders in this period</span>
                  </div>
                </article>

                <article className="nsr-stat-card">
                  <span className="nsr-stat-icon purple">↗</span>
                  <div>
                    <small>Average Order Value</small>
                    <strong>{formatMoney(averageOrderValue)}</strong>
                    <span>Orders with delivered items</span>
                  </div>
                </article>

                <article className="nsr-stat-card">
                  <span className="nsr-stat-icon orange">◷</span>
                  <div>
                    <small>Open Orders</small>
                    <strong>{pendingOrders}</strong>
                    <span>Awaiting completion</span>
                  </div>
                </article>
              </section>

              <section className="nsr-main-grid">
                <article className="nsr-panel nsr-sales-panel">
                  <div className="nsr-panel-heading">
                    <div>
                      <h2>Revenue Overview</h2>
                      <p>Delivered sales over the selected period</p>
                    </div>
                    <span className="nsr-period-badge">{period}</span>
                  </div>

                  <SalesChart orders={rangeOrders} days={days} />
                </article>

                <article className="nsr-panel nsr-performance-panel">
                  <div className="nsr-panel-heading">
                    <div>
                      <h2>Order Performance</h2>
                      <p>Summary for the selected period</p>
                    </div>
                  </div>

                  {[
                    {
                      label: "Delivered",
                      count: rangeOrders.filter(
                        (order) => order.status === "Delivered"
                      ).length,
                      className: "delivered",
                    },
                    {
                      label: "Processing",
                      count: rangeOrders.filter(
                        (order) => order.status === "Processing"
                      ).length,
                      className: "processing",
                    },
                    {
                      label: "Packed",
                      count: rangeOrders.filter(
                        (order) => order.status === "Packed"
                      ).length,
                      className: "packed",
                    },
                    {
                      label: "Shipped",
                      count: rangeOrders.filter(
                        (order) => order.status === "Shipped"
                      ).length,
                      className: "shipped",
                    },
                    {
                      label: "Cancelled",
                      count: rangeOrders.filter(
                        (order) => order.status === "Cancelled"
                      ).length,
                      className: "cancelled",
                    },
                  ].map((item) => {
                    const percentage = rangeOrders.length
                      ? (item.count / rangeOrders.length) * 100
                      : 0;

                    return (
                      <div className="nsr-performance-row" key={item.label}>
                        <div className="nsr-performance-label">
                          <span className={`nsr-dot ${item.className}`} />
                          <span>{item.label}</span>
                          <strong>{item.count}</strong>
                        </div>

                        <div className="nsr-progress-track">
                          <div
                            className={`nsr-progress-fill ${item.className}`}
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}

                  <div className="nsr-performance-footer">
                    Total orders: <strong>{rangeOrders.length}</strong>
                  </div>
                </article>
              </section>

              <section className="nsr-panel nsr-products-panel">
                <div className="nsr-panel-heading nsr-products-heading">
                  <div>
                    <h2>Top Selling Products</h2>
                    <p>Ranked by delivered quantity from your seller orders</p>
                  </div>

                  <Link to="/seller/products" className="nsr-view-all">
                    Manage Products →
                  </Link>
                </div>

                <div className="nsr-search-row">
                  <input
                    type="search"
                    placeholder="Search top-selling products..."
                    aria-label="Search top-selling products"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>

                {topProducts.length ? (
                  <div className="nsr-products-list">
                    {topProducts.map((product, index) => (
                      <div
                        className="nsr-product-row"
                        key={String(product.id || product._id || product.name)}
                      >
                        <span className="nsr-rank">{index + 1}</span>
                        <div className="nsr-product-thumb">🛒</div>

                        <div className="nsr-product-info">
                          <strong>{product.name || "Unnamed Product"}</strong>
                          <small>
                            Product ID: {product.id || product._id || "—"}
                          </small>
                        </div>

                        <div className="nsr-product-sold">
                          <strong>{Number(product.sold || 0)}</strong>
                          <small>Sold</small>
                        </div>

                        <div className="nsr-product-price">
                          {formatMoney(product.price)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="nsr-empty">
                    No matching products or delivered sales found.
                  </div>
                )}
              </section>

              <section className="nsr-panel nsr-orders-panel">
                <div className="nsr-panel-heading">
                  <div>
                    <h2>Recent Sales</h2>
                    <p>Orders recorded during the selected reporting period</p>
                  </div>
                  <Link to="/seller/orders" className="nsr-view-all">
                    View Orders →
                  </Link>
                </div>

                <div className="nsr-table-scroll">
                  <table className="nsr-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Customer</th>
                        <th>Date</th>
                        <th>Amount</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {recentOrders.map((order, index) => (
                        <tr key={`${getOrderId(order)}-${index}`}>
                          <td className="nsr-order-id">
                            #{getOrderId(order).replace(/^#/, "")}
                          </td>
                          <td>{order.customer || "Customer"}</td>
                          <td>{formatDate(order.date || order.createdAt)}</td>
                          <td className="nsr-table-amount">
                            {formatMoney(getOrderTotal(order))}
                          </td>
                          <td>
                            <span
                              className={`nsr-status nsr-status-${String(
                                order.status || "Pending"
                              )
                                .toLowerCase()
                                .replace(/\s+/g, "-")}`}
                            >
                              {order.status || "Pending"}
                            </span>
                          </td>
                        </tr>
                      ))}

                      {recentOrders.length === 0 && (
                        <tr>
                          <td colSpan="5" className="nsr-empty">
                            No orders found for this period.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          <footer className="nsr-footer">
            <span>© 2026 NearShop. All rights reserved.</span>
            <span>Local Stores ♥ Stronger Communities</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
